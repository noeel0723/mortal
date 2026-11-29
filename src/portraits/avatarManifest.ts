import type { Appearance } from '../engine/appearance.ts';
import type { AvatarPaletteAsset, AvatarPaletteFamily } from './avatarPalettes.ts';
import { malePackFrames } from './malePackFrames.ts';
import { maleFacialFrames } from './maleFacialFrames.ts';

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
  'backHair', 'outfit', 'head', 'collar', 'tattoo', 'makeup', 'freckles', 'eyebrows', 'eyes', 'nose', 'mouth',
  'facialHair', 'neckAccessory', 'earrings', 'piercing', 'glasses', 'frontHair', 'headwear',
] as const;
export type AvatarSlot = typeof avatarSlots[number];
export type AvatarSelection = Partial<Record<AvatarSlot, string>>;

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
  sourceFile?: string;
  size: AvatarSize;
  slot: AvatarSlot;
  templates: readonly AvatarTemplateId[];
  anchor: AvatarAnchor;
  pivot: AvatarPoint;
  scale?: number;
  palette?: AvatarPaletteAsset;
};

export const avatarComponentSlots = {
  head: ['head'],
  hair: ['frontHair', 'backHair'],
  eyes: ['eyes'],
  eyebrows: ['eyebrows'],
  nose: ['nose'],
  mouth: ['mouth'],
  beard: ['facialHair'],
  outfit: ['outfit', 'collar'],
  hat: ['headwear'],
  glasses: ['glasses'],
  ear: ['earrings'],
  neck: ['neckAccessory'],
  makeup: ['makeup'],
  freckles: ['freckles'],
  tattoo: ['tattoo'],
  piercing: ['piercing'],
} as const satisfies Record<string, readonly AvatarSlot[]>;
export type AvatarComponent = keyof typeof avatarComponentSlots;
export type AvatarCatalog = Partial<Record<AvatarComponent, Readonly<Record<string, AvatarSelection>>>>;

export const avatarLayerPaletteFamilies: Partial<Record<AvatarSlot, AvatarPaletteFamily>> = {
  head: 'skin', nose: 'skin', mouth: 'skin', freckles: 'skin',
  frontHair: 'hair', backHair: 'hair', eyebrows: 'hair', facialHair: 'hair',
  eyes: 'eye',
};

export type AvatarManifest = {
  templates: Readonly<Record<AvatarTemplateId, AvatarTemplate>>;
  layers: Readonly<Record<string, AvatarLayerAsset>>;
  catalog: Readonly<Partial<Record<AvatarTemplateId, AvatarCatalog>>>;
};

const adultSize = [1254, 1254] as const;
const hairPalette: AvatarPaletteAsset = { family: 'hair', original: 'Copper', variants: ['Ink', 'Chestnut', 'Honey', 'Ash', 'Plum'] };
const eyePalette: AvatarPaletteAsset = { family: 'eye', original: 'Amber', variants: ['Brown', 'Blue', 'Green', 'Gray', 'Violet'] };
const skinPalette: AvatarPaletteAsset = { family: 'skin', original: 0, variants: [1, 2, 3, 4, 5] };
const maleAnchors = {
  origin: [0, 0], crown: [626, 195], leftBrow: [516, 560], rightBrow: [736, 560],
  leftEye: [526, 618], rightEye: [737, 618], bridge: [632, 609], nose: [626, 730], mouth: [626, 793],
  leftLobe: [418, 705], rightLobe: [834, 705], chin: [626, 899],
  neck: [626, 1011], leftCollar: [494, 963], rightCollar: [758, 963],
} as const;

const maleHairstyles = {
  'Side Part': { frontHair: 'hair_male_side_part_front' },
  'Buzz Cut': { frontHair: 'hair_male_buzz_cut_front' },
  'French Crop': { frontHair: 'hair_male_french_crop_front' },
  'Two Block': { frontHair: 'hair_male_two_block_front' },
  'Taper Fade': { frontHair: 'hair_male_taper_fade_front' },
  Curtains: { frontHair: 'hair_male_curtains_front' },
  'Low Fade': { frontHair: 'hair_male_low_fade_front' },
  Mullet: { frontHair: 'hair_male_mullet_front', backHair: 'hair_male_mullet_back' },
} as const satisfies Partial<Record<Appearance['hair'], { frontHair: keyof typeof malePackFrames; backHair?: keyof typeof malePackFrames }>>;

const preparedMaleFrames = { ...malePackFrames, ...maleFacialFrames };

