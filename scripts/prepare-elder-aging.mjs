import { mkdirSync } from 'node:fs';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { ageShadowRgb, avatarSkinTones, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { elderStudyLandmarks } from '../web/elderStudy.ts';
import { agingAssetRoot as root, agingCanvas as size, cropAging, hasClearance, occupiedFace } from './lib/aging-fitting.mjs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { saveFitted } from './lib/facial-fitting.mjs';

const check = process.argv.includes('--check');
const diagnosticDir = new URL('diagnostics/elder/', root);
if (!check) mkdirSync(diagnosticDir, { recursive: true });
const shadow = ageShadowRgb(0);

// Each window surrounds visible pigment in source coordinates. It constrains
// extraction only. The wrinkle pixels and their opacity come from the PNG.
const windows = {
  male: {
    'under-eye': [
      ['leftEye', 202, 154, [0, 3], [[468, 646], [509, 652], [554, 648], [577, 642], [579, 654], [554, 686], [539, 697], [501, 695], [472, 677]]],
      ['rightEye', 203, 154, [0, 3], [[691, 642], [714, 649], [768, 652], [803, 642], [805, 672], [781, 692], [744, 696], [725, 689], [698, 660]]],
    ],
    'outer-eye': [
      ['leftEye', 198, 122, [10, 7], [[445, 641], [466, 645], [482, 661], [490, 684], [477, 704], [462, 693], [446, 672]]],
      ['rightEye', 198, 122, [-8, 7], [[805, 642], [823, 639], [824, 666], [810, 693], [795, 700], [780, 684], [788, 661]]],
    ],
    nasolabial: [
      ['nose', 204, 170, [0, 1], [[586, 701], [599, 700], [583, 725], [563, 751], [552, 781], [557, 809], [553, 818], [538, 817], [533, 786], [541, 754], [564, 724]]],
      ['nose', 204, 170, [0, 1], [[668, 701], [681, 699], [705, 720], [724, 752], [732, 782], [728, 812], [714, 821], [706, 815], [712, 783], [704, 751], [684, 726]]],
    ],
    'lower-face': [
      ['mouth', 202, 131, [0, 3], [[600, 807], [666, 807], [666, 826], [599, 826]]],
      ['chin', 200, 86, [0, -6], [[574, 826], [597, 829], [593, 865], [578, 866], [575, 849]]],
      ['chin', 200, 86, [0, -6], [[672, 827], [694, 826], [701, 853], [691, 865], [678, 863]]],
    ],
  },
  female: {
    'under-eye': [
      ['leftEye', 195, 155, [0, 2], [[434, 627], [458, 633], [505, 630], [536, 621], [554, 621], [546, 652], [525, 681], [500, 694], [470, 683], [446, 663]]],
      ['rightEye', 196, 155, [0, 2], [[663, 621], [681, 622], [714, 630], [759, 631], [782, 625], [784, 651], [768, 675], [744, 692], [714, 686], [684, 661]]],
    ],
    'outer-eye': [
      ['leftEye', 191, 115, [12, 7], [[394, 610], [408, 607], [425, 616], [443, 633], [457, 653], [461, 673], [449, 686], [428, 666], [413, 650]]],
      ['rightEye', 192, 115, [-11, 7], [[806, 607], [824, 608], [815, 649], [799, 675], [783, 687], [763, 673], [768, 651], [782, 629]]],
    ],
    nasolabial: [
      ['nose', 196, 172, [0, 0], [[555, 691], [570, 690], [552, 722], [539, 746], [535, 769], [537, 799], [531, 812], [519, 810], [516, 780], [518, 754], [531, 723]]],
      ['nose', 197, 172, [0, 0], [[652, 690], [666, 693], [687, 718], [700, 745], [705, 771], [706, 801], [694, 815], [685, 806], [690, 776], [684, 749], [669, 722]]],
    ],
    glabella: [
      ['nose', 195, 91, [0, -7], [[583, 546], [592, 543], [601, 551], [609, 559], [619, 557], [629, 545], [638, 546], [640, 565], [630, 576], [587, 576], [582, 565]]],
    ],
    'lower-face': [
      ['mouth', 196, 135, [0, 2], [[570, 804], [586, 793], [618, 790], [640, 793], [654, 809], [643, 817], [622, 810], [595, 807], [579, 815]]],
    ],
  },
};

function inside(x, y, vertices) {
  let hit = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [ax, ay] = vertices[j], [bx, by] = vertices[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) hit = !hit;
  }
  return hit;
}

