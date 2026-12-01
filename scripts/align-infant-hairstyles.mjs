import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { appearanceOptions } from '../src/engine/appearance.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { childHairstyleFrames } from '../src/portraits/childHairstyleFrames.ts';
import { infantFacialAnchors, infantFacialFrames } from '../src/portraits/infantFacialFrames.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { bounds, rowBounds, saveFitted } from './lib/facial-fitting.mjs';
import { fitHairstyleLayer } from './lib/hairstyle-fitting.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const size = 1254;
const check = process.argv.includes('--check');
const save = (file, content) => saveFitted(file, content, check);
const read = (file, dimensions = size) => readRgba(new URL(file, root), dimensions);
const offsetAt = (x, y) => (y * size + x) * 4;
const canvas = () => new Uint8Array(size * size * 4);
const sexes = ['male', 'female'];

const adultTemplate = 'adult-male';
const fittings = {
  male: { Crop: { scale: [1, .85], offset: [0, -4] }, Sweep: { scale: [.90, .62], offset: [0, -9] } },
  female: { Crop: { scale: [1.015, 1], offset: [-2, -4] }, Sweep: { scale: [.91, .73], offset: [0, -2] } },
};
const adultStyles = { Tousled: 'Tousled', Crop: 'French Crop', Sweep: 'Side Part' };

// Source rows below the bangs. Each entry gives y, the outside/inside edges
// of the left sideburn, and the inside/outside edges of the right sideburn.
// The row bands keep ear, brow and eye pigment out of the source selection.
const sideburnBands = {
  male: [
    [640, 305, 445, 808, 950], [648, 320, 432, 814, 930], [680, 335, 423, 824, 923],
    [710, 347, 415, 834, 908], [733, 361, 416, 831, 893], [745, 378, 419, 829, 876],
    [754, 391, 421, 826, 863], [766, 412, 424, 825, 845], [776, 421, 425, 825, 831],
  ],
  female: [
    [640, 290, 465, 789, 956], [649, 291, 452, 793, 956], [680, 295, 439, 800, 955],
    [710, 302, 432, 805, 948], [735, 310, 430, 809, 947], [747, 323, 426, 810, 933],
    [756, 355, 429, 812, 902], [769, 407, 431, 816, 866], [780, 418, 430, 818, 838],
  ],
};
const hairPigment = (r, g, b) => r > 47 && g <= 171 && b < 166 && r - g >= 22 && r - b >= 22;

function sourceBands(sex, y) {
  if (y < 640) return [290, 958, 959, 959];
  const bands = sideburnBands[sex];
  const index = bands.findIndex(([row]) => row > y);
  if (index < 1) return [];
  const [before, ...from] = bands[index - 1];
  const [after, ...to] = bands[index];
  return from.map((x, i) => x + (to[i] - x) * (y - before) / (after - before));
}

function extractFront(sex, reference, { crown: [center, crown] }) {
  const mask = new Uint8Array(size * size);
  for (let y = 300; y < 781; y++) {
    const [outerLeft, innerLeft, innerRight, outerRight] = sourceBands(sex, y);
    for (let x = 290; x <= 958; x++) {
      if (!((x >= outerLeft && x <= innerLeft) || (x >= innerRight && x <= outerRight))) continue;
      const offset = offsetAt(x, y);
      const [r, g, b, alpha] = reference.subarray(offset, offset + 4);
      const highlight = y < 530 && r >= 239 && g <= 184 && b <= 154 && r - g >= 60 && r - b >= 90;
      if (alpha >= 12 && (hairPigment(r, g, b) || highlight)) mask[offset / 4] = 1;
    }
  }
  const start = (crown + (sex === 'male' ? 7 : 112)) * size + center;
  if (!mask[start]) throw Error(`Reference hair seed is missing for ${sex}.`);
  const connected = [start];
  const raster = canvas();
  mask[start] = 0;
  for (const point of connected) {
    const offset = point * 4;
    raster.set(reference.subarray(offset, offset + 4), offset);
    for (const dy of [-size, 0, size]) for (const dx of [-1, 0, 1]) {
      const next = point + dy + dx;
      if (!mask[next]) continue;
      mask[next] = 0;
      connected.push(next);
    }
  }
  if (connected.length < 100_000) throw Error(`Incomplete connected front hair for ${sex}.`);
  return raster;
}

function extractRearWisps(reference, head) {
  const raster = canvas();
  for (let y = 855; y < 911; y++) for (let x = 418; x <= 829; x++) {
    // Only the two visible wisps below the Female earlobes remain in the back pass.
    const tip = x < 447 || x > 803;
    if (!tip || (y < 872 && (x < 433 || x > 820))) continue;
    const offset = offsetAt(x, y);
    const [r, g, b, alpha] = reference.subarray(offset, offset + 4);
    if (head[offset + 3] <= 128 && alpha >= 16 && r <= 158 && hairPigment(r, g, b)) {
      raster.set(reference.subarray(offset, offset + 4), offset);
    }
  }
  return raster;
}

