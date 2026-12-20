import type { Background, City, Education, Gender, Talent } from '../engine/types.ts';
import { cityCatalog, cityIds } from './geography.ts';
import { allTalents, specialTalents } from './talents.ts';

export const country = 'Veyra';
export const legacyCities = ['Alder Bay', 'Bellmere', 'Northwick'] as const;
export const cities = legacyCities;
export const cityDescriptions = Object.fromEntries(cityIds.map((id) => [cityCatalog[id].name, cityCatalog[id].description])) as Record<City, string>;
export const backgrounds = ['working-class', 'middle-income', 'affluent'] as const satisfies readonly Background[];
export const backgroundLabels: Record<Background, string> = {
  'working-class': 'Working class', 'middle-income': 'Middle income', affluent: 'Affluent',
};
export const activeGenders = ['woman', 'man'] as const satisfies readonly Gender[];
export const genders = [...activeGenders, 'nonbinary'] as const satisfies readonly Gender[];
export const genderLabels: Record<Gender, string> = { woman: 'Female', man: 'Male', nonbinary: 'Nonbinary' };
export const talents = specialTalents satisfies readonly Talent[];
export const validTalents = allTalents satisfies readonly Talent[];
export const talentLabels: Record<Talent, string> = {
  sports: 'Sports',
  combat: 'Combat',
  singing: 'Singing',
  acting: 'Acting',
  creator: 'Spotlight (Creator)',
  academic: 'Academic',
  athletic: 'Athletic',
  creative: 'Creative',
  social: 'Social',
};
export const givenNames: Record<Gender, readonly [string, ...string[]]> = {
  woman: ['Mara', 'Elin', 'Sela', 'Tessa', 'Nell', 'Iona', 'Rhea', 'Lina'],
  man: ['Ilan', 'Micah', 'Rowan', 'Leon', 'Emil', 'Jasper', 'Soren', 'Niko'],
  nonbinary: ['Arden', 'Rin', 'Ari', 'Vale', 'Ren', 'Ellis', 'River', 'Sage'],
};
export const surnames = ['Vale', 'Hollis', 'Lennox', 'Wren', 'Thorne', 'Aster', 'Marlow', 'Forrest'] as const;
export const educationLabels: Record<Education, string> = {
  early: 'Early childhood', primary: 'Elementary School', secondary: 'Middle School',
  high: 'High school', completed: 'High school graduate',
};
export const firstBirthYear = 1950;
export const lastBirthYear = 2100;
export const defaultBirthYear = 2026;
