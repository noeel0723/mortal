import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import {
  bereavementImpact,
  npcAnnualDeathChance,
  npcAnnualHealthDecay,
  recordContactDeath,
  shouldNpcDieNaturally,
} from '../src/engine/death.ts';
import { advance } from '../src/engine/simulation.ts';
import { seededRandom } from '../src/engine/random.ts';
import { newWorld } from '../src/engine/world.ts';

test('NPC actuarial mortality curve produces realistic 70-82 average lifespan with rare 90+ survivors', () => {
  assert.equal(npcAnnualDeathChance(55, 80), 0);
  assert.ok(npcAnnualDeathChance(72, 70) >= 0.05 && npcAnnualDeathChance(72, 70) <= 0.08);
  assert.ok(npcAnnualDeathChance(82, 55) >= 0.25);
  assert.ok(npcAnnualDeathChance(92, 40) >= 0.70);

  // Simulate 250 NPCs aging from 50 to 115 with natural health decay
  const rng = seededRandom(20261221);
  const deathAges: number[] = [];
  for (let i = 0; i < 250; i += 1) {
    let age = 50;
    let health = 82;
    while (age < 115) {
      age += 1;
      health = Math.max(0, health - npcAnnualHealthDecay(age));
      if (health <= 0 || rng.next() < npcAnnualDeathChance(age, health)) {
        deathAges.push(age);
        break;
      }
    }
  }
  const avgAge = deathAges.reduce((a, b) => a + b, 0) / deathAges.length;
  const reached90 = deathAges.filter((age) => age >= 90).length / deathAges.length;
  assert.ok(avgAge >= 73 && avgAge <= 81, `Expected realistic average lifespan 73-81, got ${avgAge.toFixed(1)}`);
  assert.ok(reached90 <= 0.06, `Expected rare 90+ survival (<=6%), got ${(reached90 * 100).toFixed(1)}%`);
});

test('Grandparents in social.people are evaluated by natural mortality curve rather than living to 99+', () => {
  const life = createLife(909);
  life.character.age = 25;
  life.year = life.character.birthYear + 25;
  life.world = newWorld(life.seed, life.year, true);
  const grandparent = life.social.people.find((p) => p.role === 'Grandparent')!;
  assert.ok(grandparent, 'Expected grandparent in social.people');
  grandparent.age = 93;
  grandparent.health = 28;

  // Across a few years at age 93+, natural mortality triggers reliably
  let died = false;
  for (let y = 0; y < 5; y += 1) {
    life.year += 1;
    grandparent.age += 1;
    if (shouldNpcDieNaturally(life, grandparent, 115)) {
      died = true;
      break;
    }
  }
  assert.ok(died, 'Expected 93-year-old grandparent to pass away naturally within a few years');
});

test('Death of a beloved family member causes a drastic Happiness drop and funeral helps begin recovery', () => {
  const life = createLife(777);
  life.character.age = 30;
  life.year = life.character.birthYear + 30;
  life.family.forEach((p) => { p.age += 30; });
  life.world = newWorld(life.seed, life.year, true);
  life.character.attributes.happiness = 95;
  life.character.attributes.stress = 10;

  // 1. Beloved Mother (92% relationship) dies -> drastic Happiness drop (-45 to -60)
  const mother = life.family[0]!;
  Object.assign(mother.bond, { affection: 94, trust: 92, familiarity: 95, respect: 90, compatibility: 88, resentment: 0 });
  recordContactDeath(life, mother, 'Natural causes', 'family');

  const happyAfterMother = life.character.attributes.happiness;
  const stressAfterMother = life.character.attributes.stress;
  assert.ok(95 - happyAfterMother >= 42, `Expected drastic happiness drop (>=42), got -${95 - happyAfterMother}`);
  assert.ok(stressAfterMother - 10 >= 24, `Expected major stress spike (>=24), got +${stressAfterMother - 10}`);
  assert.ok(decodeLife(JSON.stringify(life)));

  // Attending funeral eases grief & gives gentle emotional relief
  const deathNotice = life.notices.find((n) => n.details?.kind === 'death' && n.details.person === mother.id)!;
  const res = advance(life, { type: 'respond-death', entry: deathNotice.entry, response: 'honor' });
  assert.ok(res.life);
  assert.ok(res.life.character.attributes.happiness > happyAfterMother, 'Expected funeral attendance to bring gentle emotional relief');
  assert.ok(decodeLife(JSON.stringify(res.life)));

  // 2. Beloved Grandparent (91% relationship) vs Estranged NPC
  const closeGrandparentImpact = bereavementImpact(91, 86, false);
  const estrangedImpact = bereavementImpact(15, 18, false);
  assert.ok(closeGrandparentImpact.happiness <= -35, `Expected strong grandparent loss impact, got ${closeGrandparentImpact.happiness}`);
  assert.equal(estrangedImpact.happiness, 0, 'Estranged NPC death should not tank happiness');
});
