import type { Appearance } from '../engine/appearance.ts';
import type { Gender } from '../engine/types.ts';
import { avatarComponentSlots, avatarLayerPaletteFamilies, avatarManifest, avatarSlots } from './avatarManifest.ts';
import type { AvatarComponent, AvatarManifest, AvatarSelection, AvatarSlot, AvatarTemplate, AvatarTemplateId } from './avatarManifest.ts';
import { avatarBackgrounds, avatarVariantFile } from './avatarPalettes.ts';
import type { AvatarPalettes } from './avatarPalettes.ts';
import { portraitAge } from './portrait.ts';

export type AvatarSource<T> = (file: string) => T | undefined;
export type AvatarFrame = { x: number; y: number; width: number; height: number };
export type AvatarLayer<T> = { id: string; slot: AvatarSlot; source: T; frame: AvatarFrame };
export type AvatarScene<T> = { template: AvatarTemplate; layers: AvatarLayer<T>[]; issues: string[]; background?: string };

export function composeAvatar<T>(
  templateId: AvatarTemplateId, selection: AvatarSelection, sourceFor: AvatarSource<T>, manifest = avatarManifest, palettes?: AvatarPalettes,
): AvatarScene<T> {
  const template = manifest.templates[templateId];
  const layers: AvatarLayer<T>[] = [];
  const issues: string[] = [];
  for (const slot of avatarSlots) {
    const id = selection[slot] ?? (slot === 'head' ? template.base : undefined);
    if (!id) continue;
    const asset = manifest.layers[id];
    if (!asset || asset.slot !== slot || !asset.templates.includes(templateId)) {
      issues.push(`${id} is incompatible with ${template.label} in ${slot}.`);
      continue;
    }
    const palette = asset.palette;
    const family = avatarLayerPaletteFamilies[slot];
    if (palettes && family && palette?.family !== family) {
      issues.push(`${asset.label} is missing its ${family} palette mapping.`);
      continue;
    }
    let file = asset.file;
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
    layers.push({ id, slot, source, frame: { x: targetX - pivotX * scale, y: targetY - pivotY * scale, width: width * scale, height: height * scale } });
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

export function resolveAvatarAppearance<T>(
  templateId: AvatarTemplateId, appearance: Appearance, sourceFor: AvatarSource<T>, manifest = avatarManifest,
): AvatarScene<T> {
  const catalog = manifest.catalog[templateId];
  const choices = avatarComponentChoices(appearance);
  const selection: AvatarSelection = {};
  const issues: string[] = [];
  for (const component of Object.keys(choices) as AvatarComponent[]) {
    const choice = choices[component];
    if (choice === undefined) continue;
    const mappings = catalog?.[component];
    const group = mappings && Object.hasOwn(mappings, choice) ? mappings[choice] : undefined;
    const slots: readonly AvatarSlot[] = avatarComponentSlots[component];
    const bareHead = component === 'hair' && choice === 'Bald';
    if (!group || (!bareHead && !group[slots[0]!])) {
      issues.push(`No PNG mapping for ${component}: ${choice}.`);
      continue;
    }
    for (const [slot, id] of Object.entries(group) as [AvatarSlot, string][]) {
      if (!slots.includes(slot)) {
        issues.push(`${component}: ${choice} cannot use the ${slot} slot.`);
      } else {
        selection[slot] = id;
      }
    }
  }
  const color = avatarBackgrounds[appearance.background];
  if (color === undefined) issues.push(`No background palette for ${appearance.background}.`);
  const scene = composeAvatar(templateId, selection, sourceFor, manifest, {
    hair: appearance.hairColor, eye: appearance.eyeColor, skin: appearance.skin,
  });
  return {
    ...scene,
    background: color === undefined ? undefined : `#${color.toString(16).padStart(6, '0')}`,
    issues: [...issues, ...scene.issues],
  };
}

export function avatarFramePercent(frame: AvatarFrame, template: AvatarTemplate) {
  const [width, height] = template.size;
  return {
    left: `${frame.x / width * 100}%` as const, top: `${frame.y / height * 100}%` as const,
    width: `${frame.width / width * 100}%` as const, height: `${frame.height / height * 100}%` as const,
  };
}

export function playableAvatar<T>(
  appearance: Appearance, age: number, gender: Gender, sourceFor: AvatarSource<T>, manifest: AvatarManifest = avatarManifest,
) {
  if (gender === 'nonbinary' || portraitAge(age) !== 'adult') return undefined;
  const templateId = gender === 'man' ? 'adult-male' : 'adult-female';
  if (!manifest.catalog[templateId]) return undefined;
  const scene = resolveAvatarAppearance(templateId, appearance, sourceFor, manifest);
  return scene.issues.length ? undefined : scene;
}
