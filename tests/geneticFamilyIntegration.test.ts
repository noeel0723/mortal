import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { eventById } from '../src/data/events.ts';
import { adoptionCandidates } from '../src/engine/adoption.ts';
import { creationAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { founderGenetics, inheritPhysicalTraits } from '../src/engine/geneticInheritance.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc, npcRandom, recordedBiologicalParents } from '../src/engine/npcs.ts';
import { startNpcUnion } from '../src/engine/npcUnions.ts';
import { findContact } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life, ProfileInput } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { inspectAvatarAppearance } from '../src/portraits/avatarCatalogQueries.ts';
import { portraitAging } from '../src/portraits/portraitAging.ts';

const profile: ProfileInput = { firstName: 'Nara', lastName: 'Vale', gender: 'woman', country: 'Veyra', city: 'Bellmere',
  background: 'middle-income', birthYear: 2000, talent: null };
const reload = (life: Life) => importPortableLife(exportPortableLife(life));

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function birthday(life: Life) {
  while (life.pending) {
    const choices = eventById.get(life.pending)!.choices!;
    const next = choices.find(({ id }) => id === 'pass') ?? choices[0]!;
    life = act(life, { type: 'choose', event: life.pending, choice: next.id });
  }
  life.character.attributes.health = 95;
  return act(life, { type: 'age' });
}

function adult(seed: number) {
  const life = createLife(seed, { ...profile, appearance: { ...creationAppearance, hairColor: 'Copper', eyes: 'Sharp' } });
  life.character.age = 24;
  life.year += 24;
  for (const relative of [...life.family, ...life.social.people]) relative.age += 24;
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Fixture budget', 100_000, 'other');
  return life;
}

test('fresh players use recorded birth parents including single-parent starts and customized newborn identity takes precedence', () => {
  let single: Life | undefined, siblingLife: Life | undefined;
  for (let seed = 0; seed < 128 && (!single || !siblingLife); seed++) {
    const life = createLife(seed);
    if (life.family.length === 1) single ||= life;
    if (life.social.people.some(({ role }) => role === 'Sibling')) siblingLife ||= life;
    const expected = inheritPhysicalTraits(life.seed, 'self', life.family, life.character.gender);
    assert.deepEqual(life.character.genetics, expected.genetics);
    assert.equal(life.character.appearance.hairColor, expected.genetics.traits.naturalHairColor);
  }
  assert.ok(single && siblingLife);
  assert.equal(single.character.genetics?.biologicalParents?.length, 1);
  for (const sibling of siblingLife.social.people.filter(({ role }) => role === 'Sibling')) {
    assert.deepEqual(sibling.genetics, inheritPhysicalTraits(siblingLife.seed, sibling.id, siblingLife.family, sibling.gender).genetics);
  }

  const customized = createLife(12, { ...profile, appearance: { ...creationAppearance, hairColor: 'Plum', eyes: 'Sharp', freckles: 'Freckles' } });
  const fresh = createLife(12, profile);
  assert.equal(customized.character.genetics?.origin, 'customized');
  assert.equal(customized.character.genetics.traits.naturalHairColor, 'Plum');
  assert.equal(customized.character.genetics.traits.freckles, 'Freckles');
  assert.deepEqual(customized.family, fresh.family);
  assert.equal(customized.random, fresh.random);
  assert.deepEqual(reload(customized), customized);
});

