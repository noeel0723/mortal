import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { fits } from './lib/teen-outfit-fits.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const check = process.argv.includes('--check');
const inventory = {
  'adult-male': {
    0: ['Formal · shirt, tie and blazer', 'Refit collar points and keep the tie centered.'],
    1: ['Layered button shirt', 'Fit the undershirt rim and overshirt points independently.'],
    2: ['Raglan crew-neck tee', 'Fitted as Teen basic 0. Lift the shoulder contour around the neck flare.'],
    3: ['Buttoned denim jacket', 'Raise and narrow the front collar without warping the buttons or seams.'],
    4: ['Hoodie with an open hood', 'Keep the rear hood over the shoulders and the front cord seam clear.'],
    'casual-tee': ['Sports crew-neck tee', 'Adult preview shows a low fold under the flared neck. Remeasure the rim.'],
    'ferrari-jacket': ['High stand collar jacket', 'Preserve zipper and logos. Refit the existing neckline warp.'],
    'itadori-hoodie': ['Raised hood', 'Review hood depth and hair overlap.'],
    'jester-hoodie': ['Raised two-tone hood', 'Separate hood tips from the front opening.'],
    'korean-tshirt': ['Button shirt and tie', 'Preserve stripes and tie. Remeasure the existing collar joins.'],
    'leather-jacket': ['Wide turn-down collar jacket', 'Refit the pointed collar and zipper. Adult fitting already has a local warp.'],
    'manchester-united': ['Collared jersey', 'Contain the neck inside the pointing collar while preserving emblems.'],
    'spidey-hoodie': ['Hooded shirt and tie', 'Preserve three visible depths around the neck.'],
    'spidey-shirt': ['Crew-neck graphic shirt', 'A future candidate. Remeasure the rim and protect the chest graphic.'],
    'white-hoodie': ['Layered open hoodie', 'Adult preview shows repeated dark folds at the opening. Reassess body and rim coverage.'],
    'white-sweatshirt': ['High quarter-zip sweatshirt', 'Preserve the zipper against a new front rim.'],
  },
  'adult-female': {
    0: ['Formal · shirt, tie and blazer', 'Fit the narrow neck to the pointed Adult opening and retain the lapels.'],
    1: ['Ribbon blouse', 'Fit the raised collar and preserve the ribbon and stripes.'],
    2: ['Half-zip with turned-down points', 'Refit both collar points and keep the zipper vertical.'],
    3: ['Crew-neck layered tee', 'Fitted as Teen basic 0. Lift the shoulder contour around the flare and crop the lower print at the canvas edge.'],
    4: ['Open tank top', 'Existing Adult preview shows a dark join across exposed skin. Needs Teen upper-body art and a fitted aperture.'],
    'female-bape-hoodie': ['Zip hoodie', 'Refit the two hood tips around the neck and preserve the pattern.'],
    'female-blue-dress': ['Off-shoulder dress', 'Requires a Teen upper-body extension and a garment-specific sleeve aperture.'],
    'female-formal-shirt': ['Formal shirt and tie', 'Refit folded collar on the narrower Teen neck.'],
    'female-black-halter': ['Deep halter neckline', 'Requires Teen shoulders and an aperture behind the crossed top.'],
    'female-fur-hoodie': ['Fur-lined hood and folded collar', 'Existing hood uses a traced front lip. Fit the rear fur and inner lip separately.'],
    'female-newjeans-jersey': ['V-neck jersey', 'Review neckline depth and preserve the front graphic.'],
    'female-off-shoulder': ['Open strapless neckline', 'Needs Teen upper-body art before fitting the top rim.'],
    'female-sailor-tee': ['Layered sailor shirt', 'Fit the inner crew rim and the outer sailor collar separately.'],
    'female-sports-bra': ['Scoop neckline', 'Requires Teen shoulders and an aperture aligned to the straps.'],
  },
};

function write(url, data) {
  const current = existsSync(url) ? readFileSync(url) : undefined;
  if (typeof data === 'string' ? current?.toString('utf8').replaceAll('\r\n', '\n') === data : current?.equals(data)) return;
  if (check) throw Error(`Regenerate ${url.pathname}.`);
  writeFileSync(url, data);
}

function pngSize(file) {
  const png = readFileSync(new URL(file, root));
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error(`Invalid PNG at ${file}.`);
  }
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

const alpha = (pixels, width, x, y) => pixels[(y * width + x) * 4 + 3];

function bounds(pixels, [width, height], minimum = 1) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha(pixels, width, x, y) < minimum) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < left) throw Error('Empty garment pass.');
  return [left, top, right - left + 1, bottom - top + 1];
}

