import { readdirSync } from 'node:fs';
import { childFacialFrames } from '../src/portraits/childFacialFrames.ts';
import { teenFacialAnchors, teenFacialFrames } from '../src/portraits/teenFacialFrames.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { bounds, fitLayer, inspect, rowBounds, saveFitted, shadeAt } from './lib/facial-fitting.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const size = 1254;
const check = process.argv.includes('--check');
const sexes = ['male', 'female'];
const anchors = {
  male: {
    origin: [0, 0], crown: [627, 393], leftBrow: [520, 668], rightBrow: [734, 668],
    leftEye: [533, 755], rightEye: [724, 755], bridge: [629, 749], nose: [628, 835], mouth: [628, 883],
    leftLobe: [422, 877], rightLobe: [831, 877], chin: [627, 972], neck: [627, 1024],
    leftCollar: [544, 989], rightCollar: [710, 989],
  },
  female: {
    origin: [0, 0], crown: [627, 338], leftBrow: [520, 668], rightBrow: [732, 668],
    leftEye: [534, 752], rightEye: [719, 752], bridge: [627, 746], nose: [628, 831], mouth: [627, 882],
    leftLobe: [424, 864], rightLobe: [829, 864], chin: [627, 955], neck: [627, 1012],
    leftCollar: [542, 987], rightCollar: [713, 987],
  },
};
// Relative to the measured Child fit. The product is applied to the cleaned
// Teen source to avoid rasterizing the Child transform as an intermediate.
const scales = {
  male: {
    eyes: { Round: [.98, 1.07], Soft: [.95, 1.03] },
    eyebrows: { Straight: [.90, .68], Arched: [.90, .88] },
    nose: { Button: [.97, .80], Straight: [.90, .85], Wide: [.89, .84], Upturned: [.91, .90] },
    mouth: { Natural: [.87, 1.04], Smile: [.86, .75], Full: [.88, .76], Small: [.96, .88] },
  },
  female: {
    eyes: { Round: [1, 1.06], Soft: [.97, 1.13] },
    eyebrows: { Straight: [.90, .75], Arched: [.90, .88] },
    nose: { Button: [.99, .88], Straight: [.94, .82], Wide: [.86, .85], Upturned: [.89, .90] },
    mouth: { Natural: [.96, .92], Smile: [.90, .77], Full: [.88, .76], Small: [.95, .88] },
  },
};
const measurements = {
  male: { eyeBoxes: [[447,714,580,811], [676,714,803,811]], nose: [612,820,644,837], mouth: [600,876,654,889], chinRef: 974 },
  female: { eyeBoxes: [[447,709,581,810], [670,709,805,810]], nose: [612,816,642,834], mouth: [594,875,658,886], chinRef: 966 },
};
const referenceFeatures = {
  male: {
    eyes: [[444,710,584,812], [672,710,807,812]], iris: [[492,722,571,802], [683,722,763,802]],
    eyebrows: [[444,654,569,695], [684,654,807,695]],
  },
  female: {
    eyes: [[444,705,584,810], [666,705,809,810]], iris: [[493,718,570,800], [681,718,759,800]],
    eyebrows: [[454,654,570,691], [681,654,790,686]],
  },
};
const save = (file, data) => saveFitted(file, data, check);

function cleanHead(source) {
  let hidden = 0, detached = 0, spill = 0, retainedSoft = 0;
  const pixels = new Uint8Array(source);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const [r, g, b, alpha] = source.subarray(i, i + 4);
    if (!alpha) {
      if (r || g || b) hidden++;
      pixels.fill(0, i, i + 3);
      continue;
    }
    if (alpha < 32) {
      const red = r > 190 && r > g * 3 && g < 67 && b < 85;
      const cyan = g > r + 24 && b > r + 24;
      let nearCore = false;
      for (let dy = Math.max(-2, -y); dy <= Math.min(2, size - 1 - y) && !nearCore; dy++) {
        for (let dx = Math.max(-2, -x); dx <= Math.min(2, size - 1 - x); dx++) {
          if (source[((y + dy) * size + x + dx) * 4 + 3] >= 32) nearCore = true;
        }
      }
      if (red || cyan || !nearCore) {
        if (red || cyan) spill++;
        else detached++;
        pixels.fill(0, i, i + 4);
        continue;
      }
    }
    if (alpha < 255) retainedSoft++;
  }
  return { pixels, hidden, detached, spill, retainedSoft };
}

