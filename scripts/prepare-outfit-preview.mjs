import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { femaleNeckJoin, femaleUpperBodyFrame } from '../src/portraits/femaleUpperBodyFrame.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';
import { alpha, bounds, crop, neckOpening, prepare } from './lib/garment-fitting.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const avatarsRoot = join(repoRoot, 'assets/avatars');
const previewOutDir = join(avatarsRoot, 'layers/preview-outfits');
const normalizedOutDir = join(previewOutDir, 'normalized');
const canvas = 1254;

mkdirSync(previewOutDir, { recursive: true });
mkdirSync(normalizedOutDir, { recursive: true });

function walkPngs(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkPngs(full));
    else if (entry.name.toLowerCase().endsWith('.png')) out.push(full);
  }
  return out.sort();
}

function pngDimensions(buf) {
  if (buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || buf.toString('ascii', 12, 16) !== 'IHDR') {
    throw Error('Invalid PNG header.');
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
    interlace: buf[28],
  };
}

function downsampleNearest(src, srcW, srcH, dstW, dstH) {
  const dst = new Uint8Array(dstW * dstH * 4);
  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y + 0.5) * srcH / dstH));
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x + 0.5) * srcW / dstW));
      const si = (sy * srcW + sx) * 4;
      const di = (y * dstW + x) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = src[si + 3];
    }
  }
  return dst;
}

function writeBinaryIfChanged(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  const existing = existsSync(filePath) ? readFileSync(filePath) : undefined;
  if (existing && existing.equals(data)) return false;
  writeFileSync(filePath, data);
  return true;
}

function humanizeFilename(file) {
  const stem = file.replace(/\.png$/i, '')
    .replace(/^outfit_(?:male|female)_/i, '')
    .replace(/^(?:basic|wardrobe)_/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return stem.split(/\s+/).map((word) => {
    const lower = word.toLowerCase();
    if (lower === 'ysl') return 'YSL';
    if (lower === 'newjeans') return 'NewJeans';
    if (lower === 'tshirt') return 'T-Shirt';
    if (lower === 'halfzip') return 'Half-Zip';
    if (lower === 'tanktop') return 'Tank Top';
    if (lower === 'spidergwen') return 'Spider-Gwen';
    if (lower === 'spiderman') return 'Spider-Man';
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(' ');
}

function slugify(value) {
  return value.toLowerCase().replace(/\.png$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Connected component mask rooted near bottom-center solid fabric so stray dust above garment is stripped.
function cleanGarmentMask(pixels, width, height) {
  const mask = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const center = Math.floor(width / 2);
  let seed = -1;
  // Find a solid seed near the lower torso (prefer center, fallback scan bottom-up).
  for (let y = height - 2; y >= Math.floor(height * 0.5) && seed === -1; y--) {
    for (let dx = 0; dx < width / 2; dx++) {
      for (const x of dx === 0 ? [center] : [center - dx, center + dx]) {
        if (x >= 0 && x < width && pixels[(y * width + x) * 4 + 3] >= 128) {
          seed = y * width + x;
          break;
        }
      }
      if (seed !== -1) break;
    }
  }
  if (seed === -1) return mask;
  mask[seed] = 1;
  queue[0] = seed;
  let end = 1;
  for (let cur = 0; cur < end; cur++) {
    const i = queue[cur];
    const x = i % width, y = Math.floor(i / width);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
        const next = ny * width + nx;
        if (mask[next] || pixels[next * 4 + 3] < 128) continue;
        mask[next] = 1;
        queue[end++] = next;
      }
    }
  }
  // Keep close stepped-edge anti-aliased fringe (2px radius around connected solid fabric).
  for (let i = 0; i < end; i++) {
    const x = queue[i] % width, y = Math.floor(queue[i] / width);
    for (let ny = Math.max(0, y - 2); ny <= Math.min(height - 1, y + 2); ny++) {
      for (let nx = Math.max(0, x - 2); nx <= Math.min(width - 1, x + 2); nx++) {
        const next = ny * width + nx;
        if (pixels[next * 4 + 3] >= 24) mask[next] = 1;
      }
    }
  }
  return mask;
}

function analyzeGarment(pixels, width, height) {
  const mask = cleanGarmentMask(pixels, width, height);
  let minX = width, maxX = -1, minY = height, maxY = -1;
  let opaque = 0, skinLike = 0, highStray = 0, whiteHalo = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const a = pixels[idx + 3];
      if (!mask[y * width + x]) {
        if (a > 0 && y < Math.floor(height * 0.55)) highStray++;
        continue;
      }
      const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2];
      if (a >= 128) {
        opaque++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (r >= 215 && r <= 255 && g >= 165 && g <= 220 && b >= 130 && b <= 190 && (r - g) >= 22 && (r - g) <= 68 && (g - b) >= 15 && (g - b) <= 50) {
          skinLike++;
        }
      } else if (a >= 24 && r > 235 && g > 235 && b > 235) {
        whiteHalo++;
      }
    }
  }
  const center = Math.floor(width / 2);
  let centerRimY = -1;
  for (let y = minY; y <= maxY; y++) {
    if (mask[y * width + center] && pixels[(y * width + center) * 4 + 3] >= 128) {
      centerRimY = y;
      break;
    }
  }
  return {
    mask,
    solidBbox: maxX >= 0 ? [minX, minY, maxX - minX + 1, maxY - minY + 1] : [0, 0, 0, 0],
    centerRimY,
    opaque,
    skinLikeRatio: opaque ? +(skinLike / opaque).toFixed(4) : 0,
    highStray,
    whiteHalo,
  };
}