function fitFemaleCrown(pixels, [center, crown]) {
  const raster = new Uint8Array(pixels);
  const full = crown + 52, fixed = crown + 222;
  const lift = 30, shift = -4, stretch = .045;
  for (let y = 300; y < fixed; y++) {
    const blend = Math.min(1, (fixed - y) / (fixed - full));
    const sampleY = Math.round(y + lift * blend);
    for (let x = 275; x < 980; x++) {
      const sampleX = Math.round(center + (x - center - shift * blend) / (1 + stretch * blend));
      const source = offsetAt(sampleX, sampleY);
      raster.set(pixels.subarray(source, source + 4), offsetAt(x, y));
    }
  }
  // Lower hair stays at native coordinates, including the separate rear wisps.
  return raster;
}

function clearFace(front, facialLayers, label) {
  for (const [id, { frame: [left, top, width, height] }] of facialLayers) {
    const layer = read(`layers/aligned/${id}.png`, [width, height]);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (layer[(y * width + x) * 4 + 3] >= 128 && front[offsetAt(left + x, top + y) + 3] >= 128) {
        throw Error(`${label} covers ${id} at ${left + x}, ${top + y}.`);
      }
    }
  }
}

function validateCrown(front, head, [center, crown], label) {
  for (const y of [crown, crown + 35, crown + 64]) {
    const [left, right] = rowBounds(head, y);
    // Check the solid scalp rather than translucent outer outline pixels.
    for (let x = left; x <= right; x++) {
      const offset = offsetAt(x, y);
      if (head[offset + 3] >= 225 && front[offset + 3] < 128) {
        throw Error(`${label} exposes the upper scalp at ${x}, ${y} near center ${center}.`);
      }
    }
  }
}

function cropLayer(raster) {
  const [left, top, right, bottom] = bounds(raster, size, size, 1);
  if (!Number.isFinite(left)) throw Error('Empty Infant hair pass.');
  const width = right - left + 1, height = bottom - top + 1;
  const crop = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const start = offsetAt(left, top + row);
    crop.set(raster.subarray(start, start + width * 4), row * width * 4);
  }
  return { frame: [left, top, width, height], png: encodeRgba(width, height, crop, true) };
}

