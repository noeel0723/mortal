import type { Appearance } from '../engine/appearance.ts';
import type { HairPigmentCrop, HairPigmentPass } from './avatarHairPigmentation.ts';
import { matureAgingFrames } from './matureAgingFrames.ts';
import { elderAgingFrames } from './elderAgingFrames.ts';
import { elderHairPigmentFrames } from './elderHairPigmentFrames.ts';
import { justiceUniformFrames, justiceUniformNeckApertures } from './justiceUniformFrames.ts';
import { matureHairPigmentFrames } from './matureHairPigmentFrames.ts';
import { matureFemaleHeadwearRequiringHair, matureWardrobeChoices } from './matureWardrobe.ts';
import type { Gender } from '../engine/types.ts';
import { femaleBasicOutfits, femaleWardrobeArtwork, maleBasicOutfits, piercings, styleItems, tattoos } from '../data/personalStyle.ts';
import type { StyleItem } from '../data/personalStyle.ts';
import type { AvatarPaletteAsset, AvatarPaletteFamily } from './avatarPalettes.ts';
import { malePackFrames } from './malePackFrames.ts';
import { maleFacialFrames } from './maleFacialFrames.ts';
import { maleWardrobeFrames } from './maleWardrobeFrames.ts';
import { maleAccessoryFrames } from './maleAccessoryFrames.ts';
import { maleBodyArtFrames } from './maleBodyArtFrames.ts';
import { femaleAvatarFrames, femaleEyeCenters } from './femaleAvatarFrames.ts';
import { femaleCatalogFrames } from './femaleCatalogFrames.ts';
import { femaleNeckJoin, femaleUpperBodyFrame } from './femaleUpperBodyFrame.ts';
import { femaleWardrobeFrames } from './femaleWardrobeFrames.ts';
import type { PortraitStage } from './portraitAge.ts';
import { teenFacialAnchors, teenFacialFrames } from './teenFacialFrames.ts';
import { childFacialAnchors, childFacialFrames } from './childFacialFrames.ts';
import { infantFacialAnchors, infantFacialFrames } from './infantFacialFrames.ts';
import { infantHairstyleFrames } from './infantHairstyleFrames.ts';
import { infantOutfitFrames } from './infantOutfitFrames.ts';
import { infantOutfitReviews } from './infantOutfitReviews.ts';
import { teenHairstyleFrames } from './teenHairstyleFrames.ts';
import { childHairstyleFrames } from './childHairstyleFrames.ts';
import { teenOutfitFrames } from './teenOutfitFrames.ts';
import { childOutfitFrames } from './childOutfitFrames.ts';
import { teenOutfitReviews } from './teenOutfitReviews.ts';
import { childOutfitReviews } from './childOutfitReviews.ts';
import { bakedBasicOutfitLabels, bakedGameplayOutfits, bakedNeckExtensionAssets } from './bakedGameplayOutfits.ts';
import { expandedHairLayers } from './expandedHairCatalog.ts';

export type AvatarPoint = readonly [x: number, y: number];
export type HairBand = readonly [left: number, right: number, firstVisibleRow: number];
export type AvatarSize = readonly [width: number, height: number];
export type AvatarTemplateId = `${PortraitStage}-${'male' | 'female'}`;
export const adultAvatarTemplates = ['adult-male', 'adult-female'] as const satisfies readonly AvatarTemplateId[];
type AdultAvatarTemplateId = typeof adultAvatarTemplates[number];

export function avatarTemplateFor(stage: PortraitStage, gender: Gender): AvatarTemplateId | undefined {
  if (gender === 'man') return `${stage}-male`;
  if (gender === 'woman') return `${stage}-female`;
  return undefined;
}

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
  'backHair', 'upperBody', 'outfit', 'head', 'aging', 'tattoo', 'collar', 'neckAccessory', 'makeup', 'freckles', 'eyebrows', 'eyes', 'nose', 'mouth',
  'facialHair', 'earrings', 'piercing', 'glasses', 'frontHair', 'headwear',
] as const;
export type AvatarSlot = typeof avatarSlots[number];
export type AvatarSelection = Partial<Record<AvatarSlot, string>>;
const uniformArtwork = { 'police-duty': 'police', 'judicial-duty': 'judge_robe', incarcerated: 'prison_uniform' } as const;
export type AvatarOutfitContext = keyof typeof uniformArtwork;
type OutfitDependencies = { collar?: string; upperBody?: string; neckAperture?: boolean };

export type AvatarTemplate = {
  label: string;
  size: AvatarSize;
  base: string;
  aging?: string;
  hairPigmentation?: boolean;
  elderGray4?: Readonly<Record<string, HairPigmentCrop | null>>;
  outfitDependencies?: Readonly<Record<string, OutfitDependencies>>;
  contextualOutfits?: Readonly<Partial<Record<AvatarOutfitContext, AvatarSelection>>>;
  headwearRequiringHair?: readonly string[];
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
  grayPigment?: readonly HairPigmentPass[];
  hairOcclusion?: readonly HairBand[];
  hairOffsets?: Readonly<Partial<Record<string, AvatarPoint>>>;
  necklaceOverCollar?: boolean;
  tuckedFile?: string;
  upperBody?: { asset: string; exposedSkin: readonly AvatarPoint[]; neckJoin?: number };
  neckAperture?: readonly AvatarPoint[];
};

export const avatarComponentSlots = {
  head: ['head'],
  hair: ['frontHair', 'backHair'],
  eyes: ['eyes'],
  eyebrows: ['eyebrows'],
  nose: ['nose'],
  mouth: ['mouth'],
  beard: ['facialHair'],
  outfit: ['outfit', 'collar', 'upperBody'],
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
  head: 'skin', aging: 'skin', upperBody: 'skin', nose: 'skin', mouth: 'skin', freckles: 'skin',
  frontHair: 'hair', backHair: 'hair', eyebrows: 'hair', facialHair: 'hair',
  eyes: 'eye',
};

export type AvatarManifest = {
  templates: Readonly<Partial<Record<AvatarTemplateId, AvatarTemplate>>>;
  layers: Readonly<Record<string, AvatarLayerAsset>>;
  catalog: Readonly<Partial<Record<AvatarTemplateId, AvatarCatalog>>>;
};

