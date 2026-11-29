import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/layers/', import.meta.url);
const output = new URL('aligned/', root);
const canvas = 1254;
const sourceX = 627;
const targetX = 626;

// For each garment: source neckline Y, target Y, X/Y scale, and the start of
// the front collar. For open/hooded shapes, rise follows the collar fold outward.
const fittings = {
  basic_casual_tee: [913, 1016, .84, .89, 948],
  basic_denim_jacket: [905, 1010, .93, .91, 938],
  basic_hoodie: [898, 1032, .83, .81, 1035, .44],
  wardrobe_casual_tee: [822, 1026, .80, .84, 1034, .24],
  wardrobe_ferrari_jacket: [686, 954, .99, .79, 924],
  wardrobe_itadori_hoodie: [1002, 1033, .94, .89, 1029, .50],
  wardrobe_jester_hoodie: [960, 1036, .82, .78, 1035, .46],
  wardrobe_korean_tshirt: [925, 1000, .90, .90, 942],
  wardrobe_leather_jacket: [1027, 1034, .95, .98, 951],
  wardrobe_manchester_united: [971, 998, .94, .94, 948],
  wardrobe_spidey_hoodie: [872, 978, .92, .91, 937],
  wardrobe_spidey_shirt: [1022, 1028, .96, .99, 961],
  wardrobe_white_hoodie: [930, 1035, .91, .91, 1008],
  wardrobe_white_sweatshirt: [784, 974, .95, .86, 926],
};

function garmentMask(source) {
  const keep = new Uint8Array(canvas * canvas);
  const pending = new Int32Array(keep.length);
  let seed = keep.length - canvas + sourceX;
  while (seed >= 0 && source[seed * 4 + 3] < 128) seed -= canvas;
  if (seed < 0) throw Error('No opaque fabric found along the center of the torso');
  keep[seed] = 1;
  pending[0] = seed;
  let end = 1;
  for (let start = 0; start < end; start++) {
    const index = pending[start];
    const x = index % canvas;
    const y = Math.floor(index / canvas);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(canvas - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(canvas - 1, x + 1); nx++) {
        const next = ny * canvas + nx;
        if (keep[next] || source[next * 4 + 3] < 18) continue;
        keep[next] = 1;
        pending[end++] = next;
      }
    }
  }
  return keep;
}

function nearFabric(keep, sx, sy) {
  for (let y = Math.max(0, sy - 2); y <= Math.min(canvas - 1, sy + 2); y++) {
    for (let x = Math.max(0, sx - 2); x <= Math.min(canvas - 1, sx + 2); x++) {
      if (keep[y * canvas + x]) return true;
    }
  }
  return false;
}

function encodeCrop(full, [left, top, width, height]) {
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((y + top) * canvas + left) * 4;
    pixels.set(full.subarray(start, start + width * 4), y * width * 4);
  }
  return encodeRgba(width, height, pixels, true);
}

const frames = {};
mkdirSync(output, { recursive: true });
for (const [name, [sourceY, targetY, scaleX, scaleY, collarY, rise = 0]] of Object.entries(fittings)) {
  const source = readRgba(new URL(`outfits/outfit_male_${name}.png`, root), canvas);
  const keep = garmentMask(source);
  const body = new Uint8Array(source.length);
  const collar = new Uint8Array(source.length);
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let y = 0; y < canvas; y++) {
    const sy = Math.floor(sourceY + (y + .5 - targetY) / scaleY);
    if (sy < 0 || sy >= canvas) continue;
    for (let x = 0; x < canvas; x++) {
      const sx = Math.floor(sourceX + (x + .5 - targetX) / scaleX);
      if (sx < 0 || sx >= canvas) continue;
      const index = (sy * canvas + sx) * 4;
      if (source[index + 3] <= 1 || !nearFabric(keep, sx, sy)) continue;
      const distance = Math.abs(x - targetX);
      const atCollar = distance <= 210 && y >= collarY - rise * Math.min(150, distance) && y < 1102;
      const layer = atCollar ? collar : body;
      layer.set(source.subarray(index, index + 4), (y * canvas + x) * 4);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (bottom !== canvas - 1) throw Error(`${name} does not reach the portrait hem`);
  // Both passes share the crop and alpha is copied to exactly one pass.
  const frame = [left, top, right - left + 1, bottom - top + 1];
  writeFileSync(new URL(`outfit_male_${name}.png`, output), encodeCrop(body, frame));
  writeFileSync(new URL(`collar_male_${name}.png`, output), encodeCrop(collar, frame));
  frames[name] = frame;
}

writeFileSync(new URL('../src/portraits/maleWardrobeFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-male-wardrobe.mjs. Values are x, y, width, height.\n' +
  'export const maleWardrobeFrames = {\n' + Object.entries(frames)
    .map(([name, frame]) => `  ${name}: [${frame.join(', ')}],\n`).join('') + '} as const;\n');
console.log(frames);
