import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { chanceOfPregnancy } from '../src/engine/familyLife.ts';
import { fertilityQuote } from '../src/engine/fertility.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { changeRomance } from '../src/engine/love.ts';
import { ensureNpc, makeNpc, npcRandom } from '../src/engine/npcs.ts';
import { hasVasectomy } from '../src/engine/reproductiveHealth.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';

function adult(gender: 'man' | 'woman') {
  const life = createLife(30);
  Object.assign(life.character, { gender, age: 28 });
  life.character.attributes.health = 95;
  life.year += 28;
  life.world = newWorld(life.seed, life.year, true);
  for (const person of life.family) person.age += 28;
  postTransaction(life, 'Savings', 150000, 'other');
  return life;
}

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function addPartner(life: Life, gender: 'man' | 'woman') {
  const id = 'npc-fertility-partner';
  const partner = makeNpc(life, id, 29, 'Acquaintance', 'Ari Jordan', { gender });
  Object.assign(partner.bond, { affection: 95, familiarity: 95, respect: 95, trust: 95 });
  life.social.people.push(partner);
  const profile = ensureNpc(life, partner);
  profile.savings = 60000;
  profile.traits.empathy = 95;
  changeRomance(life, partner.id, 'dating', 'After our first date we started dating.');
  return partner;
}

test('donation pays once a year and vasectomy prevents future natural conception after save reload', () => {
  const life = adult('man');
  const partner = addPartner(life, 'woman');
  while (npcRandom(life, `pregnancy:${partner.id}:1`, life.year).next() >= .22) life.seed++;
  const donation = { type: 'fertility', service: 'donate-sperm' } as const;
  const vasectomy = { type: 'fertility', service: 'vasectomy' } as const;
  assert.ok(chanceOfPregnancy(structuredClone(life), partner, 1));
  const donated = act(life, donation);
  assert.equal(donated.character.bank, life.character.bank + fertilityQuote(life, 'donate-sperm').fee);
  assert.match(advance(donated, donation).error ?? '', /already donated/);
  const treated = decodeLife(JSON.stringify(act(donated, vasectomy)));
  assert.equal(treated.character.bank, donated.character.bank - fertilityQuote(life, 'vasectomy').fee);
  assert.ok(hasVasectomy(treated));
  assert.equal(chanceOfPregnancy(treated, partner, 1), false);
  assert.ok(fertilityQuote(treated, 'donate-sperm').issue);
  assert.match(advance(createLife(6), vasectomy).error ?? '', /age 18/);
  const existing = structuredClone(life);
  assert.ok(chanceOfPregnancy(existing, partner, 1));
  assert.deepEqual(act(existing, vasectomy).social.pregnancies, existing.social.pregnancies);
});

test('IVF uses a willing partner, the normal pregnancy record, and the existing two-parent birth flow', () => {
  const life = adult('woman');
  assert.match(fertilityQuote(life, 'ivf').issue ?? '', /consenting adult/);
  const partner = addPartner(life, 'man');
  while (npcRandom(life, `ivf:${partner.id}`, life.year).next() >= .65) life.seed++;
  const arranged = decodeLife(JSON.stringify(act(life, { type: 'fertility', service: 'ivf' })));
  assert.deepEqual(arranged.social.pregnancies, [{ method: 'ivf', mother: 'self', father: partner.id, dueYear: life.year + 1 }]);
  assert.equal(arranged.character.bank, life.character.bank - fertilityQuote(life, 'ivf').fee);
  const next = decodeLife(JSON.stringify(act(arranged, { type: 'age' })));
  const id = Object.keys(next.social.children)[0]!;
  assert.deepEqual(next.social.parents[id], ['self', partner.id]);
  assert.deepEqual(new Set(next.social.people.find((item) => item.id === id)?.genetics?.biologicalParents), new Set(['self', partner.id]));
});

test('surrogacy reserves a family slot and arranges a birth with the player as intended parent', () => {
  const life = adult('man');
  const arranged = decodeLife(JSON.stringify(act(life, { type: 'fertility', service: 'surrogate' })));
  assert.deepEqual(arranged.social.pregnancies, [{ method: 'surrogate', mother: 'clinic', dueYear: life.year + 1 }]);
  assert.equal(arranged.character.bank, life.character.bank - fertilityQuote(life, 'surrogate').fee);
  assert.match(fertilityQuote(arranged, 'surrogate').issue ?? '', /in progress/);
  const next = decodeLife(JSON.stringify(act(arranged, { type: 'age' })));
  const id = Object.keys(next.social.children)[0]!;
  assert.deepEqual(next.social.parents[id], ['self']);
  assert.equal(next.social.children[id]!.assistedBirth, 'surrogate');
  assert.deepEqual(next.social.people.find((item) => item.id === id)?.genetics?.biologicalParents, ['self']);
  next.notices = next.notices.filter(({ title }) => title === 'A New Arrival');
  const popup = eventPopup(next);
  assert.equal(popup?.actions.length, 1);
  const named = act(next, popup.actions[0]!.action);
  assert.equal(named.social.people.find((item) => item.id === id)?.birthSurname, life.character.lastName);
});
