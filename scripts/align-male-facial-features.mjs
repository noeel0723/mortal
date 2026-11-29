import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { maleEyeLayout, malePupilAnchors } from './lib/male-eye-layout.mjs';
import { malePackFrames } from '../src/portraits/malePackFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const output = new URL('layers/aligned/', root);
const canvas = 1254;
const blank = () => new Uint8Array(canvas * canvas * 4);
const pixel = (x, y) => (y * canvas + x) * 4;
const head = readRgba(new URL('references/male_adult_base.png', root), canvas);
const readSource = (file) => readRgba(new URL(`layers/${file}.png`, root), canvas);

function hasDetail(source, x, y) {
  // Alpha 1 matte flecks are widespread in the soft cutouts. Keep meaningful
  // isolated dots and their immediate soft edges without a size threshold.
  for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 2; xx <= x + 2; xx++) {
    if (source[pixel(xx, yy) + 3] >= 18) return true;
  }
  return false;
}

function place(source, target, { crop, from, to, scale = [1, 1] }, accept = () => true) {
  const [left, top, right, bottom] = crop;
  const [fromX, fromY] = from;
  const [toX, toY] = to;
  const [scaleX, scaleY] = scale;
  const minX = Math.max(0, Math.floor(toX + (left - fromX) * scaleX));
  const maxX = Math.min(canvas - 1, Math.ceil(toX + (right + 1 - fromX) * scaleX));
  const minY = Math.max(0, Math.floor(toY + (top - fromY) * scaleY));
  const maxY = Math.min(canvas - 1, Math.ceil(toY + (bottom + 1 - fromY) * scaleY));
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const sx = Math.floor(fromX + (x + .5 - toX) / scaleX);
    const sy = Math.floor(fromY + (y + .5 - toY) / scaleY);
    if (sx < left || sx > right || sy < top || sy > bottom) continue;
    const index = pixel(sx, sy);
    if (source[index + 3] <= 1 || !hasDetail(source, sx, sy) || !accept(x, y)) continue;
    target.set(source.subarray(index, index + 4), pixel(x, y));
  }
}

const frames = {};
function writeLayer(id, image) {
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let y = 0; y < canvas; y++) for (let x = 0; x < canvas; x++) {
    if (!image[pixel(x, y) + 3]) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (right < left) throw Error(`Empty feature ${id}`);
  const width = right - left + 1;
  const height = bottom - top + 1;
  const cropped = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = pixel(left, top + y);
    cropped.set(image.subarray(from, from + width * 4), y * width * 4);
  }
  frames[id] = [left, top, width, height];
  writeFileSync(new URL(`${id}.png`, output), encodeRgba(width, height, cropped, true));
}

// Keep the union of eye, nose and lip artwork free of facial hair. The crops
// below have their own fit, so this mask only removes residual overlaps.
const protectedFace = new Uint8Array(canvas * canvas);
function protectPixels(image) {
  for (let i = 0; i < protectedFace.length; i++) {
    if (image[i * 4 + 3] >= 18) protectedFace[i] = 1;
  }
}

const approvedFrames = {
  eyes_male_almond_amber: [419, 575, 426, 95],
  eyes_male_sharp_amber: malePackFrames.eyes_male_sharp_amber,
  nose_male_button: [605, 715, 42, 29],
  mouth_male_natural: [573, 782, 106, 23],
};
for (const [file, [left, top, width, height]] of Object.entries(approvedFrames)) {
  const source = readRgba(new URL(`${file}.png`, output), [width, height]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (source[(y * width + x) * 4 + 3] >= 18) protectedFace[(top + y) * canvas + left + x] = 1;
  }
}