// Load clean base heads once for all 8 anatomy fit groups.
const fitGroups = ['adult-male', 'adult-female', 'teen-male', 'teen-female', 'child-male', 'child-female', 'infant-male', 'infant-female'];
const heads = Object.fromEntries(fitGroups.map((id) => {
  const tpl = avatarManifest.templates[id];
  const headLayer = avatarManifest.layers[tpl.base];
  return [id, { template: tpl, pixels: readRgba(new URL(`file:///${join(avatarsRoot, headLayer.file).replaceAll('\\', '/')}`), tpl.size) }];
}));

// Load aligned adult female upper body skin onto full 1254x1254 canvas for accurate exposure detection.
const upperBodyCropped = readRgba(
  new URL(`file:///${join(avatarsRoot, 'layers/aligned/body_female_adult_upper.png').replaceAll('\\', '/')}`),
  [femaleUpperBodyFrame[2], femaleUpperBodyFrame[3]],
);
const femaleUpperFull = new Uint8Array(canvas * canvas * 4);
for (let y = 0; y < femaleUpperBodyFrame[3]; y++) {
  const srcRow = y * femaleUpperBodyFrame[2] * 4;
  const dstRow = ((y + femaleUpperBodyFrame[1]) * canvas + femaleUpperBodyFrame[0]) * 4;
  femaleUpperFull.set(upperBodyCropped.subarray(srcRow, srcRow + femaleUpperBodyFrame[2] * 4), dstRow);
}

// Index existing Adult gameplay outfit layers by source content hash so Adult/Mature/Elder duplicates reuse proven fits verbatim.
const existingByHash = new Map();
for (const templateId of ['adult-male', 'adult-female']) {
  const tpl = avatarManifest.templates[templateId];
  const cat = avatarManifest.catalog[templateId];
  const registerExisting = (group) => {
    const outfitAsset = avatarManifest.layers[group.outfit];
    if (!outfitAsset?.sourceFile) return;
    const full = join(avatarsRoot, outfitAsset.sourceFile);
    if (!existsSync(full)) return;
    const hash = createHash('sha256').update(readFileSync(full)).digest('hex').slice(0, 16);
    const collarAsset = group.collar ? avatarManifest.layers[group.collar] : undefined;
    existingByHash.set(`${templateId}|${hash}`, { outfitAsset, collarAsset });
  };
  for (const group of Object.values(cat.outfit ?? {})) registerExisting(group);
  for (const group of Object.values(tpl.contextualOutfits ?? {})) registerExisting(group);
}

// Compute safe outfit-specific exposedSkin polygon for adult-female garments that actually expose shoulders or chest skin.
function computeFemaleExposedSkin(clothAlphaFn, isOpenFolder) {
  const femaleHead = heads['adult-female'].pixels;
  let outerShoulderGap = 0;
  let deepChestGap = 0;
  for (let y = 935; y < canvas - 4; y++) {
    for (let x = 254; x < canvas - 254; x++) {
      if (femaleUpperFull[(y * canvas + x) * 4 + 3] < 128) continue;
      if (femaleHead[(y * canvas + x) * 4 + 3] >= 128) continue;
      if (clothAlphaFn(x, y) >= 128) continue;
      if (x < 430 || x > canvas - 430) {
        if (y >= 980 && y <= 1180) outerShoulderGap++;
      } else if (y >= 1020) {
        deepChestGap++;
      }
    }
  }
  const needsUpperBody = isOpenFolder || outerShoulderGap >= 28000 || deepChestGap >= 1500;
  if (!needsUpperBody) return { needsUpperBody: false, outerShoulderGap, deepChestGap };

  // Trace clean outer left/right boundary of upperBody where upperBody skin is exposed or sits behind straps/sleeves,
  // stopping cleanly so skin never extends past authored long sleeves.
  const sampleRows = [930, 960, 990, 1020, 1055, 1090, 1130, 1170, 1210, 1253];
  const leftPts = [];
  const rightPts = [];
  for (const y of sampleRows) {
    let minSkinX = -1, maxSkinX = -1;
    for (let x = 235; x <= canvas - 235; x++) {
      if (femaleUpperFull[(y * canvas + x) * 4 + 3] < 128) continue;
      const clothHere = clothAlphaFn(x, y) >= 128;
      if (!clothHere || (x >= 310 && x <= canvas - 310)) {
        if (minSkinX === -1) minSkinX = x;
        maxSkinX = x;
      }
    }
    if (minSkinX !== -1 && maxSkinX !== -1) {
      leftPts.push([Math.max(240, minSkinX - 4), y === 1253 ? 1254 : y]);
      rightPts.push([Math.min(canvas - 240, maxSkinX + 4), y === 1253 ? 1254 : y]);
    }
  }
  if (leftPts.length < 3) {
    const left = [[490, 930], [352, 995], [268, 1040], [242, 1090], [244, 1170], [261, 1254]];
    return {
      needsUpperBody: true,
      outerShoulderGap,
      deepChestGap,
      exposedSkin: [...left, ...left.map(([x, y]) => [canvas - x, y]).reverse()],
    };
  }
  return {
    needsUpperBody: true,
    outerShoulderGap,
    deepChestGap,
    exposedSkin: [...leftPts, ...rightPts.reverse()],
  };
}

