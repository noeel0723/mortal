import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { teenFacialAnchors, teenFacialFrames } from '../src/portraits/teenFacialFrames.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const size = 1254;
const check = process.argv.includes('--check');
const sexes = ['male', 'female'];
const anchors = {
  male: {
    origin: [0, 0], crown: [627, 282], leftBrow: [528, 586], rightBrow: [727, 586],
    leftEye: [533, 664], rightEye: [724, 664], bridge: [629, 655], nose: [629, 754], mouth: [629, 802],
    leftLobe: [452, 765], rightLobe: [803, 765], chin: [628, 883],
    neck: [629, 975], leftCollar: [543, 950], rightCollar: [713, 950],
  },
  female: {
    origin: [0, 0], crown: [627, 285], leftBrow: [524, 581], rightBrow: [732, 581],
    leftEye: [528, 664], rightEye: [727, 664], bridge: [628, 655], nose: [628, 761], mouth: [628, 812],
    leftLobe: [448, 765], rightLobe: [807, 765], chin: [628, 892],
    neck: [629, 1005], leftCollar: [539, 973], rightCollar: [719, 973],
  },
};
// x/y scales fit each feature about its own source landmark. Eye and brow passes
// get separate translations on each side even when they share a scale.
const scales = {
  male: {
    eyes: { Almond: [.97, 1.02], Round: [.97, .99], Sharp: [.95, 1.04], Soft: [.99, 1.07] },
    eyebrows: { Classic: [.81, .68], Straight: [.83, .82], Arched: [.87, .72] },
    nose: { Button: [.97, 1], Straight: [.88, .72], Wide: [.77, .82], Upturned: [.89, .94] },
    mouth: { Natural: [.79, .63], Smile: [.79, .77], Full: [.74, .65], Small: [.72, .80] },
  },
  female: {
    eyes: { Almond: [.97, 1.09], Round: [.97, 1.01], Sharp: [.96, 1.07], Soft: [1, 1.08] },
    eyebrows: { Classic: [.86, .68], Straight: [.9, .83], Arched: [.83, .73] },
    nose: { Button: [1.03, .95], Straight: [.79, .72], Wide: [.87, .87], Upturned: [.81, .9] },
    mouth: { Natural: [.87, .77], Smile: [.86, .83], Full: [.8, .68], Small: [.82, .83] },
  },
};

