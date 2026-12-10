import type { Appearance } from '../engine/appearance.ts';
import type { Gender } from '../engine/types.ts';
import { elderGrayPigmentFile, grayPigmentFile } from './avatarHairPigmentation.ts';
import type { HairPigmentCrop } from './avatarHairPigmentation.ts';
import { adultAvatarTemplates, avatarComponentSlots, avatarLayerPaletteFamilies, avatarManifest, avatarSlots, avatarTemplateFor } from './avatarManifest.ts';
import type { AvatarComponent, AvatarManifest, AvatarPoint, AvatarSelection, AvatarSlot, AvatarTemplate, AvatarTemplateId, HairBand } from './avatarManifest.ts';
import type { AvatarOutfitContext } from './avatarManifest.ts';
import { avatarBackgrounds, avatarVariantFile } from './avatarPalettes.ts';
import type { AvatarPalettes } from './avatarPalettes.ts';
import { portraitAge } from './portraitAge.ts';
import { portraitAging } from './portraitAging.ts';
import type { PortraitStage } from './portraitAge.ts';
import { avatarVisualRule, avatarVisualRules, baselineAvatarVisualRules, resolveVisualMapping } from './avatarCompatibility.ts';
import type { AvatarCompatibilityDecision, VisualRules } from './avatarCompatibility.ts';

export type AvatarSource<T> = (file: string) => T | undefined;
export type AvatarFrame = { x: number; y: number; width: number; height: number };
export type AvatarLayer<T> = {
  id: string; slot: AvatarSlot; source: T; frame: AvatarFrame; clips?: AvatarFrame[]; clipShape?: readonly AvatarPoint[];
  pigment?: { parent: string; level: number; elder?: true };
};
export type AvatarScene<T> = {
  template: AvatarTemplate; layers: AvatarLayer<T>[]; issues: string[]; background?: string;
  compatibility?: readonly AvatarCompatibilityDecision[];
};
const tuckedNecklaceSlots = avatarSlots.flatMap((slot): AvatarSlot[] =>
  slot === 'neckAccessory' ? [] : slot === 'collar' ? ['neckAccessory', slot] : [slot]);
// Open garments are above tattoo pigment so that opaque straps and fabric
// cover it. Their neck cut also replaces the original flared lower neck.
const openOutfitSlots = avatarSlots.flatMap((slot): AvatarSlot[] =>
  slot === 'outfit' ? [] : slot === 'collar' ? ['outfit', slot] : [slot]);
const tuckedOpenOutfitSlots = openOutfitSlots.flatMap((slot): AvatarSlot[] =>
  slot === 'neckAccessory' ? [] : slot === 'outfit' ? ['neckAccessory', slot] : [slot]);
// Garments with both upperBody (female upper body or neck extension) and a front collar keep
// rear garment behind upperBody & head while placing front collar in front of head.
const occlusionOutfitSlots = avatarSlots.flatMap((slot): AvatarSlot[] =>
  slot === 'upperBody' ? [] : slot === 'outfit' ? ['outfit', 'upperBody'] : [slot]);
const tuckedOcclusionOutfitSlots = occlusionOutfitSlots.flatMap((slot): AvatarSlot[] =>
  slot === 'neckAccessory' ? [] : slot === 'collar' ? ['neckAccessory', slot] : [slot]);
const advancedAgeTemplate = (id: AvatarTemplateId) => id.startsWith('mature-') || id.startsWith('elder-');

function validAperture(points: readonly AvatarPoint[] | undefined, [width, height]: AvatarTemplate['size']) {
  return Array.isArray(points) && points.length >= 3 && points.every((point) => Array.isArray(point) && point.length === 2 &&
    point.every(Number.isFinite) && point[0] >= 0 && point[0] <= width && point[1] >= 0 && point[1] <= height);
}

function pigmentFits([x, y, w, h]: HairPigmentCrop, width: number, height: number) {
  return [x, y, w, h].every(Number.isInteger) && x >= 0 && y >= 0 && w >= 1 && h >= 1 && x + w <= width && y + h <= height;
}