const adultSize = [1254, 1254] as const;
const hairPalette: AvatarPaletteAsset = { family: 'hair', original: 'Copper', variants: ['Black', 'Ink', 'Chestnut', 'Honey', 'Ash', 'Plum'] };
const eyePalette: AvatarPaletteAsset = { family: 'eye', original: 'Amber', variants: ['Brown', 'Blue', 'Green', 'Gray', 'Violet'] };
const skinPalette: AvatarPaletteAsset = { family: 'skin', original: 0, variants: [1, 2, 3, 4, 5] };
type FittedFacialFrame = {
  source: string;
  slot: 'head' | 'eyes' | 'eyebrows' | 'nose' | 'mouth';
  anchor: AvatarAnchor;
  frame: readonly [number, number, number, number];
  choice?: string;
};
type Sex = 'male' | 'female';
function facialCatalog(stage: 'teen' | 'child' | 'infant', sex: Sex, anchors: AvatarTemplate['anchors'],
  frames: Readonly<Record<string, FittedFacialFrame>>) {
  const id = `${stage}-${sex}` as const;
  const base = `${sex}_${stage}_base`;
  const template: AvatarTemplate = {
    label: `${sex === 'male' ? 'Male' : 'Female'} ${stage}`,
    size: adultSize, base, anchors,
    reference: { file: `references/${sex}_${stage}_reference.png`, size: adultSize },
  };
  const catalog: AvatarCatalog = { head: { base: { head: base } } };
  const layers: Record<string, AvatarLayerAsset> = {};
  for (const [assetId, { source, slot, anchor, frame: [x, y, width, height], choice }] of Object.entries(frames)) {
    const [anchorX, anchorY] = anchors[anchor];
    const label = choice ?? `${template.label} base head`;
    layers[assetId] = {
      label, sourceFile: source, file: `layers/aligned/${assetId}.png`,
      slot, anchor, size: [width, height], templates: [id], pivot: [anchorX - x, anchorY - y],
      palette: slot === 'eyes' ? eyePalette : slot === 'eyebrows' ? hairPalette : skinPalette,
    };
    if (choice && slot !== 'head') {
      catalog[slot] = { ...catalog[slot], [choice]: { [slot]: assetId } };
    }
  }
  return { id, template, catalog, layers };
}
const fittedFacialCatalogs = (['male', 'female'] as const).flatMap((sex) => [
  facialCatalog('teen', sex, teenFacialAnchors[sex], teenFacialFrames[sex]),
  facialCatalog('child', sex, childFacialAnchors[sex], childFacialFrames[sex]),
  facialCatalog('infant', sex, infantFacialAnchors[sex], infantFacialFrames[sex]),
]);
const maleAnchors = {
  origin: [0, 0], crown: [626, 195], leftBrow: [516, 560], rightBrow: [736, 560],
  leftEye: [526, 618], rightEye: [737, 618], bridge: [632, 609], nose: [626, 730], mouth: [626, 793],
  leftLobe: [418, 705], rightLobe: [834, 705], chin: [626, 899],
  neck: [626, 1011], leftCollar: [494, 963], rightCollar: [758, 963],
} as const;
const femaleAnchors = {
  origin: [0, 0], crown: [627, 193], leftBrow: [497, 526], rightBrow: [758, 526],
  ...femaleEyeCenters, bridge: [627, 603], nose: [627, 725], mouth: [627, 795],
  leftLobe: [423, 702], rightLobe: [831, 702], chin: [627, 894],
  neck: [627, 1000], leftCollar: [515, 955], rightCollar: [739, 955],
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

type LayerFit = [id: string, frame: readonly [number, number, number, number], label: string, slot: AvatarSlot,
  anchor: AvatarAnchor, sourceFile: string, palette?: AvatarPaletteAsset];

function fittedLayer(template: AdultAvatarTemplateId, [id, [x, y, width, height], label, slot, anchor, sourceFile, palette]: LayerFit): AvatarLayerAsset {
  const [anchorX, anchorY] = (template === 'adult-male' ? maleAnchors : femaleAnchors)[anchor];
  return {
    label, file: `layers/aligned/${id}.png`, sourceFile, size: [width, height],
    slot, templates: [template], anchor, pivot: [anchorX - x, anchorY - y], palette,
  };
}

function fittedMaleLayer(...fit: LayerFit) {
  return fittedLayer('adult-male', fit);
}

function preparedMaleLayer(id: keyof typeof preparedMaleFrames, label: string, slot: AvatarSlot, anchor: AvatarAnchor,
  sourceFile: string, palette?: AvatarPaletteAsset): AvatarLayerAsset {
  return fittedMaleLayer(id, preparedMaleFrames[id], label, slot, anchor, sourceFile, palette);
}

const maleHairPack = Object.fromEntries(Object.entries(maleHairstyles).flatMap(([label, group]) =>
  (Object.entries(group) as ['frontHair' | 'backHair', keyof typeof malePackFrames][]).map(([slot, id]) =>
    [id, preparedMaleLayer(id, slot === 'backHair' ? `${label} rear hair` : label, slot, 'crown', `layers/hair/${id}.png`, hairPalette)])));
const blueLayersSource = 'layers/outfits/basic/adult/male/basic_blue_layers.png';
const formalSuitSource = 'layers/outfits/basic/adult/male/basic_formal_suit.png';
const maleOutfitSources: Partial<Record<keyof typeof maleWardrobeFrames, string>> = {
  basic_hoodie: 'layers/outfits/basic/adult/male/basic_hoodie.png',
  wardrobe_ferrari_jacket: 'layers/outfits/wardrobe/adult/male/ferrari_jacket.png',
  wardrobe_itadori_hoodie: 'layers/outfits/wardrobe/adult/male/hoodie_itadori.png',
  wardrobe_manchester_united: 'layers/outfits/wardrobe/adult/male/manchester_united_jersey.png',
  wardrobe_spidey_hoodie: 'layers/outfits/wardrobe/adult/male/hoodie_spiderman.png',
  wardrobe_spidey_shirt: 'layers/outfits/wardrobe/adult/male/spider_shirt.png',
};

const maleWardrobeArtwork = {
  'casual-tee': 'wardrobe_casual_tee', 'ferrari-jacket': 'wardrobe_ferrari_jacket', 'itadori-hoodie': 'wardrobe_itadori_hoodie',
  'jester-hoodie': 'wardrobe_jester_hoodie', 'korean-tshirt': 'wardrobe_korean_tshirt', 'leather-jacket': 'wardrobe_leather_jacket',
  'manchester-united': 'wardrobe_manchester_united', 'spidey-hoodie': 'wardrobe_spidey_hoodie', 'spidey-shirt': 'wardrobe_spidey_shirt',
  'white-hoodie': 'wardrobe_white_hoodie', 'white-sweatshirt': 'wardrobe_white_sweatshirt',
} as const satisfies Partial<Record<StyleItem, keyof typeof maleWardrobeFrames>>;
const fittedOutfits = [
  [2, maleBasicOutfits[2], 'basic_casual_tee'], [3, maleBasicOutfits[3], 'basic_denim_jacket'], [4, maleBasicOutfits[4], 'basic_hoodie'],
  ...(Object.keys(maleWardrobeArtwork) as (keyof typeof maleWardrobeArtwork)[]).map((id) =>
    [id, styleItems[id].name, maleWardrobeArtwork[id]] as const),
] as const;
const exposedNecklaces = new Set<number | StyleItem>([2, 'casual-tee', 'manchester-united', 'spidey-shirt']);
const outfitLayers = Object.fromEntries(fittedOutfits.flatMap(([choice, name, art]) =>
  (['outfit', 'collar'] as const).map((slot) => {
    const id = `${slot}_male_${art}`;
    const layer = fittedMaleLayer(id, maleWardrobeFrames[art], slot === 'collar' ? `${name} collar` : name,
      slot, 'neck', maleOutfitSources[art] ?? `layers/outfits/outfit_male_${art}.png`);
    if (slot === 'outfit' && exposedNecklaces.has(choice)) layer.necklaceOverCollar = true;
    return [id, layer];
  })));
const outfitChoices = Object.fromEntries(fittedOutfits.map(([id, , art]) =>
  [id, { outfit: `outfit_male_${art}`, collar: `collar_male_${art}` }]));

const maleHeadwear = {
  'Black Cap': ['headwear_male_basic_black_cap', 'Black Cap'],
  'White Cap': ['headwear_male_basic_white_cap', 'White Cap'],
  'New Era Cap': ['headwear_male_basic_newera', 'New Era Cap'],
  Fedora: ['headwear_male_basic_fedora', 'Fedora'],
  'ducati-cap': ['headwear_male_wardrobe_ducati', styleItems['ducati-cap'].name],
  'ferrari-racing-cap': ['headwear_male_wardrobe_ferrari', styleItems['ferrari-racing-cap'].name],
  'monsters-university-cap': ['headwear_male_wardrobe_monster_university', styleItems['monsters-university-cap'].name],
  'mugiwara-straw-hat': ['headwear_male_wardrobe_mugiwara', styleItems['mugiwara-straw-hat'].name],
  'nba-snapback': ['headwear_male_wardrobe_nba', styleItems['nba-snapback'].name],
  'spidey-cap': ['headwear_male_wardrobe_spidey', styleItems['spidey-cap'].name],
} as const;
const maleEyewear = {
  'Cat-Eye Frames': 'eyewear_male_basic_cat_eye',
  'Square Frames': 'eyewear_male_basic_square_frames',
  'Tony Stark Glasses': 'eyewear_male_basic_tony_stark',
  'Round Frames': 'eyewear_male_basic_round_frames',
  Aviators: 'eyewear_male_basic_aviators',
  'Prescription Frames': 'eyewear_male_basic_prescription',
  'tide-frames': 'eyewear_male_wardrobe_tide_frames',
  'dusk-frames': 'eyewear_male_wardrobe_dusk_shades',
} as const;
const hatLayers = Object.fromEntries(Object.values(maleHeadwear).map(([id, label]) => {
  const { frame, bands } = maleAccessoryFrames[id];
  return [id, { ...fittedMaleLayer(id, frame, label, 'headwear', 'crown', `layers/headwear/${id}.png`), hairOcclusion: bands }];
}));
const glassesLayers = Object.fromEntries(Object.entries(maleEyewear).map(([label, id]) =>
  [id, fittedMaleLayer(id, maleAccessoryFrames[id].frame, label === 'tide-frames' || label === 'dusk-frames' ? styleItems[label].name : label,
    'glasses', 'bridge', `layers/eyewear/${id}.png`)]));

function preparedBodyArt(slot: AvatarSlot, folder: string, anchor: AvatarAnchor,
  options: Record<string, readonly [keyof typeof maleBodyArtFrames, string]>) {
  const entries = Object.entries(options);
  return {
    layers: Object.fromEntries(entries.map(([, [id, label]]) => {
      const layer = fittedMaleLayer(id, maleBodyArtFrames[id], label, slot, anchor, `layers/${folder}/${id}.png`);
      if (slot === 'neckAccessory') layer.tuckedFile = `layers/aligned/${id}_tucked.png`;
      return [id, layer];
    })),
    choices: Object.fromEntries(entries.map(([choice, [id]]) => [choice, { [slot]: id }])),
  };
}

const earrings = preparedBodyArt('earrings', 'jewelry', 'leftLobe', {
  'seed-earclips': ['jewelry_male_amber_ear_clips', styleItems['seed-earclips'].name],
  'kite-earclips': ['jewelry_male_kite_ear_clips', styleItems['kite-earclips'].name],
});
const necklaces = preparedBodyArt('neckAccessory', 'jewelry', 'neck', {
  'moon-chain': ['jewelry_male_moon_pendant', styleItems['moon-chain'].name],
  'woven-chain': ['jewelry_male_woven_cord', styleItems['woven-chain'].name],
});
const ink = preparedBodyArt('tattoo', 'tattoos', 'neck', {
  sprig: ['tattoo_male_fern_sprig', tattoos.sprig.name],
  comet: ['tattoo_male_tiny_comet', tattoos.comet.name],
  waves: ['tattoo_male_harbor_waves', tattoos.waves.name],
});
const earPiercings = preparedBodyArt('piercing', 'piercings', 'rightLobe', {
  stud: ['piercing_male_silver_stud', piercings.stud.name],
  ring: ['piercing_male_copper_ring', piercings.ring.name],
  gem: ['piercing_male_blue_gem', piercings.gem.name],
});
const makeup = preparedBodyArt('makeup', 'makeup', 'nose', {
  On: ['makeup_male_natural', 'Natural makeup'],
});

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

export const completeFemaleFace = {
  eyebrows: 'eyebrows_female_classic', eyes: 'eyes_female_almond_amber',
  nose: 'nose_female_button', mouth: 'mouth_female_natural',
} as const satisfies AvatarSelection;
export const completeFemaleAvatar = {
  ...completeFemaleFace,
  backHair: 'hair_female_bob_back', frontHair: 'hair_female_bob_front',
  outfit: 'outfit_female_basic_formal_suit', collar: 'collar_female_basic_formal_suit',
} as const satisfies AvatarSelection;
export const femaleAvatarDefaults: Appearance = {
  hair: 'Bob', hairColor: 'Copper', eyes: 'Almond', eyeColor: 'Amber', eyebrows: 'Classic',
  nose: 'Button', mouth: 'Natural', skin: 0, background: 0, outfit: 0, beard: 'Clean Shaven',
};

function fittedFemaleLayer(id: keyof typeof femaleAvatarFrames, label: string, slot: AvatarSlot, anchor: AvatarAnchor,
  sourceFile: string, palette?: AvatarPaletteAsset) {
  return fittedLayer('adult-female', [id, femaleAvatarFrames[id], label, slot, anchor, `layers/${sourceFile}.png`, palette]);
}

const femaleSuitSource = 'outfits/basic/adult/female/closed/basic_formal_suit';
const upperBodyId = 'body_female_adult_upper';
const femaleLayers = {
  [upperBodyId]: fittedLayer('adult-female', [upperBodyId, femaleUpperBodyFrame, 'Upper body skin', 'upperBody',
    'neck', `layers/bodies/adult/${upperBodyId}.png`, skinPalette]),
  [completeFemaleFace.eyebrows]: fittedFemaleLayer(completeFemaleFace.eyebrows, 'Classic eyebrows', 'eyebrows',
    'leftBrow', 'eyebrows/eyebrows_female_classic', hairPalette),
  [completeFemaleFace.eyes]: fittedFemaleLayer(completeFemaleFace.eyes, 'Almond amber', 'eyes',
    'leftEye', 'eyes/eyes_female_almond_amber', eyePalette),
  [completeFemaleFace.nose]: fittedFemaleLayer(completeFemaleFace.nose, 'Button nose', 'nose',
    'nose', 'noses/nose_female_button', skinPalette),
  [completeFemaleFace.mouth]: fittedFemaleLayer(completeFemaleFace.mouth, 'Natural mouth', 'mouth',
    'mouth', 'mouths/mouth_female_natural', skinPalette),
  [completeFemaleAvatar.backHair]: fittedFemaleLayer(completeFemaleAvatar.backHair, 'Bob rear hair', 'backHair',
    'crown', 'hair/hair_female_bob_back', hairPalette),
  [completeFemaleAvatar.frontHair]: fittedFemaleLayer(completeFemaleAvatar.frontHair, 'Bob foreground hair', 'frontHair',
    'crown', 'hair/hair_female_bob_front', hairPalette),
  [completeFemaleAvatar.outfit]: fittedFemaleLayer(completeFemaleAvatar.outfit, 'Formal Suit', 'outfit', 'neck', femaleSuitSource),
  [completeFemaleAvatar.collar]: fittedFemaleLayer(completeFemaleAvatar.collar, 'Formal Suit collar', 'collar', 'neck', femaleSuitSource),
};

type FemaleOutfitArt = keyof typeof femaleWardrobeFrames;
const femaleOutfits = [
  [1, femaleBasicOutfits[1], 'basic_blouse'], [2, femaleBasicOutfits[2], 'basic_halfzip'],
  [3, femaleBasicOutfits[3], 'basic_hanni'], [4, femaleBasicOutfits[4], 'basic_tanktop'],
  ...(Object.keys(femaleWardrobeArtwork) as (keyof typeof femaleWardrobeArtwork)[]).map((id) =>
    [id, styleItems[id].name, femaleWardrobeArtwork[id]] as const),
] as const satisfies readonly (readonly [number | StyleItem, string, FemaleOutfitArt])[];

const femaleSkinAperture = (left: readonly AvatarPoint[]): readonly AvatarPoint[] =>
  [...left, ...left.map(([x, y]) => [adultSize[0] - x, y] as const).reverse()];

// Sleeveless openings follow the outside of the authored shoulder and arm.
// The dress instead follows its sleeve join as the sleeves cover the arms.
const femaleSkinApertures: Partial<Record<FemaleOutfitArt, readonly AvatarPoint[]>> = {
  basic_tanktop: femaleSkinAperture([[490, 930], [352, 995], [268, 1040], [242, 1090], [244, 1170], [261, 1254]]),
  wardrobe_dress: femaleSkinAperture([[461, 930], [315, 1000], [266, 1050], [244, 1098], [246, 1108],
    [250, 1111], [270, 1118], [278, 1124], [291, 1165], [346, 1190], [383, 1254]]),
  wardrobe_halter_black: femaleSkinAperture([[487, 930], [413, 980], [276, 1025], [242, 1090], [240, 1159], [264, 1254]]),
  wardrobe_off_shoulder: femaleSkinAperture([[494, 930], [345, 1000], [267, 1041], [242, 1090], [242, 1180], [264, 1254]]),
  wardrobe_sports_bra: femaleSkinAperture([[490, 930], [368, 990], [272, 1039], [241, 1095], [243, 1163], [260, 1254]]),
};
const femaleOutfitSources: Partial<Record<FemaleOutfitArt, string>> = {
  basic_blouse: 'layers/outfits/basic/adult/female/closed/basic_blouse.png',
  basic_halfzip: 'layers/outfits/basic/adult/female/closed/basic_halfzip.png',
  basic_tanktop: 'layers/outfits/basic/adult/female/open/basic_tanktop.png',
  wardrobe_bape_hoodie: 'layers/outfits/wardrobe/adult/female/closed/wardrobe_bape_hoodie.png',
  wardrobe_dress: 'layers/outfits/wardrobe/adult/female/open/wardrobe_dress.png',
  wardrobe_formal: 'layers/outfits/wardrobe/adult/female/closed/wardrobe_formal.png',
  wardrobe_newjeans: 'layers/outfits/wardrobe/adult/female/closed/wardrobe_newjeans.png',
  wardrobe_off_shoulder: 'layers/outfits/wardrobe/adult/female/open/outfit_female_wardrobe_off_shoulder.png',
  wardrobe_shirt_tee: 'layers/outfits/wardrobe/adult/female/closed/wardrobe_shirt_tee.png',
  wardrobe_sports_bra: 'layers/outfits/wardrobe/adult/female/open/outfit_female_wardrobe_sports_bra.png',
};
const femaleOutfitLayers: Record<string, AvatarLayerAsset> = {};
const femaleOutfitChoices = Object.fromEntries(femaleOutfits.map(([choice, label, art]) => {
  const outfit = `outfit_female_${art}`;
  const source = femaleOutfitSources[art] ?? `layers/outfits/${outfit}.png`;
  const frame: { readonly body: readonly [number, number, number, number]; readonly collar?: readonly [number, number, number, number] } = femaleWardrobeFrames[art];
  const layer = fittedLayer('adult-female', [outfit, frame.body, label, 'outfit', 'neck', source]);
  const exposedSkin = femaleSkinApertures[art];
  if (exposedSkin) layer.upperBody = { asset: upperBodyId, exposedSkin, neckJoin: femaleNeckJoin };
  if (exposedSkin && art !== 'wardrobe_halter_black') layer.necklaceOverCollar = true;
  femaleOutfitLayers[outfit] = layer;
  if (!frame.collar) return [choice, { outfit }];
  const collar = `collar_female_${art}`;
  femaleOutfitLayers[collar] = fittedLayer('adult-female', [collar, frame.collar, `${label} collar`, 'collar', 'neck', source]);
  return [choice, { outfit, collar }];
}));

type FemaleAssetId = keyof typeof femaleCatalogFrames;
type FemaleFrame = { frame: readonly [number, number, number, number]; sourceFile: string; bands?: readonly HairBand[]; tucked?: boolean };

function femaleCatalogLayer(id: string, label: string, slot: AvatarSlot, anchor: AvatarAnchor, palette?: AvatarPaletteAsset): AvatarLayerAsset {
  if (!Object.hasOwn(femaleCatalogFrames, id)) throw Error(`No prepared female avatar layer for ${id}.`);
  const { frame, sourceFile, bands, tucked }: FemaleFrame = femaleCatalogFrames[id as FemaleAssetId];
  return {
    ...fittedLayer('adult-female', [id, frame, label, slot, anchor, sourceFile, palette]),
    ...(bands && { hairOcclusion: bands }),
    ...(tucked && { tuckedFile: `layers/aligned/${id}_tucked.png` }),
  };
}

const femalePackLayers: Record<string, AvatarLayerAsset> = {};
function femaleGroup(slot: AvatarSlot, anchor: AvatarAnchor, artwork: Record<string, FemaleAssetId>, palette?: AvatarPaletteAsset) {
  return Object.fromEntries(Object.entries(artwork).map(([choice, id]) => {
    const item = styleItems[choice as StyleItem];
    const label = item?.name ?? choice;
    femalePackLayers[id] = femaleCatalogLayer(id, label, slot, anchor, palette);
    return [choice, { [slot]: id }];
  }));
}

function refitFemaleGroup(choices: Record<string, AvatarSelection>, layers: Record<string, AvatarLayerAsset>, slot: AvatarSlot) {
  return Object.fromEntries(Object.entries(choices).map(([choice, selection]) => {
    const maleId = selection[slot]!;
    const id = maleId.replace('_male_', '_female_');
    const { label, anchor } = layers[maleId]!;
    femalePackLayers[id] = femaleCatalogLayer(id, label, slot, anchor);
    return [choice, { [slot]: id }];
  }));
}

const femaleHairstyles = Object.fromEntries(Object.entries({
  Ponytail: 'ponytail', 'Short Wolf Cut': 'short_wolfcut', Bun: 'messy_bun', 'Braided Shaggy Bob': 'braided_bob',
  'Butterfly Bob': 'butterfly_bob', 'Two-Tone Long Layers': 'two_tone_long',
}).map(([choice, asset]) => [choice, Object.fromEntries((['frontHair', 'backHair'] as const).map((slot) => {
  const pass = slot === 'frontHair' ? 'front' : 'back';
  const id = `hair_female_${asset}_${pass}`;
  const name = choice === 'Bun' ? 'Natural Messy Bun' : choice;
  femalePackLayers[id] = femaleCatalogLayer(id, `${name} ${pass} hair`, slot, 'crown', hairPalette);
  return [slot, id];
}))]));

const maleHatChoices = Object.fromEntries(Object.entries(maleHeadwear).map(([key, [headwear]]) => [key, { headwear }]));
const maleGlassesChoices = Object.fromEntries(Object.entries(maleEyewear).map(([key, glasses]) => [key, { glasses }]));
const femaleFaceCatalog = {
  eyes: { Almond: { eyes: completeFemaleFace.eyes }, ...femaleGroup('eyes', 'leftEye', {
    Sharp: 'eyes_female_sharp_amber', Round: 'eyes_female_round_amber', Soft: 'eyes_female_soft_amber',
  }, eyePalette) },
  eyebrows: { Classic: { eyebrows: completeFemaleFace.eyebrows }, ...femaleGroup('eyebrows', 'leftBrow', {
    Straight: 'eyebrows_female_straight', Arched: 'eyebrows_female_arched',
  }, hairPalette) },
  nose: { Button: { nose: completeFemaleFace.nose }, ...femaleGroup('nose', 'nose', {
    Straight: 'nose_female_straight', Wide: 'nose_female_wide', Upturned: 'nose_female_upturned',
  }, skinPalette) },
  mouth: { Natural: { mouth: completeFemaleFace.mouth }, ...femaleGroup('mouth', 'mouth', {
    Small: 'mouth_female_small', Smile: 'mouth_female_smile', Full: 'mouth_female_full',
  }, skinPalette) },
  freckles: femaleGroup('freckles', 'bridge', { Freckles: 'freckles_female_natural' }, skinPalette),
  makeup: femaleGroup('makeup', 'nose', { On: 'makeup_female_natural' }),
} satisfies AvatarCatalog;
const femaleAccessoryCatalog = {
  hat: {
    ...refitFemaleGroup(maleHatChoices, hatLayers, 'headwear'),
    ...femaleGroup('headwear', 'crown', {
      'french-beret': 'headwear_female_wardrobe_beret', 'ribbon-headband': 'headwear_female_wardrobe_headband',
      'ribbon-bow': 'headwear_female_wardrobe_ribbon_bow',
    }),
  },
  glasses: {
    ...refitFemaleGroup(maleGlassesChoices, glassesLayers, 'glasses'),
    ...femaleGroup('glasses', 'bridge', {
      'oval-gold-frames': 'eyewear_female_wardrobe_oval_gold', 'rose-clear-frames': 'eyewear_female_wardrobe_rose_clear',
    }),
  },
  ear: {
    ...refitFemaleGroup(earrings.choices, earrings.layers, 'earrings'),
    ...femaleGroup('earrings', 'leftLobe', {
      'pearl-stud-earrings': 'jewelry_female_pearl_stud', 'silver-star-earrings': 'jewelry_female_silver_star',
    }),
  },
  neck: {
    ...refitFemaleGroup(necklaces.choices, necklaces.layers, 'neckAccessory'),
    ...femaleGroup('neckAccessory', 'neck', {
      'heart-pendant': 'jewelry_female_heart_pendant', 'velvet-choker': 'jewelry_female_velvet_choker',
    }),
  },
  tattoo: refitFemaleGroup(ink.choices, ink.layers, 'tattoo'),
  piercing: refitFemaleGroup(earPiercings.choices, earPiercings.layers, 'piercing'),
} satisfies AvatarCatalog;
femalePackLayers.headwear_female_wardrobe_ribbon_bow!.hairOffsets = {
  hair_female_bob_front: [25, 31], hair_female_ponytail_front: [-25, 6], hair_female_messy_bun_front: [-28, -12],
  hair_female_short_wolfcut_front: [23, 26], hair_female_braided_bob_front: [24, 32],
  hair_female_butterfly_bob_front: [20, 25], hair_female_two_tone_long_front: [26, 26],
};

const baseManifest: AvatarManifest = {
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
      anchors: femaleAnchors,
    },
    ...Object.fromEntries(fittedFacialCatalogs.map(({ id, template }) => [id, template])),
  },
  layers: {
    ...Object.fromEntries(fittedFacialCatalogs.flatMap(({ layers }) => Object.entries(layers))),
    ...femaleLayers,
    ...femaleOutfitLayers,
    ...femalePackLayers,
    ...maleHairPack,
    ...outfitLayers,
    ...hatLayers,
    ...glassesLayers,
    ...earrings.layers, ...necklaces.layers, ...ink.layers, ...earPiercings.layers, ...makeup.layers,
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
      sourceFile: 'layers/eyes/eyes_teen_male_almond_amber.png', size: [394, 99], slot: 'eyes',
      templates: ['adult-male'], anchor: 'leftEye', pivot: [97, 41], palette: eyePalette,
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
      sourceFile: formalSuitSource, size: [894, 339], slot: 'outfit',
      templates: ['adult-male'], anchor: 'neck', pivot: [453, 96],
    },
    'male-formal-collar': {
      label: 'Formal suit collar', file: 'layers/aligned/collar_male_formal_suit.png',
      sourceFile: formalSuitSource, size: [894, 339], slot: 'collar',
      templates: ['adult-male'], anchor: 'neck', pivot: [453, 96],
    },
    'female-adult-head': {
      label: 'Female base head', file: 'references/female_adult_base.png', size: adultSize,
      slot: 'head', templates: ['adult-female'], anchor: 'origin', pivot: [0, 0], palette: skinPalette,
    },
  },
  catalog: {
    ...Object.fromEntries(fittedFacialCatalogs.map(({ id, catalog }) => [id, catalog])),
    'adult-female': {
      head: { base: { head: 'female-adult-head' } },
      hair: { Bob: { frontHair: completeFemaleAvatar.frontHair, backHair: completeFemaleAvatar.backHair }, Bald: {}, ...femaleHairstyles },
      ...femaleFaceCatalog,
      ...femaleAccessoryCatalog,
      outfit: { 0: { outfit: completeFemaleAvatar.outfit, collar: completeFemaleAvatar.collar }, ...femaleOutfitChoices },
    },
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
      hat: maleHatChoices,
      glasses: maleGlassesChoices,
      ear: earrings.choices, neck: necklaces.choices, tattoo: ink.choices, piercing: earPiercings.choices, makeup: makeup.choices,
      outfit: {
        0: { outfit: completeMaleAvatar.outfit, collar: completeMaleAvatar.collar },
        1: { outfit: 'male-blue-layers', collar: 'male-blue-collar' },
        ...outfitChoices,
      },
    },
  },
};

