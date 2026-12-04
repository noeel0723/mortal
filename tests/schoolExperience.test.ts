import assert from 'node:assert/strict';
import { test } from 'node:test';
import { schoolCampuses } from '../src/data/academics.ts';
import { eventById } from '../src/data/events.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { friendshipExperience } from '../src/engine/friendships.ts';
import { recordFirstMeeting } from '../src/engine/introductions.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { relationshipGroups } from '../src/engine/relationshipDirectory.ts';
import { createProgramClass, currentClass, isPeer } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { ensureWorkplace } from '../src/engine/workplace.ts';
import { acquaintanceCatalog } from '../src/socialView.ts';

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function schoolAge(age: number) {
  let life = createLife(6);
  while (life.character.age < age || life.pending) {
    const event = life.pending;
    life = event ? act(life, { type: 'choose', event, choice: eventById.get(event)!.choices![0]!.id }) : act(life, { type: 'age' });
  }
  life.notices = [];
  return life;
}

test('passive school and work contacts start as acquaintances with one origin each', () => {
  const life = schoolAge(6);
  ensureWorkplace(life, 'harbour-hall');
  const college = createProgramClass(life, { ...life.academic.enrollment!, id: 'education-fixture', level: 'undergraduate' });
  life.schoolContacts.push(...college);
  for (const [id, source] of [['neighbor-test', 'In my neighborhood'], ['hobby-test', 'At a hobby group'], ['stranger-test', 'At the station']]) {
    const person = makeNpc(life, id!, 7, 'Acquaintance');
    life.social.people.push(person);
    recordFirstMeeting(life, person, source!);
  }
  const groups = acquaintanceCatalog(life, '', 'name');
  assert.deepEqual(groups.map(({ source }) => source), ['school', 'university', 'work', 'neighborhood', 'community', 'other']);
  assert.deepEqual(groups.find(({ source }) => source === 'work')!.people.map(({ id }) => id).sort(), life.career.contacts.map(({ id }) => id).sort());
  assert.ok(currentClass(life).every((peer) => !peer.friend && groups[0]!.people.includes(peer)));
  assert.equal(new Set(groups.flatMap(({ people }) => people.map(({ id }) => id))).size, groups.flatMap(({ people }) => people).length);
  const selected = currentClass(life).find(isPeer)!;
  assert.ok(acquaintanceCatalog(life, selected.name).every(({ people }) => people.every(({ name }) => name === selected.name)));
  assert.deepEqual(acquaintanceCatalog(life, 'no such name'), []);
});

test('a friendship earned through positive contact keeps its original identity and source', () => {
  const life = schoolAge(6);
  const person = currentClass(life).find(isPeer)!;
  const profile = ensureNpc(life, person);
  const met = structuredClone(profile.firstMeeting);
  Object.assign(person.bond, { affection: 88, trust: 87, respect: 78, familiarity: 60, compatibility: 87, resentment: 0 });
  friendshipExperience(life, person, .95);
  friendshipExperience(life, person, .95);
  assert.equal(person.friend, false);
  life.year++;
  friendshipExperience(life, person, .85);
  assert.equal(person.friend, true);
  assert.equal(acquaintanceCatalog(life).some(({ people }) => people.includes(person)), false);
  assert.ok(relationshipGroups(life).friends.includes(person));
  assert.deepEqual(profile.firstMeeting, met);
  assert.match(life.journal.at(-1)!.text, /became friends/);
});

test('one school club persists across reload, introduces an acquaintance, and settles a year of participation', () => {
  let life = schoolAge(6);
  assert.match(advance(life, { type: 'school-club', action: 'join', club: 'council' }).error ?? '', /not offered/);
  life = act(life, { type: 'school-club', action: 'join', club: 'art' });
  assert.equal(life.academic.enrollment?.extracurricular, 'art');
  assert.match(life.journal.at(-1)!.text, /joined Art Club/);
  assert.match(advance(life, { type: 'school-club', action: 'join', club: 'music' }).error ?? '', /current activity/);
  const peer = life.social.people.find(({ id }) => id.startsWith('npc-school-club-'))!;
  const group = acquaintanceCatalog(life).find(({ source }) => source === 'community')?.groups.find(({ people }) => people.includes(peer));
  assert.ok(!peer.friend && group?.title === `Art Club — ${life.character.city} Public Schools`);
  life = decodeLife(JSON.stringify(life));
  life.character.attributes.happiness = 50;
  life = act(life, { type: 'age' });
  const clubYear = life.journal.find(({ age, text }) => age === 7 && text.includes('Art Club'));
  assert.equal(clubYear?.changes.happiness, 2);
  life = act(life, { type: 'school-club', action: 'leave', club: 'art' });
  life = act(life, { type: 'school-club', action: 'join', club: 'art' });
  assert.equal(life.social.people.filter(({ id }) => id === peer.id).length, 1);
});

test('sports tryouts give a deterministic result and cannot be retried in the same year', () => {
  const life = schoolAge(12);
  Object.assign(life.character.attributes, { health: 20, discipline: 20 });
  const action = { type: 'school-club', action: 'join', club: 'basketball' } as const;
  const declined = act(life, action);
  assert.deepEqual(act(life, action), declined);
  assert.match(declined.journal.at(-1)!.text, /didn’t make the team/);
  assert.match(advance(declined, action).error ?? '', /next school year/);
  Object.assign(life.character.attributes, { health: 100, discipline: 100 });
  assert.equal(act(life, action).academic.enrollment?.extracurricular, 'basketball');
});

test('school transfer preserves grades and old contacts, closes club membership, and survives save reload', () => {
  const original = act(schoolAge(6), { type: 'school-club', action: 'join', club: 'art' });
  const grade = original.academic.enrollment!.performance;
  const [publicSchool, campus] = schoolCampuses(original.character.city);
  const oldContacts = currentClass(original);
  const changed = decodeLife(JSON.stringify(act(original, { type: 'change-school', institutionId: campus!.id })));
  assert.equal(changed.academic.enrollment!.performance, grade);
  assert.equal(changed.academic.enrollment!.extracurricular, undefined);
  assert.equal(currentClass(changed).length, 7);
  assert.ok(currentClass(changed).every((person) => !person.friend && !oldContacts.some(({ id }) => id === person.id)));
  assert.deepEqual(changed.schoolContacts.slice(0, oldContacts.length), oldContacts);
  const schoolGroups = (life: Life) => acquaintanceCatalog(life).find(({ source }) => source === 'school')!.groups;
  const originalGroup = schoolGroups(original)[0]!;
  const previousGroup = schoolGroups(changed).find(({ id }) => id === originalGroup.id);
  assert.equal(previousGroup?.title, originalGroup.title);
  assert.match(previousGroup?.detail ?? '', /^Former/);
  assert.deepEqual(previousGroup?.people.map(({ id }) => id).sort(), oldContacts.map(({ id }) => id).sort());
  assert.ok(schoolGroups(changed).some(({ title, detail }) => title.includes(campus!.name) && detail?.startsWith('Current')));
  assert.match(advance(changed, { type: 'change-school', institutionId: publicSchool!.id }).error ?? '', /next school year/);
  const returned = act(act(changed, { type: 'age' }), { type: 'change-school', institutionId: publicSchool!.id });
  assert.deepEqual(currentClass(returned).map(({ id }) => id), oldContacts.map(({ id }) => id));
  assert.match(schoolGroups(returned).find(({ id }) => id === originalGroup.id)?.detail ?? '', /^Current/);
  assert.equal(returned.schoolContacts.length, 14);
});
