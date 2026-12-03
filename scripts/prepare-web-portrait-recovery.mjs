import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const check = process.argv.includes('--check');
const directory = new URL('../web/portrait-recovery/', import.meta.url);
const size = 120;
if (!check) mkdirSync(directory, { recursive: true });

for (const id of webAvatarTemplateSupport) {
  const { file, size: [width, height] } = avatarManifest.templates[id].reference;
  const source = readRgba(new URL(`../assets/avatars/${file}`, import.meta.url), [width, height]);
  const scale = size / Math.max(width, height);
  const targetWidth = Math.round(width * scale);
  const targetHeight = Math.round(height * scale);
  const left = Math.floor((size - targetWidth) / 2);
  const top = Math.floor((size - targetHeight) / 2);
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const offset = (Math.floor((y + .5) * height / targetHeight) * width + Math.floor((x + .5) * width / targetWidth)) * 4;
      if (source[offset + 3]) pixels.set(source.subarray(offset, offset + 4), ((y + top) * size + x + left) * 4);
    }
  }
  const png = encodeRgba(size, size, pixels, true);
  const destination = new URL(`${id}.png`, directory);
  if (check) assert.deepEqual(readFileSync(destination), png, `Stale recovery portrait for ${id}`);
  else writeFileSync(destination, png);
}
console.log(`${check ? 'Verified' : 'Prepared'} ${webAvatarTemplateSupport.length} web PNG recovery portraits.`);
