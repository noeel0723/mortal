import { avatarCombinationRequirements, avatarRepresentations, compatibleBasicOutfits, compatibleHairstylesAcross,
  exactAvatarChoices, inspectAvatarAppearance, lifespanAvatarTemplates, lifespanPhysicalTraits } from '../portraits/avatarCatalogQueries.ts';
import { avatarTemplateFor } from '../portraits/avatarManifest.ts';
import type { AvatarTemplateId } from '../portraits/avatarManifest.ts';
import { avatarBackgrounds } from '../portraits/avatarPalettes.ts';
import { portraitAge } from '../portraits/portraitAge.ts';
import type { PortraitStage } from '../portraits/portraitAge.ts';
import { activeGender, appearanceOptions, facialDetails, generateAppearance, naturalHairColor } from './appearance.ts';
import type { Appearance } from './appearance.ts';
import { seededRandom } from './random.ts';
import type { Contact, Gender } from './types.ts';

type Context = Pick<Contact, 'age' | 'gender'>;
export type NpcPhysicalTraits = Pick<Appearance, 'skin' | 'hairColor' | 'eyeColor' | 'eyes' | 'eyebrows' | 'nose' | 'mouth' | 'freckles'>;
type Weighted<T> = readonly { value: T; weight: number }[];

function appearanceRandom(seed: number, id: string, stream: string) {
  let hash = (seed ^ 0x5bd1e995) >>> 0;
  for (const letter of `npc-appearance:v2:${stream}:${id}`) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return seededRandom(hash);
}

function choose<T>(values: Weighted<T>, roll: number): T | undefined {
  let index = roll * values.reduce((total, { weight }) => total + weight, 0);
  for (const { value, weight } of values) {
    index -= weight;
    if (index < 0) return value;
  }
  return values.at(-1)?.value;
}

function preferredFirst<T>(pool: Weighted<T>, roll: number): T[] {
  const primary = choose(pool, roll);
  if (primary === undefined) return [];
  const values = pool.map(({ value }) => value);
  const offset = values.indexOf(primary);
  return [...values.slice(offset), ...values.slice(0, offset)];
}

function physicalChoices(gender: 'man' | 'woman') {
  const compatible = lifespanPhysicalTraits(lifespanAvatarTemplates.filter((entry) => entry.gender === gender).map(({ id }) => id));
  const allowed = <T extends string>(values: readonly T[], supported: readonly string[]) => values.filter((value) => supported.includes(value));
  return { ...compatible,
    eyes: allowed(appearanceOptions.eyes.values, compatible.eyes), eyebrows: allowed(facialDetails.eyebrows.values, compatible.eyebrows),
    mouth: allowed(appearanceOptions.mouth.values, compatible.mouth), nose: allowed(appearanceOptions.nose.values, compatible.nose),
  };
}

const physicalCache = new Map<'man' | 'woman', ReturnType<typeof physicalChoices>>();
function physicalPool(gender: 'man' | 'woman') {
  let choices = physicalCache.get(gender);
  if (!choices) {
    choices = physicalChoices(gender);
    physicalCache.set(gender, choices);
  }
  return choices;
}

export function generateNpcPhysicalTraitsV2(seed: number, id: string, gender: Gender): NpcPhysicalTraits {
  const random = appearanceRandom(seed, id, 'physical');
  if (gender === 'nonbinary') {
    const { skin, eyeColor, eyes, eyebrows, nose, mouth, freckles } = generateAppearance(seed, id);
    return { skin, hairColor: naturalHairColor(random.next()), eyeColor, eyes, eyebrows, nose, mouth, freckles };
  }
  const pool = physicalPool(gender);
  const pick = <T>(values: readonly T[], fallback: T) => values[random.integer(0, values.length - 1)] ?? fallback;
  return {
    skin: pick(pool.skin, 1),
    hairColor: naturalHairColor(random.next(), pool.hairColor),
    eyeColor: pick(pool.eyeColor, 'Brown'),
    eyes: pick(pool.eyes, 'Almond'),
    eyebrows: pick(pool.eyebrows, 'Classic'),
    nose: pick(pool.nose, 'Button'),
    mouth: pick(pool.mouth, 'Natural'),
    ...(pool.freckles.includes('Freckles') && random.next() < .12 && { freckles: 'Freckles' as const }),
  };
}

type StylePool = {
  hair: Weighted<Appearance['hair']>;
  supportedHair: ReadonlySet<string>;
  outfits: Weighted<number>;
  hats: readonly NonNullable<Appearance['accessories']>['hat'][];
  beards: ReadonlySet<string>;
};
const styleCache = new Map<AvatarTemplateId, StylePool>();
const everydayHats = ['Black Cap', 'White Cap'] as const;

