import { genderLabels } from './data/veyra.ts';
import { characterName } from './engine/personNames.ts';
import { identityGenders, loveInterestGender, playerGender, sexualities } from './engine/identity.ts';
import type { IdentityAction, Sexuality } from './engine/identity.ts';
import type { Life } from './engine/types.ts';
import type { Emoji } from './theme/tokens.ts';

export const identityMenu = {
  gender: { title: 'Gender', detail: 'Update your gender identity', icon: 'gender' },
  name: { title: 'Name Change', detail: 'Change your name', icon: 'custom' },
  sexuality: { title: 'Sexuality', detail: 'Declare your sexuality', icon: 'pride' },
} as const satisfies Record<string, { title: string; detail: string; icon: Emoji }>;
export type IdentityMenu = keyof typeof identityMenu;
export const identityMenuIds = Object.keys(identityMenu) as IdentityMenu[];

const sexualityLabels: Record<Sexuality, string> = { straight: 'Straight', bisexual: 'Bisexual', gay: 'Gay' };

export function identityValues(life: Life) {
  const { character } = life;
  return {
    gender: genderLabels[playerGender(character)],
    name: characterName(character),
    sexuality: character.sexuality ? sexualityLabels[character.sexuality] : 'Not specified',
  };
}

export function identityOptions(life: Life, field: 'gender' | 'sexuality'): { value: string; label: string; selected: boolean; action: IdentityAction }[] {
  return field === 'gender' ? identityGenders.map((gender) => ({
    value: gender, label: genderLabels[gender], selected: playerGender(life.character) === gender,
    action: { type: 'set-gender-identity', gender },
  })) : sexualities.map((sexuality) => ({
    value: sexuality, label: `I’m ${sexuality}`, selected: life.character.sexuality === sexuality,
    action: { type: 'set-sexuality', sexuality },
  }));
}

export function loveInterestLabel(life: Life) {
  const preferred = loveInterestGender(life);
  return preferred === 'man' ? 'Men' : preferred === 'woman' ? 'Women' : 'Any gender';
}