function preparedMaleLayer(id: keyof typeof preparedMaleFrames, label: string, slot: AvatarSlot, anchor: AvatarAnchor,
  sourceFile: string, palette?: AvatarPaletteAsset): AvatarLayerAsset {
  const [x, y, width, height] = preparedMaleFrames[id];
  const [anchorX, anchorY] = maleAnchors[anchor];
  return {
    label, file: `layers/aligned/${id}.png`, sourceFile, size: [width, height],
    slot, templates: ['adult-male'], anchor, pivot: [anchorX - x, anchorY - y], palette,
  };
}

const maleHairPack = Object.fromEntries(Object.entries(maleHairstyles).flatMap(([label, group]) =>
  (Object.entries(group) as ['frontHair' | 'backHair', keyof typeof malePackFrames][]).map(([slot, id]) =>
    [id, preparedMaleLayer(id, slot === 'backHair' ? `${label} rear hair` : label, slot, 'crown', `layers/hair/${id}.png`, hairPalette)])));
const blueLayersSource = 'layers/outfits/outfit_male_blue_layers.png';

function preparedMaleFacialGroup(slot: AvatarSlot, anchor: AvatarAnchor, palette: AvatarPaletteAsset, folder: string,
  artwork: Record<string, keyof typeof maleFacialFrames>) {
  const entries = Object.entries(artwork);
  return {
    layers: Object.fromEntries(entries.map(([label, id]) =>
      [id, preparedMaleLayer(id, label, slot, id === 'facial_hair_male_mustache' ? 'mouth' : anchor, `layers/${folder}/${id}.png`, palette)])),
    choices: Object.fromEntries(entries.map(([label, id]) => [label, { [slot]: id }])),
  };
}

const eyes = preparedMaleFacialGroup('eyes', 'leftEye', eyePalette, 'eyes', {
  Round: 'eyes_male_round_amber', Soft: 'eyes_male_soft_amber',
});
const brows = preparedMaleFacialGroup('eyebrows', 'leftBrow', hairPalette, 'eyebrows', {
  Arched: 'eyebrows_male_arched', Straight: 'eyebrows_male_straight',
});
const noses = preparedMaleFacialGroup('nose', 'nose', skinPalette, 'noses', {
  Straight: 'nose_male_straight', Wide: 'nose_male_wide', Upturned: 'nose_male_upturned',
});
const mouths = preparedMaleFacialGroup('mouth', 'mouth', skinPalette, 'mouths', {
  Smile: 'mouth_male_smile', Full: 'mouth_male_full', Small: 'mouth_male_small',
});
const beard = preparedMaleFacialGroup('facialHair', 'chin', hairPalette, 'facial-hair', {
  'Light Stubble': 'facial_hair_male_light_stubble', 'Heavy Stubble': 'facial_hair_male_heavy_stubble',
  Mustache: 'facial_hair_male_mustache', Goatee: 'facial_hair_male_goatee',
  'Short Beard': 'facial_hair_male_short_beard', 'Full Beard': 'facial_hair_male_full_beard',
});
const freckles = preparedMaleFacialGroup('freckles', 'bridge', skinPalette, 'freckles', {
  Freckles: 'freckles_male_natural',
});

export const completeMaleFace = {
  eyebrows: 'male-classic-eyebrows',
  eyes: 'male-almond-amber-eyes',
  nose: 'male-button-nose',
  mouth: 'male-natural-mouth',
} as const satisfies AvatarSelection;

export const completeMaleAvatar = {
  ...completeMaleFace,
  backHair: 'male-tousled-back',
  outfit: 'male-formal-suit',
  collar: 'male-formal-collar',
  frontHair: 'male-tousled-front',
} as const satisfies AvatarSelection;

export const maleAvatarDefaults: Appearance = {
  hair: 'Tousled', hairColor: 'Copper', eyes: 'Almond', eyeColor: 'Amber', nose: 'Button', mouth: 'Natural',
  skin: 0, background: 0, outfit: 0,
};