function clipHair(frame: AvatarFrame, bands: readonly HairBand[]) {
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const clips: AvatarFrame[] = [];
  for (const [start, end, firstRow] of bands) {
    const x = Math.max(start, frame.x);
    const width = Math.min(end, right) - x;
    const y = Math.max(firstRow, frame.y);
    if (width <= 0 || y >= bottom) continue;
    const previous = clips.at(-1);
    if (previous && previous.y === y && previous.x + previous.width === x) previous.width += width;
    else clips.push({ x, y, width, height: bottom - y });
  }
  if (clips.length === 1 && clips[0]!.y === frame.y && clips[0]!.width === frame.width) return undefined;
  return clips;
}

export function composeAvatar<T>(
  templateId: AvatarTemplateId, selection: AvatarSelection, sourceFor: AvatarSource<T>, manifest = avatarManifest, palettes?: AvatarPalettes,
  gray = 0,
): AvatarScene<T> {
  const template = manifest.templates[templateId];
  if (!template) throw new Error(`Cannot compose unregistered avatar template ${templateId}.`);
  const layers: AvatarLayer<T>[] = [];
  const issues: string[] = [];
  const advanced = advancedAgeTemplate(templateId);
  if (advanced && !template.aging) {
    issues.push(`Missing required age-detail layer for ${template.label}.`);
  }
  const necklace = selection.neckAccessory && manifest.layers[selection.neckAccessory];
  const outfit = selection.outfit && manifest.layers[selection.outfit];
  const upper = outfit && outfit.templates.includes(templateId) ? outfit.upperBody : undefined;
  const neckAperture = outfit && outfit.templates.includes(templateId) ? outfit.neckAperture : undefined;
  if (advanced && selection.outfit) {
    const required = template.outfitDependencies?.[selection.outfit];
    if (!required) issues.push(`Missing outfit dependency registration for ${selection.outfit}.`);
    else {
      if (required.collar && selection.collar !== required.collar) issues.push(`Missing required collar ${required.collar} for ${selection.outfit}.`);
      if (required.upperBody && (!upper || upper.asset !== required.upperBody ||
        (upper.neckJoin !== undefined && (!Number.isFinite(upper.neckJoin) || upper.neckJoin < 1 || upper.neckJoin >= template.size[1])) ||
        !validAperture(upper.exposedSkin, template.size))) {
        issues.push(`Missing or invalid required upper-body fit ${required.upperBody} for ${selection.outfit}.`);
      }
      if ((required.neckAperture || neckAperture) && !validAperture(neckAperture || undefined, template.size)) {
        issues.push(`Missing or invalid neck aperture for ${selection.outfit}.`);
      }
    }
  }
  if (advanced && gray && (selection.frontHair || selection.backHair) && !template.hairPigmentation) {
    issues.push(`Missing required hair pigmentation registration for ${template.label}.`);
  }
  const unsupportedHeadwear = selection.headwear && !selection.frontHair &&
    template.headwearRequiringHair?.includes(selection.headwear);
  if (unsupportedHeadwear) issues.push(`${manifest.layers[selection.headwear!]?.label ?? selection.headwear} requires fitted hair.`);
  const tuckNecklace = !!(necklace && necklace.tuckedFile && outfit && !outfit.necklaceOverCollar);
  const hasFrontCollar = Boolean(selection.collar);
  const slots = upper
    ? (hasFrontCollar
      ? (tuckNecklace ? tuckedOcclusionOutfitSlots : occlusionOutfitSlots)
      : (tuckNecklace ? tuckedOpenOutfitSlots : openOutfitSlots))
    : (tuckNecklace ? tuckedNecklaceSlots : avatarSlots);
  for (const slot of slots) {
    if (slot === 'headwear' && unsupportedHeadwear) continue;
    const id = slot === 'aging' ? template.aging :
      slot === 'upperBody' ? upper?.asset : selection[slot] ?? (slot === 'head' ? template.base : undefined);
    if (id === undefined) continue;
    if (!id) continue;
    const asset = manifest.layers[id];
    if (!asset || asset.slot !== slot || !asset.templates.includes(templateId)) {
      issues.push(`${id} is incompatible with ${template.label} in ${slot}.`);
      continue;
    }
    if (!asset.size.every((value) => Number.isInteger(value) && value > 0) ||
        !template.anchors[asset.anchor]?.every(Number.isFinite) || !asset.pivot.every(Number.isFinite) ||
        (asset.scale !== undefined && (!Number.isFinite(asset.scale) || asset.scale <= 0))) {
      issues.push(`Invalid PNG frame: ${id}.`);
      continue;
    }
    const palette = asset.palette;
    const family = avatarLayerPaletteFamilies[slot];
    if ((palettes || slot === 'aging') && family && palette?.family !== family) {
      issues.push(`${asset.label} is missing its ${family} palette mapping.`);
      continue;
    }
    let file = slot === 'neckAccessory' && tuckNecklace ? asset.tuckedFile! : asset.file;
    if (palettes && palette) {
      const value = palettes[palette.family];
      if (value !== palette.original) {
        if (!palette.variants.includes(value)) {
          issues.push(`${asset.label} has no ${palette.family} palette for ${value}.`);
          continue;
        }
        file = avatarVariantFile(asset.file, palette.family, value);
      }
    }
    const source = sourceFor(file);
    if (source === undefined) {
      issues.push(`Missing PNG: ${file}`);
      continue;
    }
    const scale = asset.scale ?? 1;
    const [targetX, targetY] = template.anchors[asset.anchor];
    const [pivotX, pivotY] = asset.pivot;
    const [width, height] = asset.size;
    const [dx, dy] = (selection.frontHair && asset.hairOffsets?.[selection.frontHair]) || [0, 0];
    const frame = { x: targetX - pivotX * scale + dx, y: targetY - pivotY * scale + dy, width: width * scale, height: height * scale };
    const [canvasWidth, canvasHeight] = template.size;
    if (slot === 'aging' && (frame.x < 0 || frame.y < 0 ||
      frame.x + frame.width > canvasWidth || frame.y + frame.height > canvasHeight)) {
      issues.push(`Invalid PNG frame: ${id} extends outside the template.`);
      continue;
    }
    const clipShape: AvatarLayer<T>['clipShape'] = slot === 'upperBody' ? upper?.exposedSkin : upper?.neckJoin !== undefined && slot === 'head' ?
      [[0, 0], [canvasWidth, 0], [canvasWidth, upper.neckJoin], [0, upper.neckJoin]] : slot === 'head' ? neckAperture : undefined;
    layers.push({ id, slot, source, ...(clipShape && { clipShape }), frame });
    if (!gray || !template.hairPigmentation || (slot !== 'frontHair' && slot !== 'backHair')) continue;
    if (!asset.grayPigment || (slot === 'frontHair' && ![1, 2, 3, 4].every((rank) => asset.grayPigment?.some(([level]) => level === rank)))) {
      issues.push(`No gray pigment mapping for ${id}.`);
      continue;
    }
    const seen = new Set<number>();
    const appendPigment = ([x, y, w, h]: HairPigmentCrop, level: number, elder?: true) => {
      const path = elder ? elderGrayPigmentFile(id) : grayPigmentFile(id, level);
      const pigmentSource = sourceFor(path);
      if (pigmentSource === undefined) {
        issues.push(`Missing PNG: ${path}`);
        return;
      }
      layers.push({
        id: `${id}${elder ? '.elder' : ''}.gray-${level}`, slot, source: pigmentSource, pigment: { parent: id, level, ...(elder && { elder }) },
        frame: { x: frame.x + x * scale, y: frame.y + y * scale, width: w * scale, height: h * scale },
      });
    };
    for (const [level, ...crop] of asset.grayPigment) {
      if (!Number.isInteger(level) || level < 1 || level > 4 || seen.has(level) || !pigmentFits(crop, width, height)) {
        issues.push(`Invalid gray pigment frame: ${id} at level ${level}.`);
        continue;
      }
      seen.add(level);
      if (level <= gray) appendPigment(crop, level);
    }
    if (gray === 4 && templateId.startsWith('elder-')) {
      const extra = template.elderGray4?.[id];
      if (extra === undefined) issues.push(`Missing Elder gray level 4 registration for ${id}.`);
      else if (extra && !pigmentFits(extra, width, height)) issues.push(`Invalid Elder gray pigment frame: ${id} at level 4.`);
      else if (extra) appendPigment(extra, gray, true);
    }
  }
  const hat = layers.find(({ slot }) => slot === 'headwear');
  const bands = hat && manifest.layers[hat.id]?.hairOcclusion;
  if (bands) for (const layer of layers) {
    if (layer.slot === 'backHair' || layer.slot === 'frontHair') layer.clips = clipHair(layer.frame, bands);
  }
  return { template, layers, issues };
}

