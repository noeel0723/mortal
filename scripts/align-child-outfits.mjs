import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { childFacialAnchors } from '../src/portraits/childFacialFrames.ts';
import { childOutfitReviews } from '../src/portraits/childOutfitReviews.ts';
import { readRgba } from './lib/avatar-png.mjs';
import { alpha, bounds, crop, neckOpening, opaqueRow, prepare } from './lib/garment-fitting.mjs';
import { fits as teenFits } from './lib/teen-outfit-fits.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const layouts = {
  male: {
    0: { scaleX: .62, rows: [[812, 925], [913, 970], [1254, 1254]], shoulderLift: [[0,0], [62,0], [82,8], [102,19], [128,15], [156,0]], shoulderFade: [960,1045] },
    1: { scaleX: .7, rows: [[918, 925], [1063, 970], [1254, 1254]], shoulderLift: [[0,0], [62,0], [82,10], [107,21], [133,13], [167,0]], shoulderFade: [964,1045] },
    2: { scaleX: .605, rows: [[694, 931], [730, 968], [1088, 1254]], shoulderLift: [[0,0], [58,0], [80,11], [105,24], [127,19], [158,0]], shoulderFade: [966,1038] },
    3: { scaleX: .665, rows: [[746, 916], [905, 951], [1254, 1254]], shoulderLift: [[0,0], [62,0], [83,6], [107,15], [126,10], [158,0]], shoulderFade: [951,1051] },
    4: { scaleX: .705, rows: [[720, 910], [784, 945], [1128, 1254]], shoulderLift: [[0,0], [58,0], [76,7], [99,21], [124,20], [158,0]], shoulderFade: [941,1048] },
  },
  female: {
    0: { scaleX: .63, rows: [[521, 950], [598, 998], [1015, 1254]], shoulderLift: [[0,0], [61,0], [82,10], [105,21], [135,17], [166,0]], shoulderFade: [984,1065] },
    1: { scaleX: .74, rows: [[942, 945], [1007, 997], [1254, 1254]], shoulderLift: [[0,0], [61,0], [81,11], [105,23], [133,19], [170,0]], shoulderFade: [981,1060] },
    2: { scaleX: .75, rows: [[942, 938], [1007, 989], [1254, 1254]], shoulderLift: [[0,0], [59,0], [79,9], [106,20], [135,14], [169,0]], shoulderFade: [974,1055] },
    3: { scaleX: .735, rows: [[942, 946], [1007, 1001], [1254, 1254]], shoulderLift: [[0,0], [64,0], [86,12], [107,24], [133,20], [165,0]], shoulderFade: [986,1068] },
    4: { scaleX: .735, rows: [[942, 941], [1007, 991], [1254, 1254]], shoulderLift: [[0,0], [60,0], [81,9], [109,21], [135,16], [168,0]], shoulderFade: [976,1061] },
  },
};

function write(url, data) {
  const current = existsSync(url) ? readFileSync(url) : undefined;
  if (typeof data === 'string' ? current?.toString('utf8').replaceAll('\r\n', '\n') === data : current?.equals(data)) return;
  if (check) throw Error(`Regenerate ${url.pathname}.`);
  writeFileSync(url, data);
}

function readSource(file) {
  const url = new URL(file, root);
  const raw = readFileSync(url);
  if (raw.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || raw.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error(`Invalid PNG at ${file}.`);
  }
  const size = [raw.readUInt32BE(16), raw.readUInt32BE(20)];
  const pixels = readRgba(url, size);
  return { size, pixels, digest: createHash('sha256').update(raw).digest('hex').slice(0, 12) };
}

function isCharcoal(pixels, index) {
  const [r, g, b, a] = pixels.subarray(index, index + 4);
  return a >= 128 && r < 115 && Math.abs(r - g) < 24 && Math.abs(r - b) < 32;
}

function rowSpans(rows, span) {
  return rows.map((y) => {
    const [left, right] = span(y);
    return left === undefined ? `y${y} —` : `y${y} x${left}–${right} (${right - left + 1} px)`;
  }).join(' / ');
}