const empty = () => [Infinity, Infinity, -1, -1];
function mark(box, x, y) {
  box[0] = Math.min(box[0], x);
  box[1] = Math.min(box[1], y);
  box[2] = Math.max(box[2], x);
  box[3] = Math.max(box[3], y);
}
function bounds(pixels, width, height, threshold, include = () => true) {
  const box = empty();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (pixels[(y * width + x) * 4 + 3] >= threshold && include(x, y)) mark(box, x, y);
  }
  return box;
}
function components(pixels, threshold) {
  const seen = new Uint8Array(size * size);
  const queue = new Int32Array(seen.length);
  const areas = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || pixels[start * 4 + 3] < threshold) continue;
    seen[start] = 1;
    queue[0] = start;
    let total = 1;
    for (let i = 0; i < total; i++) {
      const x = queue[i] % size, y = Math.floor(queue[i] / size);
      for (let dy = Math.max(-1, -y); dy <= Math.min(1, size - 1 - y); dy++) {
        for (let dx = Math.max(-1, -x); dx <= Math.min(1, size - 1 - x); dx++) {
          const neighbor = (y + dy) * size + x + dx;
          if (seen[neighbor] || pixels[neighbor * 4 + 3] < threshold) continue;
          seen[neighbor] = 1;
          queue[total++] = neighbor;
        }
      }
    }
    areas.push(total);
  }
  return areas.sort((a, b) => b - a);
}
function addColor(histogram, pigment) {
  histogram.set(pigment, (histogram.get(pigment) ?? 0) + 1);
}
function commonColors(histogram) {
  return [...histogram].sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([rgb]) => '#' + rgb.toString(16).padStart(6, '0')).join(', ');
}
function inspect(file) {
  const url = new URL(file, root);
  const png = readFileSync(url);
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error('Invalid PNG signature or IHDR for ' + file);
  }
  const pixels = readRgba(url, size);
  const colors = new Map(), edge = new Map();
  let opaque = 0, partial = 0, hiddenRgb = 0, fringe = 0, adjacent = 0, flat = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const [r, g, b, a] = pixels.subarray(i, i + 4);
    const color = r << 16 | g << 8 | b;
    if (!a && color) hiddenRgb++;
    if (a === 255) opaque++;
    if (a > 0 && a < 255) partial++;
    if (a > 0 && g > r + 24 && b > r + 24) fringe++;
    if (a < 128) continue;
    addColor(colors, color);
    if (x + 1 < size && pixels[i + 7] >= 128) {
      adjacent++;
      if (r === pixels[i + 4] && g === pixels[i + 5] && b === pixels[i + 6]) flat++;
    }
    if ([i - 4, i + 4, i - size * 4, i + size * 4].some((near) => pixels[near + 3] < 128)) addColor(edge, color);
  }
  return { pixels, row: [
    '`' + file + '`', [1, 32, 128, 245].map((a) => bounds(pixels, size, size, a).join(',')).join(' / '),
    [opaque, partial, hiddenRgb, fringe].join(' / '), [1, 128].map((threshold) => {
      const parts = components(pixels, threshold);
      return parts.length + ' (' + parts.slice(0, 3).join(', ') + ')';
    }).join(' / '), commonColors(colors), commonColors(edge), Math.round(flat / adjacent * 100) + '%',
    createHash('sha256').update(png).digest('hex').slice(0, 12),
  ] };
}
function shadeAt(pixels, [x, y]) {
  return Array.from(pixels.subarray((y * size + x) * 4, (y * size + x) * 4 + 3));
}
function rowBounds(pixels, y, skin = false) {
  return bounds(pixels, size, size, 128, (x, row) => {
    if (row !== y) return false;
    if (!skin) return true;
    const i = (y * size + x) * 4;
    const [r, g, b] = pixels.subarray(i, i + 3);
    return r > 180 && g > 122 && r - g >= 20 && g - b >= 12;
  }).filter((_, index) => index % 2 === 0);
}
function save(url, data) {
  if (existsSync(url)) {
    const bytes = readFileSync(url);
    if (typeof data === 'string' ? bytes.toString('utf8').replaceAll('\r\n', '\n') === data : bytes.equals(data)) return;
  }
  if (check) throw Error('Regenerate ' + url.pathname);
  writeFileSync(url, data);
}
function fitLayer(sex, oldId, data, delta, base) {
  const { slot, choice, anchor, frame: [left, top, width, height], iris } = data;
  const [sx, sy] = scales[sex][slot][choice];
  const paired = slot === 'eyes' || slot === 'eyebrows';
  const sourceCenter = teenFacialAnchors[sex].chin[0];
  const keys = slot === 'eyes' ? ['leftEye', 'rightEye'] : slot === 'eyebrows' ? ['leftBrow', 'rightBrow'] : [anchor];
  const attachment = keys.map((key) => ({
    source: teenFacialAnchors[sex][key], target: anchors[sex][key],
  }));
  const source = readRgba(new URL('layers/aligned/' + oldId + '.png', root), [width, height]);
  const output = new Uint8Array(size * size * 4);
  const windows = [];
  const runtime = empty();
  for (const [side, { source: [fromX, fromY], target: [toX, toY] }] of attachment.entries()) {
    const onSide = (x) => !paired || Number(x + left >= sourceCenter) === side;
    const [l, t, r, b] = bounds(source, width, height, 1, onSide);
    if (l > r) throw Error(oldId + ' has no source pixels for attachment ' + side);
    const irisBox = empty();
    const [il, it, ir, ib] = iris?.[side] ?? empty();
    for (let y = toY + Math.floor((t + top - fromY) * sy) - 1; y <= toY + Math.ceil((b + top - fromY) * sy) + 1; y++) {
      const srcY = fromY - top + Math.round((y - toY) / sy);
      if (srcY < t || srcY > b) continue;
      for (let x = toX + Math.floor((l + left - fromX) * sx) - 1; x <= toX + Math.ceil((r + left - fromX) * sx) + 1; x++) {
        const srcX = fromX - left + Math.round((x - toX) / sx);
        if (srcX < l || srcX > r || !onSide(srcX)) continue;
        if (iris && srcX >= il && srcX <= ir && srcY >= it && srcY <= ib) mark(irisBox, x, y);
        const sourceIndex = (srcY * width + srcX) * 4;
        if (!source[sourceIndex + 3]) continue;
        if (x < 0 || y < 0 || x >= size || y >= size || base[(y * size + x) * 4 + 3] < 128) {
          throw Error(oldId + ' fit spills outside the Child head at ' + [x, y]);
        }
        const targetIndex = (y * size + x) * 4;
        output.set(source.subarray(sourceIndex, sourceIndex + 4), targetIndex);
        if (slot === 'nose' || slot === 'mouth') delta.forEach((difference, channel) => {
          output[targetIndex + channel] = Math.max(0, Math.min(255, source[sourceIndex + channel] + difference));
        });
        mark(runtime, x, y);
      }
    }
    if (iris) {
      if (!Number.isFinite(irisBox[0])) throw Error('No iris samples for ' + oldId);
      windows.push(irisBox);
    }
  }
  const [x, y, right, bottom] = runtime;
  const w = right - x + 1, h = bottom - y + 1;
  const raster = new Uint8Array(w * h * 4);
  for (let row = 0; row < h; row++) {
    const start = ((row + y) * size + x) * 4;
    raster.set(output.subarray(start, start + w * 4), row * w * 4);
  }
  return { raster, metadata: { source: data.source, fittedFrom: 'layers/aligned/' + oldId + '.png',
    slot, choice, anchor, frame: [x, y, w, h], scale: [sx, sy], attachment, ...(iris && {
      iris: windows.map(([l, t, r, b]) => [l - x, t - y, r - x, b - y]),
    }) } };
}