// Per-group anatomical target specs derived from Mortal's approved align-*-outfits scripts.
const groupSpecs = {
  'adult-male': {
    targetTop: 940,
    targetRim: 998,
    scaleX: 1,
    shoulderLift: [[0, 0], [627, 0]],
    shoulderFade: [960, 1045],
    frontCollarMinY: 912,
  },
  'adult-female': {
    targetTop: 942,
    targetRim: 1002,
    scaleX: 1,
    shoulderLift: [[0, 0], [627, 0]],
    shoulderFade: [960, 1045],
    frontCollarMinY: 938,
  },
  'teen-male': {
    targetTop: 915,
    targetRim: 974,
    scaleX: 0.82,
    shoulderLift: [[0, 0], [95, 0], [118, 9], [140, 20], [167, 14], [190, 4], [210, 0]],
    shoulderFade: [966, 1045],
    frontCollarMinY: 905,
  },
  'teen-female': {
    targetTop: 914,
    targetRim: 976,
    scaleX: 0.85,
    shoulderLift: [[0, 0], [95, 0], [110, 11], [133, 28], [156, 25], [182, 12], [210, 0]],
    shoulderFade: [966, 1045],
    frontCollarMinY: 908,
  },
  'child-male': {
    targetTop: 924,
    targetRim: 968,
    scaleX: 0.66,
    shoulderLift: [[0, 0], [60, 0], [81, 9], [105, 19], [128, 14], [160, 0]],
    shoulderFade: [958, 1045],
    frontCollarMinY: 912,
  },
  'child-female': {
    targetTop: 942,
    targetRim: 994,
    scaleX: 0.72,
    shoulderLift: [[0, 0], [61, 0], [81, 10], [106, 21], [134, 17], [168, 0]],
    shoulderFade: [978, 1060],
    frontCollarMinY: 932,
  },
  'infant-male': {
    targetTop: 980,
    targetRim: 1024,
    scaleX: 0.57,
    shoulderLift: [[0, 0], [35, 0], [55, 3], [72, 5], [86, 3], [103, 0]],
    shoulderFade: [1019, 1055],
    frontCollarMinY: 976,
  },
  'infant-female': {
    targetTop: 968,
    targetRim: 1014,
    scaleX: 0.55,
    shoulderLift: [[0, 0], [31, 0], [51, 2], [66, 4], [82, 2], [101, 0]],
    shoulderFade: [1010, 1050],
    frontCollarMinY: 964,
  },
};

// Special per-hash adult-female remapping for non-standard vertical canvas placements found in Step 2 validation.
const specialFemaleRemaps = {
  // basic_black_tanktop.png (solidTop=706, rimY=1024)
  '25f15c0484047406': { scaleX: 0.94, rows: [[706, 956], [1024, 1098], [1254, 1254]], openTop: true },
  // navy-off-shoulder.png (solidTop=868, rimY=1000)
  'a588a184d441602f': { scaleX: 0.98, rows: [[868, 962], [1000, 1054], [1254, 1254]], openTop: true },
  // blouse-maroon.png (solidTop=839, rimY=839)
  '11b8e2c3bd94517a': { scaleX: 0.89, rows: [[839, 940], [990, 1026], [1254, 1254]], openTop: false },
  // wardrobe_ferrari.png (solidTop=846, rimY=865)
  'c6251522eff41dc7': { scaleX: 0.92, rows: [[846, 938], [960, 1010], [1254, 1254]], openTop: false },
};

const forceFemaleUpperBodyFiles = new Set([
  'basic_shirt.png',
  'wardrobe_jacket.png',
  'wardrobe_trench_jacket.png',
]);