type HairstyleFit = {
  outfitReview: boolean;
  comparison?: { templateId: AvatarTemplateId; style: Appearance['hair'] };
  layers: readonly ({
    id: string;
    slot: 'frontHair' | 'backHair';
    frame: readonly [number, number, number, number];
  } & ({ adultAsset: string } | { sourceFile: string }))[];
};
type TemplateHairFits = Readonly<Partial<Record<Appearance['hair'], HairstyleFit>>>;
const hairstyleFits: Readonly<Partial<Record<AvatarTemplateId, TemplateHairFits>>> = {
  ...teenHairstyleFrames, ...childHairstyleFrames, ...infantHairstyleFrames,
};
type OutfitFit = {
  label: string;
  sourceFile: string;
  neckAperture?: readonly AvatarPoint[];
  layers: readonly { id: string; slot: 'outfit' | 'collar'; frame: readonly [number, number, number, number] }[];
};
const outfitFits: Readonly<Partial<Record<AvatarTemplateId, Readonly<Record<string, OutfitFit>>>>> = {
  ...teenOutfitFrames, ...childOutfitFrames, ...infantOutfitFrames,
};

export function fittedBasicOutfitLabels(templateId?: AvatarTemplateId) {
  if (!templateId) return undefined;
  return bakedBasicOutfitLabels[templateId] ?? (() => {
    const fits = outfitFits[templateId];
    return fits ? Array.from({ length: 5 }, (_, index) => fits[index]?.label) : undefined;
  })();
}

