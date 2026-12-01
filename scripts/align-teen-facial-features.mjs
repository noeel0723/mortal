import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const size = 1254;
const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const sexes = ['male', 'female'];
const choices = {
  eyes: ['almond', 'round', 'sharp', 'soft'],
  eyebrows: ['classic', 'straight', 'arched'],
  nose: ['button', 'straight', 'wide', 'upturned'],
  mouth: ['natural', 'smile', 'full', 'small'],
};
const folders = { eyes: 'eyes', eyebrows: 'eyebrows', nose: 'noses', mouth: 'mouths' };
const anchors = {
  male: {
    origin: [0, 0], crown: [627, 235], leftBrow: [529, 527], rightBrow: [727, 527],
    leftEye: [528, 587], rightEye: [728, 589], bridge: [628, 577], nose: [626, 697], mouth: [626, 750],
    leftLobe: [445, 710], rightLobe: [806, 710], chin: [626, 846],
    neck: [627, 999], leftCollar: [518, 911], rightCollar: [735, 911],
  },
  female: {
    origin: [0, 0], crown: [626, 245], leftBrow: [525, 524], rightBrow: [730, 524],
    leftEye: [525, 601], rightEye: [730, 602], bridge: [628, 591], nose: [626, 706], mouth: [626, 757],
    leftLobe: [449, 718], rightLobe: [802, 718], chin: [626, 846],
    neck: [626, 999], leftCollar: [532, 912], rightCollar: [721, 912],
  },
};
// Source attachment points measured at the pupil, brow core, nose tip, or lip line.
const fits = {
  male: {
    eyes: [[529, 588], [727, 588]],
    eyebrows: { classic: [[529, 527], [727, 527]], straight: [[529, 529], [727, 529]], arched: [[529, 525], [727, 525]] },
    nose: { button: [626, 697], straight: [627, 710], wide: [627, 714], upturned: [627, 709] },
    mouth: { natural: [626, 750], smile: [626, 750], full: [626, 750], small: [626, 750] },
  },
  female: {
    eyes: [[525, 601], [730, 602]],
    eyebrows: { classic: [[525, 525], [730, 525]], straight: [[525, 528], [730, 528]], arched: [[525, 523], [730, 523]] },
    nose: { button: [626, 706], straight: [627, 728], wide: [627, 706], upturned: [627, 706] },
    mouth: { natural: [626, 757], smile: [626, 757], full: [626, 757], small: [626, 757] },
  },
};
// Inclusive source iris windows follow the colored iris from the upper lid to
// the bottom pigment. Color gates in the palette script protect neutral pixels.
const irisWindows = {
  male: {
    almond: [[489, 559, 568, 631], [697, 559, 777, 631]],
    round: [[490, 556, 567, 640], [697, 555, 775, 640]],
    sharp: [[490, 563, 567, 629], [697, 563, 775, 629]],
    soft: [[490, 559, 567, 631], [697, 559, 775, 631]],
  },
  female: {
    almond: [[486, 572, 563, 648], [693, 573, 767, 648]],
    round: [[486, 570, 563, 653], [693, 567, 768, 653]],
    sharp: [[486, 578, 563, 642], [693, 576, 768, 642]],
    soft: [[486, 574, 563, 649], [693, 571, 768, 649]],
  },
};
const full = [0, 0, size - 1, size - 1];
const hashes = new Map();
const expectedSources = new Set();
const audit = [];
const frames = {};
const formats = [[1, 'Visible'], [32, 'Edge'], [128, 'Core'], [245, 'Solid']];

function measure(pixels, threshold) {
  const visited = new Uint8Array(size * size);
  const queue = new Int32Array(size * size);
  const bounds = [size, size, -1, -1];
  const components = [];
  let count = 0;
  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || pixels[start * 4 + 3] < threshold) continue;
    visited[start] = 1;
    queue[0] = start;
    let length = 1;
    const box = [size, size, -1, -1];
    for (let cursor = 0; cursor < length; cursor++) {
      const point = queue[cursor];
      const x = point % size, y = Math.floor(point / size);
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(y + 1, size - 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(x + 1, size - 1); nx++) {
          const next = ny * size + nx;
          if (visited[next] || pixels[next * 4 + 3] < threshold) continue;
          visited[next] = 1;
          queue[length++] = next;
        }
      }
    }
    count += length;
    bounds[0] = Math.min(bounds[0], box[0]);
    bounds[1] = Math.min(bounds[1], box[1]);
    bounds[2] = Math.max(bounds[2], box[2]);
    bounds[3] = Math.max(bounds[3], box[3]);
    components.push({ count: length, box });
  }
  return { bounds, count, components: components.sort((a, b) => b.count - a.count) };
}

