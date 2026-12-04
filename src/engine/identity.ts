import { genderLabels } from '../data/veyra.ts';
import { countryOf } from '../data/geography.ts';
import { validBirthSurname } from './familyNames.ts';
import { characterName } from './personNames.ts';
import { record } from './journal.ts';
import type { Character, Gender, Life } from './types.ts';

export const identityGenders = ['woman', 'man'] as const;
export const sexualities = ['straight', 'bisexual', 'gay'] as const;
export type IdentityGender = typeof identityGenders[number];
export type Sexuality = typeof sexualities[number];
export type IdentityAction =
  | { type: 'set-gender-identity'; gender: IdentityGender }
  | { type: 'set-sexuality'; sexuality: Sexuality }
  | { type: 'change-name'; firstName: string; lastName: string };

export const playerGender = (character: Pick<Character, 'gender' | 'genderIdentity'>) => character.genderIdentity ?? character.gender;

export function loveInterestGender(life: Life): IdentityGender | undefined {
  const current = playerGender(life.character);
  const { sexuality } = life.character;
  if (sexuality === 'bisexual') return undefined;
  if (sexuality) {
    if (current === 'nonbinary') return undefined;
    return sexuality === 'gay' ? current : current === 'man' ? 'woman' : 'man';
  }
  const saved = life.social.datingProfile?.gender;
  return saved === 'woman' || saved === 'man' ? saved : undefined;
}

export function matchesLoveInterest(life: Life, gender: Gender) {
  const preferred = loveInterestGender(life);
  return !preferred || preferred === gender;
}

export function matchesDeclaredLoveInterest(life: Life, gender: Gender) {
  return !life.character.sexuality || matchesLoveInterest(life, gender);
}

export function nameChangeIssue(firstName: unknown, lastName: unknown, mononym = false) {
  return typeof firstName === 'string' && typeof lastName === 'string' &&
    validBirthSurname(firstName.trim()) && (validBirthSurname(lastName.trim()) || (mononym && !lastName.trim())) ? null :
      mononym ? 'Enter a valid name (up to 28 characters per field).' : 'Enter a valid first and last name (up to 28 characters each).';
}

export function changeIdentity(life: Life, action: IdentityAction) {
  const { character } = life;
  if (action.type === 'set-gender-identity') {
    if (!identityGenders.includes(action.gender)) return 'Choose a valid gender.';
    if (playerGender(character) === action.gender) return null;
    character.genderIdentity = action.gender;
    record(life, 'life', `I updated my gender identity to ${genderLabels[action.gender]}.`);
  } else if (action.type === 'set-sexuality') {
    if (!sexualities.includes(action.sexuality)) return 'Choose a valid sexuality.';
    if (character.sexuality === action.sexuality) return null;
    character.sexuality = action.sexuality;
    record(life, 'life', `I identified as ${action.sexuality}.`);
  } else {
    const issue = nameChangeIssue(action.firstName, action.lastName, countryOf(character.birthCity) === 'id');
    if (issue) return issue;
    const firstName = action.firstName.trim();
    const lastName = action.lastName.trim();
    if (firstName === character.firstName && lastName === character.lastName) return null;
    character.birthSurname ??= character.lastName;
    character.firstName = firstName;
    character.lastName = lastName;
    record(life, 'life', `I changed my name to ${characterName(character)}.`);
  }
  return null;
}
