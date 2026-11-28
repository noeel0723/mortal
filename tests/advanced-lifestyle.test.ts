import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cinemaOptions } from '../src/activityView.ts';
import { decodeLife } from '../src/database/codec.ts';
import { eventById } from '../src/data/events.ts';
import { cinemaCatalog, cinemaRotation, screeningPrice } from '../src/engine/cinema.ts';
import { createLife } from '../src/engine/create.ts';
import { livingBudget } from '../src/engine/finance.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { gymQuote, longTermAgingOffset, wellbeingLabel } from '../src/engine/lifestyleProgress.ts';
import { conditioning, initialLifestyle } from '../src/engine/lifestyleState.ts';
import { changeRomance } from '../src/engine/love.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { relationshipDialog } from '../src/socialView.ts';

const restore = (life: Life) => decodeLife(JSON.stringify(life));

function adult(age = 31) {
  const life = createLife(4);
  life.character.age = age;
  life.year += age;
  life.world = newWorld(life.seed, life.year, true);
  Object.assign(life.character.attributes, { health: 78, athleticism: 61, stress: 12 });
  postTransaction(life, 'Fixture savings', 100000, 'other');
  return life;
}

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function next(life: Life) {
  if (life.pending) {
    const choice = eventById.get(life.pending)!.choices!.at(-1)!;
    life = act(life, { type: 'choose', event: life.pending, choice: choice.id });
  }
  return act(life, { type: 'age' });
}

test('the factual 500-film catalog rotates in both dialogs and charges the quoted number of seats', () => {
  const life = adult();
  assert.equal(cinemaCatalog.length, 500);
  assert.equal(new Set(cinemaCatalog.map(({ id }) => id)).size, 500);
  const first = cinemaRotation(life, 0);
  assert.equal(first.length, 6);
  assert.ok(cinemaRotation(life, 1).every(({ id }) => !first.some((film) => film.id === id)));
  assert.deepEqual(cinemaRotation(restore(life), 1), cinemaRotation(life, 1));
  const solo = cinemaOptions(life, 1)[0]!;
  const watched = act(life, solo.action);
  assert.equal(watched.character.bank, life.character.bank - screeningPrice(life, cinemaRotation(life, 1)[0]!.id));
  assert.ok(watched.journal.at(-1)?.text.includes(solo.label));
  const partner = makeNpc(life, 'npc-test-film-partner', 30, 'Acquaintance');
  life.social.people.push(partner);
  ensureNpc(life, partner);
  changeRomance(life, partner.id, 'dating', 'We got together.');
  const initial = relationshipDialog(life, partner, 'movie', 0).options;
  const repeated = relationshipDialog(life, partner, 'movie', 1).options;
  assert.equal(repeated.length, 6);
  assert.ok(repeated.every(({ label }) => !initial.some((entry) => entry.label === label)));
  const selection = repeated[0]!;
  const visited = act(life, selection.action);
  assert.equal(visited.character.bank, life.character.bank - screeningPrice(life, cinemaRotation(life, 1, partner.id)[0]!.id, partner.city, 2));
  assert.equal(visited.lifestyle?.current.costs, life.character.bank - visited.character.bank);
  assert.ok(visited.journal.at(-1)?.text.includes(selection.label));
  assert.deepEqual(restore(visited), visited);
});

test('fitness sessions advance conditioning independently and physical rest makes limited recovery', () => {
  const life = adult();
  life.lifestyle = { ...initialLifestyle(life), recovery: 90, sleep: 90, nutrition: 90 };
  life.character.attributes.stress = 0;
  const before = conditioning(life.lifestyle);
  const trained = act(life, { type: 'fitness-session', session: 'home' });
  assert.ok(conditioning(trained.lifestyle!) > before);
  assert.deepEqual(trained.skills, life.skills);
  assert.equal(trained.character.attributes.health, life.character.attributes.health);
  assert.equal(trained.character.attributes.athleticism, life.character.attributes.athleticism);
  const rested = act(trained, { type: 'activity', activity: 'rest' });
  assert.equal(rested.lifestyle!.recovery, trained.lifestyle!.recovery + 3);
  assert.equal(rested.lifestyle!.sleep, trained.lifestyle!.sleep);
  assert.match(advance(rested, { type: 'activity', activity: 'rest' }).error ?? '', /already rested/);
  const unwell = { ...trained, illnesses: [{ patient: 'self', illness: 'flu', level: 'severe', started: trained.year }] } as Life;
  assert.match(advance(unwell, { type: 'fitness-session', session: 'home' }).error ?? '', /health improves/);
});