export function avatarComponentChoices(appearance: Appearance): Record<AvatarComponent, string | undefined> {
  const { wear, accessories } = appearance;
  const hat = wear?.hat ?? accessories?.hat;
  const glasses = wear?.glasses ?? accessories?.glasses;
  return {
    head: 'base',
    hair: appearance.hair,
    eyes: appearance.eyes,
    eyebrows: appearance.eyebrows ?? 'Classic',
    nose: appearance.nose,
    mouth: appearance.mouth,
    beard: appearance.beard === 'Clean Shaven' ? undefined : appearance.beard,
    outfit: wear?.outfit ?? String(appearance.outfit),
    hat: hat === 'None' ? undefined : hat,
    glasses: glasses === 'None' ? undefined : glasses,
    ear: wear?.ear,
    neck: wear?.neck,
    makeup: appearance.makeup ? 'On' : undefined,
    freckles: appearance.freckles === 'Freckles' ? 'Freckles' : undefined,
    tattoo: appearance.tattoo,
    piercing: appearance.piercing,
  };
}

export const avatarFaceComponents = ['head', 'eyes', 'eyebrows', 'nose', 'mouth'] as const satisfies readonly AvatarComponent[];
export const avatarHairstyleComponents = [...avatarFaceComponents, 'hair'] as const satisfies readonly AvatarComponent[];
export const avatarPrototypeComponents = [...avatarHairstyleComponents, 'outfit'] as const satisfies readonly AvatarComponent[];