function inspect(file) {
  expectedSources.add(file);
  const url = new URL(file, root);
  const png = readFileSync(url);
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error(`Invalid PNG header in ${file}`);
  }
  const hash = createHash('sha256').update(png).digest('hex');
  if (hashes.has(hash)) throw Error(`Duplicate source ${file} and ${hashes.get(hash)}`);
  hashes.set(hash, file);
  const pixels = readRgba(url, size);
  const stats = formats.map(([threshold]) => measure(pixels, threshold));
  const colors = new Map();
  let opaque = 0;
  let flatEdges = 0;
  let edgeSamples = 0;
  for (let point = 0; point < size * size; point++) {
    const index = point * 4;
    const alpha = pixels[index + 3];
    if (alpha === 255) opaque++;
    if (alpha < 128) continue;
    const rgb = pixels[index] << 16 | pixels[index + 1] << 8 | pixels[index + 2];
    colors.set(rgb, (colors.get(rgb) ?? 0) + 1);
    if (point % size === size - 1 || pixels[index + 7] < 128) continue;
    edgeSamples++;
    if (pixels[index] === pixels[index + 4] && pixels[index + 1] === pixels[index + 5] && pixels[index + 2] === pixels[index + 6]) flatEdges++;
  }
  return { file, pixels, stats, opaque, uniform: flatEdges / edgeSamples,
    colors: colors.size, top: [...colors].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([color]) => color.toString(16).padStart(6, '0')) };
}

function write(url, data) {
  if (existsSync(url)) {
    const previous = readFileSync(url);
    if (typeof data === 'string' ? previous.toString('utf8').replaceAll('\r\n', '\n') === data : previous.equals(data)) return;
  }
  if (check) throw Error(`Regenerate ${url.pathname}`);
  writeFileSync(url, data);
}

function inside(x, y, [left, top, right, bottom]) {
  return x >= left && x <= right && y >= top && y <= bottom;
}

// Keep the alpha core inside the measured anatomical window, plus its immediate
// source fringe. No RGB changes or interpolation are applied during fitting.
function fitPart(source, output, window, offset, removeBackground) {
  const [left, top, right, bottom] = window;
  const allowed = (x, y, index) => inside(x, y, window) &&
    (!removeBackground || (source[index] - source[index + 2] > 20 && source[index] - source[index + 1] > 12));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const index = (y * size + x) * 4;
      if (!source[index + 3] || !allowed(x, y, index)) continue;
      if (source[index + 3] < 32) {
        let nearCore = false;
        for (let j = y - 1; j <= y + 1; j++) {
          for (let i = x - 1; i <= x + 1; i++) {
            const neighbor = (j * size + i) * 4;
            if (source[neighbor + 3] >= 32 && allowed(i, j, neighbor)) nearCore = true;
          }
        }
        if (!nearCore) continue;
      }
      output.set(source.subarray(index, index + 4), ((y + offset[1]) * size + x + offset[0]) * 4);
    }
  }
}

function record(source, runtime, placement) {
  audit.push({ ...source, pixels: undefined, runtime, placement });
}

function prepare({ id, source, slot, anchor, points, targets, windows, fullCanvas = false, iris, removeBackground = false }) {
  const fitted = new Uint8Array(size * size * 4);
  const shifts = points.map(([x, y], index) => [targets[index][0] - x, targets[index][1] - y]);
  windows.forEach((window, index) => fitPart(source.pixels, fitted, window, shifts[index], removeBackground));
  const result = measure(fitted, 1);
  if (!result.count) throw Error(`No artwork remained in ${source.file}`);
  const [left, top, right, bottom] = fullCanvas ? full : result.bounds;
  const width = right - left + 1, height = bottom - top + 1;
  const cropped = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const first = ((top + row) * size + left) * 4;
    cropped.set(fitted.subarray(first, first + width * 4), row * width * 4);
  }
  const file = `layers/aligned/${id}.png`;
  write(new URL(file, root), encodeRgba(width, height, cropped, true));
  record(source, result, `${points.map((point, index) => `(${point}) → (${targets[index]})`).join(' / ')} · ${width}×${height}`);
  return { source: source.file, slot, anchor, frame: [left, top, width, height], ...(iris && {
    iris: iris.map(([x1, y1, x2, y2], index) => [
      x1 + shifts[index][0] - left, y1 + shifts[index][1] - top, x2 + shifts[index][0] - left, y2 + shifts[index][1] - top,
    ]),
  }) };
}

