import { npcGivenNames } from '../data/npcNames.ts';
import { activeGenders, genders } from '../data/veyra.ts';
import { adultFemalePackStyles, expandedHairStyles, eyebrowOptions, facialHairOptions, freckleOptions, newHairstyles, piercings, styleItems, tattoos } from '../data/personalStyle.ts';
import type { FacialHair, StyleItem, StyleSlot } from '../data/personalStyle.ts';
import { avatarSkinTones } from '../portraits/avatarPalettes.ts';
import { seededRandom } from './random.ts';
import type { Gender, Life } from './types.ts';

const originalHair = ['Crop', 'Sweep', 'Tousled', 'Bob', 'Long', 'Tied'] as const;
const originalHairColors = ['Ink', 'Chestnut', 'Copper', 'Honey', 'Ash', 'Plum'] as const;
export const npcHairStyles = [...originalHair, ...newHairstyles] as const;
export const appearanceOptions = {
  hair: { label: 'Hairstyle', values: [...npcHairStyles, ...adultFemalePackStyles, ...expandedHairStyles] },
  hairColor: { label: 'Hair color', values: ['Black', ...originalHairColors] },
  eyes: { label: 'Eye shape', values: ['Almond', 'Round', 'Sharp', 'Soft'] },
  eyeColor: { label: 'Eye color', values: ['Brown', 'Blue', 'Green', 'Gray', 'Amber', 'Violet'] },
  nose: { label: 'Nose', values: ['Button', 'Straight', 'Wide', 'Upturned'] },
  mouth: { label: 'Mouth', values: ['Natural', 'Smile', 'Full', 'Small'] },
} as const;

export const facialDetails = { eyebrows: { label: 'Eyebrows', values: eyebrowOptions }, freckles: { label: 'Freckles', values: freckleOptions } } as const;
type FaceDetails = { [K in keyof typeof facialDetails]?: typeof facialDetails[K]['values'][number] };
export type AppearanceChoices = { [K in keyof typeof appearanceOptions]: typeof appearanceOptions[K]['values'][number] } & FaceDetails & { skin?: number };
export type HairChoice = Pick<AppearanceChoices, 'hair' | 'hairColor'>;
export const accessoryOptions = {
  hat: ['None', 'Ferrari Edition Cap', 'Knit Beanie', 'Bucket Hat', 'Fedora', 'Sun Hat', 'Black Cap', 'White Cap', 'New Era Cap'],
  glasses: ['None', 'Tony Stark Glasses', 'Round Frames', 'Aviators', 'Square Frames', 'Cat-Eye Frames', 'Prescription Frames'],
} as const;
export type Accessories = { [K in keyof typeof accessoryOptions]: typeof accessoryOptions[K][number] } & { prescription?: true };
export const noAccessories: Accessories = { hat: 'None', glasses: 'None' };
export type Wear = Partial<Record<StyleSlot, StyleItem>>;
export type Appearance = AppearanceChoices & { skin: number; background: number; outfit: number; dyed?: true; accessories?: Accessories;
  aging?: number; beard?: FacialHair; wear?: Wear; tattoo?: keyof typeof tattoos; piercing?: keyof typeof piercings; makeup?: true };
export const hairFields = ['hair', 'hairColor'] as const;
export const faceFields = ['eyes', 'eyeColor', 'nose', 'mouth'] as const;

const naturalHairWeights: Record<Appearance['hairColor'], number> = {
  Black: 68, Ink: 8, Chestnut: 14, Copper: 4, Honey: 4, Ash: 1, Plum: 1,
};

export function naturalHairColor(roll: number, supported: readonly Appearance['hairColor'][] = appearanceOptions.hairColor.values) {
  let remaining = roll * supported.reduce((total, color) => total + naturalHairWeights[color], 0);
  return supported.find((color) => (remaining -= naturalHairWeights[color]) < 0) ?? supported.at(-1) ?? 'Black';
}