function fitGarmentForGroup(sourcePixels, analysis, fitGroup, sourceHash, isOpenFolder, forceFemaleUpper = false) {
  const { template, pixels: headPixels } = heads[fitGroup];
  const spec = groupSpecs[fitGroup];
  const [srcX, srcY, srcW, srcH] = analysis.solidBbox;
  const centerX = template.anchors.neck[0];
  const chinY = template.anchors.chin[1];
  const sourceCenter = Math.round(srcX + srcW / 2);
  const effectiveSourceCenter = Math.abs(sourceCenter - 627) <= 30 ? 627 : sourceCenter;
  const rimSource = analysis.centerRimY > srcY ? analysis.centerRimY : Math.min(canvas - 20, srcY + 55);

  let scaleX = spec.scaleX;
  let rows;
  let openTop = isOpenFolder;

  if (fitGroup === 'adult-female' && specialFemaleRemaps[sourceHash]) {
    const special = specialFemaleRemaps[sourceHash];
    scaleX = special.scaleX;
    rows = special.rows;
    openTop = special.openTop;
  } else {
    // Preserve native 1:1 pixel geometry for all native-proportioned age stages (Adult, Teen, Child, Infant) — zero resampling distortion.
    scaleX = 1;
    rows = [[0, 0], [canvas, canvas]];
  }

  // Build cleaned source buffer (zero out stray disconnected pixels outside connected fabric mask).
  const cleaned = new Uint8Array(sourcePixels.length);
  for (let i = 0; i < analysis.mask.length; i++) {
    if (analysis.mask[i]) {
      const off = i * 4;
      cleaned[off] = sourcePixels[off];
      cleaned[off + 1] = sourcePixels[off + 1];
      cleaned[off + 2] = sourcePixels[off + 2];
      cleaned[off + 3] = sourcePixels[off + 3];
    }
  }

  // Resample using nearest-neighbor into outfit & collar buffers.
  const body = new Uint8Array(canvas * canvas * 4);
  const collar = new Uint8Array(canvas * canvas * 4);

  const fitFit = {
    sourceCenter: effectiveSourceCenter,
    scaleX,
    rows,
    shoulderLift: spec.shoulderLift,
    shoulderFade: spec.shoulderFade,
  };

  let passed;
  if (rows.length === 2 && rows[0][0] === 0 && rows[0][1] === 0 && scaleX === 1 && effectiveSourceCenter === centerX) {
    // Exact 1:1 native placement (zero resampling distortion!)
    for (let y = 0; y < canvas; y++) {
      for (let x = 0; x < canvas; x++) {
        const i = (y * canvas + x) * 4;
        if (cleaned[i + 3] < 1) continue;
        body.set(cleaned.subarray(i, i + 4), i);
      }
    }
    passed = { outfit: body, collar };
  } else {
    // Use Mortal's shared prepare() fitter for rescaled / remapped fits, then recombine into full garment before 3D collar split.
    let seedY = canvas - 2;
    while (seedY > srcY && cleaned[(seedY * canvas + effectiveSourceCenter) * 4 + 3] < 128) seedY--;
    if (seedY <= srcY) seedY = Math.min(canvas - 2, srcY + Math.floor(srcH * 0.75));
    const prepared = prepare(cleaned, [canvas, canvas], headPixels, template, { ...fitFit, sourceSeedY: seedY });
    for (let i = 0; i < body.length; i += 4) {
      if (prepared.outfit[i + 3] > 0) body.set(prepared.outfit.subarray(i, i + 4), i);
      else if (prepared.collar[i + 3] > 0) body.set(prepared.collar.subarray(i, i + 4), i);
    }
    passed = { outfit: body, collar };
  }

  // Separate Rear Garment (body: behind neck/head) vs Front Collar (collar: in front of neck/head)
  // using 3D wrap-around neckline curve detection — identical in principle to align-male-wardrobe.mjs!
  // This keeps rear inner collars, back hoods, and inside clothing labels BEHIND the neck instead of pasted on top.
  let detectedFrontRimY = -1;
  if (!openTop) {
    const neckY = template.anchors.neck[1];
    const collarY = template.anchors.leftCollar[1];
    const neckHalf = Math.max(48, Math.round((template.anchors.rightCollar[0] - template.anchors.leftCollar[0]) / 2));

    // Find bottom of base head neck so we never set front rim deeper than neck coverage can handle cleanly.
    let headBottomY = neckY;
    for (let y = canvas - 1; y >= chinY; y -= 2) {
      let any = false;
      for (let x = centerX - 100; x <= centerX + 100; x += 4) {
        if (headPixels[(y * canvas + x) * 4 + 3] >= 64) { any = true; break; }
      }
      if (any) { headBottomY = y; break; }
    }

    // Find top opaque garment pixel along center strip
    let topCenterY = -1;
    for (let y = Math.max(700, chinY - 140); y < canvas - 30; y++) {
      let solid = 0;
      for (let x = centerX - 12; x <= centerX + 12; x += 4) {
        if (body[(y * canvas + x) * 4 + 3] >= 128) solid++;
      }
      if (solid >= 4) { topCenterY = y; break; }
    }

    const lumAt = (x, y) => {
      const idx = (y * canvas + x) * 4;
      return 0.299 * body[idx] + 0.587 * body[idx + 1] + 0.114 * body[idx + 2];
    };

    // Scan below neckY - 8 (skips back-collar clothing labels & hood tops!) for the horizontal outline /
    // luminance-color seam where the rear inner collar ends and the front collar/placket/chest starts.
    let frontCenterY = Math.max(topCenterY, neckY + 12);
    if (topCenterY !== -1) {
      const searchMinY = Math.max(topCenterY + 14, neckY - 8);
      const searchMaxY = Math.min(canvas - 24, headBottomY + 24, neckY + 84);
      let best = null;
      for (let y = searchMinY; y <= searchMaxY; y++) {
        let dark = 0;
        let total = 0;
        let colDiff = 0;
        let lumUp = 0;
        let lumDn = 0;
        for (let x = centerX - 30; x <= centerX + 30; x += 4) {
          const ci = (y * canvas + x) * 4;
          const ui = ((y - 6) * canvas + x) * 4;
          const di = ((y + 6) * canvas + x) * 4;
          if (body[ci + 3] < 128 || body[ui + 3] < 128 || body[di + 3] < 128) continue;
          total++;
          if (lumAt(x, y) < 68) dark++;
          lumUp += lumAt(x, y - 6);
          lumDn += lumAt(x, y + 6);
          colDiff += Math.abs(body[ui] - body[di]) + Math.abs(body[ui + 1] - body[di + 1]) + Math.abs(body[ui + 2] - body[di + 2]);
        }
        if (total < 6) continue;
        const darkRatio = dark / total;
        const avgDiff = colDiff / total;
        const lumJump = Math.abs(lumDn - lumUp) / total;
        const targetDepth = Math.min(headBottomY - 6, neckY + 42);
        const score = (darkRatio >= 0.42 ? 72 * darkRatio : 0) + avgDiff * 0.5 + lumJump * 0.35 - Math.abs(y - targetDepth) * 0.45;
        if ((darkRatio >= 0.42 || avgDiff >= 62) && (!best || score > best.score)) {
          best = { y, score };
        }
      }
      if (best) {
        frontCenterY = best.y;
      } else {
        // Gentle fallback: keep upper 24px of high collars behind neck so neck doesn't look pasted behind fabric.
        frontCenterY = Math.min(headBottomY - 4, Math.max(topCenterY + 24, neckY + 18));
      }
    }

    // Clamp safely above chin + 26 and within natural neck reach
    frontCenterY = Math.max(chinY + 26, Math.min(headBottomY + 24, frontCenterY));
    detectedFrontRimY = frontCenterY;

    // Parabolic 3D wrap-around neckline curve:
    // Lowest at center throat (frontCenterY), curving smoothly UPWARD toward left & right neck sides (sideCollarY)
    // so front lapels/collar edges wrap naturally in front of the outer neck while rear inner collar stays BEHIND!
    const sideCollarY = Math.max(
      chinY + 18,
      Math.min(frontCenterY - 10, Math.max(collarY + 6, topCenterY !== -1 ? topCenterY + 6 : collarY + 6)),
    );
    const collarMaxY = Math.min(canvas, headBottomY + 26);

    for (let y = 0; y < canvas; y++) {
      for (let x = 0; x < canvas; x++) {
        const i = (y * canvas + x) * 4;
        if (body[i + 3] < 1) continue;
        if (headPixels[i + 3] < 12) continue;
        const dx = Math.abs(x - centerX);
        const t = Math.min(1, dx / neckHalf);
        const rimYAtX = frontCenterY - (frontCenterY - sideCollarY) * (t * t);
        if (y >= rimYAtX && y < collarMaxY) {
          collar.set(body.subarray(i, i + 4), i);
          body[i] = body[i + 1] = body[i + 2] = body[i + 3] = 0;
        }
      }
    }
    passed = { outfit: body, collar };
  }

  const cloth = (x, y) => alpha(passed.outfit, canvas, x, y) + alpha(passed.collar, canvas, x, y);
  const outfitFrame = bounds(passed.outfit, [canvas, canvas], 1);
  let collarFrame;
  try {
    collarFrame = bounds(passed.collar, [canvas, canvas], 1);
  } catch {
    collarFrame = undefined;
  }

  // Check female upperBody requirement ONLY on adult-female (shared by adult/mature/elder female)!
  let upperBody;
  let neckAperture;
  const notes = [];
  if (fitGroup === 'adult-female') {
    const exposure = computeFemaleExposedSkin(cloth, isOpenFolder || forceFemaleUpper);
    if (exposure.needsUpperBody) {
      upperBody = {
        asset: 'body_female_adult_upper',
        exposedSkin: exposure.exposedSkin,
        neckJoin: femaleNeckJoin,
      };
      if (forceFemaleUpper && !isOpenFolder) {
        notes.push('Enabled female upper-body skin for improved shoulder & neckline fit.');
      } else if (!isOpenFolder) {
        notes.push('Closed-neckline sleeveless/shoulder exposure detected; enabled female upper-body skin.');
      } else {
        notes.push('Open-neckline/shoulder silhouette; enabled female upper-body skin.');
      }
    }
  }

  // Compute neckAperture for closed-neckline fits using ONLY the FRONT collar pass (never rear collar!)
  // so base head neck stays 100% visible in front of the rear collar and tucks cleanly behind the front collar rim.
  if (!upperBody && collarFrame) {
    const startY = Math.max(chinY + 10, 885);
    const frontCloth = (x, y) => alpha(passed.collar, canvas, x, y);
    let necklineY = detectedFrontRimY > startY ? detectedFrontRimY + 4 : -1;
    if (necklineY === -1) {
      for (let y = startY; y < canvas - 20; y++) {
        if (frontCloth(centerX, y) >= 128) { necklineY = y + 4; break; }
      }
    }
    if (necklineY > startY && necklineY < template.anchors.neck[1] + 108) {
      neckAperture = neckOpening(centerX, canvas, necklineY, frontCloth, startY);
    }
  }

  // Quality checks for status reporting (never marks as visually approved!)
  let status = 'ready-for-review';
  // Check if central lower neck has an obvious gap on minor templates
  if (fitGroup !== 'adult-female' && !upperBody) {
    let centerRim = -1;
    for (let y = chinY + 2; y < canvas; y++) {
      if (cloth(centerX, y) >= 128) { centerRim = y; break; }
    }
    if (centerRim === -1 || centerRim > template.anchors.neck[1] + 130) {
      status = 'needs-fitting';
      notes.push(`Center neckline rim sits low (y${centerRim}); check collar fit.`);
    }
  }
  if (analysis.skinLikeRatio >= 0.03) {
    notes.push(`Contains ${(analysis.skinLikeRatio * 100).toFixed(1)}% warm skin-like pixels (verify tan fabric vs skin).`);
  }
  if (analysis.highStray > 500) {
    notes.push(`Cleaned ${analysis.highStray} stray alpha pixels above garment during runtime preparation.`);
  }
  if (analysis.whiteHalo >= 1200) {
    notes.push(`Original has ${analysis.whiteHalo} bright semi-transparent edge pixels (check against dark backgrounds).`);
  }

  return { passed, outfitFrame, collarFrame, upperBody, neckAperture, status, notes };
}

