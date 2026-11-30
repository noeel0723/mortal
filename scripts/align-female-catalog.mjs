import { mkdirSync, writeFileSync } from 'node:fs';
import { maleAccessoryFrames } from '../src/portraits/maleAccessoryFrames.ts';
import { maleBodyArtFrames } from '../src/portraits/maleBodyArtFrames.ts';
import { femaleEyeCenters } from '../src/portraits/femaleAvatarFrames.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const output = new URL('layers/aligned/', root);
const canvas = 1254;
const fullFrame = [0, 0, canvas, canvas];
const head = readRgba(new URL('references/female_adult_base.png', root), canvas);
const frames = {};

// Each fitting maps a source pin to a destination pin, then scales around it.
// Sampling the original raster keeps the hard pixel-art edges.
const identity = [0, 0, 0, 0, 1, 1];
function fit(pixels, frame, transform, isolate, opacity, skin) {
  const [left, top, width, height] = frame;
  const aligned = new Uint8Array(canvas * canvas * 4);
  for (let y = 0; y < canvas; y++) for (let x = 0; x < canvas; x++) {
    const [fromX, fromY, toX, toY, scaleX, scaleY] = x < 627 ? transform[0] : transform.at(-1);
    const sx = Math.round(fromX + (x - toX) / scaleX);
    const sy = Math.round(fromY + (y - toY) / scaleY);
    if (sx < left || sx >= left + width || sy < top || sy >= top + height) continue;
    const source = ((sy - top) * width + sx - left) * 4;
    const alpha = pixels[source + 3];
    if (!alpha || isolate && !isolate(sx, sy, pixels[source], pixels[source + 1], pixels[source + 2], alpha)) continue;
    const target = (y * canvas + x) * 4;
    const coverage = Math.round(alpha * opacity * (skin ? head[target + 3] / 255 : 1));
    if (coverage) {
      aligned.set(pixels.subarray(source, source + 3), target);
      aligned[target + 3] = coverage;
    }
  }
  return aligned;
}

function bounds(id, pixels) {
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let y = 0; y < canvas; y++) for (let x = 0; x < canvas; x++) {
    if (!pixels[(y * canvas + x) * 4 + 3]) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (right < left) throw Error(`No visible pixels in ${id}.`);
  return [left, top, right - left + 1, bottom - top + 1];
}

function writeLayer(id, pixels, [left, top, width, height]) {
  const crop = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const start = ((row + top) * canvas + left) * 4;
    crop.set(pixels.subarray(start, start + width * 4), row * width * 4);
  }
  writeFileSync(new URL(`${id}.png`, output), encodeRgba(width, height, crop, true));
}

function hairBands(pixels, [left, top, width, height]) {
  // Keep below-brim hair, including the ponytail and long rear locks.
  // Columns outside the hat lose only high crown/bun pixels.
  const bands = [];
  for (let start = 0; start < canvas; start += 16) {
    const end = Math.min(start + 16, canvas);
    let brim = 0;
    for (let x = Math.max(left, start); x < Math.min(left + width, end); x++) {
      for (let y = top + height - 1; y >= top; y--) {
        if (pixels[(y * canvas + x) * 4 + 3] >= 210) { brim = Math.max(brim, y + 1); break; }
      }
    }
    const first = brim ? Math.max(300, brim - 12) : 398;
    const prior = bands.at(-1);
    if (prior?.[2] === first) prior[1] = end;
    else bands.push([start, end, first]);
  }
  return bands;
}

function prepare(folder, source, { transform = [identity], isolate, opacity = 1, skin = false, hat = false,
  necklace = false, input = fullFrame } = {}) {
  const sourceFile = `layers/${folder}/${source}.png`;
  const id = source.replace('_male_', '_female_');
  const file = input === fullFrame ? sourceFile : `layers/aligned/${source}.png`;
  const pixels = readRgba(new URL(file, root), input.slice(2));
  const aligned = fit(pixels, input, transform, isolate, opacity, skin);
  const frame = bounds(id, aligned);
  writeLayer(id, aligned, frame);
  frames[id] = { frame, sourceFile };
  if (hat) frames[id].bands = hairBands(aligned, frame);
  if (necklace) {
    const tucked = new Uint8Array(aligned);
    for (let i = 3; i < tucked.length; i += 4) tucked[i] = Math.round(tucked[i] * head[i] / 255);
    writeLayer(`${id}_tucked`, tucked, frame);
    frames[id].tucked = true;
  }
}

function region([left, top, right, bottom], pigment) {
  return (x, y, ...rgba) => x >= left && x <= right && y >= top && y <= bottom && pigment(...rgba);
}

const skinPigment = (r, g, b, a) => a > 12 && r > 120 && r - g >= 18 && g - b >= 6;
const framePigment = (r, g, b, a) => a >= 18 && (r - g >= 8 && r - b >= 11 || r - b >= 22);
const solidArtwork = (r, g, b, a) => a >= 24;