function medianSkin(pixels, [x, y]) {
  const samples = [[], [], []];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    shadeAt(pixels, [x + dx, y + dy]).forEach((channel, i) => samples[i].push(channel));
  }
  return samples.map((values) => values.sort((a, b) => a - b)[24]);
}

function adjustPigment(slot, original, skin) {
  if (slot === 'eyebrows') return (pixels, offset) => {
    // The Infant references use a fine, warm brow with less contrast.
    skin.forEach((channel, i) => { pixels[offset + i] = Math.round(pixels[offset + i] * .67 + channel * .33); });
  };
  if (slot === 'nose' || slot === 'mouth') return (pixels, offset) => {
    skin.forEach((channel, i) => {
      pixels[offset + i] = Math.max(0, Math.min(255, pixels[offset + i] + channel - original[i]));
    });
  };
  return undefined;
}

function shoulderSpan(pixels, y) {
  const [left, , right] = bounds(pixels, size, size, 128, (x, row) => {
    if (row !== y) return false;
    const [r, g, b] = shadeAt(pixels, [x, y]);
    return r < 115 && Math.abs(r - g) < 24 && Math.abs(r - b) < 32;
  });
  return right >= left ? `x${left}–${right} (${right - left + 1} px)` : '—';
}

function isolateReferencePart(reference, [left, top, right, bottom], eye) {
  const width = right - left + 1, height = bottom - top + 1;
  const mask = new Uint8Array(width * height);
  const sourceAt = (point) => ((top + Math.floor(point / width)) * size + left + point % width) * 4;
  for (let i = 0; i < mask.length; i++) {
    const [r, g, b, a] = reference.subarray(sourceAt(i), sourceAt(i) + 4);
    if (a < 128) continue;
    // Deep red brow shading can have equal green and blue channels.
    const paint = eye ? r < 130 || (Math.abs(r - g) < 24 && Math.abs(g - b) < 24) ||
      (r - g >= 15 && g - b >= 24 && b < 132 && r - g < 110) :
      r < 230 && g < 165 && b < 150 && r - g >= 39;
    if (paint) mask[i] = 1;
  }
  const connected = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const part = [i];
    mask[i] = 0;
    for (const point of part) {
      const x = point % width, y = Math.floor(point / width);
      for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) {
        for (let col = Math.max(0, x - 1); col <= Math.min(width - 1, x + 1); col++) {
          const next = row * width + col;
          if (!mask[next]) continue;
          mask[next] = 0;
          part.push(next);
        }
      }
    }
    connected.push(part);
  }
  const largest = connected.sort((a, b) => b.length - a.length)[0] ?? [];
  if (largest.length < 100) throw Error('Reference feature extraction did not isolate the feature.');
  // Fine, separated brow tails retain visible strokes without isolated speckle.
  return (eye ? largest : connected.filter((part) => part.length >= 16).flat()).map(sourceAt);
}

function recoverDefault(sex, childId, { slot, choice, anchor }, reference, base) {
  const eye = slot === 'eyes';
  const regions = referenceFeatures[sex][slot];
  const portrait = new Uint8Array(reference.length);
  for (const region of regions) for (const offset of isolateReferencePart(reference, region, eye)) {
    if (base[offset + 3] < 128) throw Error('Reference feature extends past the Infant base.');
    portrait.set(reference.subarray(offset, offset + 4), offset);
  }
  const [left, top, right, bottom] = bounds(portrait, size, size, 1);
  const width = right - left + 1, height = bottom - top + 1;
  const raster = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const offset = ((top + y) * size + left) * 4;
    raster.set(portrait.subarray(offset, offset + width * 4), y * width * 4);
  }
  return { raster, metadata: { source: `references/${sex}_infant_reference.png`, childFit: childId,
    slot, choice, anchor, frame: [left, top, width, height], referenceRegions: regions,
    ...(eye && { iris: referenceFeatures[sex].iris.map(([x, y, r, b]) => [x - left, y - top, r - left, b - top]) }),
  } };
}

