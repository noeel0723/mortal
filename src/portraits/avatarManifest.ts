import type { Appearance } from '../engine/appearance.ts';

export type AvatarPoint = readonly [x: number, y: number];
export type AvatarSize = readonly [width: number, height: number];
export type AvatarTemplateId = 'adult-male' | 'adult-female';

export const anchorLabels = {
  origin: 'Canvas origin',
  crown: 'Crown',
  leftBrow: 'Left brow',
  rightBrow: 'Right brow',
  leftEye: 'Left eye center',
  rightEye: 'Right eye center',
  bridge: 'Eyewear bridge',
  nose: 'Nose tip',
  mouth: 'Mouth center',
  leftLobe: 'Left earlobe',
  rightLobe: 'Right earlobe',
  chin: 'Chin',
  neck: 'Collar center',
  leftCollar: 'Left collar join',
  rightCollar: 'Right collar join',
} as const;
export type AvatarAnchor = keyof typeof anchorLabels;

export const avatarSlots = [
  'backHair', 'outfit', 'head', 'collar', 'tattoo', 'makeup', 'eyebrows', 'eyes', 'nose', 'mouth',
  'facialHair', 'neckAccessory', 'earrings', 'glasses', 'frontHair', 'headwear',
] as const;
export type AvatarSlot = typeof avatarSlots[number];
export type AvatarSelection = Partial<Record<Exclude<AvatarSlot, 'head'>, string>>;

export type AvatarTemplate = {
  label: string;
  size: AvatarSize;
  base: string;
  reference: { file: string; size: AvatarSize };
  anchors: Readonly<Record<AvatarAnchor, AvatarPoint>>;
};

export type AvatarLayerAsset = {
  label: string;
  file: string;
  size: AvatarSize;
  slot: AvatarSlot;
  templates: readonly AvatarTemplateId[];
  anchor: AvatarAnchor;
  pivot: AvatarPoint;
  scale?: number;
};

export type AvatarRecipe = {
  template: AvatarTemplateId;
  // Register only combinations fully represented by the supplied PNGs.
  matches: (appearance: Appearance) => boolean;
  selection: AvatarSelection;
};

export type AvatarManifest = {
  templates: Readonly<Record<AvatarTemplateId, AvatarTemplate>>;
  layers: Readonly<Record<string, AvatarLayerAsset>>;
  recipes: readonly AvatarRecipe[];
};

const adultSize = [1254, 1254] as const;

export const avatarManifest: AvatarManifest = {
  templates: {
    'adult-male': {
      label: 'Male adult',
      size: adultSize,
      base: 'male-adult-head',
      reference: { file: 'references/male_reference.png', size: adultSize },
      anchors: {
        origin: [0, 0], crown: [626, 195], leftBrow: [516, 553], rightBrow: [736, 553],
        leftEye: [518, 620], rightEye: [734, 620], bridge: [626, 611], nose: [626, 724], mouth: [626, 788],
        leftLobe: [418, 705], rightLobe: [834, 705], chin: [626, 899],
        neck: [626, 1011], leftCollar: [494, 963], rightCollar: [758, 963],
      },
    },
    'adult-female': {
      label: 'Female adult',
      size: adultSize,
      base: 'female-adult-head',
      reference: { file: 'references/female_reference.png', size: [1200, 1200] },
      anchors: {
        origin: [0, 0], crown: [627, 193], leftBrow: [493, 525], rightBrow: [761, 525],
        leftEye: [493, 615], rightEye: [761, 615], bridge: [627, 603], nose: [627, 725], mouth: [627, 795],
        leftLobe: [423, 702], rightLobe: [831, 702], chin: [627, 894],
        neck: [627, 1000], leftCollar: [515, 955], rightCollar: [739, 955],
      },
    },
  },
  layers: {
    'male-adult-head': {
      label: 'Male base head', file: 'references/male_adult_base.png', size: adultSize,
      slot: 'head', templates: ['adult-male'], anchor: 'origin', pivot: [0, 0],
    },
    'female-adult-head': {
      label: 'Female base head', file: 'references/female_adult_base.png', size: adultSize,
      slot: 'head', templates: ['adult-female'], anchor: 'origin', pivot: [0, 0],
    },
  },
  recipes: [],
};