// 1. Discover all 180 outfit files + verify 3 female body files.
const allOutfitFiles = walkPngs(join(avatarsRoot, 'layers/outfits'));
const allBodyFiles = walkPngs(join(avatarsRoot, 'layers/bodies'));

const bodyHashes = new Map();
for (const file of allBodyFiles) {
  const rel = relative(avatarsRoot, file).replaceAll('\\', '/');
  const buf = readFileSync(file);
  const hash = createHash('sha256').update(buf).digest('hex').slice(0, 16);
  const dim = pngDimensions(buf);
  bodyHashes.set(rel, { hash, width: dim.width, height: dim.height });
}

// 2. Load & hash all unique outfit sources, normalizing non-1254x1254 sources cleanly.
const sourceByHash = new Map();
const pathsByHash = new Map();
const rawEntries = [];

for (const file of allOutfitFiles) {
  const rel = relative(avatarsRoot, file).replaceAll('\\', '/');
  const parts = rel.split('/'); // layers/outfits/<category>/<slotA>/<slotB>/...
  const category = parts[2]; // basic | wardrobe | uniforms
  let stages;
  let gender;
  let neckline = 'unspecified';
  let fileName = parts.at(-1);

  if (category === 'uniforms') {
    const uniformKind = parts[3]; // occupation | police | prison
    gender = parts[4]; // male | female
    stages = ['adult', 'mature', 'elder'];
    rawEntries.push({ rel, category, uniformKind, stages, gender, neckline: 'closed', fileName });
  } else {
    const stage = parts[3]; // infant | child | teen | adult | mature | elder
    gender = parts[4]; // male | female
    if (parts.length === 7 && (parts[5] === 'open' || parts[5] === 'closed')) {
      neckline = parts[5];
    }
    rawEntries.push({ rel, category, stages: [stage], gender, neckline, fileName });
  }

  const buf = readFileSync(file);
  const hash = createHash('sha256').update(buf).digest('hex').slice(0, 16);
  const groupPaths = pathsByHash.get(hash) ?? [];
  groupPaths.push(rel);
  pathsByHash.set(hash, groupPaths);

  if (!sourceByHash.has(hash)) {
    const dim = pngDimensions(buf);
    let pixels = readRgba(new URL(`file:///${file.replaceAll('\\', '/')}`), [dim.width, dim.height]);
    let normalizedFile;
    if (dim.width !== canvas || dim.height !== canvas) {
      if (Math.abs(dim.width - canvas) <= 80 && Math.abs(dim.height - canvas) <= 80) {
        // Near-1254 non-square canvas (e.g., 1285 × 1224): place 1:1 centered horizontally & bottom-aligned with zero stretching.
        const dst = new Uint8Array(canvas * canvas * 4);
        const dx = Math.round((canvas - dim.width) / 2);
        const dy = canvas - dim.height;
        for (let y = 0; y < dim.height; y++) {
          const ty = y + dy;
          if (ty < 0 || ty >= canvas) continue;
          for (let x = 0; x < dim.width; x++) {
            const tx = x + dx;
            if (tx < 0 || tx >= canvas) continue;
            const si = (y * dim.width + x) * 4;
            if (pixels[si + 3] < 1) continue;
            dst.set(pixels.subarray(si, si + 4), (ty * canvas + tx) * 4);
          }
        }
        pixels = dst;
      } else {
        pixels = downsampleNearest(pixels, dim.width, dim.height, canvas, canvas);
      }
      normalizedFile = `layers/preview-outfits/normalized/${slugify(fileName)}_${hash.slice(0, 8)}.png`;
      writeBinaryIfChanged(join(avatarsRoot, normalizedFile), encodeRgba(canvas, canvas, pixels, true));
    }
    const analysis = analyzeGarment(pixels, canvas, canvas);
    sourceByHash.set(hash, {
      hash,
      width: dim.width,
      height: dim.height,
      normalizedFile,
      pixels,
      analysis,
    });
  }
  rawEntries.at(-1).hash = hash;
}

