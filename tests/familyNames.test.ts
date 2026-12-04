import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeGenders } from '../src/data/veyra.ts';
import { decodeLife } from '../src/database/codec.ts';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { contactProfileRows, contactRole } from '../src/contactView.ts';
import { createLife } from '../src/engine/create.ts';
import { advanceAdoption, adoptChild, adoptionCandidates } from '../src/engine/adoption.ts';
import { advanceFamilyNetwork, meetInLaws } from '../src/engine/familyNetwork.ts';
import { ageFamilyOpportunities, deliverPregnancies } from '../src/engine/familyLife.ts';
import { lastNameOf, respondToSurname, setSurname } from '../src/engine/familyNames.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { familyRelation } from '../src/engine/kinship.ts';
import { finishNpcUnion, startNpcUnion } from '../src/engine/npcUnions.ts';
import { allContacts, ensureNpc, makeNpc, npcRandom } from '../src/engine/npcs.ts';
import { findContact } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Life, ProfileInput } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';

const custom: ProfileInput = { firstName: 'Jean Luc', lastName: 'de la Cruz-O’Neill', city: 'Alder Bay', country: 'Veyra',
  birthYear: 2026, gender: 'man', talent: null, background: 'working-class' };
const reload = (life: Life) => decodeLife(JSON.stringify(life));

function moveYears(life: Life, years: number) {
  life.character.age += years;
  life.year += years;
  for (const person of allContacts(life)) if (person.alive) person.age += years;
  life.world = newWorld(life.seed, life.year, true);
}

function fourGrandparents() {
  const samples = Array.from({ length: 70 }, (_, i) => createLife(i + 1, custom));
  const result = samples.find(({ family, social }) => family.length === 2 && family.every(({ id }) => social.parents[id]?.length === 2));
  assert.ok(result);
  return result;
}

test('1,000 initial families keep deterministic branch names and have no duplicate full names', (t) => {
  const counts = { random: 0, custom: 0, twoParents: 0, motherOnly: 0, fatherOnly: 0, fourGrandparents: 0,
    missingGrandparents: 0, noGrandparents: 0, grandparentNames: 0, olderSiblings: 0, duplicates: 0 };
  for (let index = 0; index < 1000; index++) {
    const seed = Math.imul(index + 1, 0x9e3779b9) >>> 0;
    const profile = index % 2 ? custom : undefined;
    const life = createLife(seed, profile, activeGenders);
    assert.deepEqual(life, createLife(seed, profile, activeGenders));
    counts[profile ? 'custom' : 'random']++;
    const { character, family, social } = life;
    assert.equal(character.birthSurname, profile?.lastName ?? character.lastName);
    if (profile) assert.equal(character.firstName, profile.firstName);
    const mother = family.find(({ role }) => role === 'Mother');
    const father = family.find(({ role }) => role === 'Father');
    assert.deepEqual(social.parents.self, family.map(({ id }) => id));
    counts[father && mother ? 'twoParents' : mother ? 'motherOnly' : 'fatherOnly']++;
    if (father) assert.equal(father.birthSurname, character.lastName);
    if (mother) {
      assert.equal(mother.lastName, character.lastName);
      if (father) assert.notEqual(mother.birthSurname, father.birthSurname);
      else assert.equal(mother.birthSurname, character.lastName);
    }
    const elders = social.people.filter(({ role }) => role === 'Grandparent');
    if (elders.length === 4) counts.fourGrandparents++;
    else counts.missingGrandparents++;
    if (elders.length === 0) counts.noGrandparents++;
    counts.grandparentNames += elders.length;
    assert.equal(new Set(elders.map(({ lastName }) => lastName)).size, elders.length);
    for (const elder of elders) {
      const parent = family.find(({ id }) => social.parents[id]?.includes(elder.id));
      assert.ok(parent);
      assert.equal(elder.birthSurname, elder.lastName);
      if (elder.gender === 'man') assert.equal(elder.birthSurname, parent.birthSurname);
      else assert.ok(elder.lastName !== parent.birthSurname && elder.lastName !== character.lastName);
      assert.ok(contactRole(elder, life).endsWith(parent.role === 'Mother' ? '(Mom’s)' : '(Dad’s)'));
    }
    for (const sibling of social.people.filter(({ role }) => role === 'Sibling')) {
      assert.equal(familyRelation(life, sibling.id), 'sibling');
      assert.equal(sibling.birthSurname, character.lastName);
      counts.olderSiblings++;
    }
    const names = [...allContacts(life).map(({ name }) => name), `${character.firstName} ${character.lastName}`]
      .map((name) => name.normalize('NFC').toLowerCase());
    counts.duplicates += names.length - new Set(names).size;
  }
  for (const key of ['motherOnly', 'fatherOnly', 'fourGrandparents', 'missingGrandparents', 'noGrandparents', 'olderSiblings'] as const) {
    assert.ok(counts[key] > 0, key);
  }
  assert.equal(counts.duplicates, 0);
  t.diagnostic(JSON.stringify(counts));
});