function removeSpecks(mask) {
  const seen = new Set();
  for (const point of mask.keys()) {
    if (seen.has(point)) continue;
    const group = [point];
    seen.add(point);
    for (const pixel of group) {
      for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
        const neighbor = pixel + dy * size + dx;
        if (seen.has(neighbor) || !mask.has(neighbor)) continue;
        seen.add(neighbor);
        group.push(neighbor);
      }
    }
    if (group.length < 18) for (const pixel of group) mask.delete(pixel);
  }
}

function fitElderRegion({ source, skin, skinPalettes, occupied, anchors, landmarks, regions }) {
  const fitted = new Map();
  for (const [anchor, neutralGreen, cap, [adjustX, adjustY], polygon] of regions) {
    const [ax, ay] = anchors[anchor], [rx, ry] = landmarks[anchor];
    const dx = ax - rx + adjustX, dy = ay - ry + adjustY;
    const xs = polygon.map(([x]) => x), ys = polygon.map(([, y]) => y);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      if (!inside(x + .5, y + .5, polygon)) continue;
      const origin = (y * size + x) * 4;
      const [r, g, b, a] = source.subarray(origin, origin + 4);
      const deficit = neutralGreen - g;
      if (a < 245 || r < 207 || r - g < 29 || g - b < 21 || g - b > 54 || deficit < 11) continue;
      const px = x + dx, py = y + dy;
      if (px < 0 || px >= size || py < 0 || py >= size) continue;
      const target = py * size + px;
      const index = target * 4;
      const [sr, sg, sb, sa] = skin.subarray(index, index + 4);
      if (sa < 245 || sr < 170 || sr - sg < 22 || sg - sb < 11 || !hasClearance(occupied, px, py)) continue;
      // Near the ears the base may already be darker than the wrinkle tint.
      if (skinPalettes.some(({ base, tint }) => tint.some((channel, i) => channel >= base[index + i]))) continue;
      const alpha = Math.min(cap, Math.round((deficit - 8) * 4.3 * a / 255));
      fitted.set(target, Math.max(alpha, fitted.get(target) ?? 0));
    }
  }
  removeSpecks(fitted);
  return fitted;
}

const frames = {}, regionFrames = {};
for (const [sex, defaults] of [['male', maleAvatarDefaults], ['female', femaleAvatarDefaults]]) {
  const adult = avatarManifest.templates[`adult-${sex}`];
  const head = avatarManifest.layers[adult.base];
  const skin = readRgba(new URL(head.file, root), size);
  const skinPalettes = avatarSkinTones.map((tone) => ({
    base: tone === head.palette.original ? skin : readRgba(new URL(avatarVariantFile(head.file, 'skin', tone), root), size),
    tint: ageShadowRgb(tone),
  }));
  const source = readRgba(new URL(`references/${sex}_elder_reference.png`, root), size);
  const occupied = occupiedFace(sex, defaults);
  const output = new Uint8Array(size * size * 4);
  regionFrames[sex] = {};
  for (const [region, regions] of Object.entries(windows[sex])) {
    const alpha = fitElderRegion({ source, skin, skinPalettes, occupied, anchors: adult.anchors, landmarks: elderStudyLandmarks[sex], regions });
    const diagnostic = new Uint8Array(output.length);
    for (const [point, a] of alpha) {
      const i = point * 4;
      diagnostic[i + 3] = a;
      output.set(shadow, i);
      output[i + 3] = Math.max(a, output[i + 3]);
    }
    const { frame: [x, y, w, h], pixels } = cropAging(diagnostic);
    regionFrames[sex][region] = [x, y, w, h];
    console.log(sex, region, 'translations', regions.map(([anchor, , , [dx, dy]]) => [adult.anchors[anchor][0] - elderStudyLandmarks[sex][anchor][0] + dx,
      adult.anchors[anchor][1] - elderStudyLandmarks[sex][anchor][1] + dy]), 'pixels', alpha.size, 'frame', [x, y, w, h]);
    saveFitted(new URL(`${sex}_${region}.png`, diagnosticDir), encodeRgba(w, h, pixels, true), check);
  }
  const { frame: [x, y, w, h], pixels } = cropAging(output);
  frames[sex] = [x, y, w, h];
  saveFitted(new URL(`layers/aligned/aging_elder_${sex}.png`, root), encodeRgba(w, h, pixels, true), check);
  console.log(sex, 'combined', frames[sex], 'pixels', pixels.filter((value, i) => i % 4 === 3 && value > 0).length);
}
saveFitted(new URL('../src/portraits/elderAgingFrames.ts', import.meta.url),
  '// Generated by scripts/prepare-elder-aging.mjs.\n' +
  'export const elderAgingFrames = ' + JSON.stringify(frames, null, 2) + ' as const;\n' +
  'export const elderAgingRegions = ' + JSON.stringify(regionFrames, null, 2) + ' as const;\n', check);
