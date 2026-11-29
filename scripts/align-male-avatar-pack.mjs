import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const output = new URL('layers/aligned/', root);
const canvas = 1254;

// Source attachment, target attachment and independent horizontal/vertical scales.
const hair = {
  side_part_front: { from: [619, 156], to: [626, 137], scale: [.960, .890] },
  buzz_cut_front: { from: [626, 187], to: [626, 182], scale: [1, 1] },
  french_crop_front: { from: [626, 186], to: [626, 178], scale: [1.018, .960] },
  two_block_front: { from: [631, 108], to: [626, 114], scale: [.895, .910] },
  taper_fade_front: { from: [624, 107], to: [626, 105], scale: [.890, .880], fade: true },
  curtains_front: { from: [621, 111], to: [626, 125], scale: [.921, .890] },
  low_fade_front: { from: [627, 121], to: [626, 134], scale: [.930, .960], fade: true },
  mullet_front: { from: [628, 113], to: [626, 121], scale: [.920, .920] },
  mullet_back: { from: [623, 624], to: [626, 618], scale: [1.070, 1] },
};

function cleanSource(file) {
  const source = readRgba(new URL(`layers/${file}`, root), canvas);
  const count = canvas * canvas;
  const visited = new Uint8Array(count);
  const keep = new Uint8Array(count);
  const queue = new Int32Array(count);
  for (let index = 0; index < count; index++) {
    if (visited[index] || source[index * 4 + 3] < 18) continue;
    queue[0] = index;
    visited[index] = 1;
    let end = 1;
    let core = 0;
    for (let start = 0; start < end; start++) {
      const i = queue[start];
      if (source[i * 4 + 3] >= 128) core++;
      const x = i % canvas;
      const y = Math.floor(i / canvas);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(canvas - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(canvas - 1, x + 1); nx++) {
          const next = ny * canvas + nx;
          if (visited[next] || source[next * 4 + 3] < 18) continue;
          visited[next] = 1;
          queue[end++] = next;
        }
      }
    }
    if (core >= 32) for (let i = 0; i < end; i++) keep[queue[i]] = 1;
  }
  return { source, keep };
}

function hasArt(keep, sx, sy) {
  // Preserve sub-threshold edge alpha within two pixels of connected artwork.
  for (let y = Math.max(0, sy - 2); y <= Math.min(canvas - 1, sy + 2); y++) {
    for (let x = Math.max(0, sx - 2); x <= Math.min(canvas - 1, sx + 2); x++) {
      if (keep[y * canvas + x]) return true;
    }
  }
  return false;
}

function place(target, { source, keep }, { from, to, scale, fade }, accept = () => true) {
  const [sourceX, sourceY] = from;
  const [targetX, targetY] = to;
  const [scaleX, scaleY] = scale;
  for (let y = 0; y < canvas; y++) {
    const sy = Math.floor(sourceY + (y + .5 - targetY) / scaleY);
    if (sy < 0 || sy >= canvas) continue;
    for (let x = 0; x < canvas; x++) {
      const sx = Math.floor(sourceX + (x + .5 - targetX) / scaleX);
      if (sx < 0 || sx >= canvas || !accept(sx, sy)) continue;
      const i = (sy * canvas + sx) * 4;
      const opacity = source[i + 3];
      if (opacity <= 1 || !hasArt(keep, sx, sy)) continue;
      if (fade && sy >= 540 && (sx < 430 || sx > 820)) {
        const [r, g, b] = source.subarray(i, i + 3);
        // The head layer supplies the scalp color. Keep the reddish hair and its existing alpha.
        if (r >= 145 && g >= 90 && g - b >= 16 && r - g >= 18 && r - g <= 79) continue;
      }
      target.set(source.subarray(i, i + 4), (y * canvas + x) * 4);
    }
  }
}

function bounds(image) {
  let left = canvas, top = canvas, right = -1, bottom = -1;
  for (let y = 0; y < canvas; y++) for (let x = 0; x < canvas; x++) {
    if (image[(y * canvas + x) * 4 + 3] === 0) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (right < left) throw Error('Empty avatar derivative');
  return [left, top, right - left + 1, bottom - top + 1];
}

const blank = () => new Uint8Array(canvas * canvas * 4);
const frames = {};
function writeLayer(name, image, frame = bounds(image)) {
  const [left, top, width, height] = frame;
  const cropped = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((top + y) * canvas + left) * 4;
    cropped.set(image.subarray(start, start + width * 4), y * width * 4);
  }
  writeFileSync(new URL(`${name}.png`, output), encodeRgba(width, height, cropped, true));
  frames[name] = frame;
}

mkdirSync(output, { recursive: true });
for (const [style, alignment] of Object.entries(hair)) {
  const name = `hair_male_${style}`;
  const image = blank();
  place(image, cleanSource(`hair/${name}.png`), alignment);
  writeLayer(name, image);
}

const eyes = blank();
const eyeSource = cleanSource('eyes/eyes_male_sharp_amber.png');
place(eyes, eyeSource, { from: [509, 678], to: [526, 618], scale: [1, 1] }, (x) => x < 626);
place(eyes, eyeSource, { from: [742, 680], to: [737, 618], scale: [1, 1] }, (x) => x >= 626);
writeLayer('eyes_male_sharp_amber', eyes);

const outfit = blank();
place(outfit, cleanSource('outfits/outfit_male_basic_blue_layers.png'), { from: [627, 0], to: [626, 0], scale: [.961, 1] });
const outfitFrame = bounds(outfit);
const collar = blank();
for (let y = outfitFrame[1]; y < 1102; y++) for (let x = 416; x <= 836; x++) {
  const i = (y * canvas + x) * 4;
  collar.set(outfit.subarray(i, i + 4), i);
  outfit.fill(0, i, i + 4);
}
writeLayer('outfit_male_blue_layers', outfit, outfitFrame);
writeLayer('collar_male_blue_layers', collar, outfitFrame);

const frameFile = new URL('../src/portraits/malePackFrames.ts', import.meta.url);
writeFileSync(frameFile, '// Regenerate with node scripts/align-male-avatar-pack.mjs. Values are x, y, width, height.\n' +
  'export const malePackFrames = {\n' + Object.entries(frames)
    .map(([name, frame]) => `  ${name}: [${frame.join(', ')}],\n`).join('') + '} as const;\n');
console.log(frames);