function options(seed: number, identity: string) {
  let hash = (seed ^ 0x5bd1e995) >>> 0;
  for (const letter of identity) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return seededRandom(hash);
}

export function activeGender(seed: number, identity: string, gender: Gender) {
  return gender === 'nonbinary' ? options(seed, `gender:${identity}`).pick(activeGenders) : gender;
}

export function activeGenderPreferences(preferences: readonly Gender[]): Gender[] {
  return preferences.includes('nonbinary') ? [...activeGenders] : [...preferences];
}

export function generateAppearance(seed: number, identity: string): Appearance {
  const random = options(seed, identity);
  return {
    hair: random.pick(originalHair), hairColor: random.pick(originalHairColors),
    eyes: random.pick(appearanceOptions.eyes.values), eyeColor: random.pick(appearanceOptions.eyeColor.values),
    nose: random.pick(appearanceOptions.nose.values), mouth: random.pick(appearanceOptions.mouth.values),
    skin: random.integer(0, 5), background: random.integer(0, 5), outfit: random.integer(0, 4),
  };
}

export const creationAppearance: Appearance = {
  hair: 'Tousled', hairColor: 'Black', eyes: 'Almond', eyeColor: 'Blue', nose: 'Button', mouth: 'Natural',
  skin: 1, background: 0, outfit: 0,
};

export function contactGender(seed: number, id: string, name: string, role: string): Gender {
  const given = name.split(' ')[0];
  return role === 'Mother' ? 'woman' : role === 'Father' ? 'man' :
    genders.find((candidate) => npcGivenNames[candidate].includes(given ?? '')) ?? options(seed, id).pick(genders);
}