function opaqueRow(pixels, width, y, accepts = (_, index) => pixels[index + 3] >= 128) {
  const xs = Array.from({ length: width }, (_, x) => x).filter((x) => accepts(x, (y * width + x) * 4));
  return xs.length ? [xs[0], xs.at(-1)] : [];
}

function fabricMask(source, [width, height], centerX, lowerEdge) {
  const mask = new Uint8Array(width * height);
  const queue = new Int32Array(mask.length);
  const initial = (lowerEdge - 1) * width + centerX;
  if (source[initial * 4 + 3] < 128) throw Error('The garment center must touch the selected torso crop.');
  mask[initial] = 1;
  queue[0] = initial;
  let end = 1;
  for (let cursor = 0; cursor < end; cursor++) {
    const i = queue[cursor];
    const x = i % width, y = Math.floor(i / width);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
        const next = ny * width + nx;
        if (mask[next] || source[next * 4 + 3] < 128) continue;
        mask[next] = 1;
        queue[end++] = next;
      }
    }
  }
  // Keep the original stepped edge and close fringe around connected fabric.
  for (let i = 0; i < end; i++) {
    const x = queue[i] % width, y = Math.floor(queue[i] / width);
    for (let row = Math.max(0, y - 2); row <= Math.min(height - 1, y + 2); row++) {
      for (let col = Math.max(0, x - 2); col <= Math.min(width - 1, x + 2); col++) {
        const next = row * width + col;
        if (source[next * 4 + 3]) mask[next] = 1;
      }
    }
  }
  return mask;
}

function interpolate(points, value) {
  const next = points.findIndex(([input]) => input >= value);
  const i = next < 0 ? points.length - 1 : Math.max(next, 1);
  const [a, start] = points[i - 1], [b, end] = points[i];
  return start + (end - start) * (value - a) / (b - a);
}

function prepare(source, sourceSize, head, target, fit) {
  const [width, height] = target.size;
  const centerX = target.anchors.neck[0];
  const inverseRows = fit.rows.map(([input, output]) => [output, input]);
  const edge = fit.rows.at(-1)[0];
  const mask = fabricMask(source, sourceSize, fit.sourceCenter, edge);
  const body = new Uint8Array(width * height * 4);
  const collar = new Uint8Array(body.length);
  for (let x = 0; x < width; x++) {
    const shift = x + .5 - centerX;
    const sx = Math.floor(fit.sourceCenter + shift / fit.scaleX);
    if (sx < 0 || sx >= sourceSize[0]) continue;
    const lift = Math.max(0, interpolate(fit.shoulderLift, Math.abs(shift)));
    for (let y = 0; y < height; y++) {
      const sy = Math.floor(interpolate(inverseRows, y + .5 + lift * Math.max(0, Math.min(1, (1045 - y - .5) / 79))));
      if (sy < 0 || sy >= edge) continue;
      const pixel = sy * sourceSize[0] + sx;
      if (!mask[pixel]) continue;
      const i = (y * width + x) * 4;
      // Only pixels with actual head artwork underneath paint over the neck.
      (head[i + 3] ? collar : body).set(source.subarray(pixel * 4, pixel * 4 + 4), i);
    }
  }
  return { outfit: body, collar };
}

function crop(pixels, canvasWidth, [left, top, width, height]) {
  const cropped = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((y + top) * canvasWidth + left) * 4;
    cropped.set(pixels.subarray(start, start + width * 4), y * width * 4);
  }
  return encodeRgba(width, height, cropped, true);
}

function neckOpening(center, width, rim, cloth) {
  // Preserve the head and the connected skin opening. The flared lower neck
  // is cropped only where a raised rim separates it from that opening.
  const edges = [[0, 0], [width, 0]];
  const left = [], right = [];
  let previous = [0, width];
  for (let y = 885; y < rim; y++) {
    let x1 = center;
    let x2 = center;
    while (x1 > 0 && cloth(x1, y) < 128) x1--;
    while (x2 < width - 1 && cloth(x2, y) < 128) x2++;
    if (x2 === width - 1) x2 = width;
    if (x1 !== previous[0]) left.push([previous[0], y], [x1, y]);
    if (x2 !== previous[1]) right.push([previous[1], y], [x2, y]);
    previous = [x1, x2];
  }
  return [...edges, ...right, [previous[1], rim], [previous[0], rim], ...left.reverse()];
}