mkdirSync(output, { recursive: true });
for (const style of ['ponytail', 'short_wolfcut', 'messy_bun', 'braided_bob', 'butterfly_bob', 'two_tone_long']) {
  for (const pass of ['back', 'front']) prepare('hair', `hair_female_${style}_${pass}`);
}
for (const shape of ['sharp', 'round', 'soft']) {
  prepare('eyes', `eyes_female_${shape}_amber`, {
    transform: [[500, 613, ...femaleEyeCenters.leftEye, 1, 1], [753, 613, ...femaleEyeCenters.rightEye, 1, 1]],
  });
}
for (const shape of ['straight', 'arched']) prepare('eyebrows', `eyebrows_female_${shape}`);

for (const [folder, id, roi, pin] of [
  ['noses', 'nose_female_straight', [609, 708, 645, 766], [627, 753, 627, 725, 1, .72]],
  ['noses', 'nose_female_wide', [594, 713, 660, 750], [627, 730, 627, 726, 1, 1]],
  ['noses', 'nose_female_upturned', [601, 704, 652, 737], [627, 722, 627, 725, 1, 1]],
  ['mouths', 'mouth_female_small', [590, 790, 663, 815], [627, 804, 627, 795, 1, 1]],
  ['mouths', 'mouth_female_smile', [586, 812, 669, 835], [627, 824, 627, 797, 1, 1]],
  ['mouths', 'mouth_female_full', [569, 776, 683, 838], [627, 806, 627, 795, .9, .73]],
]) prepare(folder, id, { transform: [pin], isolate: region(roi, skinPigment) });

prepare('headwear', 'headwear_female_wardrobe_beret', {
  transform: [[627, 620, 627, 351, .92, .58]], isolate: region([235, 225, 1020, 735], solidArtwork), hat: true,
});
prepare('headwear', 'headwear_female_wardrobe_headband', {
  transform: [[630, 530, 627, 211, .79, .46]], isolate: region([200, 160, 1055, 912], solidArtwork),
});
prepare('headwear', 'headwear_female_wardrobe_ribbon_bow', {
  transform: [[615, 320, 820, 260, .30, .30]], isolate: region([200, 135, 1030, 1055], solidArtwork),
});
for (const [design, roi, pin] of [
  ['oval_gold', [184, 544, 1070, 782], [626, 626, 627, 603, .57, .57]],
  ['rose_clear', [210, 546, 1065, 841], [626, 640, 627, 603, .58, .49]],
]) prepare('eyewear', `eyewear_female_wardrobe_${design}`, { transform: [pin], isolate: region(roi, framePigment) });

prepare('jewelry', 'jewelry_female_pearl_stud');
prepare('jewelry', 'jewelry_female_silver_star', { transform: [[0, 0, 0, 3, 1, 1]] });
prepare('jewelry', 'jewelry_female_heart_pendant', { necklace: true });
prepare('jewelry', 'jewelry_female_velvet_choker', { necklace: true });
prepare('freckles', 'freckles_female_natural', { skin: true });
prepare('makeup', 'makeup_female_natural', { opacity: .56, skin: true });

for (const [id, { frame }] of Object.entries(maleAccessoryFrames)) {
  const hat = id.startsWith('headwear_');
  prepare(hat ? 'headwear' : 'eyewear', id, { input: frame, hat,
    transform: hat ? [[626, 300, 627, 290, 1.08, 1]] : [[632, 609, 627, 603, 1.20, .94]],
  });
}
for (const [id, input] of Object.entries(maleBodyArtFrames)) {
  if (id.startsWith('makeup_') || id.startsWith('freckles_')) continue;
  const [type] = id.split('_');
  const folder = type === 'jewelry' ? 'jewelry' : `${type}s`;
  const necklace = id.includes('pendant') || id.includes('cord');
  const ear = type === 'jewelry' && !necklace;
  const gem = id.endsWith('_gem');
  const transform = ear ? [[418, 705, 423, 702, 1, 1], [834, 705, 831, 702, 1, 1]] :
    type === 'piercing' ? gem ? [[882, 620, 885, 618, 1, 1]] : [[834, 705, 831, 702, 1, 1]] :
      [[626, 955, 627, 953, .84, 1]];
  prepare(folder, id, { input, transform, necklace, skin: type === 'tattoo' });
}

writeFileSync(new URL('../src/portraits/femaleCatalogFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-female-catalog.mjs. Frames are x, y, width, height.\n' +
  'export const femaleCatalogFrames = {\n' + Object.entries(frames).map(([id, metadata]) =>
    `  ${id}: ${JSON.stringify(metadata)},\n`).join('') + '} as const;\n');
console.log(`Prepared ${Object.keys(frames).length} female catalog layers (${Object.values(frames).filter(({ tucked }) => tucked).length} tucked passes).`);
