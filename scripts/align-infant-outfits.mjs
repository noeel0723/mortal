import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { infantFacialAnchors } from '../src/portraits/infantFacialFrames.ts';
import { infantOutfitReviews } from '../src/portraits/infantOutfitReviews.ts';
import { readRgba } from './lib/avatar-png.mjs';
import { saveFitted } from './lib/facial-fitting.mjs';
import { alpha, bounds, crop, neckOpening, opaqueRow, prepare } from './lib/garment-fitting.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const save = (file, data) => saveFitted(file, data, check);
const sizes = {
  // Measured torso breakpoints and local lifts around the exposed neck.
  male: { shoulder: 982, rim: 1024, settle: 1065,
    shoulderLift: [[0, 0], [35, 0], [55, 3], [72, 5], [86, 3], [103, 0]], shoulderFade: [1019, 1055] },
  female: { shoulder: 970, rim: 1014, settle: 1070,
    shoulderLift: [[0, 0], [31, 0], [51, 2], [66, 4], [82, 2], [101, 0]], shoulderFade: [1010, 1050] },
};
const hairstyles = ['Bald', 'Tousled', 'Crop', 'Sweep'];
const range = (first, limit) => Array.from({ length: limit - first }, (_, i) => first + i);

function fabricPigment(r, g, b) {
  return r < 115 && Math.abs(r - g) < 24 && Math.abs(r - b) < 32;
}

function isolateFabric(source, [width, height], firstY) {
  const fabric = new Uint8Array(source.length);
  // The references contain a face above the garment, plus faint detached color
  // outside its silhouette. Keep charcoal below the chin within the shoulder ROI.
  // The shared fitter keeps only the component connected to the torso seed.
  for (let y = firstY; y < height; y++) for (let x = 330; x < 928; x++) {
    const offset = (y * width + x) * 4;
    const [r, g, b, a] = source.subarray(offset, offset + 4);
    if (a && fabricPigment(r, g, b)) fabric.set(source.subarray(offset, offset + 4), offset);
  }
  return fabric;
}

function spans(rows, measure) {
  return rows.map((y) => {
    const [left, right] = measure(y);
    return left === undefined ? `y${y} —` : `y${y} x${left}–${right} (${right - left + 1} px)`;
  }).join(' / ');
}