// 3. Fit each unique (hash, fitGroup, openFolder) once and build preview catalog entries!
const fitCache = new Map();
const generatedFiles = new Set();
const catalogEntries = [];
const previewIds = new Set();
let writtenPngs = 0;

for (const entry of rawEntries) {
  const src = sourceByHash.get(entry.hash);
  const sex = entry.gender; // male | female
  const isOpenFolder = entry.neckline === 'open';
  const duplicatePaths = pathsByHash.get(entry.hash) ?? [entry.rel];

  for (const stage of entry.stages) {
    const templateId = `${stage}-${sex}`;
    const fitGroup = stage === 'mature' || stage === 'elder' ? `adult-${sex}` : templateId;

    // Check if an existing gameplay aligned layer already matches this exact source hash on adult-male / adult-female!
    const existing = (fitGroup === 'adult-male' || fitGroup === 'adult-female')
      ? existingByHash.get(`${fitGroup}|${entry.hash}`)
      : undefined;

    let fitResult;
    const forceFemaleUpper = fitGroup === 'adult-female' && forceFemaleUpperBodyFiles.has(entry.fileName);
    const cacheKey = `${entry.hash}|${fitGroup}|${(isOpenFolder || forceFemaleUpper) ? 'open' : 'closed'}`;

    const isSpideyHoodie = existing?.outfitAsset?.file?.includes('outfit_male_wardrobe_spidey_hoodie');
    if (existing && isSpideyHoodie) {
      // Preserve aligned hood proportions from layers/aligned/ while moving only the rear top collar rim (y < 984)
      // behind the neck so the neck enters the white dress collar naturally around the black tie knot!
      const tpl = avatarManifest.templates[fitGroup];
      const [nx, ny] = tpl.anchors.neck;
      const o = existing.outfitAsset;
      const c = existing.collarAsset;
      const oFrame = [nx - o.pivot[0], ny - o.pivot[1], o.size[0], o.size[1]];
      const cFrame = [nx - c.pivot[0], ny - c.pivot[1], c.size[0], c.size[1]];
      const oImg = readRgba(join(avatarsRoot, o.file), o.size);
      const cImg = readRgba(join(avatarsRoot, c.file), c.size);
      const fullBody = new Uint8Array(canvas * canvas * 4);
      const fullCollar = new Uint8Array(canvas * canvas * 4);
      for (let y = 0; y < o.size[1]; y++) {
        for (let x = 0; x < o.size[0]; x++) {
          const si = (y * o.size[0] + x) * 4;
          const cy = oFrame[1] + y;
          const cx = oFrame[0] + x;
          const di = (cy * canvas + cx) * 4;
          if (oImg[si + 3] > 0) fullBody.set(oImg.subarray(si, si + 4), di);
        }
      }
      const neckHalf = Math.max(48, Math.round((tpl.anchors.rightCollar[0] - tpl.anchors.leftCollar[0]) / 2));
      for (let y = 0; y < c.size[1]; y++) {
        for (let x = 0; x < c.size[0]; x++) {
          const si = (y * c.size[0] + x) * 4;
          if (cImg[si + 3] < 1) continue;
          const cy = cFrame[1] + y;
          const cx = cFrame[0] + x;
          const di = (cy * canvas + cx) * 4;
          const t = Math.min(1, Math.abs(cx - nx) / neckHalf);
          // Smooth U-curve: y=984 at center tie knot, rising to y=960 at outer collar sides
          const rimYAtX = 984 - 24 * (t * t);
          if (cy >= rimYAtX) fullCollar.set(cImg.subarray(si, si + 4), di);
          else fullBody.set(cImg.subarray(si, si + 4), di);
        }
      }
      const newOFrame = bounds(fullBody, [canvas, canvas], 1);
      const newCFrame = bounds(fullCollar, [canvas, canvas], 1);
      const baseSlug = `${fitGroup}_${slugify(entry.fileName)}_${entry.hash.slice(0, 8)}`;
      const outfitRel = `layers/preview-outfits/${fitGroup}/outfit_${baseSlug}.png`;
      const collarRel = `layers/preview-outfits/${fitGroup}/collar_${baseSlug}.png`;
      if (writeBinaryIfChanged(join(avatarsRoot, outfitRel), crop(fullBody, canvas, newOFrame))) writtenPngs++;
      if (writeBinaryIfChanged(join(avatarsRoot, collarRel), crop(fullCollar, canvas, newCFrame))) writtenPngs++;
      generatedFiles.add(outfitRel);
      generatedFiles.add(collarRel);
      fitResult = {
        reusedAligned: false,
        outfitFile: outfitRel,
        outfitFrame: newOFrame,
        collarFile: collarRel,
        collarFrame: newCFrame,
        status: 'ready-for-review',
        notes: ['Preview-only curved front/rear collar split derived from aligned Hoodie Spider-Man (tie knot y984).'],
      };
    } else if (existing) {
      const tpl = avatarManifest.templates[fitGroup];
      const [nx, ny] = tpl.anchors.neck;
      const o = existing.outfitAsset;
      const c = existing.collarAsset;
      const oFrame = [nx - o.pivot[0], ny - o.pivot[1], o.size[0], o.size[1]];
      const cFrame = c ? [nx - c.pivot[0], ny - c.pivot[1], c.size[0], c.size[1]] : undefined;
      fitResult = {
        reusedAligned: true,
        outfitFile: o.file,
        outfitFrame: oFrame,
        collarFile: c?.file,
        collarFrame: cFrame,
        upperBody: o.upperBody,
        neckAperture: o.neckAperture,
        status: 'ready-for-review',
        notes: ['Reuses existing fitted runtime layer from manifest.'],
      };
    } else if (fitCache.has(cacheKey)) {
      fitResult = fitCache.get(cacheKey);
    } else {
      const fitted = fitGarmentForGroup(src.pixels, src.analysis, fitGroup, entry.hash, isOpenFolder, forceFemaleUpper);
      const baseSlug = `${fitGroup}_${slugify(entry.fileName)}_${entry.hash.slice(0, 8)}`;
      const outfitRel = `layers/preview-outfits/${fitGroup}/outfit_${baseSlug}.png`;
      if (writeBinaryIfChanged(join(avatarsRoot, outfitRel), crop(fitted.passed.outfit, canvas, fitted.outfitFrame))) {
        writtenPngs++;
      }
      generatedFiles.add(outfitRel);
      let collarRel;
      if (fitted.collarFrame) {
        collarRel = `layers/preview-outfits/${fitGroup}/collar_${baseSlug}.png`;
        if (writeBinaryIfChanged(join(avatarsRoot, collarRel), crop(fitted.passed.collar, canvas, fitted.collarFrame))) {
          writtenPngs++;
        }
        generatedFiles.add(collarRel);
      }
      fitResult = {
        reusedAligned: false,
        outfitFile: outfitRel,
        outfitFrame: fitted.outfitFrame,
        collarFile: collarRel,
        collarFrame: fitted.collarFrame,
        upperBody: fitted.upperBody,
        neckAperture: fitted.neckAperture,
        status: fitted.status,
        notes: fitted.notes,
      };
      fitCache.set(cacheKey, fitResult);
    }

    const baseId = `preview:${entry.category}:${templateId}:${slugify(entry.fileName)}`;
    let previewId = baseId;
    for (let n = 2; previewIds.has(previewId); n++) previewId = `${baseId}-${n}`;
    previewIds.add(previewId);

    const uniformContext = entry.category === 'uniforms'
      ? (entry.uniformKind === 'police' ? 'police-duty' : entry.uniformKind === 'occupation' ? 'judicial-duty' : 'incarcerated')
      : undefined;

    const label = entry.category === 'uniforms'
      ? (uniformContext === 'police-duty' ? 'Police Uniform' : uniformContext === 'judicial-duty' ? 'Judge Robe' : 'Prison Uniform')
      : humanizeFilename(entry.fileName);

    const notes = [...fitResult.notes];
    if (src.normalizedFile) notes.unshift(`Normalized from ${src.width} × ${src.height} px to 1254 × 1254 px (nearest-neighbor).`);
    if (stage === 'mature' || stage === 'elder') notes.push(`Shares ${fitGroup} anatomical fitting.`);

    catalogEntries.push({
      id: previewId,
      label,
      category: entry.category,
      stage,
      gender: sex === 'male' ? 'man' : 'woman',
      templateId,
      fitGroup,
      neckline: entry.neckline,
      ...(uniformContext ? { uniformContext } : {}),
      sourceFile: entry.rel,
      sourceSize: [src.width, src.height],
      ...(src.normalizedFile ? { normalizedSourceFile: src.normalizedFile } : {}),
      hash: entry.hash,
      duplicateCount: duplicatePaths.length,
      outfitFile: fitResult.outfitFile,
      outfitFrame: fitResult.outfitFrame,
      ...(fitResult.collarFile ? { collarFile: fitResult.collarFile, collarFrame: fitResult.collarFrame } : {}),
      ...(fitResult.upperBody ? { upperBody: fitResult.upperBody } : {}),
      ...(fitResult.neckAperture ? { neckAperture: fitResult.neckAperture } : {}),
      reusedAligned: fitResult.reusedAligned,
      status: fitResult.status,
      notes,
    });
  }
}