export function hairstyleNeedsOutfitReview(templateId: AvatarTemplateId, style: Appearance['hair']) {
  return hairstyleFits[templateId]?.[style]?.outfitReview ?? false;
}

export function hairstyleArtworkComparison(templateId: AvatarTemplateId, style: Appearance['hair']) {
  return hairstyleFits[templateId]?.[style]?.comparison;
}

export function hairstyleReviewedForTeenOutfit(templateId: AvatarTemplateId, outfit: string, style: Appearance['hair']) {
  return teenOutfitReviews[templateId]?.[outfit]?.includes(style) ?? false;
}

export function hairstyleReviewedForOutfit(templateId: AvatarTemplateId, outfit: string, style: Appearance['hair']) {
  return infantOutfitReviews[templateId]?.[outfit]?.includes(style) ??
    childOutfitReviews[templateId]?.[outfit]?.includes(style) ?? hairstyleReviewedForTeenOutfit(templateId, outfit, style);
}

const fittedLayers: Record<string, AvatarLayerAsset> = {};
const fittedCatalogs = Object.fromEntries((Object.entries(hairstyleFits) as [AvatarTemplateId, TemplateHairFits][])
  .map(([templateId, styles]) => {
    const { crown: [crownX, crownY], neck: [neckX, neckY] } = baseManifest.templates[templateId]!.anchors;
    const hair: Record<string, AvatarSelection> = { Bald: {} };
    for (const [style, fit] of Object.entries(styles)) {
      const group: AvatarSelection = {};
      for (const layer of fit.layers) {
        const { id, slot, frame: [x, y, width, height] } = layer;
        const original = 'adultAsset' in layer ? baseManifest.layers[layer.adultAsset] : undefined;
        fittedLayers[id] = {
          label: templateId.startsWith('infant-') ? `${style} ${slot === 'frontHair' ? 'front' : 'rear'} hair` : original!.label,
          sourceFile: 'sourceFile' in layer ? layer.sourceFile : original?.sourceFile, file: `layers/aligned/${id}.png`,
          slot, templates: [templateId], size: [width, height], anchor: 'crown', pivot: [crownX - x, crownY - y],
          palette: 'sourceFile' in layer ? hairPalette : original?.palette,
        };
        group[slot] = id;
      }
      hair[style] = group;
    }
    const outfit = Object.fromEntries(Object.entries(outfitFits[templateId] ?? {}).map(([index, fit]) => {
      const group: AvatarSelection = {};
      for (const { id, slot, frame: [x, y, width, height] } of fit.layers) {
        fittedLayers[id] = {
          label: slot === 'outfit' ? fit.label : `${fit.label} collar`, sourceFile: fit.sourceFile,
          file: `layers/aligned/${id}.png`, slot, templates: [templateId], size: [width, height], anchor: 'neck',
          pivot: [neckX - x, neckY - y],
          ...(slot === 'outfit' && fit.neckAperture && { neckAperture: fit.neckAperture }),
        };
        group[slot] = id;
      }
      return [index, group];
    }));
    return [templateId, { ...baseManifest.catalog[templateId], hair, outfit }];
  }));