const frames = {}, inventory = [], anatomy = [], geometry = [], decisions = [];
for (const sex of sexes) {
  const baseId = sex + '_infant_base';
  const basePath = 'references/' + baseId + '.png';
  const base = inspect(root, basePath);
  const reference = inspect(root, 'references/' + sex + '_infant_reference.png');
  inventory.push(base.row, reference.row);
  const clean = cleanHead(base.pixels);
  const skin = medianSkin(base.pixels, [627, 830]);
  const teenHead = readRgba(new URL(`layers/aligned/${sex}_teen_base.png`, root), size);
  const sourceSkin = medianSkin(teenHead, [626, 691]);
  const fmt = (values) => values.join(', ');
  anatomy.push(`- ${sex} removed ${clean.hidden} hidden-RGB pixels, ${clean.detached} detached low-alpha pixels and ${clean.spill} saturated fringe pixels. It retained ${clean.retainedSoft} semitransparent pixels. The α≥32 footprint and all surviving pixel values stayed fixed. Median center skin RGB is (${fmt(skin)}), compared with Teen (${fmt(sourceSkin)}).`);
  const { eyeBoxes, nose, mouth, chinRef } = measurements[sex];
  const { crown, leftEye, rightEye, leftBrow, rightBrow, chin } = anchors[sex];
  const eyeSizes = eyeBoxes.map(([x, y, r, b]) => `${r - x + 1} × ${b - y + 1}`).join(' / ');
  const clearances = [eyeBoxes[0][1] - leftBrow[1], eyeBoxes[1][1] - rightBrow[1]];
  anatomy.push(`- ${sex} reference eye apertures measure ${eyeSizes} px including the lower edge. Pupil spacing is ${rightEye[0] - leftEye[0]} px, with ${clearances.join(' / ')} px from brow guides to upper eye edge. Nose bounds (${nose}) and mouth bounds (${mouth}) reflect the visible pigment. The clean chin transition starts near y${chin[1]}, compared with y${chinRef} in the completed reference.`);
  const warmSpan = (pixels, y) => {
    const [left, right] = rowBounds(pixels, y, true);
    return right >= left ? `${left}–${right}` : '—';
  };
  for (const y of [...new Set([crown[1], crown[1] + 65, 540, 650, 700, 770, 810, 850, 875, 900, 930, 945, 955, 975, 995, 1015])]) {
    const alpha = rowBounds(base.pixels, y);
    geometry.push(`| ${sex} | ${y} | ${alpha.join('–')} (${alpha[1] - alpha[0] + 1} px) | ${warmSpan(base.pixels, y)} | ${warmSpan(reference.pixels, y)} |`);
  }
  anatomy.push(`- ${sex} reference garment appears at the center near y1032. Shoulder probes at y1040, 1075, 1100 and 1150 measure ${[1040, 1075, 1100, 1150].map((y) => shoulderSpan(reference.pixels, y)).join(' / ')}.`);
  save(new URL(`layers/aligned/${baseId}.png`, root), encodeRgba(size, size, clean.pixels, true));
  frames[sex] = { [baseId]: { source: basePath, slot: 'head', anchor: 'origin', frame: [0, 0, size, size] } };
  for (const [childId, child] of Object.entries(childFacialFrames[sex])) {
    if (child.slot === 'head') continue;
    const { slot, choice } = child;
    const id = childId.replace('_child_', '_infant_');
    const relative = scales[sex][slot][choice];
    const oldId = child.fittedFrom.split('/').at(-1).replace(/\.png$/, '');
    const dependency = teenFacialFrames[sex][oldId];
    if (dependency?.source !== child.source) throw Error('The Child source dependency changed for ' + childId);
    if ((slot === 'eyes' && choice === 'Almond') || (slot === 'eyebrows' && choice === 'Classic')) {
      const { raster, metadata } = recoverDefault(sex, childId, child, reference.pixels, clean.pixels);
      frames[sex][id] = metadata;
      save(new URL(`layers/aligned/${id}.png`, root), encodeRgba(metadata.frame[2], metadata.frame[3], raster, true));
      decisions.push(`| ${sex} | ${slot} · ${choice} | Recovered from Infant reference | \`${metadata.source}\` | \`${id}\` · [${metadata.frame}] · sampled at original coordinates |`);
      continue;
    }
    if (!relative) {
      if (slot !== 'eyes' || choice !== 'Sharp') throw Error('Unreviewed Infant candidate ' + childId);
      decisions.push(`| ${sex} | ${slot} · ${choice} | Incompatible · heavy, flat upper lid, angular corners | \`${childId}\` | — |`);
      continue;
    }
    const scale = relative.map((factor, axis) => Number((factor * child.scale[axis]).toFixed(5)));
    const { raster, metadata } = fitLayer({ root, oldId, data: dependency, scale, sourceAnchors: teenFacialAnchors[sex],
      targetAnchors: anchors[sex], stage: 'Infant', base: clean.pixels, adjust: adjustPigment(slot, sourceSkin, skin) });
    frames[sex][id] = { ...metadata, childFit: childId, relative };
    save(new URL(`layers/aligned/${id}.png`, root), encodeRgba(metadata.frame[2], metadata.frame[3], raster, true));
    decisions.push(`| ${sex} | ${slot} · ${choice} | Fitted | \`${metadata.source}\` via \`${metadata.fittedFrom}\` | \`${id}\` · [${metadata.frame}] · scale [${scale}] · ${metadata.attachment.map(({ source, target }) => `(${source}) → (${target})`).join(' / ')} |`);
  }
}

