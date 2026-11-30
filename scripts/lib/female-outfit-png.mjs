import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './avatar-png.mjs';

export const canvas = 1254;
export const layersRoot = new URL('../../assets/avatars/layers/', import.meta.url);
const aligned = new URL('aligned/', layersRoot);
export const head = () => readRgba(new URL('../references/female_adult_base.png', layersRoot), canvas);
export const offset = (x, y) => (y * canvas + x) * 4;

export function crop(id, pixels, frame) {
  if (!frame) {
    let left = canvas, top = canvas, right = -1, bottom = -1;
    for (let y = 0; y < canvas; y++) for (let x = 0; x < canvas; x++) {
      if (!pixels[offset(x, y) + 3]) continue;
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
    if (right < left) throw Error(`Empty layer: ${id}`);
    frame = [left, top, right - left + 1, bottom - top + 1];
  }
  const [left, top, width, height] = frame;
  const image = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = offset(left, top + y);
    image.set(pixels.subarray(start, start + width * 4), y * width * 4);
  }
  mkdirSync(aligned, { recursive: true });
  writeFileSync(new URL(`${id}.png`, aligned), encodeRgba(width, height, image, true));
  return frame;
}
