import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { afterpartyInvitation } from '../src/engine/intimacy.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { changeRomance } from '../src/engine/love.ts';
import { afterpartyVisible, nightlifeCompanions, nightlifePrice } from '../src/engine/nightlife.ts';
import { accountForEnergyRecovery, nightlifeEnergyDebt } from '../src/engine/nightlifeFatigue.ts';
import { ensureNpc, makeNpc, npcRandom } from '../src/engine/npcs.ts';
import { barrierFee, protectionEvent } from '../src/engine/reproductiveHealth.ts';
import { relationshipState, stateFor } from '../src/engine/relationships.ts';
import { educationAt } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { cities } from '../src/data/veyra.ts';
import { eventPopup } from '../src/eventView.ts';
import { contextualOutcome } from '../src/engine/socialContext.ts';
import { acquaintanceCatalog, datingCandidates } from '../src/socialView.ts';

function lifeAt(seed: number, age = 26) {
  const life = createLife(seed);
  Object.assign(life.character, { age, gender: 'man', education: educationAt(age), personality: 'steady' });
  Object.assign(life.character.attributes, { health: 80, happiness: 50, stress: 30, discipline: 65, energy: 100 });
  life.year += age;
  life.family.forEach((person) => { person.age += age; });
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Savings', 25000, 'other');
  return life;
}

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function friend(life: Life, id: string) {
  const person = makeNpc(life, id, life.character.age, 'Acquaintance', undefined, { gender: 'woman' });
  Object.assign(person, { friend: true, health: 80 });
  Object.assign(person.bond, { affection: 60, familiarity: 65, trust: 66, compatibility: 62, respect: 61, resentment: 0 });
  life.social.people.push(person);
  Object.assign(ensureNpc(life, person), { preferences: ['man'], localPartner: null, status: 'seeking', datingGoal: 'casual' });
  return person;
}

test('nightlife charges the exact local fee and enforces age, budget, and repeat limits', () => {
  const minor = lifeAt(1, 17);
  for (const outing of ['bar', 'club', 'house-party', 'afterparty'] as const) {
    assert.match(advance(minor, { type: 'nightlife', outing }).error ?? '', /age 18/);
  }
  assert.equal(afterpartyVisible(minor), false);
  assert.ok(advance(minor, { type: 'nightlife', outing: 'hangout' }).life);
  const adult = lifeAt(2);
  assert.ok(nightlifePrice(adult, 'hangout') < nightlifePrice(adult, 'bar'));
  assert.ok(nightlifePrice(adult, 'bar') < nightlifePrice(adult, 'house-party'));
  assert.ok(nightlifePrice(adult, 'house-party') < nightlifePrice(adult, 'club'));
  assert.equal(afterpartyVisible(adult), false);
  const outing = { type: 'nightlife', outing: 'hangout' } as const;
  const spent = act(adult, outing);
  assert.equal(spent.character.bank, adult.character.bank - nightlifePrice(adult, 'hangout'));
  assert.equal(spent.transactions.at(-1)?.category, 'leisure');
  assert.equal(adult.usedActions.length, 0);
  assert.match(advance(act(spent, outing), outing).error ?? '', /twice/);
  adult.character.bank = 0;
  assert.match(advance(adult, outing).error ?? '', /balance/);
});

test('club outcomes can grow the social circle or cause intoxication and penalties', () => {
  const outing = { type: 'nightlife', outing: 'club', flirt: true } as const;
  let social = false;
  let drunk = false;
  let badTurn = false;
  let flirted = false;
  for (let seed = 1; seed <= 40; seed++) {
    const adult = lifeAt(seed);
    const result = act(adult, outing);
    assert.deepEqual(act(adult, outing), result);
    const entry = result.journal[result.notices[0]!.entry]!;
    if (entry.changes.energy) {
      drunk = true;
      assert.ok(result.character.attributes.energy < adult.character.attributes.energy);
      assert.ok(result.character.attributes.health < adult.character.attributes.health);
      assert.equal(afterpartyVisible(result), false);
      assert.ok(eventPopup(result)?.playerChanges?.some(({ label }) => label === 'Energy'));
    }
    if (entry.changes.stress && entry.changes.stress > 0) badTurn = true;
    flirted ||= result.notices.some(({ title }) => title === 'Flirt');
    const contact = result.social.people.find(({ id }) => id.startsWith('npc-nightlife-'));
    if (contact) {
      social = true;
      assert.ok(contact.age >= 18);
      assert.equal(contact.city, adult.character.city);
      assert.match(result.social.profiles[contact.id]!.firstMeeting?.source ?? '', /nightlife/);
      const reloaded = decodeLife(JSON.stringify(result));
      assert.equal(contact.friend, false);
      assert.equal(acquaintanceCatalog(reloaded).find(({ source }) => source === 'nightlife')?.people.filter(({ id }) => id === contact.id).length, 1);
      assert.ok(datingCandidates(reloaded).some(({ id }) => id === contact.id));
      assert.ok(result.character.attributes.charisma > adult.character.attributes.charisma);
    }
  }
  assert.ok(social && drunk && badTurn && flirted);
});

