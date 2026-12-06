import type { Appearance } from '../engine/appearance.ts';

export const avatarBackgrounds = [0xe5b79f, 0x9aadc0, 0xa5b6a1, 0xb4a0b3, 0xbdaa91, 0xa4b7bc] as const;
export const avatarBackgroundLabels = ['Warm sand', 'Slate blue', 'Sage', 'Mauve', 'Taupe', 'Mist'] as const;
export const avatarSkinTones = [0, 1, 2, 3, 4, 5] as const;

export type AvatarPalettes = { hair: Appearance['hairColor']; eye: Appearance['eyeColor']; skin: number };
export type AvatarPaletteFamily = keyof AvatarPalettes;

export type AvatarPaletteAsset = {
  family: AvatarPaletteFamily;
  original: string | number;
  variants: readonly (string | number)[];
};

export function avatarVariantFile(file: string, family: AvatarPaletteFamily, variant: string | number) {
  const stem = file.slice(file.lastIndexOf('/') + 1, -4);
  return `layers/palettes/${stem}.${family}-${String(variant).toLowerCase()}.png`;
}

type Ramp = readonly [dark: number, shadow: number, mid: number, light: number, gleam: number];
export const avatarHairRamps: Record<AvatarPalettes['hair'], Ramp> = {
  Black: [0x080808, 0x151515, 0x2a2b2c, 0x414346, 0x6b6e73],
  Ink: [0x0c0a10, 0x211929, 0x423348, 0x6c576d, 0xa7909f],
  Chestnut: [0x150b0b, 0x39201d, 0x754638, 0xb77c59, 0xe3b587],
  Copper: [0x1e0912, 0x531723, 0xb7474b, 0xd97569, 0xf2a88b],
  Honey: [0x21140c, 0x644333, 0xba8b57, 0xe7b575, 0xffe0ac],
  Ash: [0x110d17, 0x363146, 0x746a80, 0xaaa1b3, 0xdcd0d6],
  Plum: [0x130a19, 0x38203c, 0x793f6b, 0xb370a0, 0xe2a4c9],
};
export const avatarIrisRamps: Record<AvatarPalettes['eye'], Ramp> = {
  Brown: [0x221208, 0x512d20, 0x855236, 0xc58c5f, 0xf0c78e],
  Blue: [0x0e1929, 0x27465f, 0x487a9d, 0x78b2d5, 0xb7e4f5],
  Green: [0x101c12, 0x2c4b2a, 0x518254, 0x88b878, 0xc5dda2],
  Gray: [0x131824, 0x394653, 0x667684, 0xa0afbd, 0xd6e0e5],
  Amber: [0x231205, 0x5e3215, 0xa7682a, 0xe0a84a, 0xffdb8b],
  Violet: [0x21142e, 0x4b315f, 0x7d5597, 0xb187c7, 0xe4c3ee],
};
export const avatarSkinMidtones = [0xf5c19f, 0xeeb38f, 0xd99c73, 0xbc815c, 0x975f4c, 0x7c4c42] as const;

export function ageShadowRgb(tone: number) {
  const midtone = avatarSkinMidtones[tone] ?? avatarSkinMidtones[0];
  return [16, 8, 0].map((shift) => Math.round(((midtone >> shift) & 255) * 0.68));
}
