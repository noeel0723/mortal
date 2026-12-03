import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { eventById } from '../src/data/events.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { progressNpcHairAtBoundary } from '../src/engine/npcAppearance.ts';
import { allContacts, ensureNpc, makeNpc, npcRandom, npcTiers } from '../src/engine/npcs.ts';
import { progressNpcStyle } from '../src/engine/personalStyle.ts';
import { findContact } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import { inspectAvatarAppearance } from '../src/portraits/avatarCatalogQueries.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import type { Action, Life } from '../src/engine/types.ts';

const checkpoints = new Set([0, 2, 3, 11, 12, 17, 18, 44, 45, 64, 65, 68]);
const permanent = ({ skin, hairColor, eyes, eyeColor, eyebrows, nose, mouth, freckles, dyed }: Appearance) =>
  ({ skin, hairColor, eyes, eyeColor, eyebrows, nose, mouth, freckles, dyed });

function apply(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function runCohort() {
  let life = createLife(12);
  const woman = makeNpc(life, 'npc-cohort-woman', 0, 'Acquaintance', undefined, { gender: 'woman' });
  woman.appearance = { ...woman.appearance, hair: 'Tousled' };
  const sibling = makeNpc(life, 'npc-cohort-sibling', 0, 'Sibling', undefined, { gender: 'man' });
  sibling.appearance = { ...sibling.appearance, hair: 'Crop', dyed: true };
  life.social.people.push(woman, sibling);
  life.social.parents[sibling.id] = [...life.social.parents.self!];
  ensureNpc(life, woman);
  ensureNpc(life, sibling);
  const cast = [woman, sibling];
  const player = { ...life.character.appearance, hair: 'Long' as const, eyes: 'Sharp' as const };
  life.character.appearance = player;
  const samples = [];
  for (let age = 0; age <= 68; age++) {
    assert.equal(life.character.age, age);
    assert.equal(life.character.appearance.hair, player.hair);
    assert.equal(life.character.appearance.eyes, player.eyes);
    if (checkpoints.has(age)) {
      const before = exportPortableLife(life);
      life = importPortableLife(before);
      assert.equal(exportPortableLife(life), before);
      const ids = allContacts(life).map(({ id }) => id);
      assert.equal(new Set(ids).size, ids.length);
      for (const original of cast) {
        const person = findContact(life, original.id)!;
        assert.equal(person.name, original.name);
        assert.equal(person.age, age);
        assert.equal(person.gender, original.gender);
        assert.deepEqual(permanent(person.appearance), permanent(original.appearance));
        const look = inspectAvatarAppearance(person.appearance, age, person.gender);
        assert.equal(look.resolution.mode, 'png', look.fallbackReasons.join(' '));
        const gray = look.resolution.scene.layers.some(({ pigment }) => pigment);
        if (age >= 65) assert.equal(gray, !person.appearance.dyed);
        if (age === 2 || age === 3) {
          const tier = npcTiers(life).find(({ person }) => person.id === original.id)?.tier;
          assert.equal(tier, original === woman ? 3 : 2);
          if (original === woman) {
            assert.equal(person.appearance.hair, 'Tousled');
            assert.equal(look.decisions.find(({ component }) => component === 'hair')?.resolved, age === 2 ? 'Tousled' : 'Short Wolf Cut');
          } else assert.equal(person.appearance.hair, 'Crop');
        }
        samples.push({ age, id: original.id, stage: portraitAge(age), appearance: person.appearance });
      }
      assert.equal(exportPortableLife(life), before);
    }
    if (age === 68) break;
    while (life.pending) {
      const { pending } = life;
      const choices = eventById.get(pending)!.choices!;
      const choice = choices.find(({ id }) => id === 'pass') ?? choices[0]!;
      life = apply(life, { type: 'choose', event: pending, choice: choice.id });
    }
    // Leave sufficient player health to observe the entire cohort on both deterministic runs.
    life.character.attributes.health = 95;
    life = apply(life, { type: 'age' });
  }
  return samples;
}

test('two NPC cohorts progress from birth to Elder through real birthdays and portable round trips', () => {
  const first = runCohort();
  assert.equal(first.length, checkpoints.size * 2);
  assert.deepEqual(runCohort(), first);
});

test('a hair-only boundary update preserves old unsupported identity, dye and equipped items', () => {
  const life = createLife(17);
  const person = makeNpc(life, 'npc-stored-child', 2, 'Acquaintance', undefined, { gender: 'woman' });
  person.appearance = { ...person.appearance, hair: 'Long', eyes: 'Sharp', dyed: true,
    wear: { hat: 'ribbon-bow' }, accessories: { hat: 'None', glasses: 'Aviators' } };
  const old = person.appearance;
  person.age = 3;
  progressNpcHairAtBoundary(life.seed, person, 2);
  assert.notEqual(person.appearance.hair, old.hair);
  assert.deepEqual({ ...person.appearance, hair: old.hair }, old);
  const styled = person.appearance;
  progressNpcHairAtBoundary(life.seed, person, 2);
  assert.equal(person.appearance, styled);
  assert.equal(inspectAvatarAppearance(styled, 3, 'woman').status, 'procedural');
});

test('annual grooming initializes aging and grants prescription frames only for managed vision care', () => {
  const life = createLife(12);
  const person = makeNpc(life, 'npc-annual-grooming', 46, 'Acquaintance', undefined, { gender: 'woman' });
  const profile = ensureNpc(life, person);
  const glasses = () => person.appearance.accessories?.glasses;
  const pre = permanent(person.appearance);
  profile.savings = 0;
  while (npcRandom(life, `npc-style:${person.id}`, life.year).next() >= .06 + profile.traits.sociability / 950) life.year++;
  progressNpcStyle(life, person, profile);
  assert.equal(glasses(), undefined);
  assert.ok(person.appearance.aging !== undefined);
  assert.deepEqual(permanent(person.appearance), pre);
  assert.equal(inspectAvatarAppearance(person.appearance, person.age, person.gender).resolution.mode, 'png');

  life.social.people.push(person);
  startIllness(life, 'vision-limitation', person);
  const diagnosis = life.illnesses.find(({ patient }) => patient === person.id)!;
  progressNpcStyle(life, person, profile);
  assert.equal(glasses(), undefined);
  diagnosis.status = 'managed';
  progressNpcStyle(life, person, profile);
  assert.equal(glasses(), 'Prescription Frames');
  assert.deepEqual(permanent(person.appearance), pre);
});