test('a hangout builds an existing bond and refuses a remote contact', () => {
  const adult = lifeAt(13);
  const person = friend(adult, 'npc-hangout-friend');
  const distant = friend(adult, 'npc-hangout-distant');
  distant.city = cities.find((city) => city !== adult.character.city)!;
  assert.deepEqual(nightlifeCompanions(adult, 'hangout').map(({ id }) => id), [person.id]);
  assert.match(advance(adult, { type: 'nightlife', outing: 'hangout', person: distant.id }).error ?? '', /available/);

  const output = act(adult, { type: 'nightlife', outing: 'hangout', person: person.id });
  assert.ok(output.social.people.find(({ id }) => id === person.id)!.bond.trust > person.bond.trust);
  assert.equal(relationshipState(output, person.id)?.contact?.success, adult.year);
  assert.equal(output.notices.at(-1)?.relationships?.[0]?.person, person.id);
  assert.equal(output.character.attributes.health, adult.character.attributes.health);
  assert.deepEqual(decodeLife(JSON.stringify(output)), output);
});

test('unpleasant hangouts record negative effects while awkward meetings stay neutral', () => {
  let negative = false;
  let awkward = false;
  for (let seed = 1; seed <= 28; seed++) {
    const life = lifeAt(seed);
    const person = friend(life, 'npc-tense-hangout');
    Object.assign(person.bond, { affection: 32, familiarity: 34, trust: 35, respect: 32, resentment: 39, compatibility: 34 });
    life.character.attributes.stress = 65;
    const outcome = contextualOutcome(life, person, { key: 'nightlife:hangout', location: 'local' });
    if (outcome.weight >= 0) continue;
    const output = act(life, { type: 'nightlife', outing: 'hangout', person: person.id });
    const result = output.notices.at(-1)!;
    const bond = output.social.people.find(({ id }) => id === person.id)!.bond;
    const text = output.journal[result.entry]!.text;
    const memory = output.social.profiles[person.id]!.memories.at(-1);
    assert.ok(memory && text.includes(memory.text));
    assert.equal(eventPopup(output)?.text, text);
    assert.equal(output.character.bank, life.character.bank - nightlifePrice(life, 'hangout'));
    const changes = result.relationships?.[0]?.bond;
    if (outcome.weight <= -.35) {
      negative = true;
      assert.ok(bond.trust < person.bond.trust && bond.resentment > person.bond.resentment);
      assert.deepEqual(changes?.trust, { before: person.bond.trust, after: bond.trust });
      assert.ok(eventPopup(output)?.relationships?.[0]?.bond.some(({ label }) => label === 'Trust'));
    } else {
      awkward = true;
      assert.deepEqual(bond, person.bond);
      assert.deepEqual(changes, {});
    }
  }
  assert.ok(negative && awkward);
});

test('hangouts respect the shared diminishing returns for repeated contact', () => {
  const life = lifeAt(13);
  const person = friend(life, 'npc-hangout-friend');
  const outing = { type: 'nightlife', outing: 'hangout', person: person.id } as const;
  const first = act(life, outing).social.people.find(({ id }) => id === person.id)!.bond;
  assert.ok(first.affection > person.bond.affection);
  stateFor(life, person.id).contact = { year: life.year, count: 6, activities: { 'nightlife:hangout': 3 } };
  const repeated = act(life, outing).social.people.find(({ id }) => id === person.id)!.bond;
  assert.ok(repeated.affection >= person.bond.affection && repeated.affection < first.affection);
});

