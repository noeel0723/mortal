import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contactProfileRows } from '../src/contactView.ts';
import { backgrounds } from '../src/data/veyra.ts';
import { eventById } from '../src/data/events.ts';
import { decodeLife } from '../src/database/codec.ts';
import { vacancies } from '../src/engine/career.ts';
import { createLife } from '../src/engine/create.ts';
import { hasMetPlayer } from '../src/engine/introductions.ts';
import { familyRelation } from '../src/engine/kinship.ts';
import { neighbors } from '../src/engine/localSocial.ts';
import { pendingMeeting } from '../src/engine/meetings.ts';
import { activeNpcUnion } from '../src/engine/npcUnions.ts';
import { allContacts } from '../src/engine/npcs.ts';
import { relationshipGroups } from '../src/engine/relationshipDirectory.ts';
import { currentClass, findContact } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life, ProfileInput } from '../src/engine/types.ts';

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function resolve(life: Life) {
  while (life.pending) {
    const choices = eventById.get(life.pending)!.choices!;
    life = act(life, { type: 'choose', event: life.pending, choice: (choices.find(({ id }) => id === 'pass') ?? choices[0]!).id });
  }
  return life;
}

function ageTo(life: Life, age: number) {
  while (life.character.age < age) life = act(resolve(life), { type: 'age' });
  return resolve(life);
}

const restore = (life: Life) => decodeLife(JSON.stringify(life));
const custom: ProfileInput = { firstName: 'Robin', lastName: 'Vale', gender: 'woman', birthYear: 2000,
  city: 'Bellmere', country: 'Veyra', background: 'working-class', talent: null };

test('birth records the actual two-parent, single-parent, and extended family roster', () => {
  const samples = new Map<string, Life>();
  let extended: Life | undefined;
  for (let seed = 1; seed < 400 && (samples.size < 3 || !extended); seed++) {
    const life = createLife(seed);
    samples.set(life.family.length === 2 ? 'Both' : life.family[0]!.role, life);
    if (life.social.people.some(({ role }) => role === 'Sibling') && life.social.people.some(({ role }) => role === 'Grandparent')) extended ??= life;
  }
  assert.equal(samples.size, 3);
  for (const [role, life] of samples) {
    const text = life.journal.map(({ text }) => text).join(' ');
    assert.equal(life.journal[0]?.text, `I was born in ${life.character.city}, Veyra.`);
    assert.ok(life.family.every(({ name }) => text.includes(name)));
    assert.ok(life.journal.every(({ age }) => age === 0));
    assert.doesNotMatch(text, /death|abandon|divorc|adopt/i);
    if (role === 'Both') assert.match(text, /My parents are /);
    else assert.match(text, role === 'Father' ? /My father, .* is raising me on his own/ : /My mother, .* is raising me on her own/);
  }
  assert.ok(extended);
  assert.ok(extended.journal.some(({ text }) => /older sibling/.test(text) && /grandparent/.test(text)));
  assert.ok(allContacts(extended).every((person) =>
    extended.journal.some(({ text }) => text.includes(person.name)) && extended.social.profiles[person.id]?.firstMeeting?.year === extended.year));
});

test('new Custom and Random lives start from zero while family resources and existing player money persist', () => {
  const randomBackgrounds = new Set();
  const parentSavings: number[] = [];
  const checkNewborn = (life: Life) => {
    assert.equal(life.character.age, 0);
    assert.equal(life.character.bank, 0);
    assert.equal(life.wealth.savings, 0);
    assert.deepEqual(life.transactions, []);
    assert.deepEqual(life.wealth.portfolio, {});
    assert.ok(life.family.every(({ id }) => life.social.profiles[id]!.savings > 0 && life.social.profiles[id]!.income > 0));
  };
  for (let seed = 1; seed < 200 && randomBackgrounds.size < backgrounds.length; seed++) {
    const life = createLife(seed);
    checkNewborn(life);
    randomBackgrounds.add(life.character.background);
  }
  assert.deepEqual(randomBackgrounds, new Set(backgrounds));
  for (const background of backgrounds) {
    const life = createLife(4, { ...custom, background });
    checkNewborn(life);
    parentSavings.push(life.social.profiles[life.family[0]!.id]!.savings);
  }
  assert.ok(parentSavings.every((amount, index) => !index || amount > parentSavings[index - 1]!));
  const legacy = createLife(4, { ...custom, background: 'affluent' });
  legacy.character.bank = 25000;
  legacy.transactions = [{ year: legacy.year, label: 'Birth savings', amount: 25000 }];
  legacy.journal = legacy.journal.slice(0, 1);
  for (const profile of Object.values(legacy.social.profiles)) delete profile.firstMeeting;
  assert.deepEqual(restore(legacy), legacy);
  const child = ageTo(createLife(4), 3);
  const parent = child.family.find(({ alive }) => alive)!;
  const supported = act(child, { type: 'interact', activity: 'family-time', person: parent.id });
  assert.equal(supported.character.bank, child.character.bank);
  assert.ok(supported.journal.at(-1)?.text.includes(parent.name));
});

