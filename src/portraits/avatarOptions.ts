import { facialHairOptions, maleBasicOutfits, piercings, styleItems, tattoos } from '../data/personalStyle.ts';
import type { StyleItem, StyleSlot } from '../data/personalStyle.ts';
import { accessoryOptions, appearanceOptions, facialDetails, noAccessories } from '../engine/appearance.ts';
import type { Appearance } from '../engine/appearance.ts';
import type { AvatarComponent } from './avatarManifest.ts';
import { teenOutfitFrames } from './teenOutfitFrames.ts';
import { avatarBackgroundLabels, avatarSkinTones } from './avatarPalettes.ts';

type Option = { id: string; label: string; key?: string; basicOutfit?: number; basicAccessory?: boolean; apply: (appearance: Appearance) => Appearance };
type Field = { label: string; component?: AvatarComponent; options: Option[]; current: (appearance: Appearance) => string };

export function fittedTeenOutfitLabels(templateId?: string) {
  if (templateId === 'teen-male' || templateId === 'teen-female') {
    return Object.values(teenOutfitFrames[templateId]).map(({ label }) => label);
  }
}

function field<K extends keyof Appearance>(
  id: K, label: string, values: readonly Appearance[K][], component?: AvatarComponent, labels?: readonly string[],
): Field {
  return {
    label, component,
    current: (appearance) => String(appearance[id] ?? values[0] ?? ''),
    options: values.map((value, index) => ({
      id: String(value ?? ''), label: labels?.[index] ?? String(value),
      key: value === undefined || value === 'None' || value === 'Clean Shaven' ? undefined : String(value),
      apply: (appearance) => ({ ...appearance, [id]: value }),
    })),
  };
}

function wardrobe(slot: StyleSlot, label: string): Field {
  const styleIds = (Object.keys(styleItems) as StyleItem[]).filter((id) => styleItems[id].slot === slot);
  const legacy = slot === 'hat' || slot === 'glasses' ? slot : undefined;
  const basics = slot === 'outfit' ? maleBasicOutfits.map((title, index) => ({
    id: String(index), label: title, key: String(index), basicOutfit: index,
    apply: (appearance: Appearance) => ({ ...appearance, outfit: index, wear: { ...appearance.wear, outfit: undefined } }),
  })) : legacy ? accessoryOptions[legacy].map((item) => ({
    id: item, label: item, key: item === 'None' ? undefined : item, basicAccessory: true,
    apply: (appearance: Appearance) => ({
      ...appearance, accessories: { ...noAccessories, ...appearance.accessories, [legacy]: item }, wear: { ...appearance.wear, [slot]: undefined },
    }),
  })) : [{
    id: 'None', label: 'None',
    apply: (appearance: Appearance) => ({ ...appearance, wear: { ...appearance.wear, [slot]: undefined } }),
  }];
  return {
    label, component: slot,
    current: (appearance) => appearance.wear?.[slot] ??
      (slot === 'outfit' ? String(appearance.outfit) : legacy ? appearance.accessories?.[legacy] ?? 'None' : 'None'),
    options: [...basics, ...styleIds.map((id) => ({
      id, label: styleItems[id].name, key: id,
      apply: (appearance: Appearance) => ({
        ...appearance, wear: { ...appearance.wear, [slot]: id }, piercing: slot === 'ear' ? undefined : appearance.piercing,
      }),
    }))],
  };
}

const piercingField = field('piercing', 'Piercing', [undefined, ...Object.keys(piercings) as (keyof typeof piercings)[]], 'piercing',
  ['None', ...Object.values(piercings).map(({ name }) => name)]);

export const avatarAppearanceFields: readonly Field[] = [
  field('skin', 'Skin tone', avatarSkinTones, undefined, avatarSkinTones.map((value) => `Skin tone ${value + 1}`)),
  field('hair', appearanceOptions.hair.label, appearanceOptions.hair.values, 'hair'),
  field('hairColor', appearanceOptions.hairColor.label, appearanceOptions.hairColor.values),
  field('eyes', appearanceOptions.eyes.label, appearanceOptions.eyes.values, 'eyes'),
  field('eyeColor', appearanceOptions.eyeColor.label, appearanceOptions.eyeColor.values),
  field('eyebrows', facialDetails.eyebrows.label, facialDetails.eyebrows.values, 'eyebrows'),
  field('nose', appearanceOptions.nose.label, appearanceOptions.nose.values, 'nose'),
  field('mouth', appearanceOptions.mouth.label, appearanceOptions.mouth.values, 'mouth'),
  field('beard', 'Facial hair', facialHairOptions, 'beard'),
  wardrobe('outfit', 'Outfit'), wardrobe('hat', 'Headwear'), wardrobe('glasses', 'Eyewear'),
  wardrobe('ear', 'Earrings'), wardrobe('neck', 'Neck accessory'),
  {
    label: 'Makeup', component: 'makeup',
    current: (appearance) => appearance.makeup ? 'On' : 'Off',
    options: [
      { id: 'Off', label: 'Off', apply: (appearance) => ({ ...appearance, makeup: undefined }) },
      { id: 'On', label: 'On', key: 'On', apply: (appearance) => ({ ...appearance, makeup: true }) },
    ],
  },
  field('freckles', facialDetails.freckles.label, facialDetails.freckles.values, 'freckles'),
  field('tattoo', 'Tattoo', [undefined, ...Object.keys(tattoos) as (keyof typeof tattoos)[]], 'tattoo',
    ['None', ...Object.values(tattoos).map(({ name }) => name)]),
  {
    ...piercingField,
    options: piercingField.options.map((option) => ({
      ...option,
      apply: (appearance) => option.apply(option.key ? { ...appearance, wear: { ...appearance.wear, ear: undefined } } : appearance),
    })),
  },
  field('background', 'Background', avatarBackgroundLabels.map((_, index) => index), undefined, avatarBackgroundLabels),
];