test('Nightlife fatigue restores only actual losses, including after partial recovery and reload', () => {
  const club = { type: 'nightlife', outing: 'club' } as const;
  const twoTrips = Array.from({ length: 30 }, (_, i) => lifeAt(i + 1)).map((life) => {
    life.character.attributes.energy = 64;
    const first = act(life, club);
    return { first, second: act(first, club) };
  }).find(({ first, second }) => nightlifeEnergyDebt(first) > 0 && nightlifeEnergyDebt(second) > nightlifeEnergyDebt(first));
  assert.ok(twoTrips);
  const { second } = twoTrips;
  assert.equal(nightlifeEnergyDebt(second), 64 - second.character.attributes.energy);
  assert.equal(act(decodeLife(JSON.stringify(second)), { type: 'age' }).character.attributes.energy, 64);

  const partial = structuredClone(second);
  partial.character.attributes.energy += 5;
  accountForEnergyRecovery(second, partial);
  assert.equal(nightlifeEnergyDebt(partial), 64 - partial.character.attributes.energy);
  partial.character.attributes.energy -= 7; // An unrelated penalty remains after Nightlife recovery.
  partial.character.attributes.stress = 0;
  const rested = act(decodeLife(JSON.stringify(partial)), { type: 'activity', activity: 'rest' });
  assert.equal(rested.character.attributes.energy, 57);
  assert.equal(nightlifeEnergyDebt(rested), 0);
  assert.ok(rested.journal.at(-1)?.changes.energy);
  assert.equal(act(rested, { type: 'age' }).character.attributes.energy, 57);
});

test('legacy fatigue uses the Journal loss and cannot recover more than available headroom', () => {
  const life = lifeAt(2);
  life.character.attributes.energy = 46;
  life.usedActions.push('nightlife:fatigue');
  life.journal.push(
    { age: life.character.age - 1, category: 'community', text: 'I stopped by a local bar.', changes: { energy: -20 } },
    { age: life.character.age, category: 'life', text: 'I was tired from a long shift.', changes: { energy: -25 } },
    { age: life.character.age, category: 'community', text: 'I stopped by a local bar. I had too much to drink.', changes: { energy: -10 } },
    { age: life.character.age, category: 'life', text: 'I had a break.', changes: { energy: 4 } },
  );
  const loaded = decodeLife(JSON.stringify(life));
  assert.equal(nightlifeEnergyDebt(loaded), 6);
  assert.equal(act(loaded, { type: 'age' }).character.attributes.energy, 52);
  const recovered = structuredClone(loaded);
  recovered.character.attributes.energy += 2;
  recovered.journal.push({ age: life.character.age, category: 'life', text: 'I put work aside and took a break.', changes: { energy: 2 } });
  accountForEnergyRecovery(loaded, recovered);
  assert.equal(nightlifeEnergyDebt(recovered), 4);
  loaded.character.attributes.energy = 97;
  assert.equal(act(loaded, { type: 'age' }).character.attributes.energy, 100);
  loaded.journal.pop();
  loaded.journal.pop();
  assert.equal(act(loaded, { type: 'age' }).character.attributes.energy, 97);
});

test('a house party can strengthen a friendship or turn tense with the same host', () => {
  let bonded = false;
  let drama = false;
  for (let seed = 1; seed <= 24; seed++) {
    const adult = lifeAt(seed);
    const host = friend(adult, 'npc-party-host');
    const output = act(adult, { type: 'nightlife', outing: 'house-party', person: host.id });
    const party = output.social.people.find(({ id }) => id === host.id)!;
    assert.equal(output.notices.at(-1)?.title, 'House Party');
    assert.ok(output.journal.at(-1)?.text.includes(host.name));
    assert.equal(output.character.bank, adult.character.bank - nightlifePrice(adult, 'house-party'));
    assert.equal(output.character.attributes.energy, adult.character.attributes.energy);
    bonded ||= party.bond.affection > host.bond.affection;
    drama ||= party.bond.resentment > host.bond.resentment;
  }
  assert.ok(bonded && drama);
});

