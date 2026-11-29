import type { Appearance } from '../engine/appearance.ts';
import type { Gender } from '../engine/types.ts';
import { avatarManifest, avatarSlots } from './avatarManifest.ts';
import type { AvatarManifest, AvatarSelection, AvatarSlot, AvatarTemplate, AvatarTemplateId } from './avatarManifest.ts';
import { portraitAge } from './portrait.ts';

export type AvatarSource<T> = (file: string) => T | undefined;
export type AvatarFrame = { x: number; y: number; width: number; height: number };
export type AvatarLayer<T> = { id: string; slot: AvatarSlot; source: T; frame: AvatarFrame };
export type AvatarScene<T> = { template: AvatarTemplate; layers: AvatarLayer<T>[]; issues: string[] };

export function composeAvatar<T>(
  templateId: AvatarTemplateId, selection: AvatarSelection, sourceFor: AvatarSource<T>, manifest = avatarManifest,
): AvatarScene<T> {
  const template = manifest.templates[templateId];
  const layers: AvatarLayer<T>[] = [];
  const issues: string[] = [];
  for (const slot of avatarSlots) {
    const id = slot === 'head' ? template.base : selection[slot];
    if (!id) continue;
    const asset = manifest.layers[id];
    if (!asset || asset.slot !== slot || !asset.templates.includes(templateId)) {
      issues.push(`${id} is incompatible with ${template.label} in ${slot}.`);
      continue;
    }
    const source = sourceFor(asset.file);
    if (source === undefined) {
      issues.push(`Missing PNG: ${asset.file}`);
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
  const recipe = manifest.recipes.find((candidate) => candidate.enabled !== false && candidate.template === templateId && candidate.matches(appearance));
  if (!recipe) return undefined;
  const scene = composeAvatar(templateId, recipe.selection, sourceFor, manifest);
  const required: AvatarSlot[] = ['head', 'outfit', 'eyebrows', 'eyes', 'nose', 'mouth'];
  if (appearance.hair !== 'Bald') required.push('frontHair');
  if (appearance.beard && appearance.beard !== 'Clean Shaven') required.push('facialHair');
  if (appearance.wear?.hat || appearance.accessories && appearance.accessories.hat !== 'None') required.push('headwear');
  if (appearance.wear?.glasses || appearance.accessories && appearance.accessories.glasses !== 'None') required.push('glasses');
  if (appearance.wear?.ear || appearance.piercing) required.push('earrings');
  if (appearance.wear?.neck) required.push('neckAccessory');
  if (appearance.tattoo) required.push('tattoo');
  if (appearance.makeup) required.push('makeup');
  if (scene.issues.length || !required.every((slot) => scene.layers.some((layer) => layer.slot === slot))) return undefined;
  return scene;
}
