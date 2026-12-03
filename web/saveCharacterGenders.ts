import { activeGender, activeGenderPreferences } from '../src/engine/appearance.ts';
import { allContacts } from '../src/engine/npcs.ts';
import type { Life } from '../src/engine/types.ts';

export function normalizeSaveCharacterGenders(life: Life): Life {
  life.character.gender = activeGender(life.seed, 'self', life.character.gender);
  for (const person of allContacts(life)) {
    if (person.gender !== 'nonbinary') continue;
    person.gender = person.role === 'Mother' ? 'woman' : person.role === 'Father' ? 'man' :
      activeGender(life.seed, person.id, person.gender);
  }
  for (const profile of Object.values(life.social.profiles)) {
    if (profile.preferences.includes('nonbinary')) profile.preferences = activeGenderPreferences(profile.preferences);
  }
  const dating = life.social.datingProfile;
  if (dating?.gender === 'nonbinary') life.social.datingProfile = { ...dating, gender: 'any' };
  return life;
}