for (const sex of sexes) {
  const guide = anchors[sex];
  const reference = inspect(`references/${sex}_teen_reference.png`);
  record(reference, undefined, 'Original comparison only');
  const head = `${sex}_teen_base`;
  const base = inspect(`references/${head}.png`);
  frames[sex] = { [head]: prepare({ id: head, source: base, slot: 'head', anchor: 'origin', points: [guide.origin],
    targets: [guide.origin], windows: [[340, 217, 912, 1024]], fullCanvas: true }) };
  for (const [slot, options] of Object.entries(choices)) {
    for (const option of options) {
      const sourceOption = sex === 'female' && slot === 'eyebrows' && option !== 'classic' ?
        (option === 'straight' ? 'arched' : 'straight') : option;
      const tail = slot === 'eyes' ? '_amber' : '';
      const id = `${slot}_teen_${sex}_${option}${tail}`;
      const source = inspect(`layers/${folders[slot]}/${slot}_teen_${sex}_${sourceOption}${tail}.png`);
      const eyes = slot === 'eyes', brows = slot === 'eyebrows';
      const attachment = eyes ? ['leftEye', 'rightEye'] : brows ? ['leftBrow', 'rightBrow'] : [slot];
      const points = eyes ? fits[sex].eyes : brows ? fits[sex].eyebrows[option] : [fits[sex][slot][option]];
      const removeBackground = sex === 'male' && slot === 'nose' && option === 'upturned';
      const windows = eyes ? [[420, 538, 625, 661], [626, 538, 825, 661]] :
        brows ? [[430, 500, 625, 545], [626, 500, 821, 545]] :
        slot === 'mouth' ? [[573, 731, 680, 777]] :
        removeBackground ? [[603, 686, 650, 715]] : [[593, 672, 661, 735]];
      // A Sharp corner is part of the sclera whenever connected to the eye.
      // Preserve those pixels and all intentional lower-lid marks.
      frames[sex][id] = { choice: option[0].toUpperCase() + option.slice(1), ...prepare({
        id, source, slot, anchor: attachment[0], points, targets: attachment.map((key) => guide[key]),
        windows, iris: eyes ? irisWindows[sex][option] : undefined, removeBackground,
      }) };
    }
  }
}

const dirs = ['references', ...Object.values(folders).map((folder) => `layers/${folder}`)];
for (const dir of dirs) {
  for (const filename of readdirSync(new URL(`${dir}/`, root))) {
    if (filename.includes('_teen_') && filename.endsWith('.png') && !expectedSources.has(`${dir}/${filename}`)) {
      throw Error(`Unexpected Teen source ${dir}/${filename}`);
    }
  }
}

const entries = (data) => Object.entries(data).map(([sex, values]) =>
  `  ${sex}: {\n${Object.entries(values).map(([id, value]) => `    ${id}: ${JSON.stringify(value)},`).join('\n')}\n  },`).join('\n');
write(new URL('../src/portraits/teenFacialFrames.ts', import.meta.url), `// Generated by scripts/align-teen-facial-features.mjs.\n\nexport const teenFacialAnchors = {\n${entries(anchors)}\n} as const;\n\nexport const teenFacialFrames = {\n${entries(frames)}\n} as const;\n`);
const box = (bounds) => bounds.join(',');
const report = [
  '# Teen facial source audit', '',
  'Reproduce with `node scripts/align-teen-facial-features.mjs` or verify with `--check`.',
  'All 34 PNGs, including two completed references, decoded as unique 1254 × 1254 non-interlaced 8-bit RGBA files.', '',
  'Bounds are inclusive x₁,y₁,x₂,y₂. Component counts use 8-connectivity. Top RGB colors and equal horizontal RGB neighbors are sampled at α ≥ 128.',
  'The alpha columns separate fully opaque pixels from all nonzero alpha pixels. The difference counts semitransparent pixels, including intentional soft edges.',
  'Prepared bounds use the 1254px coordinate space. Frame dimensions refer to the stored PNG.', '',
  '| Source | α≥1 / ≥32 bounds | α≥128 / ≥245 bounds | α≥1 / 255 pixels | α≥32 / ≥128 components (largest core areas) | Core RGB colors · top 3 · equal neighbors | Prepared visible bounds · removed α>0 pixels | Source → target attachment · frame |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...audit.map(({ file, stats: [visible, edge, core, solid], opaque, colors, top, uniform, runtime, placement }) =>
    `| \`${file}\` | ${box(visible.bounds)} / ${box(edge.bounds)} | ${box(core.bounds)} / ${box(solid.bounds)} | ${visible.count} / ${opaque} | ${edge.components.length} / ${core.components.length} (${core.components.slice(0, 4).map(({ count }) => count).join(', ')}) | ${colors} · ${top.join(', ')} · ${Math.round(uniform * 100)}% | ${runtime ? `${box(runtime.bounds)} · ${visible.count - runtime.count}` : '—'} | ${placement} |`),
  '',
];
write(new URL('TEEN-FACIAL-AUDIT.md', root), report.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} 32 Teen runtime PNGs and audited ${audit.length} sources.`);
