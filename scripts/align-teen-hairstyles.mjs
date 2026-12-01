import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { appearanceOptions } from '../src/engine/appearance.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const layouts = {
  'teen-male': {
    sourceTemplate: 'adult-male',
    styles: {
      Tousled: { scale: [.96, .86], offset: [0, -10] },
      'Side Part': { scale: [.96, .86], offset: [0, -8] },
      'Buzz Cut': { scale: [.99, .89], offset: [0, 0] },
      'French Crop': { scale: [.97, .88], offset: [0, -6] },
      'Two Block': { scale: [.96, .85], offset: [0, -8] },
      'Taper Fade': { scale: [.95, .86], offset: [0, -8] },
      Curtains: { scale: [.95, .84], offset: [0, -8] },
      'Low Fade': { scale: [.96, .89], offset: [0, -6] },
      Mullet: { scale: [.96, .88], offset: [0, -8], outfitReview: true },
    },
  },
  'teen-female': {
    sourceTemplate: 'adult-female',
    styles: {
      Bob: { scale: [.94, .86], offset: [0, -10] },
      Ponytail: { scale: [.94, .84], offset: [0, -5], outfitReview: true },
      'Short Wolf Cut': { scale: [.95, .86], offset: [0, -8], outfitReview: true },
      Bun: { scale: [.94, .85], offset: [0, -4] },
      'Braided Shaggy Bob': { scale: [.95, .85], offset: [0, -8], outfitReview: true },
      'Butterfly Bob': { scale: [.96, .84], offset: [0, -8], outfitReview: true },
      'Two-Tone Long Layers': { scale: [.94, .84], offset: [0, -8], outfitReview: true, keepBottom: true },
    },
  },
};
const generated = {};
const inventory = new Set();
const outputs = new Set();
const write = (url, data) => {
  const previous = existsSync(url) ? readFileSync(url) : undefined;
  const same = typeof data === 'string' ? previous?.toString('utf8').replaceAll('\r\n', '\n') === data : previous?.equals(data);
  if (same) return;
  if (check) throw Error(`Regenerate ${url.pathname}`);
  writeFileSync(url, data);
};

function pngSize(path) {
  const png = readFileSync(new URL(path, root));
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error(`Invalid PNG header at ${path}.`);
  }
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

function bounds(pixels, [width, height], threshold) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < threshold) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < left) throw Error('Empty hair layer.');
  return [left, top, right - left + 1, bottom - top + 1];
}

function crossSection(pixels, width, y) {
  const covered = [];
  for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4 + 3] >= 128) covered.push(x);
  return `y${y}: x${covered[0]}–${covered.at(-1)} (${covered.length}px)`;
}

function anatomy(template) {
  const [width] = template.size;
  const head = readRgba(new URL(avatarManifest.layers[template.base].file, root), template.size);
  const { crown, leftBrow, leftLobe, rightLobe, chin } = template.anchors;
  return {
    crossSections: [0, 60, 120, 190, 225].map((offset) => crossSection(head, width, crown[1] + offset)),
    crownToBrow: leftBrow[1] - crown[1],
    temple: crossSection(head, width, leftBrow[1] + 12),
    earSpan: rightLobe[0] - leftLobe[0],
    chin: chin.join(','),
  };
}

function transformFor(source, target, { scale, offset, keepBottom }) {
  const [, scaleY] = scale;
  const [fromX, fromY] = source.anchors.crown;
  const [crownX, crownY] = target.anchors.crown;
  const toX = crownX + offset[0], toY = crownY + offset[1];
  // The adult long locks end at the portrait boundary. Compress the hairline
  // independently of the lower length so that the cropped ends reach the same edge.
  const split = keepBottom ? source.anchors.rightEye[1] + 65 : undefined;
  const fittedSplit = split === undefined ? undefined : toY + (split - fromY) * scaleY;
  const lowerScale = keepBottom ? (target.size[1] - fittedSplit) / (source.size[1] - split) : undefined;
  return { from: [fromX, fromY], to: [toX, toY], scale, ...(keepBottom && { lower: [split, fittedSplit, lowerScale] }) };
}

function fitLayer(pixels, frame, size, { from, to, scale, lower }) {
  const [left, top, width, height] = frame;
  const [canvasWidth, canvasHeight] = size;
  const result = new Uint8Array(canvasWidth * canvasHeight * 4);
  for (let y = 0; y < canvasHeight; y++) {
    const row = y + .5;
    const sourceY = lower && row >= lower[1] ? lower[0] + (row - lower[1]) / lower[2] : from[1] + (row - to[1]) / scale[1];
    const sy = Math.floor(sourceY) - top;
    if (sy < 0 || sy >= height) continue;
    for (let x = 0; x < canvasWidth; x++) {
      const sx = Math.floor(from[0] + (x + .5 - to[0]) / scale[0]) - left;
      if (sx < 0 || sx >= width) continue;
      const index = (sy * width + sx) * 4;
      if (pixels[index + 3]) result.set(pixels.subarray(index, index + 4), (y * canvasWidth + x) * 4);
    }
  }
  return result;
}