export function contactIdentity(seed: number, id: string, name: string, role: string) {
  return { gender: contactGender(seed, id, name, role), appearance: generateAppearance(seed, id) };
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validFields(value: unknown, keys: readonly (keyof typeof appearanceOptions)[]) {
  return object(value) && keys.every((key) => appearanceOptions[key].values.some((option) => option === value[key]));
}

export function validHair(value: unknown): value is HairChoice {
  return validFields(value, hairFields);
}

export function validFace(value: unknown): value is AppearanceChoices {
  return object(value) && validFields(value, [...hairFields, ...faceFields]) &&
    (value.skin === undefined || avatarSkinTones.some((tone) => tone === value.skin)) &&
    Object.entries(facialDetails).every(([key, field]) => value[key] === undefined || field.values.some((item) => item === value[key]));
}

export function validAppearance(value: unknown): value is Appearance {
  const paletteIndex = (index: unknown, max: number) => typeof index === 'number' && Number.isInteger(index) && index >= 0 && index <= max;
  return object(value) && paletteIndex(value.skin, 5) && paletteIndex(value.background, 5) &&
    paletteIndex(value.outfit, 7) && (value.accessories === undefined || validAccessories(value.accessories)) &&
    (value.dyed === undefined || value.dyed === true) && (value.aging === undefined || paletteIndex(value.aging, 11)) &&
    (value.beard === undefined || facialHairOptions.some((item) => item === value.beard)) &&
    (value.makeup === undefined || value.makeup === true) &&
    (value.tattoo === undefined || typeof value.tattoo === 'string' && Object.hasOwn(tattoos, value.tattoo)) &&
    (value.piercing === undefined || typeof value.piercing === 'string' && Object.hasOwn(piercings, value.piercing)) &&
    (value.wear === undefined || object(value.wear) && Object.entries(value.wear).every(([slot, id]) =>
      typeof id === 'string' && Object.hasOwn(styleItems, id) && styleItems[id as StyleItem].slot === slot) &&
      !(value.piercing && value.wear.ear)) &&
    validFace(value);
}

export function validAccessories(value: unknown): value is Accessories {
  return object(value) && accessoryOptions.hat.some((item) => item === value.hat) &&
    accessoryOptions.glasses.some((item) => item === value.glasses) &&
    (value.prescription === undefined || value.prescription === true && value.glasses !== 'None' && value.glasses !== 'Prescription Frames');
}

export function accessoryIssue(life: Life, choices: Accessories) {
  const issue = appearanceIssue(life, true);
  if (issue) return issue;
  if (!validAccessories(choices)) return 'Choose valid accessories.';
  if (usesPrescribedLenses(choices) && !hasVisionPrescription(life)) return 'Get a prescription from the optometrist first.';
  const current = life.character.appearance.accessories ?? noAccessories;
  return current.hat === choices.hat && current.glasses === choices.glasses && current.prescription === choices.prescription ?
    'These accessories are already equipped.' : null;
}

export function hasVisionPrescription(life: Life) {
  return life.illnesses.some((item) => item.patient === 'self' && item.illness === 'vision-limitation' && item.status === 'managed');
}
export const usesPrescribedLenses = (choices?: Accessories) => choices?.glasses === 'Prescription Frames' || choices?.prescription === true;
export const visionCorrected = (life: Life) => hasVisionPrescription(life) && usesPrescribedLenses(life.character.appearance.accessories);

export function applyAccessories(appearance: Appearance, accessories: Accessories): Appearance {
  const current = appearance.accessories ?? noAccessories;
  if (!appearance.wear) return { ...appearance, accessories };
  const wear = { ...appearance.wear };
  if (accessories.hat !== current.hat) delete wear.hat;
  if (accessories.glasses !== current.glasses && accessories.glasses !== 'Prescription Frames') delete wear.glasses;
  return { ...appearance, accessories, wear };
}

export const agingProfile = (seed: number, id: string) => options(seed, `aging:${id}`).integer(0, 11);

export function chooseGlasses(life: Life, current: Accessories, glasses: Accessories['glasses']): Accessories {
  const retain = hasVisionPrescription(life) && usesPrescribedLenses(current) && glasses !== 'None' && glasses !== 'Prescription Frames';
  return { hat: current.hat, glasses, ...(retain ? { prescription: true } : {}) };
}

export function chooseLenses(life: Life, current: Accessories): Accessories {
  if (!hasVisionPrescription(life) || current.glasses === 'None' || current.glasses === 'Prescription Frames') return current;
  return { hat: current.hat, glasses: current.glasses, ...(!current.prescription ? { prescription: true } : {}) };
}
export function canEditFace(age: number) {
  return age === 0;
}

export function appearanceIssue(life: Life, hairOnly: boolean) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (!hairOnly && !canEditFace(life.character.age)) return 'Facial features can only be edited before the first Age Up.';
  return null;
}

export function mergeAppearance(current: Appearance, update: AppearanceChoices | HairChoice, age = 0): Appearance {
  const { hair, hairColor } = update;
  if ('eyes' in update) {
    const { eyes, eyeColor, nose, mouth } = update;
    return { ...current, hair, hairColor, eyes, eyeColor, nose, mouth,
      ...(age === 0 && update.skin !== undefined ? { skin: update.skin } : {}),
      ...(update.eyebrows ? { eyebrows: update.eyebrows } : {}), ...(update.freckles ? { freckles: update.freckles } : {}) };
  }
  return { ...current, hair, hairColor, ...(age > 0 && current.hairColor !== hairColor ? { dyed: true } : {}) };
}

export const appearancePreview = (current: Appearance, draft: Appearance, age: number) =>
  canEditFace(age) ? mergeAppearance(current, draft) : mergeAppearance(current, { hair: draft.hair, hairColor: draft.hairColor }, age);

export function appearanceChanged(current: Appearance, next: Appearance, hairOnly: boolean) {
  const keys = hairOnly ? hairFields : [...hairFields, ...faceFields];
  return keys.some((key) => current[key] !== next[key]) || !hairOnly &&
    (current.skin !== next.skin || (current.eyebrows ?? 'Classic') !== (next.eyebrows ?? 'Classic') ||
      (current.freckles ?? 'None') !== (next.freckles ?? 'None'));
}