const anatomy = [];
const inventory = [];
const fitting = [];
const registered = {};
const output = new Set();
for (const [sex, wardrobe] of Object.entries(layouts)) {
  const templateId = `child-${sex}`;
  const target = avatarManifest.templates[templateId];
  const anchors = childFacialAnchors[sex];
  const [width, height] = target.size;
  const [centerX, centerY] = anchors.neck;
  const head = readSource(avatarManifest.layers[target.base].file).pixels;
  const reference = readSource(target.reference.file).pixels;
  const referenceRim = Array.from({ length: 155 }, (_, i) => anchors.chin[1] + i)
    .find((y) => isCharcoal(reference, (y * width + centerX) * 4));
  const neckRows = [anchors.chin[1], anchors.chin[1] + 25, anchors.leftCollar[1] - 10, anchors.leftCollar[1], centerY, centerY + 5, centerY + 10];
  const shoulderRows = [950, 975, 1000, 1035, 1050, 1100, 1160, 1220];
  const neckBottom = bounds(head, target.size, 128);
  anatomy.push(`| ${templateId} | (${anchors.chin}) / (${anchors.neck}) / (${anchors.leftCollar}) and (${anchors.rightCollar}) | y${neckBottom[1] + neckBottom[3] - 1} | ${rowSpans(neckRows, (y) => opaqueRow(head, width, y))} | y${referenceRim} · ${rowSpans(shoulderRows, (y) => opaqueRow(reference, width, y, (_, i) => isCharcoal(reference, i)))} |`);
  registered[templateId] = {};
  for (const [index, layout] of Object.entries(wardrobe)) {
    const dependency = teenFits.find(({ template, index: slot }) => template === `teen-${sex}` && slot === Number(index));
    const adultGroup = avatarManifest.catalog[dependency.adult].outfit[dependency.choice];
    const adultAsset = avatarManifest.layers[adultGroup.outfit];
    if (adultAsset.upperBody) throw Error(`Open neckline cannot fit ${templateId}/${index}.`);
    const sourceFile = adultAsset.sourceFile;
    const { pixels, size, digest } = readSource(sourceFile);
    const fit = { ...layout, sourceCenter: 627 };
    const passed = prepare(pixels, size, head, { ...target, anchors }, fit);
    const cloth = (x, y) => alpha(passed.outfit, width, x, y) + alpha(passed.collar, width, x, y);
    const top = anchors.chin[1] + 1;
    const necklineY = Array.from({ length: centerY + 9 - top }, (_, y) => y + top).find((y) => cloth(centerX, y) >= 128);
    if (necklineY === undefined || alpha(head, width, centerX, necklineY) < 128 || cloth(centerX, height - 1) < 128) {
      throw Error(`Disconnected centerline or bottom for ${templateId}/${index}.`);
    }
    const neckAperture = neckOpening(centerX, width, necklineY, cloth, top);
    for (let x = centerX - 60; x <= centerX + 60; x++) {
      const join = Array.from({ length: centerY + 9 - top }, (_, y) => y + top).find((y) => cloth(x, y) >= 128);
      if (join === undefined || alpha(head, width, x, join) < 128) throw Error(`Open neck-to-fabric gap at ${templateId}/${index}/x${x}.`);
      for (let y = Math.max(join, necklineY); y < height; y++) {
        if (cloth(x, y) < 128) throw Error(`Hole below the rim at ${templateId}/${index}/(${x}, ${y}).`);
      }
    }
    const layers = Object.entries(passed).map(([slot, raster]) => {
      const frame = bounds(raster, target.size);
      const id = `${slot}_child_${sex}_basic_${index}`;
      output.add(id + '.png');
      write(new URL(`layers/aligned/${id}.png`, root), crop(raster, width, frame));
      return { id, slot, frame };
    });
    inventory.push(`| ${templateId} · ${index} | ${dependency.label} | ${dependency.adult}/${dependency.choice} · \`${sourceFile}\` | ${size.join('×')} · ${bounds(pixels, size, 128).join(', ')} · \`${digest}\` | ${layers.map(({ id, frame }) => `\`${id}\` [${frame}] pivot [${centerX - frame[0]},${centerY - frame[1]}]`).join(' / ')} |`);
    fitting.push(`| ${templateId} · ${index} | ${fit.sourceCenter} → ${centerX} · ${fit.scaleX} | ${fit.rows.map((pair) => pair.join(' → ')).join(' / ')} | ${fit.shoulderLift.map((pair) => `[${pair}]`).join(' ')} · fade ${fit.shoulderFade.join('–')} | y${necklineY} · ${neckAperture.length} vertices | ${rowSpans(shoulderRows, (y) => opaqueRow(head, width, y, (x) => cloth(x, y) >= 128))} |`);
    registered[templateId][index] = { label: dependency.label, sourceFile, ...fit, necklineY, neckAperture, layers };
  }
}

const obsolete = readdirSync(new URL('layers/aligned/', root)).filter((name) => /^(outfit|collar)_child_/.test(name) && !output.has(name));
if (obsolete.length) throw Error(`Review unused Child garment files: ${obsolete.join(', ')}`);
const entries = Object.entries(registered).map(([template, wardrobe]) =>
  `  '${template}': {\n${Object.entries(wardrobe).map(([index, fit]) => `    ${index}: ${JSON.stringify(fit)},`).join('\n')}\n  },`).join('\n');
write(new URL('../src/portraits/childOutfitFrames.ts', import.meta.url),
  `// Generated by scripts/align-child-outfits.mjs.\nexport const childOutfitFrames = {\n${entries}\n} as const;\n`);
const report = [
  '# Child garment fitting audit', '',
  'Run `node scripts/align-child-outfits.mjs` to prepare the raster passes and metadata. Add `--check` to verify their bytes. All coordinates use the existing 1254 × 1254 canvas. Frames and bounds use x, y, width, height.', '',
  '## Child anatomy and reference measurements', '',
  'The neck spans use alpha ≥128 from the clean Child bases. The completed references provide a charcoal shoulder span and central rim via color and alpha sampling. Hair is excluded from that measurement. The Male reference finishes above the canvas bottom, while the modular body reaches the bottom to match the other templates.', '',
  '| Template | Chin / neck / provisional collar guides | Last clean neck row | Clean neck spans | Reference rim and shoulders |',
  '| --- | --- | ---: | --- | --- |', ...anatomy, '',
  '## Source and runtime inventory', '',
  'The original Adult sources below supply the matching Teen artwork. The Child raster samples the raw Adult fabric once with nearest-neighbor. The fitter keeps connected fabric and its original close fringe, then splits it by overlap with the clean neck into body and front collar. The aperture traces the connected skin opening around the solid rim and retains the head above it. Basic index mappings carry no shop ownership.', '',
  '| Template · basic index | Label | Adult dependency | Source canvas · solid frame · SHA-256 prefix | Child layers · frame · neck pivot |',
  '| --- | --- | --- | --- | --- |', ...inventory, '',
  '## Fit measurements', '',
  '| Template · basic index | X anchor and scale | Source → Child rows | Local shoulder lift (distance, pixels) | Closed center rim and aperture | Solid shoulder spans |',
  '| --- | --- | --- | --- | --- | --- |', ...fitting, '',
  'The preparation verifies contact across 121 central columns, solid torso coverage below the rim, and a nonempty front collar. Open-neckline sources with Adult skin extensions are outside this fitting scope. Other Adult garment candidates and their layering requirements are listed in the [Adult source inventory](TEEN-OUTFIT-AUDIT.md#adult-source-inventory-and-reuse-classification).', '',
  '## Garment source decisions', '',
  '| Candidate family | Child decision |',
  '| --- | --- |',
  '| Male Raglan Crewneck and Female Hanni Layered Tee | Prototype fits. Both have a fully attached crew neckline and narrower shoulders than the corresponding Teen fit. |',
  '| Blue Layers, Graphite Sports Tee and Layered Sailor Tee | Child-specific shoulder fitting and neck aperture. Preserve the inner shirt rim and the outer garment. |',
  '| Denim Jacket, Ivory Quarter-Zip, Blue Half-Zip and Ribbon Blouse | Separate front collars and localized clipping around the rim. Preserve buttons, zipper and ribbon. |',
  '| NewJeans Jersey | The inner shirt closes the V-neck. The Child version keeps that inner rim and the front graphic. |',
  '| Adult tank top, off-shoulder dress, halter, strapless top and sports bra | Excluded. The opening requires age-specific shoulder or chest artwork. |',
  '| Adult formal suits, open-hood garments and specialized wardrobe | Outside the Child basic wardrobe. Each would need separate collar or hood fitting and individual review. |',
  '',
  '## Browser pairing review', '',
  'Inspect the finished combinations in Complete Child Avatar using an Ink / light skin pass and a Honey / dark skin pass, with changed eyes and eyebrows. The enlarged collar views include both skin extremes. This review applies to the selected garment and hairstyle pair.', '',
  '| Child template | Hairstyle | Basic 0 | Basic 1 | Basic 2 | Basic 3 | Basic 4 |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...Object.entries(childOutfitReviews).flatMap(([id, reviews]) =>
    [...new Set(Object.values(reviews).flat())].map((hair) =>
      `| ${id} | ${hair} | ${[0, 1, 2, 3, 4].map((index) => reviews[index]?.includes(hair) ? 'Pass' : 'Pending').join(' | ')} |`)),
  '',
  'Mullet ends remain behind the back of the neckline. Bob and the shorter layered styles stay continuous around the ears and collar. Ponytail drapes behind the shoulder. Both Two-Tone Long Layers passes retain their deliberate bottom crop, with the body under the front locks. All seven previously provisional styles pass with the five corresponding basic outfits. Purchased garments require a separate review.', '',
  '## Child substitutions', '',
  '| Requested ID | Candidate | Decision |',
  '| --- | --- | --- |',
  '| Male Crop | French Crop | Approved. Short sides and the compact forward fringe retain the identity. |',
  '| Male Sweep | Side Part | Approved. The directional forelock and open side of the forehead remain recognizable. |',
  '| Male Middle Part | Curtains | Rejected. The Child Curtains exposes the ears and loses the cheek-length silhouette. |',
  '| Female Wavy Hair | Short Wolf Cut | Rejected. The Child Wolf Cut ends too high and loses the longer, fuller waves. |',
  '| Female Long | Two-Tone Long Layers | Rejected. The pronounced streaks and face-framing lock change the original identity. |',
  '',
  'Exact assets take precedence. These rules carry the requested ID and hair color through unchanged. Other unsupported styles, including Tied and Curly Hair, need matching artwork. No face, cosmetic or purchased wardrobe choice is substituted.', '',
  '## Workbench and activation readiness', '',
  'Select Male child or Female child at age 7 on `/avatar-preview.html`, then choose Complete Child Avatar. Switch outfit indices in Appearance. Inspect the source garment or completed Child reference, toggle the Outfit, Front collar, Back hair and Front hair layers, and select 1:1 pixels or compare the 144, 44 and 36 px sample renders.', '',
  'The workbench includes ten closed-neckline basic choices and has no missing asset for the registered combinations. The Child production stage uses procedural portraits, and the Vite production asset map and service worker precache omit Child URLs. Run `node scripts/report-child-outfit-readiness.mjs` to count actual runtime files and sample seeded appearances with isolated opt-in.', '',
  'Child production activation is deferred to final lifespan integration. The current age 2 → 3 and 11 → 12 checks run with isolated save fixtures and explicit test-only eligibility. At activation, opt in both Child IDs, check emitted PNGs and the offline cache, and verify the public web renderer across those boundaries. Unsupported hairstyles, hats, glasses, jewelry, makeup, freckles, facial hair, tattoos, piercings, and all purchased garments continue to require whole-portrait fallback. See the [Child technical validation](CHILD-TECHNICAL-VALIDATION.md) for scope and the Infant handoff.', '',
];
write(new URL('CHILD-OUTFIT-AUDIT.md', root), report.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${output.size} Child garment passes.`);