test('repair updates only clearly normalized legacy grandparents and survives portable save round trips', () => {
  const life = fourGrandparents();
  delete life.character.birthSurname;
  const mother = life.family.find(({ role }) => role === 'Mother')!;
  const father = life.family.find(({ role }) => role === 'Father')!;
  life.family.forEach((parent) => { delete parent.birthSurname; delete parent.lastName; });
  life.character.lastName = 'Married-Surname';
  const elders = life.social.people.filter(({ role }) => role === 'Grandparent');
  const untouched = elders.find((elder) => elder.gender === 'woman' && life.social.parents[father.id]!.includes(elder.id))!;
  for (const elder of elders) {
    delete elder.birthSurname;
    setSurname(elder, elder === untouched ? 'Original-Surname' : custom.lastName);
  }
  const outsider = makeNpc(life, 'npc-same-surname', 61, 'Acquaintance', `Someone ${custom.lastName}`);
  life.social.people.push(outsider);
  ensureNpc(life, outsider);
  const restored = importPortableLife(exportPortableLife(life));
  assert.deepEqual(findContact(restored, untouched.id), untouched);
  assert.deepEqual(findContact(restored, outsider.id), outsider);
  assert.equal(familyRelation(restored, outsider.id), undefined);
  for (const elder of elders.filter((person) => person !== untouched)) {
    const repaired = findContact(restored, elder.id)!;
    const maternal = life.social.parents[mother.id]!.includes(elder.id);
    assert.equal(repaired.birthSurname, undefined);
    assert.equal(repaired.surnameRepair, maternal ? 'assigned-lineage' : undefined);
    if (maternal) assert.notEqual(repaired.lastName, custom.lastName);
    else assert.equal(repaired.lastName, custom.lastName);
    assert.equal(repaired.name.slice(0, repaired.name.lastIndexOf(` ${repaired.lastName}`)),
      elder.name.slice(0, elder.name.lastIndexOf(` ${elder.lastName}`)));
    assert.deepEqual(repaired.appearance, elder.appearance);
    assert.deepEqual(repaired.genetics, elder.genetics);
    assert.match(contactRole(repaired, restored), maternal ? /\(Mom’s\)$/ : /\(Dad’s\)$/);
  }
  assert.deepEqual(restored.family, life.family);
  assert.deepEqual(restored.social.parents, life.social.parents);
  assert.deepEqual(restored.social.unions, life.social.unions);
  assert.deepEqual(restored.social.profiles, life.social.profiles);
  assert.equal(restored.character.lastName, 'Married-Surname');
  assert.deepEqual(reload(restored), restored);
  assert.deepEqual(importPortableLife(exportPortableLife(restored)), restored);
});

test('newborn full and half-siblings follow their own recorded parents', () => {
  for (const half of [false, true]) {
    const life = createLife(1, custom);
    moveYears(life, 4);
    const [mother, father] = life.family;
    assert.ok(mother && father);
    let other = father as ReturnType<typeof makeNpc> | typeof father;
    if (half) {
      father.alive = false;
      other = makeNpc(life, 'npc-new-stepfather', 30, 'Relative', 'Louis d’Arc-Smith', { gender: 'man' });
      other.lastName = 'd’Arc-Smith';
      life.social.people.push(other);
      ensureNpc(life, other);
      assert.ok(startNpcUnion(life, mother, other, true));
    }
    while (npcRandom(life, 'sibling', life.year).next() >= .07) life.seed++;
    ageFamilyOpportunities(life);
    const sibling = findContact(life, `npc-sibling-${life.year}`)!;
    assert.ok(sibling);
    assert.equal(familyRelation(life, sibling.id), half ? 'half-sibling' : 'sibling');
    assert.deepEqual(life.social.parents[sibling.id], [mother.id, other.id]);
    assert.equal(sibling.birthSurname, other.lastName);
    assert.equal(sibling.lastName, half ? 'd’Arc-Smith' : custom.lastName);
  }
});

