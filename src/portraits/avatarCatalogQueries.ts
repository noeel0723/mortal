import type { Appearance } from '../engine/appearance.ts';
import type { Gender } from '../engine/types.ts';
import { avatarManifest, avatarTemplateFor, femaleAvatarDefaults, maleAvatarDefaults } from './avatarManifest.ts';
import type { AvatarComponent, AvatarTemplateId } from './avatarManifest.ts';
import { avatarAppearanceFields } from './avatarOptions.ts';
import { avatarBackgrounds, avatarHairRamps, avatarIrisRamps, avatarSkinTones } from './avatarPalettes.ts';
import { avatarVisualRules } from './avatarCompatibility.ts';
import type { VisualRules } from './avatarCompatibility.ts';
import { resolveAvatarComponents, resolvePlayableAvatar, webAvatarTemplateSupport } from './avatarScene.ts';
import { portraitAgeStages } from './portraitAge.ts';

export const lifespanAvatarTemplates = portraitAgeStages.flatMap(({ id, previewAge }) =>
  (['man', 'woman'] as const).map((gender) => ({ id: avatarTemplateFor(id, gender)!, stage: id, age: previewAge, gender })));

type CatalogSource = (file: string) => string | undefined;
const declaredFile: CatalogSource = (file) => file;
const fittedYouth = /^(infant|child|teen)-/;

export function avatarCombinationRequirements(id: AvatarTemplateId) {
  const template = avatarManifest.templates[id];
  return {
    headwearRequiringFrontHair: template?.headwearRequiringHair ?? [],
    basicOutfitsRequireFrontCollar: fittedYouth.test(id),
    garmentDependencies: template?.outfitDependencies ?? {},
    requiredAgingLayer: template?.aging,
    hairPigmentation: !!template?.hairPigmentation,
    earEquipmentExclusive: true,
  } as const;
}

/** Tests an individual catalog choice with the shared compositor. Joint constraints need a complete Appearance. */
export function avatarCatalogChoices(id: AvatarTemplateId, component: AvatarComponent, sourceFor = declaredFile) {
  const template = lifespanAvatarTemplates.find((entry) => entry.id === id);
  if (!template || !avatarManifest.catalog[id] || !avatarManifest.templates[id]) return [];
  const defaults = template.gender === 'woman' ? femaleAvatarDefaults : maleAvatarDefaults;
  const field = avatarAppearanceFields.find((entry) => entry.component === component);
  const options = component === 'head' ? [{ id: 'base', key: 'base', apply: (appearance: Appearance) => appearance }] : field?.options ?? [];
  return options.flatMap((option) => {
    if (option.key === undefined) return [];
    const appearance = option.apply(defaults);
    const components: AvatarComponent[] = component === 'hat' ? ['head', 'hair', 'hat'] : ['head', component];
    const base = component === 'hat' && id.startsWith('infant-') ? { ...appearance, hair: 'Tousled' as const } : appearance;
    const scene = resolveAvatarComponents(id, base, sourceFor, avatarManifest, [...new Set(components)], template.age);
    const decision = scene.compatibility?.find((row) => row.component === component);
    if (!decision) return [];
    return [{ ...decision, issues: scene.issues }];
  });
}

export function exactAvatarChoices(id: AvatarTemplateId, component: AvatarComponent, sourceFor = declaredFile) {
  return avatarCatalogChoices(id, component, sourceFor).filter(({ status, issues }) => status === 'exact' && !issues.length);
}

export function avatarRepresentations(id: AvatarTemplateId, component: AvatarComponent, sourceFor = declaredFile) {
  return avatarCatalogChoices(id, component, sourceFor).filter(({ status, issues }) =>
    (status === 'substituted' || status === 'represented') && !issues.length);
}

export function compatibleBasicOutfits(id: AvatarTemplateId, sourceFor = declaredFile) {
  return avatarCatalogChoices(id, 'outfit', sourceFor).filter(({ requested, status, issues }) =>
    /^[0-4]$/.test(requested) && (status === 'exact' || status === 'represented') && !issues.length);
}

