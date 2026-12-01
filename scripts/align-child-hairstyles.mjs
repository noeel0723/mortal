import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { appearanceOptions } from '../src/engine/appearance.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { childFacialAnchors } from '../src/portraits/childFacialFrames.ts';
import { teenHairstyleFrames } from '../src/portraits/teenHairstyleFrames.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const sexes = ['male', 'female'];
const layouts = {
  male: {
    Tousled: { scale: [.92, .88], offset: [0, -18] },
    'Side Part': { scale: [.95, .875], offset: [0, -13], temple: [473, 543, 631, .025] },
    'Buzz Cut': { scale: [.985, .92], offset: [0, -1], temple: [439, 518, 603, -.026] },
    'French Crop': { scale: [.955, .90], offset: [0, -8], temple: [475, 543, 633, .045] },
    'Two Block': { scale: [.925, .86], offset: [0, -14] },
    'Taper Fade': { scale: [.91, .875], offset: [0, -13], temple: [468, 543, 642, .04] },
    Curtains: { scale: [.91, .86], offset: [0, -9] },
    'Low Fade': { scale: [.95, .90], offset: [0, -11], temple: [470, 543, 637, .04] },
    Mullet: { scale: [.92, .885], offset: [0, -14], outfitReview: true },
  },
  female: {
    Bob: { scale: [.965, .835], offset: [0, -20], outfitReview: true },
    Ponytail: { scale: [.945, .86], offset: [0, -10], openPart: true, outfitReview: true },
    'Short Wolf Cut': { scale: [.94, .855], offset: [0, -18], openPart: true, outfitReview: true },
    Bun: { scale: [.94, .85], offset: [0, -5], openPart: true },
    'Braided Shaggy Bob': { scale: [.95, .85], offset: [0, -13], outfitReview: true },
    'Butterfly Bob': { scale: [.935, .855], offset: [0, -14], outfitReview: true },
    'Two-Tone Long Layers': { scale: [.925, .85], offset: [0, -16], bottom: 730, outfitReview: true },
  },
};

function write(url, data) {
  const previous = existsSync(url) ? readFileSync(url) : undefined;
  const same = typeof data === 'string' ? previous?.toString('utf8').replaceAll('\r\n', '\n') === data : previous?.equals(data);
  if (same) return;
  if (check) throw Error(`Regenerate ${url.pathname}`);
  writeFileSync(url, data);
}

function originalSize(path) {
  const png = readFileSync(new URL(path, root));
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error(`Invalid PNG header at ${path}.`);
  }
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

function bounds(pixels, [width, height], threshold = 1) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (pixels[(y * width + x) * 4 + 3] < threshold) continue;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = y;
  }
  if (right < left) throw Error('Empty hairstyle pass.');
  return [left, top, right - left + 1, bottom - top + 1];
}

function scalpSection(head, width, y) {
  let left = -1, right = -1;
  for (let x = 0; x < width; x++) {
    if (head[(y * width + x) * 4 + 3] < 128) continue;
    if (left < 0) left = x;
    right = x;
  }
  return [left, right];
}

function transformFor(adult, { crown }, { scale, offset, bottom, temple }) {
  const from = adult.anchors.crown;
  const to = [crown[0] + offset[0], crown[1] + offset[1]];
  const fittedSplit = bottom && to[1] + (bottom - from[1]) * scale[1];
  return { from, to, scale,
    ...(bottom && { lower: [bottom, fittedSplit, (adult.size[1] - fittedSplit) / (adult.size[1] - bottom)] }),
    ...(temple && { temple }),
  };
}

function templeScale(y, scale, temple) {
  if (!temple) return scale;
  const [start, peak, end, delta] = temple;
  const blend = y <= peak ? (y - start) / (peak - start) : (end - y) / (end - peak);
  return scale + delta * Math.max(blend, 0);
}