test('recorded deceased father contributes his original traits through actual Age Up and the child can later parent an NPC birth', () => {
  let life = adult(42);
  const father = makeNpc(life, 'npc-recorded-father', 29, 'Acquaintance', undefined, { gender: 'man' });
  father.genetics = founderGenetics({ ...father.appearance, hairColor: 'Copper', eyes: 'Sharp' });
  father.appearance = { ...father.appearance, hairColor: 'Ash', eyes: 'Round', dyed: true };
  father.alive = false;
  life.social.people.push(father);
  ensureNpc(life, father);
  life = act(life, { type: 'change-hair', choices: { hair: 'Bob', hairColor: 'Plum' } });
  life.social.pregnancies = [{ mother: 'self', father: father.id, name: 'Mara', dueYear: life.year + 1 }];
  const before = reload(life);
  life = birthday(before);
  const child = life.social.people.find(({ id }) => id.startsWith('npc-child-'))!;
  assert.ok(child);
  const expected = inheritPhysicalTraits(before.seed, child.id, recordedBiologicalParents(before, ['self', father.id]), child.gender);
  assert.deepEqual(child.genetics, expected.genetics);
  assert.deepEqual(life.social.parents[child.id], ['self', father.id]);
  assert.equal(child.appearance.hairColor, 'Copper');
  assert.equal(child.appearance.dyed, undefined);
  assert.equal(child.appearance.eyes, 'Sharp');
  assert.match(inspectAvatarAppearance(child.appearance, 0, 'woman').fallbackReasons.join(), /eyes: Sharp/);
  const original = child.genetics;
  while (findContact(life, child.id)!.age < 18) life = birthday(life);
  life = reload(life);
  const descendant = findContact(life, child.id)!;
  assert.deepEqual(descendant.genetics, original);
  assert.equal(descendant.appearance.eyes, 'Sharp');
  assert.equal(inspectAvatarAppearance(descendant.appearance, 18, 'woman').resolution.mode, 'png');
  descendant.appearance = { ...descendant.appearance, hairColor: 'Plum', dyed: true, aging: 0 };
  assert.equal(portraitAging(75, 'elder', descendant.appearance).gray, 0);
  const spouse = makeNpc(life, 'npc-next-generation-spouse', 26, 'Acquaintance');
  spouse.city = descendant.city;
  spouse.genetics = founderGenetics({ ...spouse.appearance, hairColor: 'Copper' });
  life.social.people.push(spouse);
  ensureNpc(life, descendant).preferences = [spouse.gender];
  ensureNpc(life, spouse).preferences = [descendant.gender];
  assert.ok(startNpcUnion(life, descendant, spouse, true));
  for (let tries = 0; npcRandom(life, `family-child:${child.id}`, life.year + 1).next() >= .15; tries++) {
    assert.ok(tries < 200);
    life.seed++;
  }
  life = birthday(reload(life));
  const grandchild = life.social.people.find(({ id }) => id.startsWith(`npc-family-baby-${child.id}-`))!;
  assert.ok(grandchild);
  assert.deepEqual(grandchild.genetics, inheritPhysicalTraits(life.seed, grandchild.id,
    recordedBiologicalParents(life, [child.id, spouse.id]), grandchild.gender).genetics);
  assert.equal(grandchild.appearance.hairColor, 'Copper');
  assert.equal(grandchild.appearance.dyed, undefined);
  assert.deepEqual(reload(life), life);
});

test('adoption snapshots preserve independent provenance and reject invented adoptive biological links', () => {
  const life = adult(18);
  const candidate = adoptionCandidates(life)[2]!.person;
  const pending = act(life, { type: 'adopt-child', person: candidate.id });
  assert.deepEqual(pending.social.adoption?.genetics, candidate.genetics);
  const next = birthday(reload(pending));
  const child = findContact(next, candidate.id)!;
  assert.deepEqual(child.genetics, candidate.genetics);
  assert.equal(child.genetics?.origin, 'founder');
  assert.equal(child.genetics.biologicalParents, undefined);
  assert.deepEqual(next.social.parents[child.id], ['self']);
  child.genetics = { ...child.genetics, origin: 'inherited', biologicalParents: ['self'] };
  assert.throws(() => decodeLife(JSON.stringify(next)), /invalid genetic data/);
});

test('portable save validation keeps legacy uncertainty and rejects invalid traits or ancestry', () => {
  const life = adult(5);
  for (const biologicalParents of [['self'], ['parent-1', 'parent-1'], ['missing-parent']]) {
    const invalid = structuredClone(life);
    invalid.character.genetics = { ...invalid.character.genetics!, biologicalParents };
    assert.throws(() => reload(invalid), /invalid genetic data/);
  }
  const cycle = structuredClone(life);
  cycle.family[0]!.genetics = { ...cycle.family[0]!.genetics!, origin: 'inherited', biologicalParents: ['self'] };
  assert.throws(() => reload(cycle), /invalid genetic data/);
  const invalidColor = structuredClone(life);
  invalidColor.character.genetics = { ...life.character.genetics!, traits: { skin: 9 } };
  assert.throws(() => reload(invalidColor), /invalid genetic data/);
  delete life.character.genetics;
  life.character.appearance = { ...life.character.appearance, hairColor: 'Ash', dyed: true };
  const restored = reload(life);
  assert.equal(restored.character.genetics, undefined);
  assert.deepEqual(restored.character.appearance, life.character.appearance);
  const snapshot = exportPortableLife(restored);
  inspectAvatarAppearance(restored.character.appearance, restored.character.age, restored.character.gender);
  assert.equal(exportPortableLife(restored), snapshot);

  const legacyNewborn = createLife(5, { ...profile, appearance: creationAppearance });
  delete legacyNewborn.character.genetics;
  const edited = act(legacyNewborn, { type: 'change-appearance', choices: { ...creationAppearance, nose: 'Wide' } });
  assert.deepEqual(edited.character.genetics, { version: 1, origin: 'customized', traits: { nose: 'Wide' } });
  assert.deepEqual(reload(edited), edited);
});
