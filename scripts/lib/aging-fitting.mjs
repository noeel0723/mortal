import { bounds } from './facial-fitting.mjs';
import { readRgba } from './avatar-png.mjs';
import { avatarManifest } from '../../src/portraits/avatarManifest.ts';
import { resolveAvatarFace } from '../../src/portraits/avatarScene.ts';

export const agingCanvas = 1254;
export const agingAssetRoot = new URL('../../assets/avatars/', import.meta.url);
export const agingFaceSlots = ['eyes', 'eyebrows', 'nose', 'mouth'];

export function occupiedFace(sex, defaults) {
  const size = agingCanvas;
  const id = `adult-${sex}`;
  const occupied = new Uint8Array(size * size);
  for (const slot of agingFaceSlots) for (const choice of Object.keys(avatarManifest.catalog[id][slot])) {
    const scene = resolveAvatarFace(id, { ...defaults, [slot]: choice }, (file) => file);
    const { source, frame: { x, y, width, height } } = scene.layers.find((layer) => layer.slot === slot);
    const pixels = readRgba(new URL(source, agingAssetRoot), [width, height]);
    for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
      if (pixels[(row * width + col) * 4 + 3]) occupied[(y + row) * size + x + col] = 1;
    }
  }
  return occupied;
}

export function hasClearance(occupied, x, y) {
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    if (occupied[(y + dy) * agingCanvas + x + dx]) return false;
  }
  return true;
}

export function cropAging(pixels) {
  const size = agingCanvas;
  const [x, y, right, bottom] = bounds(pixels, size, size, 1);
  if (!Number.isFinite(x)) throw Error('Empty aging overlay.');
  const width = right - x + 1;
  const height = bottom - y + 1;
  const crop = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const start = ((y + row) * size + x) * 4;
    crop.set(pixels.subarray(start, start + width * 4), row * width * 4);
  }
  return { frame: [x, y, width, height], pixels: crop };
}
