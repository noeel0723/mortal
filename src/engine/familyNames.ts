import { culturalNames } from '../data/npcNames.ts';
import { countryOf } from '../data/geography.ts';
import { characterName, fullName } from './personNames.ts';
import type { NameOrder } from './personNames.ts';
import { givenNames } from '../data/veyra.ts';
import { record } from './journal.ts';
import { allContacts, npcRandom } from './npcs.ts';
import { unionOther } from './npcUnions.ts';
import { findContact } from './school.ts';
import type { Contact, FamilyResponse, Life } from './types.ts';

export const validBirthSurname = (value: unknown): value is string =>
  typeof value === 'string' && value === value.trim() && /^\p{L}[\p{L}\p{M} '’.-]{0,27}$/u.test(value);

export function lastNameOf(person: Contact) {
  if (person.lastName !== undefined) return person.lastName;
  // The original parent factory stored a single given name followed by the full surname.
  const boundary = person.id === 'parent-1' || person.id === 'parent-2' ? person.name.indexOf(' ') : person.name.lastIndexOf(' ');
  return person.name.slice(boundary + 1);
}

export function setSurname(person: Contact, name: string, nameOrder: NameOrder | undefined = person.nameOrder) {
  const previous = lastNameOf(person);
  const given = previous ? (person.nameOrder === 'family-first'
    ? person.name.slice(previous.length).trimStart()
    : person.name.slice(0, -previous.length).trimEnd()) || person.name : person.name;
  person.name = fullName(given, name, nameOrder);
  person.lastName = name;
  if (nameOrder) person.nameOrder = nameOrder;
  return given;
}

export function surname(life: Life, id: string) {
  if (id === 'self') return life.character.lastName;
  const person = findContact(life, id);
  return person ? lastNameOf(person) : undefined;
}

export function familySurname(life: Pick<Life, 'seed' | 'character'>, id: string, excluded: readonly string[]) {
  const names = culturalNames[countryOf(life.character.birthCity ?? life.character.city)].surnames;
  const used = new Set(excluded.map((name) => name.normalize('NFC').toLowerCase()));
  const choices = names.filter((name) => !used.has(name.normalize('NFC').toLowerCase()));
  return choices[npcRandom(life, `family-surname:${id}`).integer(0, choices.length - 1)] ?? names[0]!;
}

export function initialLineageSurnames(life: Pick<Life, 'seed' | 'character'>, familyName: string, bothParents: boolean) {
  if (!familyName) return { maternal: '', paternalGrandmother: '', maternalGrandmother: '' };
  const maternal = bothParents ? familySurname(life, 'maternal', [familyName]) : familyName;
  const paternalGrandmother = familySurname(life, 'paternal-grandmother', [familyName, maternal]);
  const maternalGrandmother = familySurname(life, 'maternal-grandmother', [familyName, maternal, paternalGrandmother]);
  return { maternal, paternalGrandmother, maternalGrandmother };
}

export function parentSurname(life: Life, parents: readonly string[]) {
  const father = parents.find((id) => (id === 'self' ? life.character.gender : findContact(life, id)?.gender) === 'man');
  return surname(life, father ?? parents[0] ?? '');
}

export function giveFamilyBirthSurname(life: Life, person: Contact, name: string) {
  const used = new Set([characterName(life.character), ...allContacts(life)
    .filter(({ id }) => id !== person.id).map((other) => other.name)].map((fullName) => fullName.normalize('NFC').toLowerCase()));
  setSurname(person, name);
  if (used.has(person.name.normalize('NFC').toLowerCase())) {
    const choices = culturalNames[countryOf(person.birthCity ?? person.city)][person.gender].map((given) => fullName(given, name, person.nameOrder))
      .filter((fullName) => !used.has(fullName.normalize('NFC').toLowerCase()));
    person.name = choices[npcRandom(life, `family-given-name:${person.id}`).integer(0, choices.length - 1)] ?? person.name;
  }
  if (name) person.birthSurname = name;
}

export function repairLegacyGrandparentSurnames(life: Life) {
  if (life.character.birthSurname !== undefined) return;
  const father = life.family.find(({ role }) => role === 'Father');
  const mother = life.family.find(({ role }) => role === 'Mother');
  const originalFamily = father ?? mother;
  if (!originalFamily) return;
  const lineages = initialLineageSurnames(life, lastNameOf(originalFamily), !!father && !!mother);
  for (const elder of life.social.people) {
    if (elder.role !== 'Grandparent' || elder.birthSurname !== undefined || elder.surnameRepair || elder.gender === 'nonbinary' ||
      !/^npc-grandparent-[12](?:-second)?$/.test(elder.id)) continue;
    const branches = life.family.filter(({ id }) => life.social.parents[id]?.includes(elder.id));
    const [parent] = branches;
    if (!parent || branches.length !== 1 || parent.id !== (parent.role === 'Mother' ? 'parent-1' : 'parent-2') ||
      elder.lastName !== lastNameOf(parent) ||
      !givenNames[parent.role === 'Mother' ? 'woman' : 'man'].some((name) => parent.name.startsWith(`${name} `))) continue;
    if (life.social.unions?.some((union) => union.married !== undefined && union.people.includes(elder.id) &&
      !life.social.parents[parent.id]?.includes(unionOther(union, elder.id)))) continue;
    const maternal = parent.role === 'Mother';
    const replacement = elder.gender === 'woman' ? (maternal ? lineages.maternalGrandmother : lineages.paternalGrandmother) :
      parent.birthSurname ?? (maternal ? lineages.maternal : lastNameOf(parent));
    if (validBirthSurname(replacement) && replacement !== elder.lastName) {
      setSurname(elder, replacement);
      elder.surnameRepair = 'assigned-lineage';
    }
  }
}

export function birthParents(life: Life, child: string) {
  const parents = life.social.parents[child];
  if (life.social.children[child]?.assistedBirth === 'surrogate') return [{ id: 'self', label: 'You' }];
  if (parents?.length !== 2) return [];
  const gender = (id: string) => id === 'self' ? life.character.gender : findContact(life, id)?.gender;
  const mother = parents.find((id) => gender(id) === 'woman');
  const father = parents.find((id) => gender(id) === 'man');
  if (mother && father) return [{ id: mother, label: 'Mother' }, { id: father, label: 'Father' }];
  return parents.map((id) => ({ id, label: id === 'self' ? 'You' : 'Partner' }));
}

export function respondToSurname(life: Life, kind: 'wedding-names' | 'birth', id: string, response: FamilyResponse) {
  const person = findContact(life, id);
  if (!person) return 'This person is unavailable.';
  if (kind === 'wedding-names' && response === 'keep') return null;
  if (response !== 'first' && response !== 'second') return 'Choose a surname.';
  if (kind === 'birth') {
    if (person.birthSurname !== undefined || !life.social.children[id] || life.social.children[id]!.adopted) return 'This birth surname has already been set.';
    const parent = birthParents(life, id)[response === 'first' ? 0 : 1];
    const name = parent && surname(life, parent.id);
    if (!name) return 'This surname is unavailable.';
    const given = setSurname(person, name);
    person.birthSurname = name;
    record(life, 'family', `We chose the surname ${name} for ${given}.`);
  } else {
    if (response === 'first') {
      const name = lastNameOf(person);
      if (!name) return 'This surname is unavailable.';
      life.character.lastName = name;
      record(life, 'family', `I took ${life.character.lastName} as my surname after our wedding.`);
    } else {
      if (!life.character.lastName) return 'This surname is unavailable.';
      const given = setSurname(person, life.character.lastName);
      record(life, 'family', `${given} took my surname, ${life.character.lastName}, after our wedding.`);
    }
  }
  return null;
}