test('a real birthday keeps an NPC union private until a family visit introduces the same partner', () => {
  const ageThree = ageTo(createLife(29), 3);
  assert.deepEqual(ageThree.family.map(({ role }) => role), ['Father']);
  const father = ageThree.family[0]!;
  const union = activeNpcUnion(ageThree, father.id);
  assert.ok(union);
  const id = union.people.find((other) => other !== father.id)!;
  const partner = findContact(ageThree, id)!;
  assert.ok(partner);
  assert.equal(hasMetPlayer(ageThree, id), false);
  assert.ok(!Object.values(relationshipGroups(ageThree)).flat().some((person) => person.id === id));
  assert.ok(!ageThree.journal.some(({ text }) => text.includes(partner.name)));
  assert.match(advance(ageThree, { type: 'talk', person: id }).error ?? '', /haven’t met/);

  const priorSave = restore(ageThree);
  delete priorSave.social.profiles[id]!.unmet;
  const legacy = restore(priorSave);
  assert.ok(relationshipGroups(legacy).acquaintances.some((person) => person.id === id));
  assert.ok(!contactProfileRows(legacy, partner).some(({ label }) => label === 'First met'));
  assert.deepEqual(legacy.journal, ageThree.journal);

  const ageFour = ageTo(restore(ageThree), 4);
  assert.deepEqual(findContact(ageFour, id)?.genetics, partner.genetics);
  assert.deepEqual(findContact(ageFour, id)?.appearance, partner.appearance);
  assert.equal(hasMetPlayer(ageFour, id), true);
  assert.ok(relationshipGroups(ageFour).acquaintances.some((person) => person.id === id));
  assert.equal(familyRelation(ageFour, id), undefined);
  assert.deepEqual(ageFour.social.profiles[id]?.firstMeeting, { year: ageFour.year, source: 'Through my father' });
  const story = ageFour.journal.find(({ text }) => text.includes(`introduced me to ${partner.name}`));
  assert.equal(story?.age, 4);
  const after = ageTo(restore(restore(ageFour)), 5);
  assert.equal(after.journal.filter(({ text }) => text === story?.text).length, 1);
  assert.equal(after.social.people.filter((person) => person.id === id).length, 1);
  assert.deepEqual(after.social.profiles[id]?.firstMeeting, ageFour.social.profiles[id]?.firstMeeting);
  const married = ageTo(after, 13);
  assert.equal(familyRelation(married, id), 'step-parent');
  assert.ok(relationshipGroups(married).parents.some((person) => person.id === id));
  assert.deepEqual(married.social.profiles[id]?.firstMeeting, ageFour.social.profiles[id]?.firstMeeting);
});

test('initial school and workplace contact lists have a single contextual and persistent first meeting', () => {
  const school = ageTo(createLife(4), 6);
  const roster = currentClass(school);
  assert.equal(roster.length, 7);
  const schoolStory = school.journal.filter(({ text }) => text.startsWith('At primary school, I met'));
  assert.equal(schoolStory.length, 1);
  assert.ok(roster.every(({ name, id }) => schoolStory[0]!.text.includes(name) &&
    school.social.profiles[id]?.firstMeeting?.source === 'At primary school'));
  const adult = ageTo(school, 18);
  Object.assign(adult.character.attributes, { smarts: 95, discipline: 95, charisma: 95, health: 95 });
  const vacancy = vacancies(adult).find(({ job }) => job.id === 'cashier')!;
  const hired = act(act(adult, { type: 'apply-job', vacancy: vacancy.id }), { type: 'accept-job', vacancy: vacancy.id });
  const team = hired.career.contacts;
  assert.equal(team.length, 5);
  const workplaceStory = hired.journal.filter(({ text }) => text.startsWith('I met my team at'));
  assert.equal(workplaceStory.length, 1);
  assert.ok(team.every(({ name, id }) => workplaceStory[0]!.text.includes(name) &&
    restore(hired).social.profiles[id]?.firstMeeting?.year === hired.year));
});

test('declining a community candidate keeps them out of Relationships and reconnecting keeps the original provenance', () => {
  const child = ageTo(createLife(4), 3);
  assert.match(advance(child, { type: 'meet', source: 'hobbies' }).error ?? '', /age 8/);
  const older = ageTo(child, 8);
  const encounter = act(older, { type: 'meet', source: 'hobbies' });
  const visitor = pendingMeeting(encounter)!.person;
  assert.equal(findContact(encounter, visitor.id), undefined);
  const pass = act(restore(encounter), { type: 'choose', event: 'social-meeting', choice: 'pass' });
  assert.equal(findContact(pass, visitor.id), undefined);
  assert.ok(!pass.social.profiles[visitor.id]);
  const met = act(restore(encounter), { type: 'choose', event: 'social-meeting', choice: 'accept' });
  const meeting = met.social.profiles[visitor.id]?.firstMeeting;
  assert.equal(meeting?.year, met.year);
  assert.equal(meeting?.source, 'At a hobby group');
  assert.equal(meeting?.place?.kind, 'community');

  const neighbor = neighbors(met).find(({ known }) => !known)!.person;
  const greet = { type: 'neighborhood', activity: 'introduce', person: neighbor.id } as const;
  const first = act(met, greet);
  assert.deepEqual(first.social.profiles[neighbor.id]?.firstMeeting, { year: met.year, source: 'In my neighborhood' });
  const again = act(restore(first), greet);
  assert.equal(again.journal.filter(({ text }) => text.includes(`introduced myself to ${neighbor.name}`)).length, 1);
  assert.match(again.journal.at(-1)!.text, /stopped to say hello/);
  assert.deepEqual(again.social.profiles[neighbor.id]?.firstMeeting, first.social.profiles[neighbor.id]?.firstMeeting);
});