export function resolveAvatarFace<T>(
  templateId: AvatarTemplateId, appearance: Appearance, sourceFor: AvatarSource<T>, manifest = avatarManifest,
): AvatarScene<T> {
  return resolveAvatarComponents(templateId, appearance, sourceFor, manifest, avatarFaceComponents);
}

export function resolveAvatarHairstyle<T>(
  templateId: AvatarTemplateId, appearance: Appearance, sourceFor: AvatarSource<T>, manifest = avatarManifest, age?: number,
): AvatarScene<T> {
  return resolveAvatarComponents(templateId, appearance, sourceFor, manifest, avatarHairstyleComponents, age);
}

export function resolveAvatarPrototype<T>(
  templateId: AvatarTemplateId, appearance: Appearance, sourceFor: AvatarSource<T>, manifest = avatarManifest,
): AvatarScene<T> {
  return resolveAvatarAppearance(templateId, appearance, sourceFor, manifest);
}

export function resolveAvatarAppearance<T>(
  templateId: AvatarTemplateId, appearance: Appearance, sourceFor: AvatarSource<T>, manifest = avatarManifest, age?: number, policy = avatarVisualRules,
  context?: AvatarOutfitContext,
): AvatarScene<T> {
  return resolveAvatarComponents(templateId, appearance, sourceFor, manifest, undefined, age, policy, context);
}

