import { avatarSkinTones } from '../portraits/avatarPalettes.ts';
import { appearanceOptions, facialDetails } from './appearance.ts';
import type { Appearance } from './appearance.ts';
import { generateNpcPhysicalTraitsV2 } from './npcAppearance.ts';
import type { NpcPhysicalTraits } from './npcAppearance.ts';
import { seededRandom } from './random.ts';
import type { Gender } from './types.ts';

export type GeneticTraits = Omit<Required<NpcPhysicalTraits>, 'hairColor'> & { naturalHairColor: Appearance['hairColor'] };
export type GeneticProfile = Readonly<{
  version: 1;
  origin: 'founder' | 'customized' | 'inherited' | 'initialized';
  traits: Readonly<Partial<GeneticTraits>>;
  biologicalParents?: readonly string[];
}>;
export type GeneticParent = { id: string; genetics?: GeneticProfile };

export const geneticTraitOptions = {
  skin: avatarSkinTones, naturalHairColor: appearanceOptions.hairColor.values, eyeColor: appearanceOptions.eyeColor.values,
  eyes: appearanceOptions.eyes.values, eyebrows: facialDetails.eyebrows.values, nose: appearanceOptions.nose.values,
  mouth: appearanceOptions.mouth.values, freckles: facialDetails.freckles.values,
} satisfies { [K in keyof GeneticTraits]: readonly GeneticTraits[K][] };
export const geneticTraitKeys: readonly (keyof GeneticTraits)[] = Object.keys(geneticTraitOptions) as (keyof GeneticTraits)[];
const categoricalKeys = geneticTraitKeys.filter((key) => key !== 'skin');

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validGeneticProfile(value: unknown): value is GeneticProfile {
  if (!record(value) || value.version !== 1 || !['founder', 'customized', 'inherited', 'initialized'].some((origin) => origin === value.origin) ||
      !record(value.traits) || !Object.keys(value.traits).length) return false;
  if (!Object.keys(value).every((key) => ['version', 'origin', 'traits', 'biologicalParents'].includes(key))) return false;
  const parents = value.biologicalParents;
  return Object.entries(value.traits).every(([key, trait]) => Object.hasOwn(geneticTraitOptions, key) &&
    geneticTraitOptions[key as keyof GeneticTraits].some((option) => option === trait)) &&
    (parents === undefined ? value.origin !== 'initialized' : value.origin !== 'founder' && Array.isArray(parents) &&
      parents.length >= 1 && parents.length <= 2 && new Set(parents).size === parents.length &&
      parents.every((id) => typeof id === 'string' && id.length > 0));
}

function snapshot(traits: NpcPhysicalTraits): GeneticTraits {
  return { skin: traits.skin, naturalHairColor: traits.hairColor, eyeColor: traits.eyeColor, eyes: traits.eyes,
    eyebrows: traits.eyebrows ?? 'Classic', nose: traits.nose, mouth: traits.mouth, freckles: traits.freckles ?? 'None' };
}

export function validFounderSnapshot(genetics: unknown, appearance: Appearance | undefined) {
  if (genetics === undefined) return true;
  if (!appearance || !validGeneticProfile(genetics) || genetics.origin !== 'founder') return false;
  const visible = snapshot(appearance);
  return geneticTraitKeys.every((key) => genetics.traits[key] === undefined ||
    (genetics.traits[key] === visible[key] && (key !== 'naturalHairColor' || !appearance.dyed)));
}

function immutableProfile<T extends Partial<GeneticTraits>>(origin: GeneticProfile['origin'], traits: T, parents: readonly string[] = []) {
  return Object.freeze({ version: 1 as const, origin, traits: Object.freeze(traits),
    ...(parents.length && { biologicalParents: Object.freeze([...parents]) }) });
}

export function founderGenetics(appearance: Appearance, origin: 'founder' | 'customized' = 'founder', parents?: readonly string[]): GeneticProfile {
  const { naturalHairColor, ...traits } = snapshot(appearance);
  return immutableProfile(origin, { ...traits, ...(!appearance.dyed && { naturalHairColor }) }, parents);
}

export function initializedLineage(genetics: GeneticProfile, parents: readonly string[]) {
  return immutableProfile('initialized', genetics.traits, parents);
}

export function customizeBirthGenetics(existing: GeneticProfile | undefined, before: Appearance, after: Appearance): GeneticProfile | undefined {
  const previous = snapshot(before), edited = snapshot(after);
  const changed = geneticTraitKeys.filter((key) => previous[key] !== edited[key] && (key !== 'naturalHairColor' || !after.dyed));
  if (!changed.length) return existing;
  const updates = Object.fromEntries(changed.map((key) => [key, edited[key]]));
  return immutableProfile('customized', { ...existing?.traits, ...updates }, existing?.biologicalParents);
}

function inheritanceRandom(seed: number, id: string, trait: string) {
  let hash = seed ^ 0x6cda12f7;
  for (const letter of `phenotype:v1:${trait}:${id}`) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return seededRandom(hash);
}

/** For each trait, an unavailable parental slot contributes a separate deterministic founder value. */
export function inheritPhysicalTraits(seed: number, childId: string, biologicalParents: readonly GeneticParent[], gender: Gender) {
  const parents = [...new Map(biologicalParents.filter(({ id }) => id && id !== childId).map((parent) => [parent.id, parent])).values()]
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).slice(0, 2);
  const independent: [GeneticTraits?, GeneticTraits?] = [];
  function contribution<K extends keyof GeneticTraits>(key: K, slot: 0 | 1) {
    const parent = parents[slot];
    const known = parent?.genetics?.traits[key];
    if (parent && known !== undefined) return { value: known, parent: parent.id, slot };
    const traits = independent[slot] ??= snapshot(generateNpcPhysicalTraitsV2(seed, `phenotype:v1:unknown:${slot}:${childId}`, gender));
    return { value: traits[key], parent: null, slot };
  }
  const from = <K extends Exclude<keyof GeneticTraits, 'skin'>>(key: K) => contribution(key, inheritanceRandom(seed, childId, key).next() < .5 ? 0 : 1);
  const skinSources = [contribution('skin', 0), contribution('skin', 1)] as const;
  const skin = inheritanceRandom(seed, childId, 'skin').integer(
    Math.min(skinSources[0].value, skinSources[1].value), Math.max(skinSources[0].value, skinSources[1].value));
  const sources = Object.fromEntries(categoricalKeys.map((key) => [key, from(key)])) as
    { [K in typeof categoricalKeys[number]]: { value: GeneticTraits[K]; parent: string | null; slot: 0 | 1 } };
  const { naturalHairColor, ...traits } = { skin, ...Object.fromEntries(Object.entries(sources).map(([key, source]) => [key, source.value])) } as GeneticTraits;
  return {
    genetics: immutableProfile('inherited', { ...traits, naturalHairColor }, parents.map(({ id }) => id)),
    physical: { ...traits, hairColor: naturalHairColor } satisfies NpcPhysicalTraits,
    sources, skinSources,
  };
}