const entries = (data) => Object.entries(data).map(([sex, values]) =>
  `  ${sex}: {\n${Object.entries(values).map(([id, value]) => `    ${id}: ${JSON.stringify(value)},`).join('\n')}\n  },`).join('\n');
const prepared = new Set(Object.values(frames).flatMap((sex) => Object.keys(sex).map((id) => id + '.png')));
const obsolete = readdirSync(new URL('layers/aligned/', root))
  .filter((file) => /^(?:male|female|eyes|eyebrows|nose|mouth)_infant_/.test(file) && !prepared.has(file));
if (obsolete.length) throw Error('Review obsolete Infant runtime files ' + obsolete.join(', '));
save(new URL('../src/portraits/infantFacialFrames.ts', import.meta.url), '// Generated by scripts/align-infant-facial-features.mjs.\n\n' +
  'export const infantFacialAnchors = {\n' + entries(anchors) + '\n} as const;\n\n' +
  'export const infantFacialFrames = {\n' + entries(frames) + '\n} as const;\n');

const provisional = new Set(['leftBrow', 'rightBrow', 'bridge', 'leftCollar', 'rightCollar']);
const report = [
  '# Infant facial source and fitting audit', '',
  'Run `node scripts/align-infant-facial-features.mjs` and add `--check` to verify the generated files. Coordinates use viewer-left/right and a 1254 × 1254 upper-left origin.', '',
  '## Source audit', '',
  'Decoded four 1254 × 1254 non-interlaced, 8-bit RGBA sources. The Female reference filename was corrected with its bytes intact. Bounds are inclusive and component counts use eight neighbors. Edge colors sample opaque pixels next to the alpha threshold. Neighbor equality records the fraction of identical horizontal solid color pairs.', '',
  '| Original | Bounds at α≥1 / 32 / 128 / 245 | Opaque / semitransparent / hidden RGB / cyan pixels | Components at α≥1 / 128 (largest areas) | Dominant solid colors | Core outline RGB | Equal neighboring RGB | SHA-256 prefix |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...inventory.map((row) => '| ' + row.join(' | ') + ' |'), '',
  '## Geometry and cleanup', '',
  'The prepared bases retain their shared x≈627 center and original low vertical framing. The upper skull and temples are reconstructed under the hair. Only exposed areas can be compared directly. At y770 the Male warm base span extends 12 px left and 22 px right past the exposed reference span, which includes hair occlusion. The Female clean crown sits 55 px above the Male crown, and her chin shadow begins around 11 px above the Female reference. The lower Female cheeks align closely around y850 and y900. The exposed neck has the original short Infant silhouette.', '',
  'Cleanup applies to the two clean runtime bases. Fully transparent RGB is zeroed. Pixels below alpha 32 are retained within two pixels of the alpha-32 contour, except confirmed strong red/cyan spill. The original sources and completed comparison references retain their bytes.', '',
  ...anatomy, '',
  '| Template | y | Solid base span | Warm base span | Warm reference span |',
  '| --- | ---: | --- | --- | --- |', ...geometry, '',
  '## Anatomical anchors', '',
  '| Anchor | Male | Female | Basis |',
  '| --- | --- | --- | --- |',
  ...Object.entries(anchors.male).map(([key, point]) => `| ${key} | (${point}) | (${anchors.female[key]}) | ${provisional.has(key) ?
    'Provisional visual guide' : ['leftEye', 'rightEye', 'nose', 'mouth'].includes(key) ? 'Measured reference feature' :
      key === 'crown' ? 'Measured clean scalp, under the reference hair' : 'Measured base or canvas landmark'} |`), '',
  '## Reuse decisions and runtime layers', '',
  'Child metadata supplies the original dependency and scale. The Child and Infant fitting factors are composed and sampled against the cleaned Teen raster in one nearest-neighbor pass. Corresponding Teen iris coordinates undergo the same eye transforms. Nose and mouth shading follows the measured median base color difference. The brow pigment is softened toward the Infant skin prior to applying the common hair ramp.', '',
  'The first Child-derived Almond eyes and Classic brows had flatter lids and heavier brows than the approved Infant references. Both default pairs now use bounded pigment recovered at the original reference coordinates. This keeps the Infant outline and shading at native scale. Eye extraction retains the main connected shape. Brow extraction keeps the connected head and separate fine tails while dropping small speckles. The recovered eye masks target the measured iris windows.', '',
  '| Template | Component · choice | Decision | Source | Infant runtime ID, frame, scale X/Y and attachments |',
  '| --- | --- | --- | --- | --- |', ...decisions, '',
  `The aligned inventory contains ${prepared.size} PNGs including two heads. The palette pipeline adds ${prepared.size * 5} variants. Both templates have 14 selectable features and 144 resolved shape combinations each (3 eyes × 3 brows × 4 noses × 4 mouths). The six backgrounds follow the existing Appearance values.`, '',
  '## Workbench and production eligibility', '',
  'Open `/avatar-preview.html`, select **Male infant** or **Female infant**, and choose **Facial Calibration** at representative age 1. The default uses Almond in Amber, Classic in Copper, Button, Natural, and the original skin (index 0, labeled Skin tone 1). **Clean Base Head**, the reference overlay, **Compare with Child fitting**, guides, bounds, and independent layer visibility are available. Use **1:1 pixels** to inspect the 1254 px canvas and **Portrait sizes** for 144, 44, and 36 px. Switching to Sharp Eyes reports an unresolved mapping.', '',
  'The base, facial layers and palettes are development workbench assets. The production manifest and offline precache use the Adult and Teen allowlist. Ages 0–2 still resolve to complete procedural portraits in gameplay.', '',
  '## Visual limitations and next fitting phase', '',
  'Round and Soft are easier to distinguish at full size. The nose and lip shape differences are subtle in the compact previews, especially on the darkest skin tone. The source forehead heights and lower framing remain visible, particularly when the heads are shown without hair. Both Sharp options need dedicated Infant aperture and lash artwork with a gentler slope while retaining a recognizable Sharp silhouette.', '',
  'Fit short Infant hair first, with separate Male and Female scalp, temple and ear registration. Check the Male ear step and the taller Female crown against the completed references before attempting longer front/rear styles. Fit an Infant closed-neckline garment per template around y1032 using the measured short neck and shoulder spans. Recheck hair and collar overlap in the same composition at all four portrait sizes.', '',
];
save(new URL('INFANT-FACIAL-AUDIT.md', root), report.join('\n'));
console.log(`${check ? 'Verified' : 'Prepared'} ${prepared.size} Infant facial layers and audited 4 original PNGs.`);