test('gym upgrades credit the current period, renewal posts once, and insufficient funds suspend it', () => {
  const life = adult();
  const firstFee = gymQuote(life, 'community');
  const joined = act(life, { type: 'gym', change: 'join', provider: 'community' });
  const extra = gymQuote(joined, 'premium');
  assert.ok(extra > 0);
  let active = act(joined, { type: 'gym', change: 'join', provider: 'premium' });
  active = act(active, { type: 'gym', change: 'toggle' });
  assert.equal(life.character.bank - active.character.bank, firstFee + extra);
  const renewed = next(restore(active));
  assert.equal(renewed.lifestyle?.gym?.paid, renewed.year);
  assert.equal(renewed.transactions.filter(({ label }) => label.includes('membership renewal')).length, 1);
  assert.match(advance(renewed, { type: 'gym', change: 'renew' }).error ?? '', /unpaid/);
  const noCash = restore(active);
  postTransaction(noCash, 'Fixture emergency', -noCash.character.bank, 'other');
  const expired = next(noCash);
  assert.equal(expired.lifestyle?.gym?.status, 'suspended');
  assert.equal(expired.transactions.filter(({ label }) => label.includes('membership renewal')).length, 0);
  const empty = act(active, { type: 'gym', change: 'cancel' });
  assert.equal(next(empty).lifestyle?.gym?.status, 'cancelled');
});

test('nutrition labels share quality rules and food choices modify the single living expense', () => {
  const life = adult();
  const vegan = act(life, { type: 'lifestyle-routine', habit: 'nutrition', choice: 'vegan' });
  const balanced = act(life, { type: 'lifestyle-routine', habit: 'nutrition', choice: 'balanced' });
  assert.equal(next(vegan).lifestyle?.nutrition, next(balanced).lifestyle?.nutrition);
  const homemade = act(life, { type: 'lifestyle-routine', habit: 'nutrition', choice: 'home-cooked' });
  const bill = livingBudget(homemade)['food-utilities'];
  assert.ok(bill < livingBudget(life)['food-utilities']);
  const fed = act(homemade, { type: 'lifestyle', activity: 'balanced-meal' });
  assert.equal(fed.character.bank, life.character.bank);
  const aged = next(fed);
  const paid = aged.transactions.filter(({ category, year }) => category === 'food-utilities' && year === aged.year);
  assert.equal(paid.length, 1);
  assert.equal(paid[0]?.amount, -bill);
});

test('sleep habits progress annually and emotional support can be declined without an invented improvement', () => {
  const life = adult();
  let regular = act(life, { type: 'lifestyle-routine', habit: 'sleep', choice: 'consistent' });
  let irregular = act(life, { type: 'lifestyle-routine', habit: 'sleep', choice: 'insufficient' });
  for (let i = 0; i < 3; i++) { regular = next(regular); irregular = next(irregular); }
  assert.ok(regular.lifestyle!.sleep > irregular.lifestyle!.sleep);
  assert.ok(regular.lifestyle!.recovery > irregular.lifestyle!.recovery);
  assert.equal(regular.lifestyle?.history.length, 3);
  assert.deepEqual(restore(regular), regular);
  const parent = life.family[0]!;
  parent.health = 24;
  const refused = act(life, { type: 'lifestyle-together', activity: 'support', person: parent.id });
  assert.equal(refused.notices.at(-1)?.title, 'Maybe Another Time');
  assert.equal(refused.character.attributes.stress, life.character.attributes.stress);
  assert.equal(refused.lifestyle?.current.leisure, 0);
  life.social.relationships[parent.id] = { agreement: 'legacy', conflicts: [], memories: [], milestones: {}, grief: { since: life.year, intensity: 60 } };
  assert.equal(wellbeingLabel(life), 'Grieving');
});

test('legacy saves invent no history and healthy aging is bounded; death skips annual lifestyle and gym fees', () => {
  const old = restore(adult());
  assert.equal(old.lifestyle, undefined);
  assert.equal(next(old).lifestyle?.history.length, 1);
  const senior = adult(72);
  senior.lifestyle = { ...initialLifestyle(senior), strength: 70, mobility: 70, endurance: 70, sleep: 75, nutrition: 75, recovery: 75,
    habits: { physical: { choice: 'regular', since: senior.year - 5, streak: 5, best: 5, interruptions: 0, consistency: 85 } } };
  assert.equal(longTermAgingOffset(senior, -3), 1);
  assert.equal(longTermAgingOffset(senior, -1), 0);
  assert.equal(longTermAgingOffset({ ...senior, illnesses: [{ patient: 'self', illness: 'pneumonia', level: 'severe', started: senior.year }] }, -3), 0);
  let last = adult(114);
  last = act(last, { type: 'gym', change: 'join', provider: 'community' });
  last = act(last, { type: 'gym', change: 'toggle' });
  const ended = next(last);
  assert.ok(ended.character.causeOfDeath);
  assert.deepEqual(ended.lifestyle?.history, []);
  assert.equal(ended.lifestyle?.gym?.status, 'cancelled');
  assert.ok(!ended.transactions.some(({ label }) => label.includes('membership renewal')));
});