const measuredRows = [880, 901, 912, 923, 944, 964, 981, 997];
const fmt = (values) => values.join(', ');
const audit = [
  '# Shared adult garment audit and Teen fitting',
  '',
  'Regenerate with `node scripts/align-teen-outfits.mjs`. Add `--check` to verify metadata, the audit, and the prepared garment PNGs.',
  'There are 30 Adult source garments. Source canvases and core alpha bounds are measured from the decoded originals. Adult runtime frames use the current manifest placement (x, y, width, height).',
  'Open garments with an Adult upper-body extension need a Teen equivalent and an aperture. Sources used for the fitted basic wardrobe are identified alongside other closed-neckline fitting candidates.',
  '',
  '## Adult source inventory and reuse classification',
  '',
  '| Template · Appearance ID | Source PNG in layers/outfits · canvas · α≥128 bounds | Layers and adult frames | Type | Teen fitting review |',
  '| --- | --- | --- | --- | --- |',
];
const sources = new Set();
for (const [adultId, descriptions] of Object.entries(inventory)) {
  const adult = avatarManifest.templates[adultId];
  const garments = avatarManifest.catalog[adultId].outfit;
  for (const [id, group] of Object.entries(garments)) {
    const description = descriptions[id];
    if (!description) throw Error(`Classify ${adultId}/${id} first.`);
    const outfit = avatarManifest.layers[group.outfit];
    const file = outfit.sourceFile;
    const size = pngSize(file);
    const pixels = readRgba(new URL(file, root), size);
    sources.add(file);
    const bb = bounds(pixels, size, 128);
    const frame = Object.entries(group).map(([slot, layerId]) => {
      const layer = avatarManifest.layers[layerId];
      const [x, y] = adult.anchors[layer.anchor];
      return `${slot} [${fmt([x - layer.pivot[0], y - layer.pivot[1], ...layer.size])}]`;
    }).join(' / ');
    const used = fits.find((fit) => fit.adult === adultId && fit.choice === id);
    const review = used ? `Fitted for ${used.template} basic ${used.index}. ${description[1]}` : description[1];
    audit.push(`| ${adultId} · ${/^\d+$/.test(id) ? 'basic ' + id : 'wardrobe ' + id} | \`${file.split('/').at(-1)}\` · ${size.join('×')} · ${fmt(bb)} | ${frame}${outfit.upperBody ? ' / Adult upper body + skin aperture' : ''} | ${description[0]} | ${review} |`);
  }
}
const unclassified = readdirSync(new URL('layers/outfits/', root)).filter((file) => file.endsWith('.png') && !sources.has(`layers/outfits/${file}`));
if (unclassified.length) throw Error(`Unclassified wardrobe files: ${unclassified.join(', ')}.`);

audit.push('', '## Teen prototypes', '',
  'Basic indices 0–4 use explicit age-specific visual representations. Sources from the Adult wardrobe supply artwork only. The Teen basic slots grant no wardrobe ownership.',
  'The transform samples the raw PNG once with nearest-neighbor. Horizontal scaling fits the shoulders. Vertical reference rows fit the rim and torso. Symmetric lift affects the area beside the neck only and reaches zero at y1045.',
  'Body and collar are complementary. Basic 1–4 use a garment-specific aperture traced from the central neck opening. Above the neckline the head retains its original geometry. The head pixels outside the connected opening and below the closed rim are cropped only for that garment. Basic 0 retains its original raster and composition.',
  '');