// Indices match the fitted basic garments in each stage's own catalog.
const outfitWeights = {
  infant: { man: [1, 0, 0, 0, 0], woman: [1, 0, 0, 0, 0] },
  child: { man: [10, 5, 7, 2, 5], woman: [9, 8, 6, 4, 3] },
  teen: { man: [5, 5, 8, 10, 7], woman: [9, 6, 7, 10, 4] },
  adult: { man: [4, 7, 8, 6, 5], woman: [4, 8, 7, 6, 4] },
  mature: { man: [6, 10, 7, 3, 0], woman: [6, 11, 8, 0, 0] },
  elder: { man: [9, 12, 5, 0, 0], woman: [9, 12, 5, 0, 0] },
} as const satisfies Record<PortraitStage, Record<'man' | 'woman', readonly [number, number, number, number, number]>>;

const npcVisualGender = (gender: Gender) => activeGender(0, 'legacy-web-portrait', gender);

export function proceduralGroomingChoices(age: number) {
  const supported = new Set((['man', 'woman'] as const).flatMap((gender) => stylePool({ age, gender })?.hair.map(({ value }) => value) ?? []));
  return appearanceOptions.hair.values.filter((value) => supported.has(value));
}

function stylePool({ age, gender }: Context) {
  const stage = portraitAge(age);
  const id = avatarTemplateFor(stage, gender);
  if (!id) return undefined;
  const cached = styleCache.get(id);
  if (cached) return cached;
  const exact = new Set(exactAvatarChoices(id, 'hair').map(({ requested }) => requested));
  const represented = avatarRepresentations(id, 'hair').map(({ requested }) => requested);
  const nearby = lifespanAvatarTemplates.filter((entry) => entry.gender === gender &&
    (stage === 'infant' ? entry.stage === 'infant' || entry.stage === 'child' : entry.stage !== 'infant')).map((entry) => entry.id);
  const continuous = new Set(compatibleHairstylesAcross(nearby).map(({ requested }) => requested));
  const supportedHair = new Set([...exact, ...represented]);
  const hair = appearanceOptions.hair.values.filter((value) => exact.has(value) || (!exact.size && supportedHair.has(value)))
    .map((value) => ({ value, weight: value === 'Bald' ? stage === 'infant' ? 3 : 1 :
      (continuous.has(value) ? 2 : 0) + (stage === 'child' && ['Buzz Cut', 'Mullet', 'Two-Tone Long Layers'].includes(value) ? 2 : 5) }));
  const weights = outfitWeights[stage][npcVisualGender(gender)];
  const outfits = compatibleBasicOutfits(id).flatMap(({ requested, status }) => {
    const value = Number(requested);
    const weight = weights[value] ?? 0;
    return weight > 0 && status === 'exact' ? [{ value, weight }] : [];
  });
  const requirements = avatarCombinationRequirements(id);
  const readyHats = new Set(exactAvatarChoices(id, 'hat').filter(({ assetIds }) =>
    assetIds.every((asset) => !requirements.headwearRequiringFrontHair.includes(asset))).map(({ requested }) => requested));
  const hats = everydayHats.filter((value) => readyHats.has(value));
  const beards = new Set(exactAvatarChoices(id, 'beard').map(({ requested }) => requested));
  const pool = { hair, supportedHair, outfits, hats, beards };
  styleCache.set(id, pool);
  return pool;
}

function compatible(appearance: Appearance, context: Context) {
  return inspectAvatarAppearance(appearance, context.age, context.gender).status !== 'procedural';
}

export function npcBasicOutfit(context: Context, appearance: Appearance, roll: number) {
  if (appearance.wear?.outfit) return appearance.outfit;
  const gender = npcVisualGender(context.gender);
  const pool = stylePool({ ...context, gender });
  if (!pool) return appearance.outfit;
  const existingIssues = new Set(inspectAvatarAppearance(appearance, context.age, gender).fallbackReasons);
  for (const outfit of preferredFirst(pool.outfits, roll)) {
    const fit = inspectAvatarAppearance({ ...appearance, outfit }, context.age, gender);
    if (fit.decisions.some(({ component, status }) => component === 'outfit' && status === 'exact') &&
        fit.fallbackReasons.every((issue) => existingIssues.has(issue))) return outfit;
  }
  return appearance.outfit;
}

