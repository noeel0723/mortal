import type { Appearance } from '../engine/appearance.ts';
import type { AvatarTemplateId } from './avatarManifest.ts';

const basicCrewneck = ['Bald', 'Tousled', 'Crop', 'Sweep'] as const satisfies readonly Appearance['hair'][];

// Reviewed in the web workbench with original and dark skin palettes.
export const infantOutfitReviews: Readonly<Partial<Record<AvatarTemplateId, Readonly<Record<string, readonly Appearance['hair'][]>>>>> = {
  'infant-male': { 0: basicCrewneck },
  'infant-female': { 0: basicCrewneck },
};