test('aunts and uncles use their original branch, and cousins and in-laws follow their own families', () => {
  const life = fourGrandparents();
  const mother = life.family.find(({ role }) => role === 'Mother')!;
  moveYears(life, 7);
  while (npcRandom(life, 'extended-family', life.year).next() >= .44) life.seed++;
  advanceFamilyNetwork(life);
  const aunt = findContact(life, `npc-aunt-uncle-${mother.id}`)!;
  const cousin = findContact(life, `npc-cousin-${mother.id}`)!;
  assert.ok(aunt && cousin);
  assert.equal(familyRelation(life, cousin.id), 'cousin');
  assert.equal(aunt.birthSurname, mother.birthSurname);
  assert.equal(cousin.birthSurname, aunt.lastName);
  moveYears(life, 15);
  const spouse = makeNpc(life, 'npc-lineage-spouse', 28, 'Acquaintance', 'June Rivera', { gender: 'woman' });
  spouse.lastName = 'Rivera';
  spouse.birthSurname = 'Walker';
  life.social.people.push(spouse);
  ensureNpc(life, spouse);
  for (let i = 0; i < 25 && !findContact(life, `npc-in-law-sibling-${spouse.id}`); i++) {
    meetInLaws(life, spouse);
    if (!findContact(life, `npc-in-law-sibling-${spouse.id}`)) moveYears(life, 1);
  }
  const parents = life.social.parents[spouse.id]!.map((id) => findContact(life, id)!);
  assert.equal(parents.length, 2);
  assert.equal(parents.find(({ gender }) => gender === 'man')?.birthSurname, 'Walker');
  assert.notEqual(parents.find(({ gender }) => gender === 'woman')?.birthSurname, 'Walker');
  assert.equal(findContact(life, `npc-in-law-sibling-${spouse.id}`)?.birthSurname, 'Walker');
  assert.equal(contactProfileRows(life, spouse).find(({ label }) => label === 'Birth surname')?.value, 'Walker');
});

test('marriage, divorce and the newborn naming choice leave established birth names intact', () => {
  const life = createLife(1, custom);
  moveYears(life, 24);
  const spouse = makeNpc(life, 'npc-surname-spouse', 24, 'Acquaintance', 'Anne Marie van der Meer', { gender: 'woman' });
  spouse.lastName = spouse.birthSurname = 'van der Meer';
  life.social.people.push(spouse);
  ensureNpc(life, spouse);
  const originalFamily = structuredClone(life.family);
  assert.equal(respondToSurname(life, 'wedding-names', spouse.id, 'first'), null);
  assert.equal(life.character.lastName, 'van der Meer');
  assert.equal(life.character.birthSurname, custom.lastName);
  assert.deepEqual(life.family, originalFamily);
  const union = startNpcUnion(life, spouse, makeOutsideSpouse(life), true)!;
  assert.ok(union);
  finishNpcUnion(life, union, 'divorce');
  assert.equal(spouse.lastName, 'van der Meer');
  assert.equal(spouse.birthSurname, 'van der Meer');
  life.character.lastName = custom.lastName;
  life.social.pregnancies = [{ mother: spouse.id, father: 'self', dueYear: life.year, name: 'Ana María' }];
  deliverPregnancies(life);
  const child = life.social.people.find(({ role }) => role === 'Child')!;
  assert.equal(child.birthSurname, undefined);
  const notice = life.notices.find(({ details }) => details?.kind === 'birth')!;
  life.notices = [notice];
  const result = advance(reload(life), { type: 'respond-family', entry: notice.entry, response: 'first' });
  assert.ok(result.life, result.error);
  const named = findContact(result.life, child.id)!;
  assert.equal(named.name, 'Ana María van der Meer');
  assert.equal(named.birthSurname, 'van der Meer');
  setSurname(named, 'Another-Surname');
  assert.equal(named.birthSurname, 'van der Meer');
  assert.equal(respondToSurname(result.life, 'birth', child.id, 'second'), 'This birth surname has already been set.');
  assert.deepEqual(reload(result.life), result.life);
});

function makeOutsideSpouse(life: Life) {
  const partner = makeNpc(life, 'npc-outside-spouse', 27, 'Acquaintance', 'Leon Carter', { gender: 'man' });
  life.social.people.push(partner);
  ensureNpc(life, partner);
  return partner;
}

test('adoption preserves the candidate’s original identity and creates no biological link', () => {
  const life = createLife(5, custom);
  moveYears(life, 23);
  life.character.attributes.health = 85;
  life.property.residence = 'rent';
  postTransaction(life, 'Savings', 100000, 'other');
  const { person: candidate } = adoptionCandidates(life)[0]!;
  assert.equal(adoptChild(life, candidate.id), null);
  const pending = reload(life);
  moveYears(pending, 1);
  advanceAdoption(pending);
  const child = findContact(pending, candidate.id)!;
  assert.equal(child.name, candidate.name);
  assert.equal(lastNameOf(child), candidate.lastName);
  assert.equal(child.birthSurname, candidate.birthSurname);
  assert.deepEqual(child.genetics, candidate.genetics);
  assert.deepEqual(pending.social.parents[child.id], ['self']);
  assert.equal(pending.social.children[child.id]?.adopted, true);
  assert.deepEqual(reload(pending), pending);
});