mkdirSync(output, { recursive: true });
for (const [shape, { points, scaleY }] of Object.entries(maleEyeLayout)) {
  const id = `eyes_male_${shape}_amber`;
  const source = readSource(`eyes/${id}`);
  const target = blank();
  for (const [side, from] of points.entries()) {
    const crop = side === 0 ? [395, 613, 611, 736] : [642, 613, 857, 736];
    const to = malePupilAnchors[side];
    // Round opens farther below the pupil. Fit its upper edge separately so it
    // clears each of the approved eyebrow silhouettes.
    place(source, target, { crop, from, to, scale: [1, scaleY[0]] }, (_, y) => y < to[1]);
    place(source, target, { crop, from, to, scale: [1, scaleY[1]] }, (_, y) => y >= to[1]);
  }
  protectPixels(target);
  writeLayer(id, target);
}

for (const [shape, points] of Object.entries({ arched: [[505, 644], [749, 644]], straight: [[507, 649], [747, 649]] })) {
  const id = `eyebrows_male_${shape}`;
  const source = readSource(`eyebrows/${id}`);
  const target = blank();
  for (const [side, from] of points.entries()) {
    const crop = side === 0 ? [413, 616, 599, 673] : [655, 616, 840, 673];
    place(source, target, { crop, from, to: [side === 0 ? 516 : 736, 560] });
  }
  writeLayer(id, target);
}

const features = {
  'noses/nose_male_straight': { crop: [610, 699, 641, 760], from: [626, 750], to: [626, 730], scale: [1, .85] },
  'noses/nose_male_wide': { crop: [595, 710, 656, 749], from: [626, 731], to: [626, 730] },
  'noses/nose_male_upturned': { crop: [603, 715, 648, 745], from: [626, 730], to: [626, 730] },
  'mouths/mouth_male_smile': { crop: [558, 936, 694, 980], from: [626, 958], to: [626, 793], scale: [1, .88] },
  'mouths/mouth_male_full': { crop: [532, 792, 719, 862], from: [626, 827], to: [626, 793], scale: [.77, .69] },
  'mouths/mouth_male_small': { crop: [579, 774, 674, 802], from: [626, 788], to: [626, 793] },
};
for (const [file, alignment] of Object.entries(features)) {
  const target = blank();
  place(readSource(file), target, alignment);
  protectPixels(target);
  writeLayer(file.split('/')[1], target);
}

const beardFits = {
  light_stubble: { crop: [443, 705, 808, 892], from: [626, 899], to: [626, 896] },
  heavy_stubble: { crop: [419, 627, 832, 897], from: [626, 899], to: [626, 898], scale: [.98, .97] },
  mustache: { crop: [543, 742, 708, 780], from: [626, 793], to: [626, 789] },
  goatee: { crop: [543, 742, 708, 908], from: [626, 899], to: [626, 897], scale: [.95, 1] },
  short_beard: { crop: [415, 614, 837, 916], from: [626, 899], to: [626, 896], scale: [.99, .93] },
  full_beard: { crop: [399, 598, 852, 964], from: [626, 899], to: [626, 899], scale: [.96, .91] },
};
for (const [shape, alignment] of Object.entries(beardFits)) {
  const id = `facial_hair_male_${shape}`;
  const target = blank();
  place(readSource(`facial-hair/${id}`), target, alignment, (x, y) =>
    !protectedFace[y * canvas + x] && (y >= 735 || (x >= 419 && x <= 832)) &&
    (shape === 'full_beard' || head[pixel(x, y) + 3] >= 128));
  writeLayer(id, target);
}

const freckles = blank();
place(readSource('freckles/freckles_male_natural'), freckles,
  { crop: [374, 658, 880, 811], from: [627, 700], to: [626, 681], scale: [.91, .70] },
  (x, y) => head[pixel(x, y) + 3] >= 128);
writeLayer('freckles_male_natural', freckles);

writeFileSync(new URL('../src/portraits/maleFacialFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-male-facial-features.mjs. Values are x, y, width, height.\n' +
  'export const maleFacialFrames = {\n' + Object.entries(frames)
    .map(([name, frame]) => `  ${name}: [${frame.join(', ')}],\n`).join('') + '} as const;\n');
console.log(frames);