const generated = {}, inventory = [], geometry = [], transforms = [], outputs = new Set();
const fingerprint = (file) => createHash('sha256').update(readFileSync(new URL(file, root))).digest('hex').slice(0, 12);
const adult = avatarManifest.templates[adultTemplate];
for (const sex of sexes) {
  const templateId = `infant-${sex}`;
  const target = avatarManifest.templates[templateId];
  const anchors = infantFacialAnchors[sex];
  const approvedHead = read(avatarManifest.layers[target.base].file);
  const referenceFile = target.reference.file;
  const reference = read(referenceFile);
  const fitted = generated[templateId] = {};
  const facial = Object.entries(infantFacialFrames[sex]).filter(([, pass]) => pass.slot === 'eyebrows' || pass.slot === 'eyes');
  const rows = new Set([anchors.crown[1], anchors.crown[1] + 35, anchors.crown[1] + 64, 455, 500, 550, 600, 650, 680, 710, 733, 755, 780, 805]);
  for (const y of [...rows].sort((a, b) => a - b)) {
    const [left, right] = rowBounds(approvedHead, y);
    geometry.push(`| ${sex} | ${y} | ${left}–${right} | ${right - left + 1} |`);
  }
  for (const [style, adultStyle] of Object.entries(adultStyles)) {
    const comparison = { templateId: adultTemplate, style: adultStyle };
    const fit = fitted[style] = { outfitReview: false, comparison, layers: [] };
    if (style === 'Tousled') {
      const source = extractFront(sex, reference, anchors);
      const front = sex === 'female' ? fitFemaleCrown(source, anchors.crown) : source;
      fit.transform = sex === 'female' ? { lift: 30, shift: -4, scaleX: 1.045, fromY: anchors.crown[1] + 52, fixedY: anchors.crown[1] + 222 } : { identity: true };
      register('frontHair', front, { sourceFile: referenceFile });
      if (sex === 'female') register('backHair', extractRearWisps(reference, approvedHead), { sourceFile: referenceFile });
      transforms.push(`| ${sex} · ${style} | Reference pigment | ${sex === 'male' ? 'Native source coordinates' : 'One nearest-neighbor crown fit. At y390 and above, sample 30 px lower, shift −4 px and widen 4.5%. Blend to the native coordinates at y560. Rear stays at source coordinates.'} |`);
    } else {
      const { scale, offset } = fittings[sex][style];
      const dependencies = avatarManifest.catalog[adultTemplate].hair[adultStyle];
      const adultAsset = dependencies.frontHair;
      const input = avatarManifest.layers[adultAsset];
      const child = childHairstyleFrames['child-male'][adultStyle].layers;
      if (!child.some((layer) => layer.adultAsset === adultAsset) || !input.sourceFile || input.slot !== 'frontHair' ||
          input.anchor !== 'crown' || input.palette?.family !== 'hair' || !input.templates.includes(adultTemplate)) {
        throw Error(`Unverified Adult and Child source dependency for ${style}.`);
      }
      const from = adult.anchors.crown;
      const to = anchors.crown.map((value, axis) => value + offset[axis]);
      const frame = [...from.map((value, axis) => value - input.pivot[axis]), ...input.size];
      fit.transform = { from, to, scale };
      register('frontHair', fitHairstyleLayer(read(input.file, input.size), frame, target.size, fit.transform), { adultAsset },
        `\`${input.file}\` at ${frame.join(', ')}`);
      transforms.push(`| ${sex} · ${style} | Adult ${adultStyle} | (${from}) → (${to}) at scale (${scale}) |`);
    }

    function register(slot, raster, dependency, input = 'Original reference canvas') {
      if (slot === 'frontHair') {
        validateCrown(raster, approvedHead, anchors.crown, `${sex}/${style}`);
        clearFace(raster, facial, `${sex}/${style}`);
      }
      const { frame, png } = cropLayer(raster);
      const id = `hair_infant_${sex}_${style.toLowerCase()}_${slot === 'frontHair' ? 'front' : 'back'}`;
      const file = id + '.png';
      const sourceFile = dependency.sourceFile ?? avatarManifest.layers[dependency.adultAsset].sourceFile;
      const sourceBytes = readFileSync(new URL(sourceFile, root));
      const sourceSize = [sourceBytes.readUInt32BE(16), sourceBytes.readUInt32BE(20)];
      read(sourceFile, sourceSize);
      const pivot = anchors.crown.map((value, axis) => value - frame[axis]);
      inventory.push(`| ${sex} · ${style} · ${slot} | \`${sourceFile}\` · ${sourceSize.join('×')} · \`${fingerprint(sourceFile)}\` | ${input} | \`${file}\` · (${frame}) · (${pivot}) |`);
      outputs.add(file);
      fit.layers.push({ id, slot, ...dependency, frame });
      save(new URL(`layers/aligned/${file}`, root), png);
    }
  }
}

const obsolete = readdirSync(new URL('layers/aligned/', root)).filter((file) => file.startsWith('hair_infant_') && !outputs.has(file));
if (obsolete.length) throw Error(`Review obsolete Infant hair PNGs ${obsolete.join(', ')}.`);
const entries = Object.entries(generated).map(([templateId, styles]) =>
  `  '${templateId}': {\n${Object.entries(styles).map(([choice, fit]) => `    ${JSON.stringify(choice)}: ${JSON.stringify(fit)},`).join('\n')}\n  },`).join('\n');
save(new URL('../src/portraits/infantHairstyleFrames.ts', import.meta.url),
  `// Generated by scripts/align-infant-hairstyles.mjs.\nexport const infantHairstyleFrames = {\n${entries}\n} as const;\n`);

