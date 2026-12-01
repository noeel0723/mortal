import type { Appearance } from '../engine/appearance.ts';
import type { AvatarTemplateId } from './avatarManifest.ts';

const male = ['Bald', 'Tousled', 'Side Part', 'Buzz Cut', 'French Crop', 'Two Block',
  'Taper Fade', 'Curtains', 'Low Fade', 'Mullet'] as const satisfies readonly Appearance['hair'][];
const female = ['Bald', 'Bob', 'Ponytail', 'Short Wolf Cut', 'Bun', 'Braided Shaggy Bob',
  'Butterfly Bob', 'Two-Tone Long Layers'] as const satisfies readonly Appearance['hair'][];

// Recorded per basic outfit after browser review at light and dark palette extremes.
export const childOutfitReviews: Readonly<Partial<Record<AvatarTemplateId, Readonly<Record<string, readonly Appearance['hair'][]>>>>> = {
  'child-male': { 0: male, 1: male, 2: male, 3: male, 4: male },
  'child-female': { 0: female, 1: female, 2: female, 3: female, 4: female },
};