const anatomy = [], changes = [], inventory = [], prepared = new Set();
const registered = {};
for (const [sex, layout] of Object.entries(sizes)) {
  const templateId = `infant-${sex}`;
  const target = avatarManifest.templates[templateId];
  const anchors = infantFacialAnchors[sex];
  const size = target.size;
  const [width, height] = size;
  const [center, neck] = anchors.neck;
  const [chinX, chinY] = anchors.chin;
  const sourceFile = target.reference.file;
  const sourceUrl = new URL(sourceFile, root);
  const source = readRgba(sourceUrl, size);
  const head = readRgba(new URL(avatarManifest.layers[target.base].file, root), size);
  const firstY = chinY + 10;
  const fabric = isolateFabric(source, size, firstY);
  const sourceRim = range(firstY, neck + 40).find((y) => alpha(fabric, width, center, y) >= 128);
  if (sourceRim === undefined) throw Error(`Missing central neckline on ${templateId} reference.`);
  const fit = {
    sourceCenter: center, sourceSeedY: neck + 70, scaleX: 1,
    rows: [[layout.shoulder, layout.shoulder - 1], [sourceRim, layout.rim], [layout.settle, layout.settle], [height, height]],
    shoulderLift: layout.shoulderLift, shoulderFade: layout.shoulderFade,
  };
  const passed = prepare(fabric, size, head, { ...target, anchors }, fit);
  const cloth = (x, y) => alpha(passed.outfit, width, x, y) + alpha(passed.collar, width, x, y);
  const start = chinY + 1;
  const scanRows = range(start, neck + 30);
  const necklineY = scanRows.find((y) => cloth(center, y) >= 128);
  if (necklineY !== layout.rim) throw Error(`Unexpected center rim ${necklineY} for ${templateId}.`);
  const neckAperture = neckOpening(center, width, necklineY, cloth, start);
  const solidTorso = bounds(passed.outfit, size, 128);
  const hem = solidTorso[1] + solidTorso[3] - 1;
  const originalSolid = bounds(fabric, size, 128);
  if (hem !== originalSolid[1] + originalSolid[3] - 1 || cloth(center, hem) < 128) {
    throw Error(`The fitted ${templateId} hem differs from its source.`);
  }
  for (const x of range(center - 70, center + 71)) {
    const join = scanRows.find((y) => cloth(x, y) >= 128);
    if (join === undefined || alpha(head, width, x, join) < 128 || alpha(head, width, x, join - 1) < 128) {
      throw Error(`Disconnected neck-to-fabric join in ${templateId} at x${x}.`);
    }
    for (const y of range(join, hem - 5)) {
      if (cloth(x, y) >= 128) continue;
      const openToCenter = y < necklineY && alpha(head, width, x, y) >= 128 &&
        range(Math.min(x, center), Math.max(x, center) + 1).every((col) => cloth(col, y) < 128);
      if (!openToCenter) throw Error(`Hole in ${templateId} at ${x}, ${y}.`);
    }
  }
  const centerEdge = (necklineY - 1) * width * 4 + center * 4;
  if (head[centerEdge] < 170 || head[centerEdge + 1] < 110) {
    throw Error(`The ${templateId} center rim exposes the detached lower-neck outline.`);
  }
  const solidCollar = bounds(passed.collar, size, 128);
  const layers = Object.entries(passed).map(([slot, raster]) => {
    const frame = bounds(raster, size);
    const id = `${slot}_infant_${sex}_basic_0`;
    const file = id + '.png';
    prepared.add(file);
    save(new URL(`layers/aligned/${file}`, root), crop(raster, width, frame));
    inventory.push(`| ${templateId} | \`${file}\` | ${frame.join(', ')} | ${center - frame[0]}, ${neck - frame[1]} |`);
    return { id, slot, frame };
  });
  registered[templateId] = { 0: { label: 'Charcoal Crewneck', sourceFile, ...fit, necklineY, neckAperture, layers } };
  const headFootprint = bounds(head, size, 128);
  const neckRows = [...new Set([chinY + 10, anchors.leftCollar[1], 1000, 1010, necklineY - 1, neck, headFootprint[1] + headFootprint[3] - 1])];
  const shoulderRows = [layout.shoulder, 1000, 1040, 1075, 1100, 1150, hem];
  const referenceSpan = (y) => opaqueRow(fabric, width, y);
  const fittedSpan = (y) => opaqueRow(head, width, y, (x) => cloth(x, y) >= 128);
  const [leftStart, rightStart] = referenceSpan(1000);
  const [leftEnd, rightEnd] = referenceSpan(1040);
  const shoulderSlope = `${leftStart - leftEnd} left / ${rightEnd - rightStart} right over 40 px of drop`;
  const digest = createHash('sha256').update(readFileSync(sourceUrl)).digest('hex').slice(0, 12);
  anatomy.push(`| ${templateId} | (${chinX},${chinY}) / (${anchors.neck}) / (${anchors.leftCollar}) and (${anchors.rightCollar}) | ${spans(neckRows, (y) => opaqueRow(head, width, y))} | ${spans(shoulderRows, referenceSpan)} | ${shoulderSlope} | ${spans([1000, 1040, 1100, hem], fittedSpan)} |`);
  changes.push(`| ${templateId} | \`${sourceFile}\` · ${size.join('×')} · \`${digest}\` | ${fit.rows.map((pair) => pair.join(' → ')).join(' / ')} | ${fit.shoulderLift.map((pair) => `[${pair}]`).join(' ')} · fade y${fit.shoulderFade.join('–')} | y${necklineY} · ${neckAperture.length} vertices · collar core [${solidCollar}] | y${hem} |`);
}

const obsolete = readdirSync(new URL('layers/aligned/', root)).filter((file) =>
  /^(outfit|collar)_infant_/.test(file) && !prepared.has(file));
if (obsolete.length) throw Error(`Review unused Infant garment files: ${obsolete.join(', ')}.`);
const entries = Object.entries(registered).map(([template, wardrobe]) =>
  `  '${template}': {\n    0: ${JSON.stringify(wardrobe[0])},\n  },`).join('\n');
save(new URL('../src/portraits/infantOutfitFrames.ts', import.meta.url),
  `// Generated by scripts/align-infant-outfits.mjs.\nexport const infantOutfitFrames = {\n${entries}\n} as const;\n`);

