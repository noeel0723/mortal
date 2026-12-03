import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contactHistory } from '../src/contactView.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { recordContactDeath } from '../src/engine/death.ts';
import { advanceFriendships, friendshipExperience, friendshipStage } from '../src/engine/friendships.ts';
import { advanceNpcLives, ageNewPeople, ensureNpc, makeNpc, npcAnnualLimit, npcRandom, npcTiers, remember } from '../src/engine/npcs.ts';
import { openConcern, recordSocialExperience, relationshipMemory, repairRelationship, responseScale, stateFor } from '../src/engine/relationships.ts';
import { findContact } from '../src/engine/school.ts';
import { spendTimeWithAll } from '../src/engine/relationshipTime.ts';
import { advance, maxAge } from '../src/engine/simulation.ts';
import { offerSocialEvent } from '../src/engine/socialEvents.ts';
import { connectSocialPair, countsTowardGraph, groupSocialLinks, socialGraphLimit } from '../src/engine/socialGraph.ts';
import { newWorld } from '../src/engine/world.ts';
import type { Action, Life } from '../src/engine/types.ts';

const warm = { affection: 88, trust: 90, respect: 92, compatibility: 90, familiarity: 91, resentment: 0 };

function tick(life: Life, years = 1) {
  life.year += years;
  life.character.age += years;
  life.usedActions = [];
  for (const person of [...life.family, ...life.social.people]) if (person.alive) person.age = Math.min(person.age + years, maxAge);
  life.world = newWorld(life.seed, life.year, true);
}

function adult() {
  const life = createLife(4);
  tick(life, 30);
  return life;
}

function add(life: Life, suffix: string, friend = false, age = 32) {
  const person = makeNpc(life, `npc-${suffix}`, age, 'Acquaintance');
  person.friend = friend;
  Object.assign(person.bond, warm);
  life.social.people.push(person);
  ensureNpc(life, person);
  return person;
}

const restore = (life: Life) => decodeLife(JSON.stringify(life));
function act(life: Life, action: Action) {
  const next = advance(life, action);
  assert.ok(next.life, next.error);
  return next.life;
}

test('a refused conversation records only an attempt; a neutral exchange leaves the promise open', () => {
  const life = adult();
  const friend = add(life, 'time', true);
  tick(life);
  friend.health = 29;
  stateFor(life, friend.id).promise = { year: life.year, due: life.year + 1, kind: 'time', status: 'pending' };
  const refused = act(life, { type: 'talk', person: friend.id });
  const person = findContact(refused, friend.id)!;
  assert.equal(refused.social.relationships[friend.id]?.contact?.attempt, life.year);
  assert.equal(refused.social.relationships[friend.id]?.contact?.success, undefined);
  assert.equal(refused.social.profiles[friend.id]?.lastInteraction, life.year - 1);
  remember(refused, person, 'They heard some news about the city.');
  assert.equal(refused.social.profiles[friend.id]?.lastInteraction, life.year - 1);
  recordSocialExperience(refused, person, 'conversation', .35, 'We exchanged a few words.');
  const state = refused.social.relationships[friend.id]!;
  assert.equal(state.contact?.success, life.year);
  assert.equal(state.lastMeaningful, undefined);
  assert.equal(state.promise?.status, 'pending');
  recordSocialExperience(refused, person, 'conversation', .85, 'We talked at length about a difficult decision.');
  assert.equal(state.lastMeaningful, life.year);
  assert.equal(state.promise?.status, 'kept');
  assert.deepEqual(restore(refused), refused);
});

test('repeated identical conversations stay playable after saturation and cease granting positive gains', () => {
  let life = adult();
  life.character.attributes.happiness = 50;
  life.character.attributes.stress = 0;
  const friend = add(life, 'repeat', true);
  const call = { type: 'talk', person: friend.id } as const;
  for (let i = 0; i < 16; i++) life = act(life, call);
  const before = { ...findContact(life, friend.id)!.bond };
  const happiness = life.character.attributes.happiness;
  for (let i = 0; i < 58; i++) life = act(life, call);
  assert.equal(life.social.relationships[friend.id]?.contact?.count, 64);
  assert.deepEqual(findContact(life, friend.id)?.bond, before);
  assert.equal(life.character.attributes.happiness, happiness);
  assert.ok(life.social.profiles[friend.id]!.memories.length <= 12);
  assert.deepEqual(restore(life), life);
});

test('redialing a rejected call does not reroll consent', () => {
  const life = adult();
  const friend = add(life, 'no-redial', true);
  while (npcRandom(life, `bond:${friend.id}:phone:0`, life.year).next() <= .98 ||
    npcRandom(life, `bond:${friend.id}:phone:1`, life.year).next() >= .2) life.seed++;
  for (let call = 0; call < 12; call++) assert.equal(responseScale(life, friend, 'phone').accepted, false);
  assert.equal(life.social.relationships[friend.id]?.contact?.success, undefined);
});