const adultFaceChoices = {
  head: ['base'], eyes: ['Almond', 'Round', 'Sharp', 'Soft'], eyebrows: ['Classic', 'Straight', 'Arched'],
  nose: ['Button', 'Straight', 'Wide', 'Upturned'], mouth: ['Natural', 'Smile', 'Full', 'Small'],
} as const;
const templates = { ...baseManifest.templates };
const layers = { ...baseManifest.layers, ...fittedLayers };
const catalog = { ...baseManifest.catalog, ...fittedCatalogs };

// Preserve the eye bridge and fit each existing crop to the target pupil spacing.
// The registered raster is shared with Adult, while the frame and compatibility are template-specific.
export const fittedYouthEyewearChoices = ['Prescription Frames', 'Square Frames'] as const;
for (const stage of ['child', 'teen'] as const) for (const sex of ['male', 'female'] as const) {
  const templateId = `${stage}-${sex}` as const;
  const adultId = `adult-${sex}` as const;
  const { anchors } = templates[templateId]!;
  const adult = templates[adultId]!;
  const spacing = (points: AvatarTemplate['anchors']) => points.rightEye[0] - points.leftEye[0];
  const scale = spacing(anchors) / spacing(adult.anchors);
  const glasses = Object.fromEntries(fittedYouthEyewearChoices.map((choice) => {
    const donorId = baseManifest.catalog[adultId]!.glasses![choice]!.glasses!;
    const id = `eyewear_${stage}_${sex}_${choice === 'Prescription Frames' ? 'prescription' : 'square_frames'}`;
    layers[id] = { ...layers[donorId]!, templates: [templateId], scale };
    return [choice, { glasses: id }];
  }));
  catalog[templateId] = { ...catalog[templateId], glasses };
}
for (const sex of ['male', 'female'] as const) {
  const adultId = `adult-${sex}` as const;
  const id = `mature-${sex}` as const;
  const adult = baseManifest.templates[adultId]!;
  const adultCatalog = baseManifest.catalog[adultId]!;
  const aging = `aging_mature_${sex}`;
  const [x, y, width, height] = matureAgingFrames[sex];
  const outfitDependencies: Record<string, OutfitDependencies> = {};
  templates[id] = {
    ...adult, label: sex === 'male' ? 'Male mature' : 'Female mature', aging, hairPigmentation: true, outfitDependencies,
    ...(sex === 'female' && { headwearRequiringHair: matureFemaleHeadwearRequiringHair }),
    reference: { file: `references/${sex}_mature_reference.png`, size: adult.size },
  };
  layers[aging] = {
    label: 'Mature aging detail', file: `layers/aligned/${aging}.png`,
    sourceFile: templates[id].reference.file, size: [width, height], slot: 'aging', templates: [id],
    anchor: 'origin', pivot: [-x, -y], palette: skinPalette,
  };
  const shared: AvatarCatalog = {};
  function shareLayer(assetId: string) {
    const asset = layers[assetId];
    if (!asset?.templates.includes(adultId)) throw Error(`Missing verified Adult layer for ${id}: ${assetId}`);
    if (!asset.templates.includes(id)) layers[assetId] = { ...asset, templates: [...asset.templates, id] };
  }
  for (const [part, choices] of Object.entries({ ...adultFaceChoices, ...matureWardrobeChoices[sex] }) as [AvatarComponent, readonly string[]][]) {
    shared[part] = Object.fromEntries(choices.map((choice) => {
      const group = adultCatalog[part]?.[choice];
      if (!group?.[avatarComponentSlots[part][0]]) throw Error(`Missing verified Adult mapping for ${id} ${part}: ${choice}`);
      for (const assetId of Object.values(group)) shareLayer(assetId);
      if (group.outfit) {
        const upperBody = layers[group.outfit]?.upperBody?.asset;
        if (upperBody) shareLayer(upperBody);
        outfitDependencies[group.outfit] = { collar: group.collar, upperBody,
          ...(layers[group.outfit]?.neckAperture && { neckAperture: true }) };
      }
      return [choice, group];
    }));
  }
  shared.hair = Object.fromEntries(Object.entries(adultCatalog.hair ?? {}).filter(([style, group]) =>
    style === 'Bald' || (Object.values(group).length > 0 && Object.values(group).every((assetId) => Object.hasOwn(matureHairPigmentFrames, assetId)))));
  for (const group of Object.values(shared.hair)) for (const assetId of Object.values(group)) {
    shareLayer(assetId);
    layers[assetId] = { ...layers[assetId]!, grayPigment: matureHairPigmentFrames[assetId] };
  }
  catalog[id] = shared;
}