function validateFront(pixels, template) {
  const [width] = template.size;
  const { crown, leftEye, rightEye } = template.anchors;
  const alpha = (x, y) => pixels[(y * width + x) * 4 + 3];
  // Test the forehead crest and both sides of the visible scalp, separately
  // from pupil clearance. These checks catch placement errors; the portraits
  // still need a visual review for edge fit, gaps and occlusion.
  for (const [x, y] of [[-35, 8], [0, 8], [35, 8], [-120, 85], [120, 85], [-160, 110], [160, 110]]) {
    if (alpha(crown[0] + x, crown[1] + y) < 180) throw Error(`Exposed scalp at crown + ${x}, ${y}.`);
  }
  for (const [x, y] of [leftEye, rightEye]) {
    for (let row = y - 7; row <= y + 7; row++) {
      for (let col = x - 7; col <= x + 7; col++) {
        if (alpha(col, row) >= 128) throw Error(`Hair obscures pupil near ${x}, ${y}.`);
      }
    }
  }
}

const fmt = (value) => value.join(', ');
const table = [
  '# Shared adult hairstyle audit and Teen fitting',
  '',
  'Regenerate with `node scripts/align-teen-hairstyles.mjs`. Use `--check` to verify the report, frames, and binary PNGs.',
  'All recorded source canvases are measured from the original PNG headers and decoded as 8-bit RGBA. Source and fit bounds are x, y, width, height. Original bounds use alpha ≥ 128. Frames include every visible pixel.',
  'The fitter uses the cleaned adult layers as one input per pass. This retains the adult rim and fade cleanup and the reviewed front/rear composition, while avoiding intermediate Teen transforms. Both passes use one inverse nearest-neighbor sample per output pixel.',
  'The Teen preview uses backHair → head and face → frontHair. Current adult brim clipping and item-specific offsets remain in the adult catalog. The Teen clothing and headwear fits need separate validation.',
  '',
  '## Anatomy measured from clean heads',
  '',
  '| Template | Scalp cross sections from crown +0 / +60 / +120 / +190 / +225 | Temple probe at brow +12 | Crown to brow | Earlobe span | Chin |',
  '| --- | --- | --- | --- | --- | --- |',
  ...Object.entries(layouts).flatMap(([target, { sourceTemplate }]) => [sourceTemplate, target]).map((id) => {
    const { crossSections, crownToBrow, temple, earSpan, chin } = anatomy(avatarManifest.templates[id]);
    return `| ${id} | ${crossSections.join(' / ')} | ${temple} | ${crownToBrow}px | ${earSpan}px | ${chin} |`;
  }),
  '',
  '## Compatibility',
  '',
  '| Appearance ID | Teen Male | Teen Female |',
  '| --- | --- | --- |',
  ...appearanceOptions.hair.values.map((choice) => {
    const status = (id) => {
      if (choice === 'Bald') return 'Intentional bare head';
      const { styles, sourceTemplate } = layouts[id];
      if (styles[choice]) return styles[choice].outfitReview ? 'Fitted · outfit-specific occlusion' : 'Fitted';
      const other = Object.values(layouts).find((layout) => avatarManifest.catalog[layout.sourceTemplate].hair[choice]);
      return other && other.sourceTemplate !== sourceTemplate ? 'Other template only · requires a compatible fit or dedicated art' : 'Missing source artwork';
    };
    return `| ${choice} | ${status('teen-male')} | ${status('teen-female')} |`;
  }),
  '',
  'Every raster pass used a Teen-specific fit. Bald uses an empty group. The [visual compatibility report](TEEN-VISUAL-COMPATIBILITY.md) records the review per basic outfit and the explicit hairstyle substitutions. Each new garment needs its own occlusion review.',
  '',
  '## Source and runtime inventory',
  '',
  '| Appearance and pass | Original PNG in layers/hair/ · canvas · core bounds | Adult prepared PNG · frame · crown pivot | Teen derivative · frame · crown pivot | Transform |',
  '| --- | --- | --- | --- | --- |',
];
for (const [templateId, { sourceTemplate, styles }] of Object.entries(layouts)) {
  const adult = avatarManifest.templates[sourceTemplate];
  const target = avatarManifest.templates[templateId];
  const hairCatalog = avatarManifest.catalog[sourceTemplate].hair;
  for (const choice of Object.keys(hairCatalog)) {
    if (choice !== 'Bald' && !Object.hasOwn(styles, choice)) throw Error(`Audit the adult hairstyle ${sourceTemplate}/${choice} before generating.`);
  }
  const fitted = {};
  generated[templateId] = fitted;
  for (const [choice, layout] of Object.entries(styles)) {
    const group = hairCatalog[choice];
    if (!group?.frontHair) throw Error(`No source group for ${sourceTemplate}/${choice}.`);
    const transform = transformFor(adult, target, layout);
    const layers = [];
    for (const [slot, adultAsset] of Object.entries(group)) {
      const input = avatarManifest.layers[adultAsset];
      if (!input.templates.includes(sourceTemplate) || input.slot !== slot || input.anchor !== 'crown' || (input.scale ?? 1) !== 1 ||
          input.palette?.family !== 'hair' || !input.sourceFile) throw Error(`Invalid adult dependency ${adultAsset}.`);
      const sourceSize = pngSize(input.sourceFile);
      const sourceBounds = bounds(readRgba(new URL(input.sourceFile, root), sourceSize), sourceSize, 128);
      inventory.add(input.sourceFile.split('/').at(-1));
      const inputFrame = [...adult.anchors.crown.map((coordinate, axis) => coordinate - input.pivot[axis]), ...input.size];
      const pixels = readRgba(new URL(input.file, root), input.size);
      const raster = fitLayer(pixels, inputFrame, target.size, transform);
      if (slot === 'frontHair') validateFront(raster, target);
      const frame = bounds(raster, target.size, 1);
      const [left, top, width, height] = frame;
      const crop = new Uint8Array(width * height * 4);
      for (let y = 0; y < height; y++) {
        const start = ((top + y) * target.size[0] + left) * 4;
        crop.set(raster.subarray(start, start + width * 4), y * width * 4);
      }
      const sourceName = input.sourceFile.split('/').at(-1);
      const id = sourceName.replace('hair_', 'hair_teen_').replace(/\.png$/, '');
      const filename = `${id}.png`;
      if (outputs.has(filename)) throw Error(`Duplicate output ${id}.`);
      outputs.add(filename);
      write(new URL(`layers/aligned/${filename}`, root), encodeRgba(width, height, crop, true));
      layers.push({ id, slot, adultAsset, frame });
      const pivot = target.anchors.crown.map((coordinate, axis) => coordinate - frame[axis]);
      const lower = transform.lower ? ` · below adult y${transform.lower[0]}, scale Y ${transform.lower[2].toFixed(3)} to canvas edge` : '';
      table.push(`| ${choice} · ${slot} | \`${sourceName}\` · ${sourceSize.join('×')} · ${fmt(sourceBounds)} | \`${input.file.split('/').at(-1)}\` · ${fmt(inputFrame)} · ${fmt(input.pivot)} | \`${filename}\` · ${fmt(frame)} · ${fmt(pivot)} | ${fmt(transform.scale)} · (${fmt(transform.from)}) → (${fmt(transform.to)})${lower} |`);
    }
    fitted[choice] = { outfitReview: Boolean(layout.outfitReview), transform, layers };
  }
}

