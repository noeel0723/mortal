import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { employers } from '../src/data/employers.ts';
import { adoptionCandidates, advanceAdoption, adoptChild } from '../src/engine/adoption.ts';
import { activeGender, generateAppearance, validAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { pendingDatingProfile, searchDatingPool } from '../src/engine/datingDiscovery.ts';
import { datingPool } from '../src/engine/datingPool.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { libraryGuest } from '../src/engine/library.ts';
import { neighbors } from '../src/engine/localSocial.ts';
import { pendingMeeting, startMeeting } from '../src/engine/meetings.ts';
import { generateNpcAppearanceV2, generateNpcPhysicalTraitsV2, npcCatalogGrooming } from '../src/engine/npcAppearance.ts';
import { inheritPhysicalTraits } from '../src/engine/geneticInheritance.ts';
import { allContacts, makeNpc, syncNpcs } from '../src/engine/npcs.ts';
import { createProgramClass, createSchoolClass } from '../src/engine/school.ts';
import { ensureWorkplace } from '../src/engine/workplace.ts';
import { newWorld } from '../src/engine/world.ts';
import { inspectAvatarAppearance, lifespanAvatarTemplates } from '../src/portraits/avatarCatalogQueries.ts';
import type { Contact } from '../src/engine/types.ts';

const file = (path: string) => existsSync(new URL(`../assets/avatars/${path}`, import.meta.url)) ? path : undefined;
const appearanceFor = (seed: number, person: Contact) => generateNpcAppearanceV2(seed, person.id, person);
const reload = (life: ReturnType<typeof createLife>) => importPortableLife(exportPortableLife(life));

test('fresh family, school, neighborhood, adoption and dating NPCs have an active gender', () => {
  const life = createLife(12);
  const people = [
    ...allContacts(life),
    ...createSchoolClass(life, 'primary'),
    ...neighbors(life).map(({ person }) => person),
    ...adoptionCandidates(life).map(({ person }) => person),
    ...datingPool(life).map(({ person }) => person),
    ...Array.from({ length: 24 }, (_, index) => makeNpc(life, `test-npc-gender-${index}`, 23, 'Acquaintance')),
  ];
  assert.ok(people.every(({ gender }) => gender === 'woman' || gender === 'man'));
  assert.equal(new Set(people.map(({ gender }) => gender)).size, 2);
});

test('V2 produces reproducible, diverse complete defaults at each registered age and preserves physical identity across ages', () => {
  for (const context of lifespanAvatarTemplates) {
    const rows = Array.from({ length: 96 }, (_, seed) => {
      const id = `appearance-fixture-${seed}`;
      const appearance = generateNpcAppearanceV2(seed, id, context);
      assert.deepEqual(appearance, generateNpcAppearanceV2(seed, id, context));
      assert.ok(validAppearance(appearance));
      const look = inspectAvatarAppearance(appearance, context.age, context.gender, file);
      assert.equal(look.resolution.mode, 'png', look.fallbackReasons.join(' '));
      assert.equal(look.resolution.templateId, context.id);
      assert.deepEqual({ ...appearance, hair: undefined, outfit: undefined, background: undefined },
        { ...generateNpcPhysicalTraitsV2(seed, id, context.gender), hair: undefined, outfit: undefined, background: undefined });
      assert.ok(appearance.accessories === undefined && appearance.wear === undefined && appearance.dyed === undefined);
      return appearance;
    });
    assert.equal(new Set(rows.map(({ eyes }) => eyes)).size, 3);
    for (const field of ['skin', 'hairColor', 'eyeColor'] as const) assert.equal(new Set(rows.map((row) => row[field])).size, 6);
    assert.ok(new Set(rows.map(({ hair }) => hair)).size >= (context.stage === 'infant' ? 4 : 6));
    assert.ok(rows.filter(({ hair }) => hair === 'Bald').length < rows.length / 2);
    assert.ok(new Set(rows.map((row) => JSON.stringify(row))).size >= 95);
  }
  for (const age of [0, 3, 12, 18, 45, 65]) {
    const appearance = generateNpcAppearanceV2(54, 'nb-sample', { age, gender: 'nonbinary' });
    assert.deepEqual(appearance, generateAppearance(54, 'nb-sample'));
    assert.equal(inspectAvatarAppearance(appearance, age, 'nonbinary', () => assert.fail('Unexpected PNG fetch')).status, 'procedural');
  }
});

test('parents, siblings, classmates, faculty, coworkers and local contacts use final-age V2 defaults without changing NPC draws', () => {
  const life = createLife(12);
  assert.equal(life.character.genetics?.origin, 'inherited');
  for (const person of allContacts(life)) {
    const inherited = person.role === 'Sibling' ? inheritPhysicalTraits(life.seed, person.id, life.family, person.gender).physical : undefined;
    const expected = generateNpcAppearanceV2(life.seed, person.id, person, inherited);
    if (person.role === 'Grandparent') {
      const { hair, outfit, background } = person.appearance;
      assert.deepEqual({ hair, outfit, background }, { hair: expected.hair, outfit: expected.outfit, background: expected.background });
      assert.equal(person.genetics?.origin, 'founder');
      assert.equal(person.genetics?.traits.skin, person.appearance.skin);
    } else assert.deepEqual(person.appearance, expected);
  }
  const { random } = life;
  const { appearance, genetics, ...person } = makeNpc(life, 'npc-fixture-child', 0, 'Child');
  assert.equal(genetics?.origin, 'founder');
  const legacy = makeNpc(life, person.id, 0, 'Child', undefined, { legacyAppearance: true });
  assert.deepEqual({ ...person, appearance: legacy.appearance }, legacy);
  assert.deepEqual(appearance, appearanceFor(life.seed, legacy));
  assert.deepEqual(legacy.appearance, generateAppearance(life.seed, person.id));

  life.character.age = 12;
  const primary = createSchoolClass(life, 'secondary');
  const old = createSchoolClass(life, 'secondary', true);
  assert.deepEqual(primary.map(({ genetics: profile, ...record }, index) => {
    assert.equal(profile?.origin, 'founder');
    assert.equal(record.gender, activeGender(life.seed, record.id, old[index]!.gender));
    return { ...record, gender: old[index]!.gender, appearance: old[index]!.appearance };
  }), old);
  assert.ok(primary.some(({ age, role }) => role === 'Teacher' && age >= 27));
  const program = createProgramClass(life, {
    id: 'npc-fixture-program', institutionId: '', programId: '', level: 'undergraduate', startedYear: life.year,
    duration: 4, tuition: 0, yearsCompleted: 0, yearsFunded: 0, performance: 0, performanceRecorded: false, attendance: 0, stress: 0,
  });
  ensureWorkplace(life, employers[0]!.id);
  for (const contact of [...primary, ...program, ...life.career.contacts, ...neighbors(life).map(({ person }) => person)]) {
    assert.deepEqual(contact.appearance, appearanceFor(life.seed, contact));
  }
  const worker = life.career.contacts[0]!;
  worker.appearance = { ...worker.appearance, hair: 'Long', eyes: 'Sharp' };
  const saved = JSON.stringify(worker);
  ensureWorkplace(life, employers[0]!.id);
  syncNpcs(life);
  assert.equal(JSON.stringify(worker), saved);
  assert.equal(life.random, random);
});

test('fresh meeting and dating snapshots round-trip while historical introductions retain V1', () => {
  const life = createLife(30);
  life.character.age = 25;
  life.year += 25;
  life.family.forEach((person) => { person.age += 25; });
  life.world = newWorld(life.seed, life.year, true);
  const library = structuredClone(life);
  assert.equal(startMeeting(library, 'library'), null);
  const guest = pendingMeeting(library)!.person;
  assert.deepEqual(guest.appearance, appearanceFor(library.seed, guest));
  assert.deepEqual(pendingMeeting(reload(library))?.person, guest);
  delete library.social.pendingMeetingAppearance;
  delete library.social.pendingMeetingGenetics;
  assert.deepEqual(pendingMeeting(reload(library))?.person.appearance, generateAppearance(library.seed, guest.id));
  assert.deepEqual(libraryGuest(life).appearance, generateAppearance(life.seed, `library-${life.year}`));

  assert.equal(searchDatingPool(life, { type: 'dating-match', source: 'date' }), null);
  const dated = pendingDatingProfile(life)!;
  assert.deepEqual(dated.person.appearance, appearanceFor(life.seed, dated.person));
  assert.deepEqual(pendingDatingProfile(reload(life)), dated);
  delete life.social.datingCycle!.pending!.appearance;
  delete life.social.datingCycle!.pending!.genetics;
  assert.deepEqual(pendingDatingProfile(reload(life))?.person.appearance, generateAppearance(life.seed, dated.person.id));
});

test('adoption preserves a shortlisted face through reload and legacy pending applications use V1', () => {
  const life = createLife(18);
  life.character.age = 24;
  life.year += 24;
  life.family.forEach((person) => { person.age += 24; });
  life.world = newWorld(life.seed, life.year, true);
  life.property.residence = 'rent';
  postTransaction(life, 'Adoption fixture budget', 100_000, 'other');
  const selected = adoptionCandidates(life)[2]!.person;
  assert.deepEqual(selected.appearance, appearanceFor(life.seed, selected));
  assert.equal(adoptChild(life, selected.id), null);
  assert.deepEqual(life.social.adoption?.appearance, selected.appearance);
  const next = reload(life);
  const old = structuredClone(next);
  delete old.social.adoption!.appearance;
  delete old.social.adoption!.genetics;
  for (const fixture of [next, old]) {
    fixture.year++;
    fixture.character.age++;
    advanceAdoption(fixture);
    const child = fixture.social.people.find(({ id }) => id === selected.id)!;
    assert.deepEqual(child.appearance, fixture === next ? selected.appearance : generateAppearance(life.seed, selected.id));
  }
});

test('automatic grooming checks the complete look and preserves purchases, medical frames and unsupported identity', () => {
  const life = createLife(12);
  const person = makeNpc(life, 'test-grooming', 32, 'Acquaintance', undefined, { gender: 'man' });
  const initial = { ...person.appearance, wear: { outfit: 'leather-jacket', neck: 'woven-chain' },
    accessories: { hat: 'None', glasses: 'Prescription Frames' } } as const;
  const next = npcCatalogGrooming(person, initial, { hair: .75, outfit: .75, hat: .25, beard: 'Clean Shaven' });
  assert.equal(inspectAvatarAppearance(next, person.age, person.gender, file).resolution.mode, 'png');
  assert.deepEqual(next.wear, initial.wear);
  assert.equal(next.outfit, initial.outfit);
  assert.equal(next.accessories?.glasses, 'Prescription Frames');
  const blocked = { ...initial, accessories: { hat: 'Knit Beanie', glasses: 'Prescription Frames' } } as const;
  assert.equal(npcCatalogGrooming(person, blocked, { hair: .4, outfit: .7, hat: .25 }), blocked);
  const young = { ...person, age: 15, appearance: appearanceFor(life.seed, { ...person, age: 15 }) };
  const youthStyle = npcCatalogGrooming(young, young.appearance, { hair: .2, outfit: .5, hat: .1 });
  assert.equal(youthStyle.accessories, undefined);
  assert.equal(inspectAvatarAppearance(youthStyle, young.age, young.gender, file).resolution.mode, 'png');
});