for (const sex of ['male', 'female'] as const) {
  const id = `elder-${sex}` as const;
  const matureId = `mature-${sex}` as const;
  const mature = templates[matureId]!;
  const reviewed = catalog[matureId]!;
  const aging = `aging_elder_${sex}`;
  const [x, y, width, height] = elderAgingFrames[sex];
  const elderGray4 = Object.fromEntries(Object.values(reviewed.hair ?? {}).flatMap((choice) =>
    Object.values(choice).map((assetId) => [assetId, elderHairPigmentFrames[assetId] ?? null])));
  templates[id] = {
    ...mature, label: sex === 'male' ? 'Male elder' : 'Female elder', aging, elderGray4,
    reference: { file: `references/${sex}_elder_reference.png`, size: mature.size },
  };
  layers[aging] = {
    label: 'Elder aging detail', file: `layers/aligned/${aging}.png`, sourceFile: templates[id].reference.file,
    size: [width, height], slot: 'aging', templates: [id], anchor: 'origin', pivot: [-x, -y], palette: skinPalette,
  };
  // Elder uses the corresponding Mature geometry, including its fitted collars,
  // hair offsets and open-neckline dependencies. Keep explicit template assignments.
  const shared = new Set(Object.values(reviewed).flatMap((choices) => Object.values(choices).flatMap(Object.values)));
  for (const assetId of shared) {
    const asset = layers[assetId];
    if (!asset?.templates.includes(matureId)) throw Error(`Missing verified Mature layer for ${id}: ${assetId}`);
    layers[assetId] = { ...asset, templates: [...asset.templates, id] };
    if (asset.upperBody) shared.add(asset.upperBody.asset);
  }
  catalog[id] = reviewed;
}