const report = [
  '# Infant basic outfit fitting audit', '',
  'Run `node scripts/align-infant-outfits.mjs` and add `--check` to verify the generated PNGs, frames and report. All coordinates use the approved 1254 × 1254 canvases and viewer-left/right convention.', '',
  '## Garment reuse', '',
  '| Existing fitting candidate | Visual result |',
  '| --- | --- |',
  '| Child Male Raglan Crewneck, from Adult Casual Tee | Fits the neck after rescaling. The cream panel and long diagonal folds depart from the reference. |',
  '| Child Male Graphite Sports Tee | Gray panels, white piping and the higher sport collar are visible on the Infant bust. |',
  '| Child Female Hanni Layered Tee | The oversized printed graphic, pale fabric and blue rim depart from the simple charcoal target. |',
  '| Corresponding Infant reference on each head | Isolate the original charcoal fabric and recover the authored sleeves, folds and hem. Fit the top around each clean neck. |', '',
  'Both templates register `Charcoal Crewneck` as basic outfit index `0`. The mappings use distinct source and runtime PNGs per template. Basic indices 1–4 and purchased garments remain unresolved. The garment uses fixed source colors, with six skin palettes applied only to the existing head and facial layers.', '',
  '## Anatomy and fitting', '',
  'The clean neck and garment sections use alpha ≥128. Reference rim centers measure y1032 Male and y1027 Female. Lower-neck outline pigment starts around y1025 Male and y1015 Female at x627. The reference rim rises into the shoulders more sharply on Female. Each fit raises the central rim to cover the lower outline and uses local lift near the neck edges. Below the settling row, the original vertical placement and hem return. Both retain their original widths and the transparent space below the hem.', '',
  '| Template | Chin / neck / provisional collar guides | Clean neck span | Reference fabric span | Reference shoulder spread from y1000 to y1040 | Fitted fabric span |',
  '| --- | --- | --- | --- | --- | --- |', ...anatomy, '',
  '| Template | Original PNG · canvas · SHA-256 prefix | Source → target rows | Local lift (distance, pixels) | Fitted rim and aperture | Last solid body row |',
  '| --- | --- | --- | --- | --- | --- |', ...changes, '',
  'Charcoal fabric is selected below the chin within x330–927. The shared fitter retains the torso-connected component and its close source fringe. It samples the selected source once with nearest-neighbor. Outfit pixels over the clean neck form the front collar. The rest form the complementary body. The traced neck aperture preserves the connected exposed skin above the rim. No upper-body extension is required. The script checks actual skin contact and continuous fabric across 141 central columns. It also checks that the center rim stays above the dark lower-neck outline and the authored solid hem is preserved.', '',
  '| Template | Aligned runtime PNG | Frame x/y/w/h | Neck pivot x/y |', '| --- | --- | --- | --- |', ...inventory, '',
  '## Hair and garment review', '',
  '| Template | Hairstyle ID | Basic outfit 0 |', '| --- | --- | --- |',
  ...Object.keys(registered).flatMap((id) => hairstyles.map((style) =>
    `| ${id} | ${style} | ${infantOutfitReviews[id]?.[0]?.includes(style) ? 'Reviewed' : 'Pending visual review'} |`)), '',
  'Female Tousled wisps end at y901 behind the head, above the collar. This short outfit leaves the ears clear of fabric. The tiny right-crown irregularity noted in the hairstyle audit remains visible only on close inspection and uses the same geometry in this composition.', '',
  'Browser review uses the original palette and the darkest skin with Honey hair and Violet eyes. With matching bald portraits for comparison, Infant reads shorter than Child at 144 px and retains its rounder head and smaller, higher hem silhouette at 44 and 36 px. Fine collar stitching and facial details become less readable at the smallest sizes.', '',
  '## Workbench and readiness', '',
  'Select Male infant or Female infant at age 1 on `/avatar-preview.html`, then choose Complete Infant Avatar. Inspect the individual Outfit, Front collar, Back hair and Front hair layers. Use the completed reference, adjustable overlay, anatomical and bounds guides, 1:1 canvas, and 144, 44, and 36 px samples. The original clean base and both calibration modes are available separately.', '',
  'The two foundations are ready for technical lifespan validation with isolated renderer eligibility. The supported set combines 288 facial combinations with the four exact hair IDs and basic outfit 0. Both Sharp variants, other hair IDs, outfit indices 1–4, purchased items and unsupported cosmetics retain explicit compatibility diagnostics and require a whole procedural portrait in gameplay. Additional optional outfits would need age-specific closed-neckline art and garment review. The production runtime and precache still use the Adult and Teen allowlist.', '',
];
save(new URL('INFANT-OUTFIT-AUDIT.md', root), report.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${prepared.size} Infant body and collar passes.`);