function fitLayer(source, frame, [width, height], { from, to, scale, lower, temple }) {
  const [left, top, sourceWidth, sourceHeight] = frame;
  const result = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y + .5;
    const sourceY = lower && row >= lower[1] ? lower[0] + (row - lower[1]) / lower[2] :
      from[1] + (row - to[1]) / scale[1];
    const sy = Math.floor(sourceY) - top;
    if (sy < 0 || sy >= sourceHeight) continue;
    const scaleX = templeScale(row, scale[0], temple);
    for (let x = 0; x < width; x++) {
      const sx = Math.floor(from[0] + (x + .5 - to[0]) / scaleX) - left;
      if (sx < 0 || sx >= sourceWidth) continue;
      const i = (sy * sourceWidth + sx) * 4;
      if (source[i + 3]) result.set(source.subarray(i, i + 4), (y * width + x) * 4);
    }
  }
  return result;
}

function validateFront(label, pixels, [width], { crown, leftEye, rightEye }, head, openPart) {
  const alpha = (x, y) => pixels[(y * width + x) * 4 + 3];
  for (const offset of [8, 55, 105, 155]) {
    const y = crown[1] + offset;
    const [left, right] = scalpSection(head, width, y);
    // Open-part styles expose the forehead along the original hairline.
    for (const fraction of openPart && offset === 155 ? [.09, .91] : [.09, .5, .91]) {
      const x = Math.round(left + (right - left) * fraction);
      if (alpha(x, y) < 180) throw Error(`${label} exposes the scalp near (${x}, ${y}).`);
    }
  }
  for (const [x, y] of [leftEye, rightEye]) {
    for (let row = y - 7; row <= y + 7; row++) for (let col = x - 7; col <= x + 7; col++) {
      if (alpha(col, row) >= 128) throw Error(`${label} obscures a pupil near ${x}, ${y}.`);
    }
  }
}

const generated = {}, inventory = new Set(), outputs = new Set();
const anatomy = [], passes = [];
const format = (coordinates) => coordinates.map((n) => Number(n.toFixed(3))).join(', ');
for (const sex of sexes) {
  const targetId = `child-${sex}`, sourceId = `adult-${sex}`;
  const adult = avatarManifest.templates[sourceId];
  const target = avatarManifest.templates[targetId];
  const anchors = childFacialAnchors[sex];
  const { crown, leftBrow, leftLobe, rightLobe, chin, neck } = anchors;
  const head = readRgba(new URL(`references/${sex}_child_base.png`, root), target.size);
  const sections = [crown[1], crown[1] + 60, crown[1] + 120, crown[1] + 190, 525, 541, leftBrow[1] + 12]
    .map((y) => {
      const [left, right] = scalpSection(head, target.size[0], y);
      return `y${y}: x${left}–${right} (${right - left + 1}px)`;
    });
  anatomy.push(`| ${targetId} | ${sections.join(' / ')} | ${leftBrow[1] - crown[1]} px | (${leftLobe}) / (${rightLobe}) | (${chin}) / (${neck}) |`);
  const hair = avatarManifest.catalog[sourceId].hair;
  const fitted = generated[targetId] = {};
  for (const [choice, teenFit] of Object.entries(teenHairstyleFrames[`teen-${sex}`])) {
    const layout = layouts[sex][choice];
    const group = hair[choice];
    if (!group?.frontHair) throw Error(`Missing Adult source for ${targetId}/${choice}.`);
    const transform = layout && transformFor(adult, anchors, layout);
    const layers = [];
    for (const { id: teenId, slot, adultAsset, frame: teenFrame } of teenFit.layers) {
      const input = avatarManifest.layers[adultAsset];
      if (group[slot] !== adultAsset || !input.templates.includes(sourceId) || input.slot !== slot || input.anchor !== 'crown' ||
          (input.scale ?? 1) !== 1 || input.palette?.family !== 'hair' || !input.sourceFile) {
        throw Error(`Invalid Adult dependency ${adultAsset}.`);
      }
      const sourceSize = originalSize(input.sourceFile);
      const core = bounds(readRgba(new URL(input.sourceFile, root), sourceSize), sourceSize, 128);
      inventory.add(input.sourceFile);
      const inputFrame = [...adult.anchors.crown.map((coordinate, axis) => coordinate - input.pivot[axis]), ...input.size];
      const fingerprint = createHash('sha256').update(readFileSync(new URL(input.sourceFile, root))).digest('hex').slice(0, 12);
      let description = 'Unfitted';
      if (transform) {
        const source = readRgba(new URL(input.file, root), input.size);
        const raster = fitLayer(source, inputFrame, target.size, transform);
        if (slot === 'frontHair') validateFront(`${targetId}/${choice}`, raster, target.size, anchors, head, layout.openPart);
        const frame = bounds(raster, target.size);
        const [left, top, width, height] = frame;
        const crop = new Uint8Array(width * height * 4);
        for (let y = 0; y < height; y++) {
          const start = ((top + y) * target.size[0] + left) * 4;
          crop.set(raster.subarray(start, start + width * 4), y * width * 4);
        }
        const id = teenId.replace('_teen_', '_child_');
        const filename = id + '.png';
        if (outputs.has(filename)) throw Error(`Duplicate output ${id}.`);
        outputs.add(filename);
        write(new URL(`layers/aligned/${filename}`, root), encodeRgba(width, height, crop, true));
        layers.push({ id, slot, adultAsset, frame });
        const pivot = crown.map((coordinate, axis) => coordinate - frame[axis]);
        description = `\`${filename}\` · ${format(frame)} · ${format(pivot)}`;
      }
      passes.push(`| ${targetId} · ${choice} · ${slot} | \`${input.sourceFile}\` · ${sourceSize.join('×')} · ${format(core)} · \`${fingerprint}\` | \`${input.file}\` · ${format(inputFrame)} | \`${teenId}.png\` · ${format(teenFrame)} | ${description} |`);
    }
    if (transform) fitted[choice] = { outfitReview: Boolean(layout.outfitReview), transform, layers };
  }
  for (const choice of Object.keys(hair)) {
    if (choice !== 'Bald' && !Object.hasOwn(teenHairstyleFrames[`teen-${sex}`], choice)) {
      throw Error(`Audit new Adult hairstyle ${sourceId}/${choice} before fitting.`);
    }
  }
}

