import { mkdirSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { grayPigmentFile } from '../src/portraits/avatarHairPigmentation.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { bounds, saveFitted } from './lib/facial-fitting.mjs';
import { matureHairStrands } from './lib/mature-hair-strands.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
if (!check) mkdirSync(new URL('layers/pigment/', root), { recursive: true });
const dedicatedAccents = new Set([0x925659, 0xb97769, 0xd4937c, 0xe8ae92, 0xf5c5a7, 0xfbd9bc]);
const grid = 5;
const snap = (value) => Math.floor(value / grid) * grid + Math.floor(grid / 2);

function strandStrength(x, y, radius, points) {
  let strength = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const position = (i - 1 + t) / (points.length - 1);
    const localRadius = radius * Math.min(1, 0.35 + 5 * Math.min(position, 1 - position));
    const distance = Math.hypot(ax + t * dx - x, ay + t * dy - y);
    strength = Math.max(strength, 1 - distance / localRadius);
  }
  return strength;
}

function isHair(r, g, b, a, preserveAccents) {
  // Sample core hair pigment. Runtime source-atop also preserves the alpha of near-opaque painted pixels.
  // Keep deep outlines, near-neutral fixtures, bright peach edge pixels and the original two-tone accent ramp.
  return a >= 245 && r >= 100 && r <= 239 && r - g >= 28 && r - b >= 26 &&
    (!preserveAccents || !dedicatedAccents.has(r << 16 | g << 8 | b));
}

function sampleStrands(assetId, template, asset, strands) {
  const [width, height] = asset.size;
  const [ax, ay] = template.anchors[asset.anchor];
  const [ox, oy] = [ax - asset.pivot[0], ay - asset.pivot[1]];
  const source = readRgba(new URL(asset.file, root), asset.size);
  const rank = new Uint8Array(width * height);
  const coverage = new Uint8Array(rank.length);
  for (const [level, radius, points] of strands) {
    const xs = points.map(([x]) => x - ox), ys = points.map(([, y]) => y - oy);
    const left = Math.max(0, Math.floor(Math.min(...xs) - radius - grid));
    const top = Math.max(0, Math.floor(Math.min(...ys) - radius - grid));
    const right = Math.min(width - 1, Math.ceil(Math.max(...xs) + radius + grid));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(...ys) + radius + grid));
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const at = y * width + x;
      if (rank[at] && rank[at] < level) continue;
      const i = at * 4;
      const [r, g, b, a] = source.subarray(i, i + 4);
      if (!isHair(r, g, b, a, assetId.includes('two_tone'))) continue;
      const strength = strandStrength(snap(ox + x), snap(oy + y), radius, points);
      if (strength <= 0) continue;
      rank[at] = level;
      coverage[at] = Math.max(coverage[at], strength > 0.30 ? 226 : 144);
    }
  }
  return { source, rank, coverage };
}

const frames = {};
for (const sex of ['male', 'female']) {
  const templateId = `adult-${sex}`;
  const template = avatarManifest.templates[templateId];
  for (const [style, group] of Object.entries(avatarManifest.catalog[templateId].hair)) {
    for (const assetId of Object.values(group)) {
      const strands = matureHairStrands[assetId];
      if (!strands) {
        console.log('Deferred', templateId, style, assetId);
        continue;
      }
      const asset = avatarManifest.layers[assetId];
      if (asset.scale !== undefined && asset.scale !== 1) throw Error('Expected unscaled Adult raster: ' + assetId);
      const [width, height] = asset.size;
      const { source, rank, coverage } = sampleStrands(assetId, template, asset, strands);
      frames[assetId] = [];
      for (const level of [...new Set(strands.map(([level]) => level))].sort()) {
        const pixels = new Uint8Array(width * height * 4);
        let count = 0;
        for (let at = 0; at < rank.length; at++) {
          if (rank[at] !== level) continue;
          const i = at * 4;
          const [r, g, b] = source.subarray(i, i + 3);
          // Preserve relative luminance, cool the pigment, and carry the original palette through the tint.
          const value = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
          pixels.set([Math.min(255, value + 35), Math.min(255, value + 36), Math.min(255, value + 42), coverage[at]], i);
          count++;
        }
        if (count < 30) throw Error(`No usable gray strand samples in ${assetId} level ${level}: ${count}`);
        const [x, y, right, bottom] = bounds(pixels, width, height, 1);
        const w = right - x + 1, h = bottom - y + 1;
        const crop = new Uint8Array(w * h * 4);
        for (let row = 0; row < h; row++) {
          const start = ((row + y) * width + x) * 4;
          crop.set(pixels.subarray(start, start + w * 4), row * w * 4);
        }
        frames[assetId].push([level, x, y, w, h]);
        saveFitted(new URL(grayPigmentFile(assetId, level), root), encodeRgba(w, h, crop, true), check);
      }
      console.log(templateId, style, assetId, frames[assetId].length, 'passes');
    }
  }
}
for (const id of Object.keys(matureHairStrands)) if (!(id in frames)) throw Error('Unknown Adult hair dependency ' + id);
saveFitted(new URL('../src/portraits/matureHairPigmentFrames.ts', import.meta.url),
  "import type { HairPigmentPass } from './avatarHairPigmentation.ts';\n\n" +
  '// Generated by scripts/prepare-mature-hair.mjs.\n' +
  'export const matureHairPigmentFrames: Readonly<Record<string, readonly HairPigmentPass[]>> = {\n' +
  Object.entries(frames).map(([id, entry]) => `  ${JSON.stringify(id)}: ${JSON.stringify(entry)},\n`).join('') + '};\n', check);