const frames = {}, inventory = [], anatomy = [];
for (const sex of sexes) {
  const baseId = sex + '_child_base';
  const base = inspect('references/' + baseId + '.png');
  const reference = inspect('references/' + sex + '_child_reference.png');
  inventory.push(base.row, reference.row);
  const teenBase = readRgba(new URL('layers/aligned/' + sex + '_teen_base.png', root), size);
  const sample = shadeAt(base.pixels, [628, 732]);
  const previous = shadeAt(teenBase, [626, 691]);
  const delta = sample.map((channel, i) => channel - previous[i]);
  anatomy.push('- ' + sex + ' central skin at (628,732) is RGB ' + sample.join(',') +
    '. The prepared Teen at (626,691) is RGB ' + previous.join(',') + '. Nose and lip pigments receive RGB delta ' +
    delta.join(',') + ' before applying the shared skin palette. Alpha stays intact.');
  for (const y of [525, 541, 602, 710, 749, 793, 805, 844, 875, 910]) {
    anatomy.push('| ' + sex + ' | ' + y + ' | ' + rowBounds(base.pixels, y).join('–') + ' | ' +
      rowBounds(base.pixels, y, true).join('–') + ' | ' + rowBounds(reference.pixels, y, true).join('–') + ' |');
  }
  // The base has one connected solid head. Preserve the contour and alpha
  // byte-for-byte, while excluding hidden RGB from the runtime file.
  const pixels = new Uint8Array(base.pixels);
  for (let i = 0; i < pixels.length; i += 4) if (!pixels[i + 3]) pixels.fill(0, i, i + 3);
  save(new URL('layers/aligned/' + baseId + '.png', root), encodeRgba(size, size, pixels, true));
  frames[sex] = { [baseId]: { source: 'references/' + baseId + '.png', slot: 'head', anchor: 'origin', frame: [0, 0, size, size] } };
  for (const [oldId, data] of Object.entries(teenFacialFrames[sex])) {
    if (data.slot === 'head') continue;
    const id = oldId.replace('_teen_', '_child_');
    const { raster, metadata } = fitLayer(sex, oldId, data, delta, base.pixels);
    frames[sex][id] = metadata;
    save(new URL('layers/aligned/' + id + '.png', root), encodeRgba(metadata.frame[2], metadata.frame[3], raster, true));
  }
}

const entries = (data) => Object.entries(data).map(([sex, values]) =>
  '  ' + sex + ': {\n' + Object.entries(values).map(([id, value]) => '    ' + id + ': ' + JSON.stringify(value) + ',').join('\n') + '\n  },').join('\n');
save(new URL('../src/portraits/childFacialFrames.ts', import.meta.url), '// Generated by scripts/align-child-facial-features.mjs.\n\n' +
  'export const childFacialAnchors = {\n' + entries(anchors) + '\n} as const;\n\n' +
  'export const childFacialFrames = {\n' + entries(frames) + '\n} as const;\n');