export function resolveAvatarComponents<T>(
  templateId: AvatarTemplateId, appearance: Appearance, sourceFor: AvatarSource<T>, manifest: AvatarManifest,
  components?: readonly AvatarComponent[],
  age?: number,
  policy = avatarVisualRules,
  context?: AvatarOutfitContext,
): AvatarScene<T> {
  const catalog = manifest.catalog[templateId];
  const choices = avatarComponentChoices(appearance);
  const selection: AvatarSelection = {};
  const issues: string[] = [];
  const advanced = advancedAgeTemplate(templateId);
  const compatibility: AvatarCompatibilityDecision[] = [];
  const selectedComponents = components ?? Object.keys(choices) as AvatarComponent[];
  const uniform = context && manifest.templates[templateId]?.contextualOutfits?.[context];
  for (const component of selectedComponents) {
    if (uniform && component === 'outfit') {
      Object.assign(selection, uniform);
      continue;
    }
    if (uniform && (component === 'hat' || component === 'neck')) continue;
    const choice = choices[component];
    if (choice === undefined) continue;
    const { group, decision } = resolveVisualMapping(templateId, component, choice, catalog?.[component],
      avatarVisualRule(templateId, component, choice, policy) ?? null);
    compatibility.push(decision);
    const slots: readonly AvatarSlot[] = avatarComponentSlots[component];
    const bareHead = component === 'hair' && choice === 'Bald';
    if (!group || (bareHead ? Object.keys(group).length > 0 : !group[slots[0]!])) {
      if (group) {
        decision.status = 'invalid-asset';
        decision.reason = 'The catalog group is missing a required layer.';
      }
      issues.push(`No PNG mapping for ${component}: ${choice}.`);
      continue;
    }
    for (const [slot, id] of Object.entries(group) as [AvatarSlot, string][]) {
      if (!slots.includes(slot) || typeof id !== 'string' || !id) {
        decision.status = 'invalid-asset';
        decision.reason = 'The catalog group contains an invalid layer assignment.';
        issues.push(`${component}: ${choice} cannot use the ${slot} slot.`);
      } else {
        selection[slot] = id;
      }
    }
  }
  function condition(component: AvatarComponent, reason: string) {
    const decision = compatibility.find((row) => row.component === component);
    if (decision?.status !== 'exact') return;
    decision.status = 'conditional';
    decision.reason = reason;
  }
  if (selection.headwear && !selection.frontHair && manifest.templates[templateId]?.headwearRequiringHair?.includes(selection.headwear)) {
    condition('hat', `${choices.hat} requires fitted front hair.`);
  }
  if (choices.ear && choices.piercing && selectedComponents.includes('ear') && selectedComponents.includes('piercing')) {
    const reason = 'Equipped earrings and piercing cannot be combined.';
    condition('ear', reason);
    condition('piercing', reason);
    issues.push(reason);
  }
  const color = avatarBackgrounds[appearance.background];
  if (color === undefined) issues.push(`No background palette for ${appearance.background}.`);
  const gray = age !== undefined && (advanced || manifest.templates[templateId]?.hairPigmentation) ?
    portraitAging(age, portraitAge(age), appearance).gray : 0;
  const scene = composeAvatar(templateId, selection, sourceFor, manifest, {
    hair: appearance.hairColor, eye: appearance.eyeColor, skin: appearance.skin,
  }, gray);
  const composedIds = new Set(scene.layers.map(({ id }) => id));
  for (const decision of compatibility) {
    if (['exact', 'substituted', 'represented'].includes(decision.status) && decision.assetIds.some((id) => !composedIds.has(id))) {
      decision.status = 'invalid-asset';
      decision.reason = 'One or more mapped PNGs could not compose. See the renderer issues.';
    }
  }
  return {
    ...scene,
    background: color === undefined ? undefined : `#${color.toString(16).padStart(6, '0')}`,
    issues: [...issues, ...scene.issues],
    compatibility,
  };
}

export function avatarFramePercent(frame: AvatarFrame, template: Pick<AvatarTemplate, 'size'>) {
  const [width, height] = template.size;
  return {
    left: `${frame.x / width * 100}%` as const, top: `${frame.y / height * 100}%` as const,
    width: `${frame.width / width * 100}%` as const, height: `${frame.height / height * 100}%` as const,
  };
}