export const avatarManifest: AvatarManifest = {
  templates: {
    'adult-male': {
      label: 'Male adult',
      size: adultSize,
      base: 'male-adult-head',
      reference: { file: 'references/male_reference.png', size: adultSize },
      anchors: maleAnchors,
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
    ...maleHairPack,
    ...eyes.layers, ...brows.layers, ...noses.layers, ...mouths.layers, ...beard.layers, ...freckles.layers,
    'male-sharp-amber-eyes': preparedMaleLayer('eyes_male_sharp_amber', 'Sharp amber', 'eyes', 'leftEye',
      'layers/eyes/eyes_male_sharp_amber.png', eyePalette),
    'male-blue-layers': preparedMaleLayer('outfit_male_blue_layers', 'Blue Layers', 'outfit', 'neck', blueLayersSource),
    'male-blue-collar': preparedMaleLayer('collar_male_blue_layers', 'Blue Layers collar', 'collar', 'neck', blueLayersSource),
    'male-adult-head': {
      label: 'Male base head', file: 'references/male_adult_base.png', size: adultSize,
      slot: 'head', templates: ['adult-male'], anchor: 'origin', pivot: [0, 0], palette: skinPalette,
    },
    'male-almond-amber-eyes': {
      label: 'Almond amber', file: 'layers/aligned/eyes_male_almond_amber.png',
      sourceFile: 'layers/eyes/eyes_male_almond_amber.png', size: [426, 95], slot: 'eyes',
      templates: ['adult-male'], anchor: 'leftEye', pivot: [107, 43], palette: eyePalette,
    },
    'male-classic-eyebrows': {
      label: 'Classic', file: 'layers/aligned/eyebrows_male_classic.png',
      sourceFile: 'layers/eyebrows/eyebrows_male_classic.png', size: [375, 35], slot: 'eyebrows',
      templates: ['adult-male'], anchor: 'leftBrow', pivot: [76, 17], palette: hairPalette,
    },
    'male-button-nose': {
      label: 'Button', file: 'layers/aligned/nose_male_button.png',
      sourceFile: 'layers/noses/nose_male_button.png', size: [42, 29], slot: 'nose',
      templates: ['adult-male'], anchor: 'nose', pivot: [21, 15], palette: skinPalette,
    },
    'male-natural-mouth': {
      label: 'Natural', file: 'layers/aligned/mouth_male_natural.png',
      sourceFile: 'layers/mouths/mouth_male_natural.png', size: [106, 23], slot: 'mouth',
      templates: ['adult-male'], anchor: 'mouth', pivot: [53, 11], palette: skinPalette,
    },
    'male-tousled-back': {
      label: 'Tousled rear hair', file: 'layers/aligned/hair_male_tousled_back.png',
      sourceFile: 'layers/hair/hair_male_tousled_back.png', size: [763, 720], slot: 'backHair',
      templates: ['adult-male'], anchor: 'crown', pivot: [377, 91], palette: hairPalette,
    },
    'male-tousled-front': {
      label: 'Tousled foreground hair', file: 'layers/aligned/hair_male_tousled_front.png',
      sourceFile: 'layers/hair/hair_male_tousled_front.png', size: [760, 623], slot: 'frontHair',
      templates: ['adult-male'], anchor: 'crown', pivot: [380, 92], palette: hairPalette,
    },
    'male-formal-suit': {
      label: 'Formal suit', file: 'layers/aligned/outfit_male_formal_suit.png',
      sourceFile: 'layers/outfits/outfit_male_formal_suit.png', size: [894, 339], slot: 'outfit',
      templates: ['adult-male'], anchor: 'neck', pivot: [453, 96],
    },
    'male-formal-collar': {
      label: 'Formal suit collar', file: 'layers/aligned/collar_male_formal_suit.png',
      sourceFile: 'layers/outfits/outfit_male_formal_suit.png', size: [894, 339], slot: 'collar',
      templates: ['adult-male'], anchor: 'neck', pivot: [453, 96],
    },
    'female-adult-head': {
      label: 'Female base head', file: 'references/female_adult_base.png', size: adultSize,
      slot: 'head', templates: ['adult-female'], anchor: 'origin', pivot: [0, 0],
    },
  },
  catalog: {
    'adult-male': {
      head: { base: { head: 'male-adult-head' } },
      hair: {
        Tousled: { backHair: completeMaleAvatar.backHair, frontHair: completeMaleAvatar.frontHair },
        Bald: {},
        ...maleHairstyles,
      },
      eyes: { Almond: { eyes: completeMaleFace.eyes }, Sharp: { eyes: 'male-sharp-amber-eyes' }, ...eyes.choices },
      eyebrows: { Classic: { eyebrows: completeMaleFace.eyebrows }, ...brows.choices },
      nose: { Button: { nose: completeMaleFace.nose }, ...noses.choices },
      mouth: { Natural: { mouth: completeMaleFace.mouth }, ...mouths.choices },
      beard: beard.choices,
      freckles: freckles.choices,
      outfit: {
        0: { outfit: completeMaleAvatar.outfit, collar: completeMaleAvatar.collar },
        1: { outfit: 'male-blue-layers', collar: 'male-blue-collar' },
      },
    },
  },
};