const provisional = new Set(['leftBrow', 'rightBrow', 'bridge', 'leftCollar', 'rightCollar']);
const report = [
  '# Child facial source and fitting audit', '',
  'Run `node scripts/align-child-facial-features.mjs` and add `--check` to verify deterministic output. Coordinates use the upper-left origin and viewer-left/right convention.', '',
  '## Source PNGs', '',
  'Four original 1254 × 1254, non-interlaced 8-bit RGBA files were decoded. Bounds are inclusive. Component counts use eight neighbors. The RGB columns distinguish hidden pigment at α=0 from strongly cyan pixels with visible alpha. Semitransparency includes ordinary edge pixels and soft source opacity.', '',
  '| Original | Bounds at α≥1 / 32 / 128 / 245 | Opaque / semitransparent / hidden RGB / cyan pixels | Components at α≥1 / 128 (largest areas) | Dominant solid colors | Core outline RGB | Equal neighboring RGB | SHA-256 prefix |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...inventory.map((row) => '| ' + row.join(' | ') + ' |'), '',
  '## Anatomy and cleanup', '',
  'The reference pupils were measured from their dark cores. Male pupil boxes are (524,652)–(542,676) and (715,652)–(733,676). Female boxes are (519,651)–(536,676) and (718,651)–(735,676). The fitted spacings are 191 px and 199 px. Visible dark eye bounds are roughly 136–140 px across and 93–94 px high. The male reference nose measures about 33 × 23 px and the mouth 68 × 10 px. The female reference nose measures about 32 × 21 px and the mouth 69 × 12 px. The brow guides use the visible segments and the clear gap above each lid.', '',
  'Both bases have clear facial planes with ears and neck attached. The male outer width changes from 504 px at y525 to 527 px at y541. The corresponding short-hair edge remains a future fit review. Female cheek and jaw skin edges match the reference closely at exposed rows. The silhouettes needed no geometry edits. The runtime bases retain every source pixel and original alpha. Neither base contained hidden RGB. Colored spill at the finished hair and garment outline stays in the original reference, which is comparison-only.', '',
  ...anatomy.filter((line) => line.startsWith('-')), '',
  '| Base | y | Base alpha span | Base skin span | Reference skin span |',
  '| --- | ---: | --- | --- | --- |',
  ...anatomy.filter((line) => line.startsWith('|')), '',
  '## Child anchors', '',
  '| Anchor | Male | Female | Basis |', '| --- | --- | --- | --- |',
  ...Object.entries(anchors.male).map(([key, value]) => '| ' + key + ' | (' + value + ') | (' + anchors.female[key] +
    ') | ' + (provisional.has(key) ? 'Provisional guide from visible landmarks and estimated overlap' :
      ['leftEye', 'rightEye', 'nose', 'mouth'].includes(key) ? 'Measured reference feature' :
      key === 'origin' ? 'Canvas origin' : 'Measured on the clean base silhouette or its neck shadow') + ' |'),
  '', '## Feature reuse matrix and runtime inventory', '',
  'The default features use fitted Teen art. No reference extraction was necessary. The Teen derivatives contain crops and integer translations, allowing the Child fitting to resample only once with nearest-neighbor. The Teen Male Upturned Nose uses its cleaned PNG. Female Straight and Arched brows retain the approved runtime classification and original artwork dependency. Iris regions are transformed through the same sampling as the two eyes.', '',
  '| Runtime ID | Original artwork | Clean Teen dependency | Status | Scale x/y | Teen → Child attachment | Runtime frame x/y/w/h |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...sexes.flatMap((sex) => Object.entries(frames[sex]).map(([id, data]) => '| `' + id + '` | `' + data.source + '` | ' +
    (data.fittedFrom ? '`' + data.fittedFrom + '` | Successfully fitted | ' + data.scale.join(' / ') + ' | ' +
      data.attachment.map(({ source, target }) => '(' + source + ') → (' + target + ')').join(' / ') :
      '— | Preserved clean base | 1 / 1 | (0,0) → (0,0)') + ' | ' + data.frame.join(', ') + ' |')),
  '', '## Preview and support', '',
  'Child Male and Child Female expose Clean Base Head and Facial Calibration in `/avatar-preview.html` at representative age 7. Each template has 15 fitted features and its head. Five extra variants per layer add 160 palette PNGs. Six backgrounds use the existing canvas colors. Child gameplay remains procedural. The production asset list is generated from the Adult and Teen allowlist.', '',
  'For the reference comparison, select either Child template, choose Facial Calibration, and use skin tone 1, Copper eyebrows, Almond eyes in Amber, Classic eyebrows, Button Nose, and Natural Mouth. Enable 1:1 pixels for the source scale. The Portrait sizes panel shows 144, 44, and 36 px. Compare with Teen source shows the selected features at their Teen positions. The original Child reference supports a variable-opacity overlay.', '',
  'Browser visual review covered the defaults at 1254, 144, 44, and 36 px and every feature choice individually at 200 px with three representative palettes. The fitted Almond eyes have slightly squarer upper lids than the finished references, and the fitted Male Natural mouth is lighter. Round and Soft separate more clearly at source scale, while differences between nose and lip variants become subtle at 44 and 36 px. The darkest tested skin retains continuous skin-to-feature shading, with low contrast on the smallest nose and lip details.', '',
  'The face preview cannot validate hairline or collar overlap. Future work should fit shared front and rear hair against each actual scalp and temple profile, then fit closed-neckline garments against the Child neck and shoulder contours. Start with reference-aligned Tousled and Bob candidates and check the short-hair temple steps before expanding those catalogs.', '',
];
save(new URL('CHILD-FACIAL-AUDIT.md', root), report.join('\n'));
console.log((check ? 'Verified' : 'Prepared') + ' 32 Child runtime PNGs and audited 4 original sources.');
