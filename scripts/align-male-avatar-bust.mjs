import { mkdirSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const avatars = new URL('../assets/avatars/', import.meta.url);
const output = new URL('layers/aligned/', avatars);
const size = 1254;
const frontScale = .83;
const [frontX, frontY] = [102, 12];
const suitX = -8;
const rearCutoff = 824;

const frontFile = 'hair/hair_male_tousled_front.png';
const rearFile = 'hair/hair_male_tousled_back.png';
const suitFile = 'outfits/outfit_male_basic_formal_suit.png';
const sourceLayer = (path) => readRgba(new URL(`layers/${path}`, avatars), size);
const front = sourceLayer(frontFile);
const rear = sourceLayer(rearFile);
const suit = sourceLayer(suitFile);
const head = readRgba(new URL('references/male_adult_base.png', avatars), size);

const position = (x, y) => (y * size + x) * 4;
const alpha = (pixels, x, y) => pixels[position(x, y) + 3];
const blank = () => new Uint8Array(size * size * 4);

function hasSourcePixel(source, x, y) {
  const opacity = alpha(source, x, y);
  if (opacity <= 1) return false;
  if (opacity >= 128) return true;
  // Keep the soft edges beside artwork while dropping detached low-alpha matte debris.
  for (let sy = Math.max(0, y - 2); sy <= Math.min(size - 1, y + 2); sy++) {
    for (let sx = Math.max(0, x - 2); sx <= Math.min(size - 1, x + 2); sx++) {
      if (alpha(source, sx, sy) >= 128) return true;
    }
  }
  return false;
}

function copy(source, sx, sy, target, x, y) {
  const index = position(sx, sy);
  target.set(source.subarray(index, index + 4), position(x, y));
}

const alignedFront = blank();
const alignedRear = blank();
const alignedSuit = blank();
const collar = blank();
for (let y = 0; y < size; y++) {
  const frontSourceY = Math.floor((y + .5 - frontY) / frontScale);
  for (let x = 0; x < size; x++) {
    const frontSourceX = Math.floor((x + .5 - frontX) / frontScale);
    if (frontSourceX >= 0 && frontSourceX < size && frontSourceY >= 0 && frontSourceY < size &&
        hasSourcePixel(front, frontSourceX, frontSourceY)) {
      copy(front, frontSourceX, frontSourceY, alignedFront, x, y);
    }

    // Lower pieces hidden inside the jaw are unnecessary. The outlying side strands remain.
    if (y < rearCutoff && (y < 765 || alpha(head, x, y) < 128) && hasSourcePixel(rear, x, y)) {
      copy(rear, x, y, alignedRear, x, y);
    }

    const sx = x - suitX;
    if (sx < size && hasSourcePixel(suit, sx, y)) {
      // Extend the collar pass past the neck's soft edge so it cannot trace through the shirt.
      // Each suit pixel is written to only one pass.
      const coversNeck = x >= 416 && x <= 836 && y < 1102;
      const outputLayer = coversNeck ? collar : alignedSuit;
      copy(suit, sx, y, outputLayer, x, y);
    }
  }
}

function visibleBounds(...images) {
  let left = size, top = size, right = -1, bottom = -1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!images.some((image) => alpha(image, x, y) > 0)) continue;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (right < left) throw Error('Empty derivative');
  return [left, top, right, bottom];
}

function writeLayer(name, image, [left, top, right, bottom] = visibleBounds(image)) {
  const width = right - left + 1;
  const height = bottom - top + 1;
  const cropped = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = position(left, top + y);
    cropped.set(image.subarray(start, start + width * 4), y * width * 4);
  }
  writeFileSync(new URL(name, output), encodeRgba(width, height, cropped));
  console.log(JSON.stringify({ name, frame: [left, top, width, height] }));
}

mkdirSync(output, { recursive: true });
writeLayer('hair_male_tousled_back.png', alignedRear);
writeLayer('hair_male_tousled_front.png', alignedFront);
// A shared frame keeps both passes on the same pixel grid at small renderer sizes.
const suitFrame = visibleBounds(alignedSuit, collar);
writeLayer('outfit_male_formal_suit.png', alignedSuit, suitFrame);
writeLayer('collar_male_formal_suit.png', collar, suitFrame);