const policy = (choice) => {
  if (choice === 'Bald') return 'Supported · bare head';
  if (choice === 'Tousled') return 'Supported · recovered from the corresponding Infant reference';
  if (choice === 'Crop' || choice === 'Sweep') return `Supported · Infant fit of Adult ${adultStyles[choice]} artwork`;
  if (choice === 'French Crop' || choice === 'Side Part') return 'Pack ID unresolved · the reviewed Infant cuts represent Crop and Sweep';
  if (['Buzz Cut', 'Shaved', 'Low Fade', 'Taper Fade', 'Two Block'].includes(choice)) return 'Close-shave, fade or mature side-cut geometry excluded';
  return 'Outside the short Infant catalog';
};
const audit = [
  '# Infant hairstyle and scalp audit', '',
  'Run `node scripts/align-infant-hairstyles.mjs` to prepare the passes. Add `--check` to compare generated bytes. Coordinates use the viewer-left/right convention and the original 1254 × 1254 canvases.', '',
  '## Anatomy', '',
  ...sexes.map((sex) => {
    const { crown, leftBrow, rightBrow, leftEye, rightEye, leftLobe, rightLobe, chin, neck } = infantFacialAnchors[sex];
    return `- ${sex}: crown (${crown}), brows (${leftBrow}) / (${rightBrow}), pupils (${leftEye}) / (${rightEye}), earlobes (${leftLobe}) / (${rightLobe}), chin (${chin}), neck (${neck}). Crown-to-brow distance is ${leftBrow[1] - crown[1]} px.`;
  }), '',
  'The Female crown sits 55 px above Male. The Male silhouette expands from x383–862 at y733 to x357–896 by y755 around the ears. The Female reconstructed scalp reaches around x347–906 in the broad upper temple section. Both original clean heads and approved facial frames are retained. Default faces, brows, and all supported eye and brow alternatives remain clear.', '',
  '| Template | y | Scalp or ear alpha ≥128 | Span (px) |', '| --- | ---: | --- | ---: |', ...geometry, '',
  '## Candidate decisions', '',
  'The Adult Tousled front and rear were evaluated on both Infant heads. The Child Male fit uses the same source. Shortening either fit reduced volume while leaving heavy forelocks or high temple cutoffs. Adult and Child Female Bob fits add volume at the jaw and depart from the short reference hairstyle. The reference pixels give both Infant heads soft Tousled fringes and short sideburns.', '',
  'The crop and diagonal sweep were checked against Adult French Crop and Side Part, using their reviewed Child Male dependencies. Each Infant fit samples the cleaned Adult raster once. The closer fit keeps a short forward Crop fringe or a short diagonal Sweep forelock, with visible brows. These are exact Infant representations of the existing legacy IDs. The Adult/Teen/Child mappings and the separate pack IDs are preserved.', '',
  '| Appearance ID | Infant Male and Female |', '| --- | --- |',
  ...appearanceOptions.hair.values.map((choice) => `| ${choice} | ${policy(choice)} |`), '',
  '## Reference isolation and transforms', '',
  'The front recovery keeps the connected native copper pigment above y640 and in independently traced sideburn bands below it. Alpha at or above 12 survives when the pigment belongs to the connected mask. The upper region above y530 accepts the brightest warm highlight colors with stricter red-to-blue separation. This retains the highlight pixels while the rest of the color gate excludes warm skin and desaturated fringe. The Female rear pass keeps only the two dark visible wisps below the ears (source y855–910 and x418–446 / x804–829), outside the solid head silhouette. Hair renders rear → head → features → front. The Male reference has no confidently separable rear wisp. Hidden hair and missing garment overlaps are deferred.', '',
  'The initial native Female fit exposed the taller clean crown through openings in the reference. The local crown fit closes those openings while keeping the source alpha, colors, sideburns and lower fringe. Sampling one reconstructed scalp row at a time found a residual two-pixel outline-level irregularity on the right at y438. It did not read as a gap in the workbench.', '',
  '| Template · ID | Method | Transform |', '| --- | --- | --- |', ...transforms, '',
  '| Template · ID · slot | Original source · canvas · SHA-256 prefix | Prepared source | Runtime PNG · frame x/y/w/h · pivot x/y |',
  '| --- | --- | --- | --- |', ...inventory, '',
  `The ${outputs.size} aligned passes supply Copper directly and ${outputs.size * 5} independent PNGs for Ink, Chestnut, Honey, Ash and Plum. The shared ramp uses original brightness and preserves alpha, including the Female rear pass. Eyebrows follow the same saved hair color. Bald adds no hair raster.`, '',
  '## Workbench and limits', '',
  'Open `/avatar-preview.html`, choose Male infant or Female infant, then Hairstyle Calibration. The starting style is Tousled in Copper. The completed Infant reference can overlay the fit. Adult artwork comparison shows the matching Adult source geometry for Crop and Sweep, and the rejected Adult Tousled candidate for comparison. The Layers controls expose the front and each available rear pass independently. Check the 1254 px canvas and 144, 44, and 36 px examples.', '',
  'All four choices on each template stay in the developer workbench. Infant gameplay at ages 0–2 remains procedural. Fine loose strands and the sweep part are less readable at 36 px. Both Sharp eye choices remain unresolved. No dedicated artwork is required for the four accepted hair choices. A new long or tied style would need its own Infant front/rear artwork and anatomical review before registration.', '',
  '## Infant basic outfits', '',
  'Begin with one closed-neckline body and collar per template at the original canvas coordinates. The reference garment reaches the neck center near y1032. The approved neck anchors and shoulder scanlines in the [Infant facial audit](INFANT-FACIAL-AUDIT.md) define the fitting targets. Keep the neck short, preserve the silhouette, and verify all four hair choices through the normal layer order. The current hair terminates above the garment zone. Reinspect the Female Tousled rear wisps when garments arrive, particularly if a collar extends toward the ears.', '',
];
save(new URL('INFANT-HAIRSTYLE-AUDIT.md', root), audit.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${outputs.size} Infant hairstyle passes across both templates.`);