test('an afterparty raises the chance of a willing invitation and keeps the protection step across reloads', () => {
  const id = 'npc-afterparty-partner';
  let adult: Life | undefined;
  for (let seed = 1; seed <= 90; seed++) {
    const candidate = lifeAt(seed);
    const person = friend(candidate, id);
    const { trust, affection, compatibility } = person.bond;
    const chance = 13 + 28 + trust * .35 + affection * .2 + compatibility * .12 + candidate.social.profiles[id]!.traits.riskTolerance * .12;
    const roll = npcRandom(candidate, `intimacy:${id}:private`, candidate.year).next() * 100;
    const protectionRoll = npcRandom(candidate, `protection-consent:${id}:barrier:social-make-love`, candidate.year).next();
    if (roll < Math.min(chance, 96) || roll >= Math.min(chance + 20, 96) || protectionRoll < .02) continue;
    changeRomance(candidate, id, 'dating', 'We started dating.');
    const result = act(candidate, { type: 'nightlife', outing: 'bar' });
    if (afterpartyVisible(result)) { adult = result; break; }
  }
  assert.ok(adult, 'Fixture includes a sober outing and a roll within the afterparty bonus');
  const event = 'social-make-love';
  const confirm = { type: 'choose', event, choice: 'accept' } as const;
  const protection = { type: 'choose', event: protectionEvent, choice: 'barrier' } as const;
  const regular = act(act(act(adult, { type: 'intimacy', encounter: 'make-love', person: id }), confirm), protection);
  assert.equal(regular.notices.at(-1)?.title, 'Invitation Declined');
  const afterparty = act(adult, { type: 'nightlife', outing: 'afterparty', person: id });
  assert.equal(afterparty.pending, event);
  assert.equal(eventPopup(afterparty)?.text, afterparty.journal.at(-1)?.text);
  assert.equal(afterparty.character.bank, adult.character.bank - nightlifePrice(adult, 'afterparty'));
  assert.equal(afterpartyVisible(afterparty), false);
  assert.match(advance(afterparty, { type: 'nightlife', outing: 'afterparty', person: id }).error ?? '', /pending/);
  const pending = decodeLife(JSON.stringify(act(afterparty, confirm)));
  assert.equal(pending.pending, protectionEvent);
  assert.ok(pending.usedActions.includes(afterpartyInvitation));
  const completed = act(pending, protection);
  const encounter = completed.notices.findLast(({ title }) => title === 'A Private Evening');
  assert.ok(encounter);
  assert.match(completed.journal[encounter.entry]!.text, /We agreed to use protection/);
  assert.ok(completed.social.profiles[id]!.memories.some(({ text }) => text === completed.journal[encounter.entry]!.text));
  assert.equal(completed.character.bank, pending.character.bank - barrierFee(pending));
  assert.ok(!completed.usedActions.includes(afterpartyInvitation));
  const canceled = act(pending, { ...protection, choice: 'pass' });
  assert.ok(!canceled.usedActions.includes(afterpartyInvitation));
  assert.equal(canceled.character.bank, pending.character.bank);
  assert.deepEqual(canceled.social.pregnancies, pending.social.pregnancies);
});

test('Afterparty stays available through acknowledgement and reload, then expires on another activity or Age Up', () => {
  const life = Array.from({ length: 16 }, (_, i) => lifeAt(i + 1))
    .map((candidate) => act(candidate, { type: 'nightlife', outing: 'bar' })).find(afterpartyVisible);
  assert.ok(life);
  const dismissed = act(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry });
  assert.ok(afterpartyVisible(decodeLife(JSON.stringify(dismissed))));
  assert.ok(advance(dismissed, { type: 'nightlife', outing: 'afterparty', person: 'unavailable' }).error);
  assert.ok(afterpartyVisible(dismissed));
  for (const action of [{ type: 'activity', activity: 'rest' }, { type: 'age' }] as const) {
    const expired = act(dismissed, action);
    assert.equal(afterpartyVisible(expired), false);
    assert.ok(advance(expired, { type: 'nightlife', outing: 'afterparty' }).error);
  }
  const old = structuredClone(life);
  old.usedActions = ['nightlife:outing:bar', 'nightlife:afterparty-ready'];
  assert.equal(afterpartyVisible(decodeLife(JSON.stringify(old))), false);
});