const unaudited = readdirSync(new URL('layers/hair/', root)).filter((file) => file.endsWith('.png') && !inventory.has(`layers/hair/${file}`));
if (unaudited.length) throw Error(`Unaudited original hair passes: ${unaudited.join(', ')}.`);
const obsolete = readdirSync(new URL('layers/aligned/', root)).filter((file) => file.startsWith('hair_child_') && !outputs.has(file));
if (obsolete.length) throw Error(`Review leftover aligned files: ${obsolete.join(', ')}.`);

const metadata = Object.entries(generated).map(([template, styles]) =>
  `  '${template}': {\n${Object.entries(styles).map(([choice, style]) => `    ${JSON.stringify(choice)}: ${JSON.stringify(style)},`).join('\n')}\n  },`).join('\n');
write(new URL('../src/portraits/childHairstyleFrames.ts', import.meta.url),
  `// Generated by scripts/align-child-hairstyles.mjs.\nexport const childHairstyleFrames = {\n${metadata}\n} as const;\n`);

const spec = (sex, choice) => {
  if (choice === 'Bald') return 'Intentional bare head';
  const fit = generated[`child-${sex}`][choice];
  if (fit) return fit.outfitReview ? 'Fitted · garment occlusion pending' : 'Fitted';
  if (teenHairstyleFrames[`teen-${sex}`][choice]) return 'Unfitted';
  return sexes.some((item) => teenHairstyleFrames[`teen-${item}`][choice]) ?
    'Artwork fitted for the other template' : 'No exact source artwork';
};
const report = [
  '# Child hairstyle and scalp audit', '',
  'Regenerate with `node scripts/align-child-hairstyles.mjs`. Add `--check` to verify the report, metadata, and raster bytes. Coordinates use the approved 1254 × 1254 Child canvas and viewer-left/right convention.', '',
  'The prepared Adult layers retain their cleanup, colors, and front/rear matches. Each Child pixel is sampled once from those layers with nearest-neighbor. The original and Teen layers are audited dependencies and comparison points. The Child runtime assets retain the original source identity for ponytail tie colors and Two-Tone Long Layers streaks.', '',
  '## Scalp and temple measurements', '',
  '| Template | Head alpha ≥128 across scalp and temple rows | Crown to brow | Earlobes | Chin / neck |',
  '| --- | --- | ---: | --- | --- |', ...anatomy, '',
  'The Male base widens from 504 px at y525 to 527 px at y541. Side Part, French Crop, Taper Fade, and Low Fade use small, tapered width adjustments around that transition. The first Buzz Cut fit left visible bulges at the temples. The final fit narrows its overhang locally around y518. The sideburns continue into the ear boundary with the existing head outline. The approved head PNGs and facial anchors were retained.', '',
  'The initial Tousled and Bob fits preserve crown coverage, ear placement, and the original front/rear alignment. Both pupils stay visible. Tousled has longer loose bangs than the finished Child reference and Bob has slightly longer tips and a higher fringe. Ponytail, Bun, and Short Wolf Cut preserve the original open forehead at the part.', '',
  '## Compatibility matrix', '',
  '| Appearance ID | Child Male | Child Female |', '| --- | --- | --- |',
  ...appearanceOptions.hair.values.map((choice) => `| ${choice} | ${spec('male', choice)} | ${spec('female', choice)} |`), '',
  '## Transform inventory', '',
  '| Template · Appearance ID | Scale X/Y | Adult crown → fitted position | Local fitting |',
  '| --- | --- | --- | --- |',
  ...Object.entries(generated).flatMap(([template, styles]) => Object.entries(styles).map(([choice, { transform }]) => {
    const { scale, from, to, lower, temple } = transform;
    const local = [
      lower && `source y${lower[0]} → fitted y${format([lower[1]])}, then Y scale ${format([lower[2]])} to canvas edge`,
      temple && `Y start/peak/end and added X scale ${format(temple)}`,
    ].filter(Boolean).join(' / ');
    return `| ${template} · ${choice} | ${format(scale)} | (${format(from)}) → (${format(to)}) | ${local || '—'} |`;
  })), '',
  '## Source and fitted passes', '',
  'Original bounds use alpha ≥128 and include a SHA-256 prefix. Runtime frames include all visible pixels. Dimensions, frames and pivots are in pixels. Both passes of a hairstyle share one transform.', '',
  '| Template · Appearance ID · slot | Original · canvas · core bounds · SHA-256 | Prepared Adult · frame | Teen · frame | Child · frame · crown pivot |',
  '| --- | --- | --- | --- | --- |', ...passes, '',
  `${inventory.size} source passes audited. ${outputs.size} Child hairstyle layers prepared. The fitted Copper artwork and ${outputs.size * 5} additional palette PNGs use the existing palette pipeline.`, '',
  '## Workbench and remaining fits', '',
  'Open `/avatar-preview.html`, select Male child or Female child, and choose Hairstyle Calibration. Choose Copper and skin tone 1 for the prototype comparison, then use Hair comparison to switch among the completed Child reference, Adult source fit, and Teen source fit. Hide either hair pass in Layers to inspect the overlap. Use 1:1 pixels and the 144, 44, and 36 px samples to check readability.', '',
  'The reviewed fits cover all 16 exact Adult/Teen candidates. Bald is available without a PNG. Legacy IDs with no exact artwork remain unresolved. There are no Child hairstyle substitutions. Any additional styles need compatible fitted source artwork before registration.', '',
  'Garment-specific occlusion is provisional for Mullet, Bob, Ponytail, Short Wolf Cut, Braided Shaggy Bob, Butterfly Bob, and Two-Tone Long Layers. The Two-Tone ends are cropped intentionally at the canvas bottom and need shoulder and collar review. Start the next phase with one closed-neckline existing crewneck or layered tee per Child template. Measure around the approved neck and earlobes, fit the garment body and front collar independently, then validate all seven pending hairstyles with both garment passes. Child production remains procedural and these PNGs are workbench-only.', '',
];
write(new URL('CHILD-HAIRSTYLE-AUDIT.md', root), report.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${outputs.size} Child hair layers from ${inventory.size} audited Adult/Teen source passes.`);