// Remove any stale preview runtime PNGs that are no longer referenced.
for (const file of walkPngs(previewOutDir)) {
  const rel = relative(avatarsRoot, file).replaceAll('\\', '/');
  if (rel.startsWith('layers/preview-outfits/normalized/')) continue;
  if (!generatedFiles.has(rel)) unlinkSync(file);
}

// 4. Write isolated preview-only TypeScript catalog module (web/outfitPreviewCatalog.ts).
const tsContent = `// Generated by scripts/prepare-outfit-preview.mjs.
// Preview-only outfit review catalog — intentionally isolated from active gameplay catalogs.
import type { AvatarPoint, AvatarTemplateId, AvatarOutfitContext } from '../src/portraits/avatarManifest';
import type { PortraitStage } from '../src/portraits/portraitAge';

export type OutfitReviewCategory = 'basic' | 'wardrobe' | 'uniforms';
export type OutfitReviewStatus = 'ready-for-review' | 'needs-fitting' | 'missing-dependency' | 'incompatible';

export type PreviewOutfitEntry = {
  id: string;
  label: string;
  category: OutfitReviewCategory;
  stage: PortraitStage;
  gender: 'man' | 'woman';
  templateId: AvatarTemplateId;
  fitGroup: AvatarTemplateId;
  neckline: 'open' | 'closed' | 'unspecified';
  uniformContext?: AvatarOutfitContext;
  sourceFile: string;
  sourceSize: readonly [number, number];
  normalizedSourceFile?: string;
  hash: string;
  duplicateCount: number;
  outfitFile: string;
  outfitFrame: readonly [number, number, number, number];
  collarFile?: string;
  collarFrame?: readonly [number, number, number, number];
  upperBody?: { asset: string; exposedSkin: readonly AvatarPoint[]; neckJoin: number };
  neckAperture?: readonly AvatarPoint[];
  reusedAligned: boolean;
  status: OutfitReviewStatus;
  notes: readonly string[];
};

export const outfitPreviewSummary = ${JSON.stringify({
  totalSourceFiles: allOutfitFiles.length,
  uniqueSourceAssets: sourceByHash.size,
  totalPreviewEntries: catalogEntries.length,
  bodySourceFiles: allBodyFiles.length,
  uniqueBodyAssets: new Set([...bodyHashes.values()].map((b) => b.hash)).size,
  generatedRuntimeFiles: generatedFiles.size,
}, null, 2)} as const;

export const outfitPreviewCatalog: readonly PreviewOutfitEntry[] = ${JSON.stringify(catalogEntries, null, 2)};
`;