export function generateNpcAppearanceV2(seed: number, id: string, context: Context, physical?: NpcPhysicalTraits): Appearance {
  const outfitRoll = appearanceRandom(seed, id, `clothing:${portraitAge(context.age)}`).next();
  const pool = stylePool(context);
  if (!pool) {
    const legacy = generateAppearance(seed, id);
    const choices = proceduralGroomingChoices(context.age);
    const hair = choices.includes(legacy.hair) ? legacy.hair :
      choices[Math.floor(appearanceRandom(seed, id, 'hair').next() * choices.length)] ?? 'Bald';
    const hairColor = physical?.hairColor ?? naturalHairColor(appearanceRandom(seed, id, 'physical').next());
    return { ...legacy, ...physical, hair, hairColor, outfit: npcBasicOutfit(context, legacy, outfitRoll) };
  }
  const hairRoll = appearanceRandom(seed, id, 'hair').next();
  const appearance: Appearance = { ...(physical ?? generateNpcPhysicalTraitsV2(seed, id, context.gender)), hair: choose(pool.hair, hairRoll) ?? 'Bald',
    outfit: choose(pool.outfits, outfitRoll) ?? 0, background: appearanceRandom(seed, id, 'background').integer(0, avatarBackgrounds.length - 1) };
  const result = inspectAvatarAppearance(appearance, context.age, context.gender);
  if (result.status !== 'procedural' || (physical && result.decisions.some(({ component, status }) =>
    ['head', 'eyes', 'eyebrows', 'nose', 'mouth', 'freckles'].includes(component) && ['unresolved', 'invalid-asset'].includes(status)))) return appearance;
  // Recheck the finite styling pool with the same physical identity. Preserve the generated values if no scene is possible.
  for (const hair of preferredFirst(pool.hair, hairRoll)) for (const outfit of preferredFirst(pool.outfits, outfitRoll)) {
    if (hair === appearance.hair && outfit === appearance.outfit) continue;
    const candidate = { ...appearance, hair, outfit };
    if (compatible(candidate, context)) return candidate;
  }
  return appearance;
}

export function progressNpcHairAtBoundary(seed: number, person: Contact, previousAge: number) {
  if (!person.alive || portraitAge(previousAge) === portraitAge(person.age)) return;
  const pool = stylePool(person);
  if (!pool || pool.supportedHair.has(person.appearance.hair)) return;
  const appearance = person.appearance;
  const issues = new Set(inspectAvatarAppearance(appearance, person.age, person.gender).fallbackReasons);
  const roll = appearanceRandom(seed, person.id, `age-transition:${portraitAge(person.age)}`).next();
  for (const hair of preferredFirst(pool.hair, roll)) {
    const candidate = { ...appearance, hair };
    // Existing equipment and unrelated gaps should neither disappear nor block a valid hair-only transition.
    const result = inspectAvatarAppearance(candidate, person.age, person.gender);
    if (result.decisions.some(({ component, status }) => component === 'hair' && status === 'exact') &&
        result.fallbackReasons.every((issue) => issues.has(issue))) {
      person.appearance = candidate;
      return;
    }
  }
}

export function progressNpcAppearanceAtBoundary(seed: number, person: Contact, previousAge: number) {
  const stage = portraitAge(person.age);
  if (!person.alive || portraitAge(previousAge) === stage) return;
  progressNpcHairAtBoundary(seed, person, previousAge);
  const outfit = npcBasicOutfit(person, person.appearance, appearanceRandom(seed, person.id, `clothing:${stage}`).next());
  if (outfit !== person.appearance.outfit) person.appearance = { ...person.appearance, outfit };
}

export function refreshLegacyNpcOutfit(seed: number, person: Contact) {
  const stage = portraitAge(person.age);
  if (!person.alive || person.appearance.wear?.outfit || (stage !== 'mature' && stage !== 'elder')) return;
  if (outfitWeights[stage][npcVisualGender(person.gender)][person.appearance.outfit]) return;
  const outfit = npcBasicOutfit(person, person.appearance, appearanceRandom(seed, person.id, `clothing:${stage}`).next());
  if (outfit !== person.appearance.outfit) person.appearance = { ...person.appearance, outfit };
}

export function npcCatalogGrooming(person: Contact, appearance: Appearance, rolls: { hair: number; outfit: number;
  beard?: Appearance['beard']; hat?: number }): Appearance {
  const pool = stylePool(person);
  if (!pool) return appearance;
  // Grooming cannot repair a fixed face, garment or equipped cosmetic. Skip the search in that case.
  const { decisions } = inspectAvatarAppearance(appearance, person.age, person.gender);
  if (decisions.some(({ status, component }) => ['unresolved', 'invalid-asset'].includes(status) && component !== 'hair' &&
      (component !== 'outfit' || !!appearance.wear?.outfit))) return appearance;
  const hairs = preferredFirst(pool.hair, rolls.hair);
  const outfits = appearance.wear?.outfit ? [appearance.outfit] : preferredFirst(pool.outfits, rolls.outfit);
  for (const hair of hairs) for (const outfit of outfits) {
    let candidate = { ...appearance, hair, outfit };
    if (!compatible(candidate, person)) continue;
    if (rolls.beard && (rolls.beard === 'Clean Shaven' || pool.beards.has(rolls.beard))) {
      const bearded = { ...candidate, beard: rolls.beard };
      if (compatible(bearded, person)) candidate = bearded;
    }
    if (rolls.hat !== undefined && !appearance.wear?.hat && (!appearance.accessories?.hat || appearance.accessories.hat === 'None')) {
      const hat = pool.hats[Math.floor(rolls.hat * (pool.hats.length + 1))];
      if (hat) {
        const covered = { ...candidate, accessories: { ...candidate.accessories, hat, glasses: candidate.accessories?.glasses ?? 'None' } };
        if (compatible(covered, person)) candidate = covered;
      }
    }
    return candidate;
  }
  return appearance;
}