const uniformNeckApertures: Partial<Record<keyof typeof justiceUniformFrames, readonly AvatarPoint[]>> = justiceUniformNeckApertures;
for (const sex of ['male', 'female'] as const) {
  const ids = [`adult-${sex}`, `mature-${sex}`, `elder-${sex}`] as const;
  const contextualOutfits: Partial<Record<AvatarOutfitContext, AvatarSelection>> = {};
  const dependencies: Record<string, OutfitDependencies> = {};
  for (const context of Object.keys(uniformArtwork) as AvatarOutfitContext[]) {
    const artwork = uniformArtwork[context];
    const outfit = `outfit_${sex}_${artwork}` as const;
    const collar = `collar_${sex}_${artwork}` as const;
    const label = context === 'police-duty' ? 'Police Uniform' : context === 'judicial-duty' ? 'Judge Robe' : 'Prison Uniform';
    const source = context === 'police-duty' ? `layers/outfits/uniforms/police/${sex}/${sex}_police.png` :
      context === 'judicial-duty' ? `layers/outfits/uniforms/occupation/${sex}/judge_robe.png` :
        `layers/outfits/uniforms/prison/${sex}/prison_uniform.png`;
    const frame = justiceUniformFrames[outfit];
    const neckAperture = uniformNeckApertures[outfit];
    layers[outfit] = { ...fittedLayer(ids[0], [outfit, frame, label, 'outfit', 'neck', source]), templates: ids,
      ...(neckAperture && { neckAperture }) };
    layers[collar] = { ...fittedLayer(ids[0], [collar, frame, `${label} Collar`, 'collar', 'neck', source]), templates: ids };
    contextualOutfits[context] = { outfit, collar };
    dependencies[outfit] = { collar, ...(neckAperture && { neckAperture: true }) };
  }
  for (const id of ids) {
    const template = templates[id]!;
    templates[id] = { ...template, contextualOutfits, outfitDependencies: { ...template.outfitDependencies, ...dependencies } };
  }
}

// Integrate baked Neckline Corrected Fit gameplay outfits across all 12 templates
// (Infant, Child, Teen, Adult, Mature, Elder × Male/Female + Uniforms) while keeping legacy outfit IDs intact.
for (const ext of Object.values(bakedNeckExtensionAssets)) {
  const [ex, ey, ew, eh] = ext.frame;
  layers[ext.id] = {
    label: ext.label,
    file: ext.file,
    size: [ew, eh],
    slot: 'upperBody',
    templates: [...ext.templates],
    anchor: 'origin',
    pivot: [-ex, -ey],
    palette: skinPalette,
  };
}

// Clone catalog outfit maps & template contextual/dependency maps per template so mature/elder remain independent.
for (const templateId of Object.keys(templates) as AvatarTemplateId[]) {
  const existingOutfits = { ...catalog[templateId]?.outfit };
  // Clear legacy basic outfit keys above the template's new basic outfit count so only the fitted basic lineup appears.
  const basicCount = bakedBasicOutfitLabels[templateId]?.length ?? 0;
  for (let idx = basicCount; idx < 8; idx++) {
    delete existingOutfits[String(idx)];
  }
  catalog[templateId] = { ...catalog[templateId], outfit: existingOutfits };
  const tpl = templates[templateId]!;
  templates[templateId] = {
    ...tpl,
    ...(tpl.contextualOutfits ? { contextualOutfits: { ...tpl.contextualOutfits } } : {}),
    ...(tpl.outfitDependencies ? { outfitDependencies: { ...tpl.outfitDependencies } } : {}),
  };
}