const unregistered = readdirSync(new URL('layers/hair/', root)).filter((file) => file.endsWith('.png') && !inventory.has(file));
if (unregistered.length) throw Error(`Unaudited source files: ${unregistered.join(', ')}.`);
const obsolete = readdirSync(new URL('layers/aligned/', root)).filter((file) => file.startsWith('hair_teen_') && !outputs.has(file));
if (obsolete.length) throw Error(`Review leftover aligned files: ${obsolete.join(', ')}.`);
const metadata = Object.entries(generated).map(([template, styles]) =>
  `  '${template}': {\n${Object.entries(styles).map(([choice, style]) => `    ${JSON.stringify(choice)}: ${JSON.stringify(style)},`).join('\n')}\n  },`).join('\n');
write(new URL('../src/portraits/teenHairstyleFrames.ts', import.meta.url),
  `// Generated by scripts/align-teen-hairstyles.mjs.\nexport const teenHairstyleFrames = {\n${metadata}\n} as const;\n`);
table.push('', `${inventory.size} original adult passes → ${outputs.size} fitted Teen layers → ${outputs.size * 5} additional hair palette PNGs. Copper is the fitted original. All passes and measurements are development-only for Teen.`, '');
write(new URL('TEEN-HAIRSTYLE-AUDIT.md', root), table.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${outputs.size} Teen hair layers from ${inventory.size} adult source layers.`);