const generated = {};
for (const { template: templateId, index, ...layout } of fits) {
  const fit = { ...layout, sourceCenter: 627 };
  const target = avatarManifest.templates[templateId];
  const [width, height] = target.size;
  const sex = templateId.slice(5);
  const adultGroup = avatarManifest.catalog[fit.adult].outfit[fit.choice];
  const adultAsset = avatarManifest.layers[adultGroup.outfit];
  if (adultAsset.upperBody) throw Error('Prototype requires an Adult upper-body extension.');
  const sourceFile = adultAsset.sourceFile;
  const size = pngSize(sourceFile);
  const pixels = readRgba(new URL(sourceFile, root), size);
  const head = readRgba(new URL(avatarManifest.layers[target.base].file, root), target.size);
  const referencePath = target.reference.file;
  const reference = readRgba(new URL(referencePath, root), target.reference.size);
  const passed = prepare(pixels, size, head, target, fit);
  const layers = Object.entries(passed).map(([slot, raster]) => {
    const frame = bounds(raster, target.size);
    const id = `${slot}_teen_${sex}_basic_${index}`;
    write(new URL(`layers/aligned/${id}.png`, root), crop(raster, width, frame));
    return { id, slot, frame };
  });
  const tissue = (x, y) => alpha(head, width, x, y);
  const cloth = (x, y) => alpha(passed.outfit, width, x, y) + alpha(passed.collar, width, x, y);
  // Test continuity through the whole opening. The neck and fabric overlap
  // above the join instead of relying on abutting antialiased pixels.
  let shared = 0;
  for (let x = target.anchors.neck[0] - 86; x <= target.anchors.neck[0] + 86; x++) {
    const join = Array.from({ length: 150 }, (_, n) => n + 885).find((y) => cloth(x, y) >= 128);
    if (join === undefined || tissue(x, join) < 128) throw Error(`Neck aperture has a gap at ${templateId}/${x}.`);
    shared++;
  }
  const center = target.anchors.neck[0];
  const necklineY = Array.from({ length: 160 }, (_, i) => i + 885).find((y) => cloth(center, y) >= 128);
  const refRimY = Array.from({ length: 160 }, (_, i) => i + 885).find((y) => {
    const index = (y * width + center) * 4;
    return reference[index + 3] >= 128 && reference[index] < 130;
  });
  if (!necklineY || necklineY >= 997 || !cloth(center, height - 1)) throw Error('Prototype collar or bottom is disconnected.');
  const neckAperture = index === 0 ? undefined : neckOpening(center, width, necklineY, cloth);
  const shoulders = [1010, 1050, 1100, 1160, 1253].map((y) => `y${y}: ${fmt(opaqueRow(head, width, y, (x) => cloth(x, y) >= 128))}`);
  const sourceShoulders = [fit.rows[1][0], fit.rows.at(-1)[0] - 1].map((y) => `y${y}: ${fmt(opaqueRow(pixels, size[0], y))}`);
  audit.push(
    `### ${target.label} · basic ${index} · ${fit.label}`, '',
    `- Adult source: \`${sourceFile}\` (${/^\d+$/.test(fit.choice) ? "Adult basic " : "Adult wardrobe "}${fit.choice}). Torso width probe (first/last fabric x): ${sourceShoulders.join(' / ')}.`,
    `- Teen clean head neck probes (first/last x at α≥128): ${measuredRows.map((y) => `y${y}: ${fmt(opaqueRow(head, width, y))}`).join(' / ')}.`,
    `- Chin (${fmt(target.anchors.chin)}), neck anchor (${fmt(target.anchors.neck)}), provisional collar guides (${fmt(target.anchors.leftCollar)}) and (${fmt(target.anchors.rightCollar)}). The fitted front opening begins at center y${necklineY}; the reference starts around y${refRimY}. The reference includes shoulder and neck artwork below the clean head.`,
    `- X scale ${fit.scaleX} about source x${fit.sourceCenter} to target x${center}. Source → target rows: ${fit.rows.map(([a, b]) => `${a} → ${b}`).join(', ')}. Lift (distance from center, px): ${fit.shoulderLift.map((pair) => `[${fmt(pair)}]`).join(', ')}.`,
    `- Fitted shoulders (first/last x of solid fabric): ${shoulders.join(' / ')}. The opening overlaps solid neck in each of ${shared} center columns and the torso reaches the bottom edge.`,
    `- ${neckAperture ? `Local head aperture has ${neckAperture.length} vertices. Its lower edge follows the center rim y${necklineY}.` : 'Original basic 0 composition and neck coverage retained.'}`,
    'See the visual compatibility report for reviewed hairstyle pairings.', '',
    '| Runtime ID | Slot | Frame | Neck pivot |',
    '| --- | --- | --- | --- |',
    ...layers.map(({ id, slot, frame }) => `| \`${id}\` | ${slot} | ${fmt(frame)} | ${fmt(target.anchors.neck.map((value, axis) => value - frame[axis]))} |`), '',
  );
  generated[templateId] ??= {};
  generated[templateId][index] = { label: fit.label, sourceFile, scaleX: fit.scaleX, sourceCenter: fit.sourceCenter,
    rows: fit.rows, shoulderLift: fit.shoulderLift, necklineY, ...(neckAperture && { neckAperture }), layers };
}
audit.push('Open-neckline designs need dedicated upper-body art and individually verified apertures.', '');
const entry = Object.entries(generated).map(([id, wardrobe]) =>
  `  '${id}': {\n${Object.entries(wardrobe).map(([index, data]) => `    ${index}: ${JSON.stringify(data)},`).join('\n')}\n  },`).join('\n');
write(new URL('../src/portraits/teenOutfitFrames.ts', import.meta.url),
  `// Generated by scripts/align-teen-outfits.mjs.\nexport const teenOutfitFrames = {\n${entry}\n} as const;\n`);
write(new URL('TEEN-OUTFIT-AUDIT.md', root), audit.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${fits.length * 2} Teen garment passes and audited ${sources.size} Adult outfits.`);
