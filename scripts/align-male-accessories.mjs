import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/layers/', import.meta.url);
const output = new URL('aligned/', root);
const canvas = 1254;

// Source attachment X/Y, fitted attachment X/Y and nearest-neighbor X/Y scale.
const headwear = {
  basic_black_cap: [626, 806, 626, 487, .80, .60],
  basic_white_cap: [626, 860, 626, 485, .76, .59],
  basic_newera: [626, 948, 626, 490, .73, .55],
  basic_fedora: [626, 948, 626, 500, .78, .48],
  wardrobe_ducati: [626, 891, 626, 483, .755, .57],
  wardrobe_ferrari: [626, 864, 626, 486, .785, .58],
  wardrobe_monster_university: [626, 844, 626, 485, .76, .59],
  wardrobe_mugiwara: [626, 846, 626, 488, .77, .52],
  wardrobe_nba: [626, 902, 626, 505, .91, .64],
  wardrobe_spidey: [626, 1075, 626, 504, .73, .46],
};
const eyewear = {
  basic_cat_eye: [626, 609, 632, 609, .413, .37],
  basic_square_frames: [626, 622, 632, 609, .419, .37],
  basic_tony_stark: [626, 616, 632, 609, .406, .36],
  basic_round_frames: [632, 605, 632, 609, .86, .88],
  basic_aviators: [632, 606, 632, 609, .84, .90],
  basic_prescription: [632, 607, 632, 609, .85, .91],
  wardrobe_tide_frames: [632, 611, 632, 609, .84, .91],
  wardrobe_dusk_shades: [632, 606, 632, 609, .83, .90],
};
const approvedEyewear = ['basic_cat_eye', 'basic_square_frames', 'basic_tony_stark'];

function connectedArtwork(source, seedX, seedY) {
  const keep = new Uint8Array(canvas * canvas);
  const pixels = new Int32Array(keep.length);
  const seed = seedY * canvas + seedX;
  if (source[seed * 4 + 3] < 18) throw Error(`Empty artwork seed at ${seedX},${seedY}`);
  keep[seed] = 1;
  pixels[0] = seed;
  let end = 1;
  for (let start = 0; start < end; start++) {
    const current = pixels[start];
    const x = current % canvas;
    const y = Math.floor(current / canvas);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(canvas - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(canvas - 1, x + 1); nx++) {
        const next = ny * canvas + nx;
        if (keep[next] || source[next * 4 + 3] < 18) continue;
        keep[next] = 1;
        pixels[end++] = next;
      }
    }
  }
  return keep;
}

function isArtEdge(keep, sx, sy) {
  if (keep[sy * canvas + sx]) return true;
  for (let y = Math.max(0, sy - 1); y <= Math.min(canvas - 1, sy + 1); y++) {
    for (let x = Math.max(0, sx - 1); x <= Math.min(canvas - 1, sx + 1); x++) {
      if (keep[y * canvas + x]) return true;
    }
  }
  return false;
}

function maskBands(image) {
  const silhouette = new Int16Array(canvas);
  for (let x = 0; x < canvas; x++) {
    for (let y = 600; y >= 365; y--) {
      if (image[(y * canvas + x) * 4 + 3] >= 160) {
        silhouette[x] = y;
        break;
      }
    }
  }
  const bands = [];
  // The brim owns the pixels above this edge. Away from the hat, retain low
  // sideburns and rear strands without letting the sides of a tall cut flare.
  for (let left = 0; left < canvas; left += 48) {
    const right = Math.min(canvas, left + 48);
    const under = silhouette.slice(left, right).filter(Boolean);
    const top = under.length < (right - left) * .8 ? 590 : Math.floor((Math.min(...under) - 9) / 8) * 8;
    const previous = bands.at(-1);
    if (previous && previous[2] === top) previous[1] = right;
    else bands.push([left, right, top]);
  }
  return bands;
}

function prepare(kind, name, [sx, sy, x, y, scaleX, scaleY]) {
  const id = `${kind}_male_${name}`;
  const source = readRgba(new URL(`${kind}/${id}.png`, root), canvas);
  const mask = kind === 'headwear' ? connectedArtwork(source, 626, 450) :
    approvedEyewear.includes(name) ?
      connectedArtwork(source, name === 'basic_square_frames' ? 626 : 627, name === 'basic_cat_eye' ? 605 : 615) : undefined;
  const image = new Uint8Array(source.length);
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let gy = 0; gy < canvas; gy++) {
    const py = Math.floor(sy + (gy + .5 - y) / scaleY);
    if (py < 0 || py >= canvas) continue;
    for (let gx = 0; gx < canvas; gx++) {
      const px = Math.floor(sx + (gx + .5 - x) / scaleX);
      if (px < 0 || px >= canvas) continue;
      const index = (py * canvas + px) * 4;
      if (!source[index + 3] || (mask && (source[index + 3] <= 1 || !isArtEdge(mask, px, py)))) continue;
      image.set(source.subarray(index, index + 4), (gy * canvas + gx) * 4);
      left = Math.min(left, gx);
      top = Math.min(top, gy);
      right = Math.max(right, gx);
      bottom = Math.max(bottom, gy);
    }
  }
  if (right < left) throw Error(`Empty accessory ${id}`);
  const width = right - left + 1;
  const height = bottom - top + 1;
  const cropped = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const start = ((top + row) * canvas + left) * 4;
    cropped.set(image.subarray(start, start + width * 4), row * width * 4);
  }
  writeFileSync(new URL(`${id}.png`, output), encodeRgba(width, height, cropped, true));
  const frame = [left, top, width, height];
  const bands = kind === 'headwear' ? maskBands(image) : undefined;
  return [id, bands ? { frame, bands } : { frame }];
}

mkdirSync(output, { recursive: true });
const frames = [
  ...Object.entries(headwear).map(([name, fit]) => prepare('headwear', name, fit)),
  ...Object.entries(eyewear).map(([name, fit]) => prepare('eyewear', name, fit)),
];
writeFileSync(new URL('../src/portraits/maleAccessoryFrames.ts', import.meta.url),
  '// Regenerate with node scripts/align-male-accessories.mjs. Bands are left, right and first visible hair row.\n' +
  'export const maleAccessoryFrames = {\n' + frames.map(([id, data]) => `  ${id}: ${JSON.stringify(data)},\n`).join('') +
  '} as const;\n');
console.log(Object.fromEntries(frames.map(([id, { frame }]) => [id, frame])));
