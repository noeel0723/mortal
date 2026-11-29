import type { AvatarSource } from '../portraits/avatarScene';

type PngContext = { (path: string): number; keys(): string[] };
declare const require: { context(path: string, recursive: boolean, filter: RegExp): PngContext };

// Expo Metro discovers present files without hard-coded imports that fail if a PNG is removed.
const pngs = require.context('../../assets/avatars', true, /^\.\/(references\/(male|female)_adult_base\.png|layers\/(aligned|palettes)\/.+\.png)$/);
const files = new Set(pngs.keys());

export const nativeAvatarSource: AvatarSource<number> = (path) => {
  const key = `./${path}`;
  return files.has(key) ? pngs(key) : undefined;
};
