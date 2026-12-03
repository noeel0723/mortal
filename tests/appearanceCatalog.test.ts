import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { createAppearanceCatalog } from '../src/engine/appearanceCatalog.ts';
import { creationAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Life } from '../src/engine/types.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions.ts';
import { lifespanAvatarTemplates } from '../src/portraits/avatarCatalogQueries.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';

const source = (file: string) => existsSync(new URL(`../assets/avatars/${file}`, import.meta.url)) ? file : undefined;
const policy = createAppearanceCatalog(source);

test('web catalog accepts verified files and retains stage-specific options', () => {
  for (const { id, age, gender } of lifespanAvatarTemplates) {
    const appearance = generateNpcAppearanceV2(4, id, { age, gender });
    assert.equal(resolvePlayableAvatar(appearance, age, gender, source, avatarManifest, webAvatarTemplateSupport).mode, 'png', id);
  }
  for (const hair of ['Long', 'Tied', 'Curly Hair', 'Pompadour', 'Long Layers', 'Braided Hair', 'Shaved']) {
    assert.equal(policy.supportedAnywhere('hair', hair), false, hair);
  }
  assert.equal(policy.supportedAnywhere('hair', 'Crop'), true);
  assert.equal(policy.canonicalChoice({ age: 24, gender: 'man' }, maleAvatarDefaults, 'hair', 'Crop'), false);
  assert.equal(policy.canonicalChoice({ age: 0, gender: 'man' }, creationAppearance, 'hair', 'Crop'), true);
  assert.equal(policy.canonicalChoice({ age: 0, gender: 'woman' }, creationAppearance, 'hair', 'Bald'), true);
  const purchasedOutfits = avatarAppearanceFields.find(({ component }) => component === 'outfit')!.options
    .filter(({ key, basicOutfit }) => key && basicOutfit === undefined && policy.supportedAnywhere('outfit', key));
  assert.equal(purchasedOutfits.length, 20);
  const withoutHair = createAppearanceCatalog((file) => file.includes('tousled') ? undefined : source(file));
  assert.equal(withoutHair.editorChoice({ age: 24, gender: 'man' }, { ...maleAvatarDefaults, hair: 'Bald' }, 'hair', 'Tousled'), false);
});

test('incompatible birth selections are blocked while imported traits remain intact', () => {
  const context = { age: 0, gender: 'woman' } as const;
  assert.equal(policy.editorChoice(context, creationAppearance, 'eyes', 'Sharp'), false);
  assert.equal(policy.editorChoice(context, creationAppearance, 'freckles', 'Freckles'), false);
  assert.equal(policy.editorChoice(context, creationAppearance, 'eyes', 'Soft'), true);
  const life = createLife(42);
  life.character.gender = 'woman';
  life.character.appearance = { ...creationAppearance, eyes: 'Sharp', hair: 'Long' };
  life.pending = null;
  const before = structuredClone(life.character.appearance);
  assert.equal(resolvePlayableAvatar(before, 0, 'woman', source, avatarManifest, webAvatarTemplateSupport).mode, 'procedural');
  const saved = importPortableLife(exportPortableLife(life));
  assert.deepEqual(saved.character.appearance, before);
  assert.ok(advance(life, { type: 'change-hair', choices: { hair: 'Shaved', hairColor: 'Ink' } }, policy.actionIssue).error);
  const repaired = advance(life, { type: 'change-hair', choices: { hair: 'Sweep', hairColor: 'Ink' } }, policy.actionIssue);
  assert.equal(repaired.life?.character.appearance.eyes, 'Sharp');
  assert.equal(repaired.life?.character.appearance.hair, 'Sweep');
  assert.deepEqual(life.character.appearance, before);
});

test('web actions block retired purchases and preserve conditional and medical equipment rules', () => {
  const life = createLife(23);
  Object.assign(life.character, { age: 24, gender: 'woman', bank: 100_000, appearance: { ...femaleAvatarDefaults, hair: 'Bald' } });
  life.pending = null;
  const rejectedReceipt = JSON.stringify(life.personalCare?.style?.owned);
  const reject = advance(life, { type: 'personal-style', change: 'buy', item: 'canvas-crew' }, policy.actionIssue);
  assert.match(reject.error ?? '', /outfit: canvas-crew/);
  assert.equal(JSON.stringify(life.personalCare?.style?.owned), rejectedReceipt);
  life.character.age = 55;
  assert.ok(policy.styleIssue(life, { type: 'personal-style', change: 'buy', item: 'ribbon-bow' }));
  life.character.appearance = { ...life.character.appearance, hair: 'Bob' };
  assert.equal(policy.styleIssue(life, { type: 'personal-style', change: 'buy', item: 'ribbon-bow' }), undefined);
  assert.ok(policy.accessoryChangeIssue(life, { glasses: 'None', hat: 'Bucket Hat' }));
  const infant = avatarManifest.catalog['infant-female']!;
  assert.ok(infant.outfit?.['0']?.collar);
  life.character.age = 1;
  life.character.appearance = { ...creationAppearance };
  assert.ok(policy.accessoryChangeIssue(life, { glasses: 'Prescription Frames', hat: 'None' }));
  life.illnesses.push({ patient: 'self', illness: 'vision-limitation', status: 'managed' } as Life['illnesses'][number]);
  assert.equal(policy.accessoryChangeIssue(life, { glasses: 'Prescription Frames', hat: 'None' }), undefined);
  for (let seed = 0; seed < 40; seed++) {
    const { hair } = generateNpcAppearanceV2(seed, 'nonbinary-fixture', { age: 1, gender: 'nonbinary' });
    assert.ok(policy.supportedAnywhere('hair', hair), hair);
  }
});