export function avatarClipPath(frame: AvatarFrame, clips: readonly AvatarFrame[] | undefined) {
  if (!clips) return undefined;
  if (!clips.length) return 'inset(100%)';
  const px = (x: number) => `${(x - frame.x) / frame.width * 100}%`;
  const points = ['0% 100%'];
  let end = frame.x;
  for (const clip of clips) {
    if (clip.x > end) points.push(`${px(end)} 100%`, `${px(clip.x)} 100%`);
    const y = (clip.y - frame.y) / frame.height * 100;
    end = clip.x + clip.width;
    points.push(`${px(clip.x)} ${y}%`, `${px(end)} ${y}%`);
  }
  points.push(`${px(end)} 100%`);
  return `polygon(${points.join(', ')})`;
}

export function avatarShapeClipPath(frame: AvatarFrame, points: readonly AvatarPoint[]) {
  return `polygon(${points.map(([x, y]) => `${(x - frame.x) / frame.width * 100}% ${(y - frame.y) / frame.height * 100}%`).join(', ')})`;
}

const defaultAvatarTemplates = ['adult-male'] as const satisfies readonly AvatarTemplateId[];
export type AvatarTemplateSupport = readonly AvatarTemplateId[];
export const webAvatarTemplateSupport: AvatarTemplateSupport = [
  ...adultAvatarTemplates, 'teen-male', 'teen-female', 'infant-male', 'infant-female', 'child-male', 'child-female',
  'mature-male', 'mature-female', 'elder-male', 'elder-female',
];

export type AvatarResolution<T> = { stage: PortraitStage } & (
  { mode: 'png'; templateId: AvatarTemplateId; scene: AvatarScene<T> } |
  { mode: 'procedural'; templateId?: AvatarTemplateId; issues: string[]; preview?: AvatarScene<T> }
);

/** Resolve exactly one age template. A fallback never borrows another stage's anatomy. */
export function resolvePlayableAvatar<T>(
  appearance: Appearance, age: number, gender: Gender, sourceFor: AvatarSource<T>, manifest: AvatarManifest = avatarManifest,
  supported: AvatarTemplateSupport = defaultAvatarTemplates, policy: VisualRules = avatarVisualRules, context?: AvatarOutfitContext,
): AvatarResolution<T> {
  const stage = portraitAge(age);
  const templateId = avatarTemplateFor(stage, gender);
  if (!templateId) return { stage, mode: 'procedural', issues: ['No PNG template is assigned for this gender.'] };
  if (!manifest.templates[templateId]) return { stage, templateId, mode: 'procedural', issues: [`Template ${templateId} is planned, with no registered artwork.`] };
  if (!manifest.catalog[templateId]) return { stage, templateId, mode: 'procedural', issues: [`Template ${templateId} has no appearance catalog.`] };
  if (!supported.includes(templateId)) return { stage, templateId, mode: 'procedural', issues: [`Renderer does not enable ${templateId}.`] };
  const scene = resolveAvatarAppearance(templateId, appearance, sourceFor, manifest, age, policy, context);
  return scene.issues.length ? { stage, templateId, mode: 'procedural', issues: scene.issues, preview: scene } :
    { stage, templateId, mode: 'png', scene };
}

export function playableAvatar<T>(
  appearance: Appearance, age: number, gender: Gender, sourceFor: AvatarSource<T>, manifest: AvatarManifest = avatarManifest,
  capabilities: boolean | AvatarTemplateSupport = false,
) {
  // The original boolean opt-in still enables the two adult templates only.
  const supported = typeof capabilities === 'boolean' ?
    (capabilities ? adultAvatarTemplates : defaultAvatarTemplates) : capabilities;
  const result = resolvePlayableAvatar(appearance, age, gender, sourceFor, manifest, supported,
    typeof capabilities === 'boolean' ? baselineAvatarVisualRules : avatarVisualRules);
  return result.mode === 'png' ? result.scene : undefined;
}
