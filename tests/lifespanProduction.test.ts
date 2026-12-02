import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { createLife } from '../src/engine/create.ts';
import { discardSearchMatch } from '../src/engine/loveSearch.ts';
import { ensureNpc, makeNpc, recordedBiologicalParents } from '../src/engine/npcs.ts';
import { educationAt } from '../src/engine/school.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

test('relationship candidate cleanup preserves referenced biological parents and the inherited production portrait', () => {
  const life = createLife(16);
  life.year += 27;
  life.character.age = 27;
  life.character.education = educationAt(27);
  life.family.forEach((person) => { person.age += 27; });
  life.world = newWorld(life.seed, life.year, true);
  const father = makeNpc(life, `npc-hookup-${life.year}-1`, 28, 'Acquaintance', 'Milan Stone', { gender: 'man' });
  const discarded = makeNpc(life, `npc-hookup-${life.year}-2`, 29, 'Acquaintance', 'Reed Stone', { gender: 'man' });
  life.social.people.push(father, discarded);
  for (const person of [father, discarded]) ensureNpc(life, person);
  const parents = ['self', father.id];
  const child = makeNpc(life, 'npc-birth-release-fixture', 0, 'Relative', 'Lena Stone', {
    gender: 'woman', biologicalParents: recordedBiologicalParents(life, parents),
  });
  life.social.people.push(child);
  life.social.parents[child.id] = parents;
  ensureNpc(life, child);
  discardSearchMatch(life, father.id);
  discardSearchMatch(life, discarded.id);
  const saved = importPortableLife(exportPortableLife(life));
  assert.ok(saved.social.people.some(({ id }) => id === father.id));
  assert.ok(!saved.social.people.some(({ id }) => id === discarded.id));
  assert.deepEqual(saved.social.parents[child.id], parents);
  assert.deepEqual(saved.social.people.find(({ id }) => id === child.id)?.genetics, child.genetics);
  const runtime = new Set(webAvatarRuntimeFiles());
  const portrait = resolvePlayableAvatar(child.appearance, 0, child.gender, (file) => runtime.has(file) ? file : undefined,
    avatarManifest, webAvatarTemplateSupport);
  assert.equal(portrait.mode, 'png');
  assert.equal(portrait.templateId, 'infant-female');
});
