import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/layers/', import.meta.url);
const output = new URL('aligned/', root);
const canvas = 1254;
const frames = {};
const eyeCenters = { leftEye: [500, 615], rightEye: [754, 615] };

function bounds(id, pixels) {
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let y = 0; y < canvas; y++) for (let x = 0; x < canvas; x++) {
    if (!pixels[(y * canvas + x) * 4 + 3]) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (right < left) throw Error(`Empty female avatar layer: ${id}`);
  return [left, top, right - left + 1, bottom - top + 1];
}

function crop(id, pixels, frame = bounds(id, pixels)) {
  const [left, top, width, height] = frame;
  const image = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const index = ((y + top) * canvas + left) * 4;
    image.set(pixels.subarray(index, index + width * 4), y * width * 4);
  }
  writeFileSync(new URL(`${id}.png`, output), encodeRgba(width, height, image, true));
  frames[id] = frame;
}

const source = (folder, id) => readRgba(new URL(`${folder}/${id}.png`, root), canvas);
const sample = (pixels, x, y) => {
  const start = (y * canvas + x) * 4;
  return pixels.subarray(start, start + 4);
};

function eyes() {
  const id = 'eyes_female_almond_amber';
  const original = source('eyes', id);
  const fitted = new Uint8Array(original.length);
  // The approved scaling stays local to each eye. Moving its destination
  // pupil by an integer translates the fitted pixels at the same scale.
  for (let y = 550; y < 690; y++) for (let x = 375; x < 880; x++) {
    const left = x < 627;
    const sourcePupilX = left ? 493 : 761;
    const [targetX, targetY] = left ? eyeCenters.leftEye : eyeCenters.rightEye;
    const sx = Math.round(sourcePupilX + (x - targetX) / 1.07);
    const sy = Math.round(614.5 + (y - targetY) / 1.10);
    const rgba = sample(original, sx, sy);
    if (rgba[3]) fitted.set(rgba, (y * canvas + x) * 4);
  }
  crop(id, fitted);
}

function interpolate(edges, x) {
  const index = edges.findIndex(([column]) => column >= x);
  if (index < 1) return x === edges[0][0] ? edges[0].slice(1) : undefined;
  const [left, ...from] = edges[index - 1];
  const [right, ...to] = edges[index];
  const fraction = (x - left) / (right - left);
  return from.map((value, i) => value + (to[i] - value) * fraction);
}

function suit() {
  const id = 'outfit_female_basic_formal_suit';
  const original = source('outfits', id);
  const fitted = new Uint8Array(original.length);
  const body = new Uint8Array(original.length);
  const collar = new Uint8Array(original.length);
  // [Column, first front row, last front row, vertical correction].
  // The traced edge follows the folded collar around the 220 px neck and its
  // shoulder flare. The adjustment is in the collar region only.
  const edges = [[416, 1025, 1064, 0], [462, 1002, 1084, 0], [500, 952, 1094, 3],
    [518, 942, 1094, 6], [533, 947, 1094, 6], [555, 974, 1096, 3], [590, 993, 1097, -3],
    [627, 1005, 1098, -7], [664, 993, 1097, -3], [698, 974, 1096, 3], [721, 947, 1094, 6],
    [738, 942, 1094, 6], [755, 952, 1094, 3], [792, 1002, 1084, 0], [837, 1025, 1064, 0]];
  const columns = Array.from({ length: canvas }, (_, x) => interpolate(edges, x));
  for (let y = 910; y < canvas; y++) {
    const taper = Math.max(0, Math.min(1, (y - 910) / 22, (1110 - y) / 78));
    for (let x = 0; x < canvas; x++) {
      const edge = columns[x];
      const sy = Math.round(y + (edge?.[2] ?? 0) * taper);
      const rgba = sample(original, x, sy);
      if (!rgba[3]) continue;
      const index = (y * canvas + x) * 4;
      fitted.set(rgba, index);
      const pass = edge && sy >= edge[0] && sy < edge[1] ? collar : body;
      pass.set(rgba, index);
    }
  }
  // Both garment passes use the composite crop and own disjoint source pixels.
  const frame = bounds(id, fitted);
  crop(id, body, frame);
  crop('collar_female_basic_formal_suit', collar, frame);
}

mkdirSync(output, { recursive: true });
eyes();
for (const [folder, asset] of [
  ['eyebrows', 'eyebrows_female_classic'], ['noses', 'nose_female_button'], ['mouths', 'mouth_female_natural'],
  ['hair', 'hair_female_bob_front'], ['hair', 'hair_female_bob_back'],
]) crop(asset, source(folder, asset));
suit();
writeFileSync(new URL('../src/portraits/femaleAvatarFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-female-avatar.mjs. Values are x, y, width, height.\n' +
  `export const femaleEyeCenters = { leftEye: [${eyeCenters.leftEye.join(', ')}], rightEye: [${eyeCenters.rightEye.join(', ')}] } as const;\n` +
  'export const femaleAvatarFrames = {\n' + Object.entries(frames).map(([id, frame]) => `  ${id}: [${frame.join(', ')}],\n`).join('') +
  '} as const;\n');
console.log(frames);