test('serious conflict and long-distance friendship have distinct progression and recovery', () => {
  const life = adult();
  const steady = add(life, 'remote', true);
  steady.city = life.character.city === 'Bellmere' ? 'Alder Bay' : 'Bellmere';
  const disputed = add(life, 'fallout', true);
  for (const person of [steady, disputed]) ensureNpc(life, person).friendship = { stage: 'best', experiences: 9, changed: life.year };
  relationshipMemory(life, steady.id, 'support', 15, true, { text: 'We helped each other in a hard year.', source: 'experienced' });
  openConcern(life, disputed.id, 'argument', 75);
  for (let year = 0; year < 6; year++) {
    tick(life);
    advanceFriendships(life);
    if (year === 3) recordSocialExperience(life, steady, 'phone', .85, 'We talked on the phone.');
  }
  assert.equal(friendshipStage(life, steady), 'best');
  assert.equal(friendshipStage(life, disputed), 'estranged');
  const state = stateFor(life, disputed.id);
  repairRelationship(life, disputed, 15, 'apology');
  repairRelationship(life, disputed, 15, 'apology');
  assert.equal(state.conflicts[0]?.severity, 60);
  assert.equal(state.lastMeaningful, undefined);
  tick(life);
  repairRelationship(life, disputed, 22, 'discussion');
  repairRelationship(life, disputed, 22, 'support');
  for (let year = 0; year < 3; year++) {
    tick(life);
    friendshipExperience(life, disputed, .9);
  }
  assert.equal(friendshipStage(life, disputed), 'casual');
  assert.ok(state.milestones.reconciliation);
  assert.deepEqual(restore(life), life);
});

test('tier rotation updates peripheral and archived contacts without raising the detailed cap', () => {
  const life = adult();
  const people = Array.from({ length: 25 }, (_, i) => add(life, `rotation-${i}`, i < 10, i === 24 ? 68 : 28));
  const archived = people.at(-1)!;
  stateFor(life, archived.id).archived = true;
  for (const person of people.slice(0, 10)) ensureNpc(life, person).friendship = { stage: 'best', experiences: 8, changed: life.year };
  assert.equal(npcTiers(life).find(({ person }) => person.id === archived.id)?.tier, 3);
  for (let turn = 0; turn < 8; turn++) {
    tick(life);
    advanceNpcLives(life);
    const contacts = Object.values(life.social.profiles);
    assert.ok(contacts.filter(({ progression }) => progression?.detailed === life.year).length <= npcAnnualLimit);
  }
  assert.ok(people.every(({ id }) => (life.social.profiles[id]?.progression?.updates ?? 0) >= 1));
  assert.equal(life.social.profiles[archived.id]?.status, 'retired');
  const copy = restore(life);
  tick(life);
  tick(copy);
  advanceNpcLives(life);
  advanceNpcLives(copy);
  assert.deepEqual(life, copy);
});

test('an NPC referenced from several contexts ages once and cannot settle autonomous finances twice', () => {
  const life = adult();
  const person = add(life, 'shared-context');
  const old = person.age;
  ageNewPeople(life, 110, new Set([person.id]));
  assert.equal(person.age, old);
  const marks = new Set<string>();
  ageNewPeople(life, 110, marks);
  ageNewPeople(life, 110, marks);
  assert.equal(person.age, old + 1);
  life.social.local = { neighborhoods: {}, memberships: {}, reading: [] };
  advanceNpcLives(life);
  const after = life.social.profiles[person.id]!.savings;
  advanceNpcLives(life);
  assert.equal(life.social.profiles[person.id]?.savings, after);
});

test('inactive graph edges make room, reconnect without duplicate IDs, and become historical on death', () => {
  const life = adult();
  const hub = add(life, 'hub');
  const peers = Array.from({ length: 6 }, (_, i) => add(life, `peer-${i}`));
  for (const peer of peers.slice(0, 4)) connectSocialPair(life, hub, peer, 'at a club');
  tick(life, 3);
  const edges = life.social.graph!;
  for (const edge of edges) edge.state = 'inactive';
  const first = edges[0]!;
  const firstMemory = first.memories[0];
  connectSocialPair(life, hub, peers[4]!, 'at the club again');
  assert.equal(edges.filter(countsTowardGraph).length, 4);
  const archived = edges.find((edge) => edge.state === 'archived')!;
  const archivedContact = peers.find(({ id }) => archived.people.includes(id))!;
  tick(life);
  connectSocialPair(life, hub, archivedContact, 'at a reunion');
  assert.equal(archived.state, 'active');
  assert.equal(edges.length, 5);
  assert.deepEqual(first.memories[0], firstMemory);
  recordContactDeath(life, hub, 'Natural causes', 'community');
  assert.ok(edges.every((edge) => edge.state === 'historical'));
  assert.equal(edges.filter(countsTowardGraph).length, 0);
  assert.deepEqual(restore(life), life);
});

test('group graph connections depend on attending participants and are independent of array order', () => {
  const life = adult();
  const peers = Array.from({ length: 6 }, (_, i) => add(life, `group-${i}`));
  const copy = restore(life);
  groupSocialLinks(life, peers, 'at a gathering');
  groupSocialLinks(copy, copy.social.people.filter(({ id }) => id.startsWith('npc-group-')).reverse(), 'at a gathering');
  assert.deepEqual(life.social.graph, copy.social.graph);
  assert.equal(life.social.graph?.length, 3);
});