writeFileSync(join(repoRoot, 'web/outfitPreviewCatalog.ts'), tsContent);

const byStatus = {};
const withUpper = catalogEntries.filter((e) => e.upperBody);
const needsFitting = catalogEntries.filter((e) => e.status === 'needs-fitting');
for (const e of catalogEntries) byStatus[e.status] = (byStatus[e.status] ?? 0) + 1;

console.log('=== PREVIEW OUTFIT PREPARATION COMPLETE ===');
console.log(`Source outfit files discovered: ${allOutfitFiles.length} (${sourceByHash.size} unique hashes)`);
console.log(`Body files verified: ${allBodyFiles.length} (${new Set([...bodyHashes.values()].map((b) => b.hash)).size} unique hash)`);
console.log(`Logical preview entries generated: ${catalogEntries.length} (including uniforms across Adult/Mature/Elder)`);
console.log(`Generated preview runtime PNGs: ${generatedFiles.size} (${writtenPngs} newly written)`);
console.log(`Entries with female upperBody enabled: ${withUpper.length}`);
console.log('Status breakdown:', byStatus);
if (needsFitting.length) {
  console.log('\nNeeds Fitting entries:');
  for (const e of needsFitting) console.log(`  ${e.id} (${e.sourceFile}): ${e.notes.join(' | ')}`);
}
console.log('\nFemale upperBody enabled on:');
const upperUnique = new Map();
for (const e of withUpper) {
  if (!upperUnique.has(e.hash)) upperUnique.set(e.hash, `${e.sourceFile} (neckline=${e.neckline}) [${e.notes.join('; ')}]`);
}
for (const line of upperUnique.values()) console.log(`  - ${line}`);
