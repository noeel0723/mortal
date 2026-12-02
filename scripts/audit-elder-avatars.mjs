import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { elderStudyLandmarks } from '../web/elderStudy.ts';
import { matureStudyLandmarks } from '../web/matureStudy.ts';
import { bounds, inspect, rowBounds, saveFitted, shadeAt } from './lib/facial-fitting.mjs';
import { readRgba } from './lib/avatar-png.mjs';
import { auditAvatarBuild } from './lib/avatar-build-audit.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const size = 1254;
const check = process.argv.includes('--check');
if (!check) mkdirSync(new URL('diagnostics/elder/', root), { recursive: true });
const pupils = {
  male: [[521, 602, 546, 627], [731, 602, 757, 627]],
  female: [[481, 579, 507, 602], [715, 579, 740, 601]],
};
const scanlines = [450, 500, 575, 615, 650, 675, 700, 720, 750, 775, 800, 825, 850, 875, 900, 925, 950, 980, 1010, 1040, 1100, 1150];

function core(pixels, [left, top, right, bottom]) {
  let n = 0, sx = 0, sy = 0;
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const index = (y * size + x) * 4;
    const [r, g, b, a] = pixels.subarray(index, index + 4);
    if (a < 128 || r >= 38 || g >= 30 || b >= 25) continue;
    n++;
    sx += x;
    sy += y;
  }
  assert.ok(n);
  return [Math.round(sx / n), Math.round(sy / n)];
}

function aperture(pixels, [cx, cy], yBefore, yAfter) {
  return bounds(pixels, size, size, 128, (x, y) => {
    if (Math.abs(x - cx) > 95 || y < cy - yBefore || y > cy + yAfter) return false;
    const [r, g, b] = shadeAt(pixels, [x, y]);
    return (r > 205 && g > 205 && b > 195 && r - b < 40) || (r > 115 && r - g > 32 && g - b > 51);
  });
}

function layerOnCanvas(sex, choice, slot) {
  const template = avatarManifest.templates[`adult-${sex}`];
  const layer = avatarManifest.layers[avatarManifest.catalog[`adult-${sex}`][slot][choice][slot]];
  const [width, height] = layer.size;
  const [ax, ay] = template.anchors[layer.anchor];
  const [px, py] = layer.pivot;
  const data = readRgba(new URL(layer.file, root), layer.size);
  const output = new Uint8Array(size * size * 4);
  for (let y = 0; y < height; y++) {
    const begin = y * width * 4;
    output.set(data.subarray(begin, begin + width * 4), ((ay - py + y) * size + ax - px) * 4);
  }
  return output;
}

function physicalDensity(png) {
  for (let offset = 8; offset + 12 <= png.length;) {
    const length = png.readUInt32BE(offset);
    if (png.toString('ascii', offset + 4, offset + 8) === 'pHYs' && length === 9) {
      return { x: png.readUInt32BE(offset + 8), y: png.readUInt32BE(offset + 12), unit: png[offset + 16] };
    }
    offset += length + 12;
  }
  return null;
}

const report = {};
for (const sex of ['male', 'female']) {
  const file = `references/${sex}_elder_reference.png`;
  const { pixels, row } = inspect(root, file);
  const bytes = readFileSync(new URL(file, root));
  const adult = avatarManifest.templates[`adult-${sex}`];
  const base = readRgba(new URL(avatarManifest.layers[adult.base].file, root), size);
  const mature = readRgba(new URL(`references/${sex}_mature_reference.png`, root), size);
  readRgba(new URL(adult.reference.file, root), adult.reference.size);
  const eyes = layerOnCanvas(sex, 'Almond', 'eyes');
  const outfit = layerOnCanvas(sex, '0', 'outfit');
  const [left, right] = pupils[sex].map((window) => core(pixels, window));
  const landmarks = elderStudyLandmarks[sex];
  assert.deepEqual([left, right], [landmarks.leftEye, landmarks.rightEye]);
  const measures = Object.fromEntries(Object.entries(landmarks).map(([id, elder]) => {
    const modular = adult.anchors[id];
    const mature = matureStudyLandmarks[sex][id];
    const diff = (before) => elder.map((coordinate, axis) => coordinate - before[axis]);
    return [id, { modular, mature, elder, fromModular: diff(modular), fromMature: diff(mature) }];
  }));
  report[sex] = {
    file, size: [size, size], png: 'non-interlaced 8-bit RGBA', physicalDensity: physicalDensity(bytes), bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    bounds: row[1], alpha: row[2], components: row[3], commonColors: row[4], edgeColors: row[5], flatNeighborRgb: row[6],
    adultReference: adult.reference, measures,
    aperture: Object.fromEntries(['leftEye', 'rightEye'].map((id) => [id, {
      adult: aperture(eyes, adult.anchors[id], 31, 45),
      mature: aperture(mature, matureStudyLandmarks[sex][id], 28, 45),
      elder: aperture(pixels, landmarks[id], 28, 45),
    }])),
    skin: { cheek: shadeAt(pixels, [sex === 'male' ? 609 : 599, 740]), center: shadeAt(pixels, [629, 680]), neck: shadeAt(pixels, [627, 952]) },
    scanlines: scanlines.map((y) => ({ y, baseSkin: rowBounds(base, y, true), matureSkin: rowBounds(mature, y, true),
      elderSkin: rowBounds(pixels, y, true), adultOutfit: rowBounds(outfit, y), matureSilhouette: rowBounds(mature, y), elderSilhouette: rowBounds(pixels, y) })),
  };
}
const json = JSON.stringify(report, null, 2) + '\n';
saveFitted(new URL('diagnostics/elder/source-audit.json', root), json, check);
console.log(json);
if (process.argv.includes('--verify-build')) {
  const productionPaths = webAvatarRuntimeFiles();
  const elderPaths = webAvatarRuntimeFiles(avatarManifest, ['elder-male', 'elder-female']);
  const developmentPaths = elderPaths.filter((path) => !productionPaths.includes(path));
  assert.ok(webAvatarTemplateSupport.includes('elder-male') && webAvatarTemplateSupport.includes('elder-female'));
  assert.deepEqual(developmentPaths, []);
  const previewPaths = [...Object.values(report).map(({ file }) => file),
    ...readdirSync(new URL('diagnostics/elder/', root)).filter((name) => name.endsWith('.png'))
      .map((name) => `diagnostics/elder/${name}`)];
  console.log('Production and precache audit:', auditAvatarBuild({
    root, productionPaths, developmentPaths: [...developmentPaths, ...previewPaths],
    developmentName: /elder_reference|avatar-preview|diagnostics/,
  }));
}