for (const baked of bakedGameplayOutfits) {
  const tid = baked.templateId;
  const tpl = templates[tid];
  if (!tpl) continue;
  const [neckX, neckY] = tpl.anchors.neck;
  const [ox, oy, ow, oh] = baked.outfitFrame;
  const outfitId = `${baked.id}_outfit`;
  const collarId = baked.collarFile && baked.collarFrame ? `${baked.id}_collar` : undefined;

  if (baked.upperBody) {
    const upperLayer = layers[baked.upperBody.asset];
    if (upperLayer && !upperLayer.templates.includes(tid)) {
      layers[baked.upperBody.asset] = { ...upperLayer, templates: [...upperLayer.templates, tid] };
    }
  }

  layers[outfitId] = {
    label: baked.label,
    file: baked.outfitFile,
    sourceFile: baked.sourceFile,
    size: [ow, oh],
    slot: 'outfit',
    templates: [tid],
    anchor: 'neck',
    pivot: [neckX - ox, neckY - oy],
    ...(baked.upperBody ? { upperBody: baked.upperBody } : {}),
    ...(baked.neckAperture ? { neckAperture: baked.neckAperture } : {}),
  };

  const selection: AvatarSelection = { outfit: outfitId };
  if (collarId && baked.collarFile && baked.collarFrame) {
    const [cx, cy, cw, ch] = baked.collarFrame;
    layers[collarId] = {
      label: `${baked.label} collar`,
      file: baked.collarFile,
      sourceFile: baked.sourceFile,
      size: [cw, ch],
      slot: 'collar',
      templates: [tid],
      anchor: 'neck',
      pivot: [neckX - cx, neckY - cy],
    };
    selection.collar = collarId;
  }

  if (baked.category === 'uniforms') {
    const ctx = baked.choice as AvatarOutfitContext;
    templates[tid] = {
      ...tpl,
      contextualOutfits: { ...tpl.contextualOutfits, [ctx]: selection },
      outfitDependencies: {
        ...tpl.outfitDependencies,
        [outfitId]: {
          collar: collarId,
          upperBody: baked.upperBody?.asset,
          ...(baked.neckAperture ? { neckAperture: true } : {}),
        },
      },
    };
  } else {
    const templateOutfits = catalog[tid]!.outfit as Record<string, AvatarSelection>;
    templateOutfits[baked.choice] = selection;
    if (tpl.outfitDependencies) {
      (tpl.outfitDependencies as Record<string, OutfitDependencies>)[outfitId] = {
        collar: collarId,
        upperBody: baked.upperBody?.asset,
        ...(baked.neckAperture ? { neckAperture: true } : {}),
      };
    }
  }
}

// Strict per-stage hair allowlist matching the exact folder layout in assets/avatars/layers/hair/.
const folderHairAllowlist: Record<AvatarTemplateId, ReadonlySet<string>> = {
  'infant-male': new Set(['Bald', 'Baby Messy Fringe', 'Baby Spiky', 'Baby Textured Crop']),
  'infant-female': new Set(['Bald', 'Baby Classic Bob', 'Baby Double Buns', 'Baby Side-Swept Pixie']),
  'child-male': new Set(['Bald', 'Buzz Cut', 'French Crop', 'Low Fade', 'Messy Fringe', 'Spiky', 'Textured Crop']),
  'child-female': new Set([
    'Bald', 'Short Wolf Cut', 'Classic Bob', 'Double Buns', 'Side-Swept Pixie',
    'Fluffy Layered Bob', 'Messy Hairpin Bob',
  ]),
  'teen-male': new Set([
    'Bald', 'Buzz Cut', 'Curtains', 'French Crop', 'Low Fade', 'Medium Shaggy Wolf Cut',
    'Messy Wavy Curtains', 'Mullet', 'Side Part', 'Taper Fade', 'Tousled', 'Two Block', 'Voluminous Curly Fringe',
  ]),
  'adult-male': new Set([
    'Bald', 'Buzz Cut', 'Curtains', 'French Crop', 'Low Fade', 'Medium Shaggy Wolf Cut',
    'Messy Wavy Curtains', 'Mullet', 'Side Part', 'Taper Fade', 'Tousled', 'Two Block', 'Voluminous Curly Fringe',
  ]),
  'teen-female': new Set([
    'Bald', 'Bob', 'Braided Shaggy Bob', 'Feathered Scene Layers', 'Fluffy Layered Bob',
    'Long Feathered Wolf Cut', 'Long Side-Swept Waves', 'Medium Hush Cut', 'Messy Hairpin Bob',
    'Short Ponytail Bangs', 'Tousled Shaggy Bob', 'Two-Tone Half-Up Ponytail',
    'Two-Tone Long Layers', 'Two-Tone Wolf Bob',
  ]),
  'adult-female': new Set([
    'Bald', 'Bob', 'Braided Shaggy Bob', 'Feathered Scene Layers', 'Fluffy Layered Bob',
    'Long Feathered Wolf Cut', 'Long Side-Swept Waves', 'Medium Hush Cut', 'Messy Hairpin Bob',
    'Short Ponytail Bangs', 'Tousled Shaggy Bob', 'Two-Tone Half-Up Ponytail',
    'Two-Tone Long Layers', 'Two-Tone Wolf Bob',
  ]),
  'mature-male': new Set([
    'Bald', 'Diffuse Thinning', 'Horseshoe Balding', 'Receding Textured Crop', 'Mature Swept Back', 'Mature Short Crop',
  ]),
  'elder-male': new Set([
    'Bald', 'Diffuse Thinning', 'Horseshoe Balding', 'Receding Textured Crop', 'Mature Swept Back', 'Mature Short Crop',
  ]),
  'mature-female': new Set([
    'Bald', 'Layered Shoulder Waves', 'Soft Wavy Lob', 'Wispy Rounded Bob', 'Classic Swept Bouffant', 'Sleek Side Bob',
  ]),
  'elder-female': new Set([
    'Bald', 'Layered Shoulder Waves', 'Soft Wavy Lob', 'Wispy Rounded Bob', 'Classic Swept Bouffant', 'Sleek Side Bob',
  ]),
};

// Integrate expanded hairstyles across all 12 templates and enforce strict folder-only catalogs per stage.
for (const templateId of Object.keys(templates) as AvatarTemplateId[]) {
  const existingHair = catalog[templateId]?.hair;
  catalog[templateId] = {
    ...catalog[templateId],
    hair: existingHair ? Object.fromEntries(Object.entries(existingHair).map(([k, v]) => [k, { ...v }])) : {},
  };
  const tpl = templates[templateId]!;
  if (tpl.elderGray4) {
    templates[templateId] = { ...tpl, elderGray4: { ...tpl.elderGray4 } };
  }
}

for (const entry of expandedHairLayers) {
  const allowedTemplates = entry.templates.filter((tid) => folderHairAllowlist[tid]?.has(entry.style));
  if (!allowedTemplates.length) continue;
  const primaryTemplate = templates[allowedTemplates[0]!];
  if (!primaryTemplate) continue;
  const [crownX, crownY] = primaryTemplate.anchors.crown;
  const [x, y, width, height] = entry.frame;
  layers[entry.id] = {
    label: entry.label,
    file: entry.file,
    sourceFile: entry.sourceFile,
    size: [width, height],
    slot: entry.slot,
    templates: [...allowedTemplates],
    anchor: 'crown',
    pivot: [crownX - x, crownY - y],
    palette: hairPalette,
    ...(entry.grayPigment ? { grayPigment: entry.grayPigment } : {}),
  };
  for (const tid of allowedTemplates) {
    const templateHair = catalog[tid]?.hair as Record<string, AvatarSelection> | undefined;
    if (templateHair) {
      templateHair[entry.style] = { ...templateHair[entry.style], [entry.slot]: entry.id };
    }
    const tpl = templates[tid];
    if (tpl?.elderGray4) {
      (tpl.elderGray4 as Record<string, HairPigmentCrop | null>)[entry.id] = entry.elderGray4 ?? null;
    }
  }
}

for (const templateId of Object.keys(templates) as AvatarTemplateId[]) {
  const allowed = folderHairAllowlist[templateId];
  const currentHair = catalog[templateId]?.hair;
  if (!allowed || !currentHair) continue;
  catalog[templateId] = {
    ...catalog[templateId],
    hair: Object.fromEntries(Object.entries(currentHair).filter(([style]) => allowed.has(style))),
  };
}

export const avatarManifest: AvatarManifest = { templates, layers, catalog };
