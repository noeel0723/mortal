import { culturalNames, namePoolDistribution } from '../data/npcNames.ts';
import { countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { activeGenders, genders } from '../data/veyra.ts';
import { allContacts } from './npcs.ts';
import { seededRandom } from './random.ts';
import type { City, Gender, Life } from './types.ts';

export function namingCulture(local: CountryId, roll: number): CountryId {
  const distribution = namePoolDistribution[local];
  const total = distribution.reduce((sum: number, [, weight]) => sum + weight, 0);
  let upper = 0;
  return distribution.find(([, weight]) => {
    upper += weight;
    return roll < upper / total;
  })?.[0] ?? distribution[0][0];
}

export const fullName = (given: string, surname: string) => surname ? `${given} ${surname}` : given;

export function culturalIdentity(local: CountryId, gender: Gender, random: ReturnType<typeof seededRandom>, allowMononym = true) {
  const culture = namingCulture(local, random.next());
  const names = culturalNames[culture];
  const firstName = names[gender][random.integer(0, names[gender].length - 1)]!;
  const lastName = allowMononym && names.mononymChance && random.next() < names.mononymChance ? '' :
    names.surnames[random.integer(0, names.surnames.length - 1)]!;
  return { firstName, lastName, name: fullName(firstName, lastName) };
}

export function npcNamePicker(life: Life, legacy = false, city: City = life.character.city) {
  const { firstName, lastName } = life.character;
  const contacts = allContacts(life);
  const surnameFrom = (name: string) => name.slice(name.lastIndexOf(' ') + 1);
  const usedSurnames = new Set([lastName, ...contacts.map((person) => person.lastName ?? surnameFrom(person.name))].map((name) => name.toLowerCase()));
  const usedNames = new Set([`${firstName} ${lastName}`, ...contacts.map(({ name }) => name)].map((name) => name.toLowerCase()));
  const local = countryOf(city);
  const unusedByCulture = new Map<CountryId, string[]>();

  return (random: ReturnType<typeof seededRandom>, gender: Gender = random.pick(legacy ? genders : activeGenders)) => {
    const distribution = namePoolDistribution[local];
    const culture = distribution.length === 1 ? distribution[0][0] : namingCulture(local, random.next());
    const names = culturalNames[culture];
    const unusedSurnames = unusedByCulture.get(culture) ?? names.surnames.filter((surname) => !usedSurnames.has(surname.toLowerCase()));
    unusedByCulture.set(culture, unusedSurnames);
    const given = names[gender][random.integer(0, names[gender].length - 1)]!;
    const pool = unusedSurnames.length ? unusedSurnames : names.surnames;
    const index = random.integer(0, pool.length - 1);
    let surname = pool[index]!;
    if (names.mononymChance && random.next() < names.mononymChance && !usedNames.has(given.toLowerCase())) surname = '';
    else if (unusedSurnames.length) unusedSurnames.splice(index, 1);
    else if (usedNames.has(fullName(given, surname).toLowerCase())) {
      surname = names.surnames.find((candidate) => !usedNames.has(fullName(given, candidate).toLowerCase())) ?? surname;
    }
    const name = fullName(given, surname);
    usedNames.add(name.toLowerCase());
    return { name, gender, lastName: surname };
  };
}
