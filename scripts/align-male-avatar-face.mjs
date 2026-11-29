import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/layers/', import.meta.url);
const output = new URL('aligned/', root);
const size = 1254;
const features = [
  {
    file: 'eyes/eyes_male_almond_amber.png', name: 'eyes_male_almond_amber.png', parts: [
      { crop: [395, 624, 592, 732], from: [508, 672], to: [526, 618] },
      { crop: [662, 624, 858, 732], from: [745, 672], to: [737, 618] },
    ],
  },
  {
    file: 'eyebrows/eyebrows_male_classic.png', name: 'eyebrows_male_classic.png', parts: [
      { crop: [425, 617, 590, 664], from: [508, 641], to: [516, 560] },
      { crop: [663, 617, 830, 664], from: [745, 641], to: [736, 560] },
    ],
  },
  {
    file: 'noses/nose_male_button.png', name: 'nose_male_button.png', parts: [
      { crop: [599, 669, 652, 713], from: [627, 692], to: [626, 730] },
    ],
  },
  {
    file: 'mouths/mouth_male_natural.png', name: 'mouth_male_natural.png', parts: [
      { crop: [569, 747, 684, 778], from: [627, 762], to: [626, 793] },
    ],
  },
];

function connectedFeature(pixels, [left, top, right, bottom]) {
  const mask = new Set();
  let seed;
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const position = y * size + x;
    const alpha = pixels[position * 4 + 3];
    // The cutouts contain saturated matte-colored specks at alpha 1.
    if (alpha > 1) mask.add(position);
    if (seed === undefined && alpha >= 240) seed = position;
  }
  if (seed === undefined) throw Error('No visible feature in crop');
  const connected = [seed];
  mask.delete(seed);
  for (let index = 0; index < connected.length; index++) {
    const pixel = connected[index];
    for (const offset of [-size - 1, -size, -size + 1, -1, 1, size - 1, size, size + 1]) {
      const neighbor = pixel + offset;
      if (mask.delete(neighbor)) connected.push(neighbor);
    }
  }
  for (const pixel of mask) {
    if (pixels[pixel * 4 + 3] >= 128) throw Error('The crop contains a detached visible feature');
  }
  return connected;
}

mkdirSync(output, { recursive: true });
for (const { file, name, parts } of features) {
  const source = readRgba(new URL(file, root), size);
  const points = [];
  let left = size, top = size, right = -1, bottom = -1;
  for (const { crop, from, to } of parts) {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    for (const index of connectedFeature(source, crop)) {
      const x = index % size + dx;
      const y = Math.floor(index / size) + dy;
      points.push({ x, y, index });
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const width = right - left + 1;
  const height = bottom - top + 1;
  const pixels = new Uint8Array(width * height * 4);
  for (const { x, y, index } of points) {
    const target = ((y - top) * width + x - left) * 4;
    if (pixels[target + 3]) throw Error(`Overlapping feature pieces for ${name}`);
    pixels.set(source.subarray(index * 4, index * 4 + 4), target);
  }
  writeFileSync(new URL(name, output), encodeRgba(width, height, pixels));
  const [anchorX, anchorY] = parts[0].to;
  let sourcePixels = 0;
  for (let index = 3; index < source.length; index += 4) if (source[index]) sourcePixels++;
  console.log(JSON.stringify({
    name, frame: [left, top, width, height], pivot: [anchorX - left, anchorY - top],
    retained: points.length, removed: sourcePixels - points.length,
  }));
}