test('a full graph admits plausible new encounters without exceeding capacity or deleting established history', () => {
  const life = adult();
  const peers = [...life.social.people, ...Array.from({ length: 36 - life.social.people.length }, (_, i) => add(life, `full-graph-${i}`))];
  for (const [index, person] of peers.entries()) {
    connectSocialPair(life, person, peers[(index + 1) % peers.length]!, 'at a gathering');
    connectSocialPair(life, person, peers[(index + 2) % peers.length]!, 'at a gathering');
  }
  const edges = life.social.graph!;
  assert.equal(edges.length, socialGraphLimit);
  tick(life, 4);
  for (const edge of edges) {
    edge.state = 'inactive';
    edge.significant = true;
  }
  connectSocialPair(life, peers[0]!, peers[8]!, 'at a later gathering');
  assert.equal(edges.length, socialGraphLimit + 1);
  assert.ok(edges.filter(countsTowardGraph).length <= socialGraphLimit);
  assert.equal(edges.filter(({ significant }) => significant).length, socialGraphLimit);
  assert.deepEqual(restore(life), life);
});

test('permanent milestones survive bounded narrative and emotional memory compaction', () => {
  const life = adult();
  const friend = add(life, 'memory', true);
  const witness = add(life, 'witness');
  relationshipMemory(life, friend.id, 'meeting', 8, true, { text: 'We first met in the library.', source: 'experienced' });
  for (let i = 0; i < 25; i++) {
    tick(life);
    remember(life, friend, `Routine conversation ${i}.`);
    relationshipMemory(life, friend.id, 'experience', i % 5, false, { text: `Routine experience ${i}.`, source: 'experienced' });
  }
  relationshipMemory(life, friend.id, 'conflict', -15, true, { text: 'I learned about the disagreement later.', source: 'reported', witness: witness.id });
  const saved = restore(life);
  const history = contactHistory(saved, findContact(saved, friend.id)!);
  assert.ok(history.some(({ text }) => text === 'We first met in the library.'));
  assert.ok(history.some(({ text }) => text.includes(`Told to me by ${witness.name}`)));
  assert.ok(saved.social.relationships[friend.id]!.memories.length <= 20);
  assert.equal(saved.social.profiles[friend.id]?.memories.length, 12);
});

test('a lasting memory can prompt real financial help and never replaces a pending choice', () => {
  const life = adult();
  const friend = add(life, 'offering-help', true);
  const profile = ensureNpc(life, friend);
  profile.savings = 20000;
  profile.traits.empathy = 90;
  profile.friendship = { stage: 'best', experiences: 12, changed: life.year };
  life.finance.arrears.personal = 10000;
  relationshipMemory(life, friend.id, 'support', 12, true, { text: 'I helped them when they were out of work.', source: 'experienced' });
  while (npcRandom(life, `friend-help:${friend.id}`, life.year).next() >= 90 / 220) life.seed++;
  life.pending = 'graduation-plan';
  offerSocialEvent(life);
  assert.equal(life.pending, 'graduation-plan');
  assert.equal(profile.lastHelpOffer, undefined);
  life.pending = null;
  offerSocialEvent(life);
  const reloaded = restore(life);
  assert.equal(reloaded.pending, 'social-friend-aid');
  const accepted = act(reloaded, { type: 'choose', event: 'social-friend-aid', choice: 'accept' });
  assert.equal(accepted.character.bank - life.character.bank, 1200);
  assert.equal(profile.savings - accepted.social.profiles[friend.id]!.savings, 1200);
  assert.equal(accepted.pending, null);
  offerSocialEvent(accepted);
  assert.notEqual(accepted.pending, 'social-friend-aid');
});

test('Spend Time with All respects unavailable, closed, archived, dead and remote contacts', () => {
  const life = adult();
  const away = add(life, 'away', true);
  away.city = life.character.city === 'Alder Bay' ? 'Bellmere' : 'Alder Bay';
  const sick = add(life, 'sick', true);
  sick.health = 30;
  const closed = add(life, 'closed', true);
  ensureNpc(life, closed).casualContact = 'closed';
  const archived = add(life, 'archived', true);
  stateFor(life, archived.id).archived = true;
  const space = add(life, 'needs-space', true);
  stateFor(life, space.id).apartUntil = life.year + 1;
  const dead = add(life, 'dead', true);
  dead.alive = false;
  spendTimeWithAll(life);
  assert.equal(life.social.relationships[away.id]?.contact?.success, life.year);
  assert.equal(life.social.relationships[away.id]?.contact?.count, 1);
  assert.equal(life.social.relationships[sick.id]?.contact?.attempt, life.year);
  assert.equal(life.social.relationships[sick.id]?.contact?.success, undefined);
  for (const person of [closed, archived, space, dead]) assert.equal(life.social.relationships[person.id]?.contact, undefined);
});