export function compatibleHairstylesAcross(templates: readonly AvatarTemplateId[], sourceFor = declaredFile) {
  const first = templates[0];
  if (!first) return [];
  const tables = templates.map((id) => avatarCatalogChoices(id, 'hair', sourceFor)
    .filter(({ status, issues }) => ['exact', 'substituted', 'represented'].includes(status) && !issues.length));
  return tables[0]!.filter(({ requested }) => tables.every((choices) => choices.some((choice) => choice.requested === requested)))
    .map(({ requested }) => ({ requested, stages: templates.map((template, index) => ({
      template, decision: tables[index]!.find((choice) => choice.requested === requested)!,
    })) }));
}

export function lifespanPhysicalTraits(templates: readonly AvatarTemplateId[], sourceFor = declaredFile) {
  const traits = ['eyes', 'eyebrows', 'nose', 'mouth', 'freckles'] as const;
  const sets = traits.map((component) => {
    const rows = templates.map((id) => exactAvatarChoices(id, component, sourceFor));
    return [component, (rows[0] ?? []).filter(({ requested }) => rows.every((choices) => choices.some((choice) => choice.requested === requested)))
      .map(({ requested }) => requested)] as const;
  });
  const palettes = templates.map((id) => compatibleAvatarPalettes(id, {
    ...(id.endsWith('-female') ? femaleAvatarDefaults : maleAvatarDefaults), hair: 'Bald',
  }, sourceFor));
  return {
    ...Object.fromEntries(sets) as Record<typeof traits[number], string[]>,
    skin: (palettes[0]?.skin ?? []).filter((value) => palettes.every((entry) => entry.skin.includes(value))),
    eyeColor: (palettes[0]?.eye ?? []).filter((value) => palettes.every((entry) => entry.eye.includes(value))),
    hairColor: (palettes[0]?.hair ?? []).filter((value) => palettes.every((entry) => entry.hair.includes(value))),
  };
}

/** Palette support is measured on the supplied Appearance, including its selected layers and aging context. */
export function compatibleAvatarPalettes(id: AvatarTemplateId, appearance: Appearance, sourceFor = declaredFile) {
  const context = lifespanAvatarTemplates.find((entry) => entry.id === id);
  if (!context) return { skin: [], eye: [], hair: [], background: [] };
  const supports = (changes: Partial<Appearance>) => inspectAvatarAppearance({ ...appearance, ...changes }, context.age, context.gender, sourceFor).resolution.mode === 'png';
  return {
    skin: avatarSkinTones.filter((skin) => supports({ skin })),
    eye: (Object.keys(avatarIrisRamps) as Appearance['eyeColor'][]).filter((eyeColor) => supports({ eyeColor })),
    hair: (Object.keys(avatarHairRamps) as Appearance['hairColor'][]).filter((hairColor) => supports({ hairColor })),
    background: avatarBackgrounds.map((_, index) => index).filter((background) => supports({ background })),
  };
}

/** Isolated catalog eligibility and declared files by default. Supply an inventory to verify actual file availability. */
export function inspectAvatarAppearance(appearance: Appearance, age: number, gender: Gender, sourceFor = declaredFile,
  policy: VisualRules = avatarVisualRules, manifest = avatarManifest) {
  const requiredFiles = new Set<string>();
  const resolution = resolvePlayableAvatar(appearance, age, gender, (file) => {
    requiredFiles.add(file);
    return sourceFor(file);
  }, manifest, lifespanAvatarTemplates.map(({ id }) => id), policy);
  const scene = resolution.mode === 'png' ? resolution.scene : resolution.preview;
  const decisions = scene?.compatibility ?? [];
  const status = resolution.mode === 'procedural' ? 'procedural' : decisions.some((row) => row.status === 'represented') ? 'represented' :
    decisions.some((row) => row.status === 'substituted') ? 'substituted' : 'exact';
  return {
    resolution, decisions, status, requiredFiles: [...requiredFiles].sort(),
    productionEnabled: !!resolution.templateId && webAvatarTemplateSupport.includes(resolution.templateId),
    fallbackReasons: resolution.mode === 'procedural' ? resolution.issues : [],
  } as const;
}
