import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { avatarSkinTones, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { femaleNeckJoin } from '../src/portraits/femaleUpperBodyFrame.ts';
import { applyOutfitFitToFrame, defaultOutfitFit, outfitFitKey } from '../src/portraits/outfitFitConfig.ts';
import { outfitPreviewCatalog } from '../web/outfitPreviewCatalog.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const avatarsRoot = join(repoRoot, 'assets/avatars');
const anatomyOutDir = join(avatarsRoot, 'layers/preview-anatomy');
const canvas = 1254;

mkdirSync(anatomyOutDir, { recursive: true });

// Read-only load of user's saved manual fits (NEVER modify outfitFitOverrides.json!).
const overridesPath = join(repoRoot, 'src/portraits/outfitFitOverrides.json');
const savedOverrides = existsSync(overridesPath)
  ? (JSON.parse(readFileSync(overridesPath, 'utf8')).fits ?? {})
  : {};

const pngCache = new Map();
function loadPng(relFile) {
  if (pngCache.has(relFile)) return pngCache.get(relFile);
  const full = join(avatarsRoot, relFile);
  const buf = readFileSync(full);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  const rgba = readRgba(full, [w, h]);
  const res = { w, h, rgba };
  pngCache.set(relFile, res);
  return res;
}

function writeBinaryIfChanged(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  const existing = existsSync(filePath) ? readFileSync(filePath) : undefined;
  if (existing && existing.equals(data)) return false;
  writeFileSync(filePath, data);
  return true;
}

function sampleAlpha(png, frame, x, y) {
  const u = (x - frame.x) / frame.width;
  const v = (y - frame.y) / frame.height;
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return 0;
  const sx = Math.min(png.w - 1, Math.floor(u * png.w));
  const sy = Math.min(png.h - 1, Math.floor(v * png.h));
  return png.rgba[(sy * png.w + sx) * 4 + 3];
}

// 1. Age-specific, non-destructive Neck Extension specs per template fitGroup.
// Each template extends from its own base head's clean neck seam row using its own 6 skin palette PNGs.
const neckExtensionSpecs = {
  'infant-male': { templateId: 'infant-male', seamY: 998, extendDown: 62, maxFlarePerSide: 22 },
  'infant-female': { templateId: 'infant-female', seamY: 990, extendDown: 62, maxFlarePerSide: 22 },
  'child-male': { templateId: 'child-male', seamY: 948, extendDown: 82, maxFlarePerSide: 32 },
  'child-female': { templateId: 'child-female', seamY: 966, extendDown: 82, maxFlarePerSide: 32 },
  'teen-male': { templateId: 'teen-male', seamY: 944, extendDown: 92, maxFlarePerSide: 38 },
  'teen-female': { templateId: 'teen-female', seamY: 944, extendDown: 92, maxFlarePerSide: 38 },
  'adult-male': { templateId: 'adult-male', seamY: 1022, extendDown: 108, maxFlarePerSide: 44 },
};

function generateNeckExtensionForSkin(headPng, headFrame, spec) {
  const { seamY, extendDown, maxFlarePerSide } = spec;
  const startY = seamY - 12; // 12px overlap with base head above seam so zero hairline gap
  const endY = Math.min(canvas - 1, seamY + extendDown);

  // Measure left/right extent of base head on seamY
  const rowExtent = (y) => {
    const sy = y - headFrame.y;
    if (sy < 0 || sy >= headPng.h) return null;
    let l = -1, r = -1;
    for (let x = 0; x < headPng.w; x++) {
      if (headPng.rgba[(sy * headPng.w + x) * 4 + 3] >= 32) {
        if (l === -1) l = headFrame.x + x;
        r = headFrame.x + x;
      }
    }
    return l !== -1 ? [l, r] : null;
  };

  const seamSpan = rowExtent(seamY);
  if (!seamSpan) throw Error(`No neck pixels at seamY=${seamY} for ${spec.templateId}`);
  const [seamL, seamR] = seamSpan;
  const seamW = seamR - seamL + 1;

  // Estimate bounding box of extension
  const minX = Math.max(0, Math.floor(seamL - maxFlarePerSide - 4));
  const maxX = Math.min(canvas - 1, Math.ceil(seamR + maxFlarePerSide + 4));
  const boxW = maxX - minX + 1;
  const boxH = endY - startY + 1;
  const out = new Uint8Array(boxW * boxH * 4);

  const seamSy = seamY - headFrame.y;
  for (let y = startY; y <= endY; y++) {
    const dy = y - seamY;
    let dstL, dstR;
    if (dy <= 0) {
      const span = rowExtent(y) ?? seamSpan;
      [dstL, dstR] = span;
    } else {
      const t = dy / extendDown;
      // Gentle anatomical flare from neck base toward collarbones, tapering smoothly near bottom
      const flare = maxFlarePerSide * Math.sin(Math.min(1, t * 1.15) * (Math.PI / 2));
      const bottomRound = t > 0.78 ? Math.pow((t - 0.78) / 0.22, 2) * (seamW * 0.22) : 0;
      dstL = Math.round(seamL - flare + bottomRound);
      dstR = Math.round(seamR + flare - bottomRound);
    }
    if (dstR <= dstL + 4) continue;
    const dstW = dstR - dstL;
    // Slight natural warm-shadow darkening toward lower sternum (subtle 0..5%)
    const depthShade = dy > 0 ? 1 - 0.045 * Math.min(1, dy / extendDown) : 1;
    // Soft alpha taper only on final 4 rows
    const bottomFade = y > endY - 4 ? (endY - y + 1) / 5 : 1;

    for (let x = dstL; x <= dstR; x++) {
      const ox = x - minX;
      const oy = y - startY;
      if (ox < 0 || ox >= boxW || oy < 0 || oy >= boxH) continue;
      let srcX, srcY;
      if (dy <= 0) {
        srcX = x - headFrame.x;
        srcY = y - headFrame.y;
      } else {
        // Keep left/right 4px border pixels exact so outline weight & pixel density stay identical to base head!
        const distL = x - dstL;
        const distR = dstR - x;
        if (distL < 5) {
          srcX = (seamL + distL) - headFrame.x;
        } else if (distR < 5) {
          srcX = (seamR - distR) - headFrame.x;
        } else {
          const u = (x - (dstL + 5)) / Math.max(1, dstW - 10);
          srcX = Math.round((seamL + 5) + u * Math.max(1, (seamW - 1) - 10)) - headFrame.x;
        }
        srcY = seamSy;
      }
      if (srcX < 0 || srcX >= headPng.w || srcY < 0 || srcY >= headPng.h) continue;
      const si = (srcY * headPng.w + srcX) * 4;
      const a = headPng.rgba[si + 3];
      if (a < 8) continue;
      const di = (oy * boxW + ox) * 4;
      out[di] = Math.round(headPng.rgba[si] * depthShade);
      out[di + 1] = Math.round(headPng.rgba[si + 1] * depthShade);
      out[di + 2] = Math.round(headPng.rgba[si + 2] * depthShade);
      out[di + 3] = Math.round(a * bottomFade);
    }
  }

  return { frame: [minX, startY, boxW, boxH], png: encodeRgba(boxW, boxH, out, true) };
}

const neckExtensionAssets = {};
const neckExtensionPngs = {}; // key: fitGroup -> { frame, rgba, w, h }

for (const [group, spec] of Object.entries(neckExtensionSpecs)) {
  const tpl = avatarManifest.templates[spec.templateId];
  const headAsset = avatarManifest.layers[tpl.base];
  const headFrame = {
    x: tpl.anchors[headAsset.anchor][0] - headAsset.pivot[0],
    y: tpl.anchors[headAsset.anchor][1] - headAsset.pivot[1],
    width: headAsset.size[0],
    height: headAsset.size[1],
  };

  const filesBySkin = {};
  let groupFrame;
  for (const skin of avatarSkinTones) {
    const headFile = skin === 0
      ? headAsset.file
      : avatarVariantFile(headAsset.file, 'skin', skin);
    const headPng = loadPng(headFile);
    const generated = generateNeckExtensionForSkin(headPng, headFrame, spec);
    if (skin === 0) groupFrame = generated.frame;
    const relOut = skin === 0
      ? `layers/preview-anatomy/neck_ext_${group}.png`
      : `layers/preview-anatomy/neck_ext_${group}.skin-${skin}.png`;
    writeBinaryIfChanged(join(avatarsRoot, relOut), generated.png);
    filesBySkin[skin] = relOut;
    if (skin === 0) {
      neckExtensionPngs[group] = {
        frame: { x: generated.frame[0], y: generated.frame[1], width: generated.frame[2], height: generated.frame[3] },
        ...loadPng(relOut),
      };
    }
  }
  neckExtensionAssets[group] = {
    fitGroup: group,
    seamY: spec.seamY,
    frame: groupFrame,
    files: filesBySkin,
  };
}

// 2. Load female upper body reference for adult/mature/elder-female
const femaleUpperAsset = avatarManifest.layers['body_female_adult_upper'];
const femaleUpperTpl = avatarManifest.templates['adult-female'];
const femaleUpperPng = loadPng(femaleUpperAsset.file);
const femaleUpperFrame = {
  x: femaleUpperTpl.anchors[femaleUpperAsset.anchor][0] - femaleUpperAsset.pivot[0],
  y: femaleUpperTpl.anchors[femaleUpperAsset.anchor][1] - femaleUpperAsset.pivot[1],
  width: femaleUpperAsset.size[0],
  height: femaleUpperAsset.size[1],
};

// Helper: compute garment-conforming exposedSkin polygon for adult/mature/elder female
function computeRefinedFemaleExposedSkin(clothFn, isOpenFolder, centerX) {
  // Measure outer shoulder exposure (sleeveless/tank/off-shoulder) AND upper chest/collarbone gap
  let outerShoulderExposure = 0;
  let upperChestExposure = 0;
  const femaleHeadAsset = avatarManifest.layers[femaleUpperTpl.base];
  const femaleHeadPng = loadPng(femaleHeadAsset.file);
  const femaleHeadFrame = {
    x: femaleUpperTpl.anchors[femaleHeadAsset.anchor][0] - femaleHeadAsset.pivot[0],
    y: femaleUpperTpl.anchors[femaleHeadAsset.anchor][1] - femaleHeadAsset.pivot[1],
    width: femaleHeadAsset.size[0],
    height: femaleHeadAsset.size[1],
  };

  for (let y = 930; y < canvas - 6; y += 3) {
    // Find outer cloth span on this row to distinguish enclosed interior openings vs outside-sleeve margin
    let clothL = -1, clothR = -1;
    for (let x = 160; x < canvas - 160; x += 3) {
      if (clothFn(x, y) >= 128) { if (clothL === -1) clothL = x; clothR = x; }
    }
    for (let x = 254; x < 1000; x += 3) {
      const ua = sampleAlpha(femaleUpperPng, femaleUpperFrame, x, y);
      if (ua < 128) continue;
      if (clothFn(x, y) >= 96) continue;
      const ha = sampleAlpha(femaleHeadPng, femaleHeadFrame, x, y);
      if (clothL !== -1 && x > clothL + 6 && x < clothR - 6 && ha < 96) {
        // Enclosed interior opening (chest / collarbone) not covered by base head!
        let hasBelow = false;
        for (let by = y + 6; by < canvas; by += 9) {
          if (clothFn(x, by) >= 128) { hasBelow = true; break; }
        }
        if (hasBelow) upperChestExposure += 9;
      } else if (Math.abs(x - centerX) >= 170) {
        outerShoulderExposure += 9;
      }
    }
  }

  // Decide by ACTUAL pixel construction, not just folder name:
  // - Sleeveless/tank/off-shoulder: outerShoulderExposure >= 28000
  // - Wide/open collar or V-neck exposing collarbone/chest past base head: upperChestExposure >= 400
  // - Explicit open/ folder: always supported with upper body
  const needsUpperBody = isOpenFolder || outerShoulderExposure >= 28000 || upperChestExposure >= 400;
  if (!needsUpperBody) {
    return { needsUpperBody: false, outerShoulderExposure, upperChestExposure, exposedSkin: undefined };
  }

  const isSleevelessOrOpenShoulder = isOpenFolder || outerShoulderExposure >= 28000;

  // Build tight exposedSkin polygon from y=930 down to y=1254
  const sampleRows = [930, 946, 962, 978, 994, 1012, 1032, 1054, 1080, 1112, 1150, 1196, 1253];
  const leftPts = [];
  const rightPts = [];

  for (const y of sampleRows) {
    // Determine horizontal cloth span on this row
    let clothL = -1, clothR = -1;
    for (let x = 140; x < canvas - 140; x += 2) {
      if (clothFn(x, y) >= 128) { if (clothL === -1) clothL = x; clothR = x; }
    }
    let minSkinX = -1, maxSkinX = -1;
    for (let x = 250; x <= canvas - 250; x += 2) {
      if (sampleAlpha(femaleUpperPng, femaleUpperFrame, x, y) < 96) continue;
      if (isSleevelessOrOpenShoulder) {
        // For sleeveless/off-shoulder: allow full anatomical shoulder silhouette (clipped slightly inside sleeves if long-sleeved lower down)
        const clothHere = clothFn(x, y) >= 128;
        if (!clothHere || (x >= 290 && x <= canvas - 290)) {
          if (minSkinX === -1) minSkinX = x;
          maxSkinX = x;
        }
      } else {
        // Closed-sleeved garment with wide/open collar (e.g. Blouse, Blouse Vintage, Jacket):
        // ONLY expose upperBody INSIDE the garment's horizontal span (never protruding outside sleeves!)
        if (clothL !== -1 && x >= clothL + 10 && x <= clothR - 10) {
          if (minSkinX === -1) minSkinX = x;
          maxSkinX = x;
        }
      }
    }
    if (minSkinX !== -1 && maxSkinX !== -1 && maxSkinX - minSkinX >= 30) {
      const py = y === 1253 ? 1254 : y;
      leftPts.push([Math.max(246, minSkinX - 4), py]);
      rightPts.push([Math.min(canvas - 246, maxSkinX + 4), py]);
    }
  }

  if (leftPts.length < 3) {
    const left = [[500, 930], [420, 975], [320, 1020], [270, 1080], [262, 1254]];
    return {
      needsUpperBody: true,
      outerShoulderExposure,
      upperChestExposure,
      exposedSkin: [...left, ...left.map(([x, y]) => [canvas - x, y]).reverse()],
    };
  }

  return {
    needsUpperBody: true,
    outerShoulderExposure,
    upperChestExposure,
    exposedSkin: [...leftPts, ...rightPts.reverse()],
  };
}

// Helper: compute precision garment-conforming neckAperture polygon on head layer
// Traces ONLY the FRONT collar (collarFn) when present — NEVER the rear collar (outfit) —
// so the character's neck stays 100% visible in front of the rear inner collar and tucks cleanly behind the front collar rim!
function computePrecisionNeckAperture(clothFn, collarFn, tpl, headPng, headFrame) {
  const centerX = tpl.anchors.neck[0];
  const chinY = tpl.anchors.chin[1];
  const collarY = tpl.anchors.leftCollar[1];
  const neckY = tpl.anchors.neck[1];

  // Prefer collarFn (front collar in front of neck) over clothFn (which includes rear collar behind neck!).
  const frontFn = collarFn ?? clothFn;

  // Detect whether garment has a high hood / solid back behind the neck (e.g. hoodie)
  let solidCenterAboveCollar = true;
  for (let x = centerX - 18; x <= centerX + 18; x += 6) {
    if (clothFn(x, Math.max(chinY + 12, collarY - 10)) < 128) {
      solidCenterAboveCollar = false;
      break;
    }
  }

  // Find front neckline rim where FRONT collar starts along center column
  const scanStart = Math.max(chinY + 20, collarY - 4);
  let rimY = -1;
  for (let y = scanStart; y < canvas - 20; y += 2) {
    let solid = 0;
    for (let x = centerX - 16; x <= centerX + 16; x += 4) {
      if (frontFn(x, y) >= 128) solid++;
    }
    if (solid >= 6) { rimY = y; break; }
  }
  if (rimY === -1 && collarFn) {
    // Fallback to clothFn below neckY if collarFn has an open center (e.g. deep open-front jacket)
    for (let y = Math.max(chinY + 26, neckY); y < canvas - 20; y += 2) {
      let solid = 0;
      for (let x = centerX - 16; x <= centerX + 16; x += 4) {
        if (clothFn(x, y) >= 128) solid++;
      }
      if (solid >= 6) { rimY = y; break; }
    }
  }

  if (rimY === -1) return { neckAperture: undefined, rimY: -1, highBackGarment: solidCenterAboveCollar };

  // Find base head bottom Y
  let headBottomY = chinY;
  for (let y = canvas - 1; y >= chinY; y -= 2) {
    let any = false;
    for (let x = 350; x < canvas - 350; x += 4) {
      if (sampleAlpha(headPng, headFrame, x, y) >= 64) { any = true; break; }
    }
    if (any) { headBottomY = y; break; }
  }

  const startY = Math.max(chinY + 10, collarY - 14);
  const left = [];
  const right = [];
  let prevL = 0;
  let prevR = canvas;

  // Give 6px generous tuck behind the front collar rim so there is ZERO horizontal gap or cut line!
  const finalRimY = Math.min(headBottomY + 4, rimY + 6);
  if (finalRimY <= startY + 4) {
    return { neckAperture: undefined, rimY, highBackGarment: solidCenterAboveCollar };
  }

  const maxNeckHalf = Math.round((tpl.anchors.rightCollar[0] - tpl.anchors.leftCollar[0]) / 2) + 12;
  for (let y = startY; y < finalRimY; y += 4) {
    let x1 = centerX;
    let x2 = centerX;
    // Trace ONLY against frontFn (front collar!), so rear collar pixels NEVER clip away the sides of the neck!
    while (x1 > 0 && frontFn(x1, y) < 128) x1 -= 2;
    while (x2 < canvas - 1 && frontFn(x2, y) < 128) x2 += 2;
    // Keep outer flared shoulders clipped cleanly if frontFn didn't hit inside the neck span
    if (y >= collarY + 8) {
      x1 = Math.max(x1, centerX - maxNeckHalf);
      x2 = Math.min(x2, centerX + maxNeckHalf);
    }
    x1 = Math.max(0, x1 - 3);
    x2 = Math.min(canvas, x2 + 3);
    if (Math.abs(x1 - prevL) >= 4 || y === startY) {
      left.push([prevL, y], [x1, y]);
      prevL = x1;
    }
    if (Math.abs(x2 - prevR) >= 4 || y === startY) {
      right.push([prevR, y], [x2, y]);
      prevR = x2;
    }
  }

  const polygon = [
    [0, 0],
    [canvas, 0],
    ...right,
    [prevR, finalRimY],
    [prevL, finalRimY],
    ...left.reverse(),
  ];
  return { neckAperture: polygon, rimY, highBackGarment: solidCenterAboveCollar };
}

// Helper: measure enclosed interior neckline gap & build tight neckExtensionClip polygon
function analyzeNeckExtensionNeed(clothFn, headPng, headFrame, extObj, tpl, upperActive) {
  if (upperActive || !extObj) {
    return { gapPx: 0, coveredGapPx: 0, remainingGapPx: 0, clipPolygon: undefined, box: null };
  }
  const chinY = tpl.anchors.chin[1];
  // Only inspect gaps at/below collar join (ignoring loose air space inside high hoodie collars beside upper neck).
  const scanMinY = Math.max(tpl.anchors.leftCollar[1] + 6, extObj.frame.y);
  const leftPts = [];
  const rightPts = [];
  let gapPx = 0;
  let coveredGapPx = 0;
  let remainingGapPx = 0;
  let minX = canvas, maxX = 0, minY = canvas, maxY = 0;

  for (let y = scanMinY; y < canvas - 10; y += 3) {
    let clothL = -1, clothR = -1;
    for (let x = 200; x < canvas - 200; x += 3) {
      if (clothFn(x, y) >= 128) { if (clothL === -1) clothL = x; clothR = x; }
    }
    if (clothL === -1 || clothR - clothL < 70) continue;

    let rowGapL = -1, rowGapR = -1;
    for (let x = Math.max(clothL + 4, 340); x <= Math.min(clothR - 4, canvas - 340); x += 3) {
      if (clothFn(x, y) >= 96) continue;
      if (sampleAlpha(headPng, headFrame, x, y) >= 96) continue;
      // Ensure cloth exists below this pixel (enclosed interior neckline gap)
      let hasBelow = false;
      for (let by = y + 6; by < canvas; by += 9) {
        if (clothFn(x, by) >= 128) { hasBelow = true; break; }
      }
      if (!hasBelow) continue;

      gapPx += 9;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const extAlpha = sampleAlpha(extObj, extObj.frame, x, y);
      if (extAlpha >= 96) {
        coveredGapPx += 9;
        if (rowGapL === -1) rowGapL = x;
        rowGapR = x;
      } else {
        remainingGapPx += 9;
      }
    }
    if (rowGapL !== -1 && rowGapR !== -1) {
      leftPts.push([Math.max(clothL + 2, rowGapL - 12), y]);
      rightPts.push([Math.min(clothR - 2, rowGapR + 12), y]);
    }
  }

  let clipPolygon;
  if (coveredGapPx >= 45 && leftPts.length >= 2) {
    // Expand top by 14px so extension blends cleanly behind base head, and bottom by 10px behind cloth rim
    const topL = [leftPts[0][0], Math.max(chinY + 12, leftPts[0][1] - 14)];
    const topR = [rightPts[0][0], Math.max(chinY + 12, rightPts[0][1] - 14)];
    const botL = [leftPts.at(-1)[0], Math.min(canvas, leftPts.at(-1)[1] + 10)];
    const botR = [rightPts.at(-1)[0], Math.min(canvas, rightPts.at(-1)[1] + 10)];
    clipPolygon = [topL, ...leftPts, botL, botR, ...rightPts.reverse(), topR];
  }

  return {
    gapPx,
    coveredGapPx,
    remainingGapPx,
    clipPolygon,
    box: gapPx > 0 ? [minX, minY, maxX - minX + 1, maxY - minY + 1] : null,
  };
}

// 3. Evaluate all 192 preview entries
const anatomyEntries = {};
const stats = {
  total: 0,
  upperBodyEnabled: 0,
  upperBodyAddedClosed: 0,
  neckExtActive: 0,
  precisionApertureCount: 0,
  requiresBodyAsset: [],
  requiresArtworkRevision: [],
  requiresNecklineCorrection: [],
  requiresManualFit: [],
};

const forceFemaleUpperBodyFiles = new Set([
  'basic_shirt.png',
  'wardrobe_jacket.png',
  'wardrobe_trench_jacket.png',
]);

for (const entry of outfitPreviewCatalog) {
  stats.total++;
  const tid = entry.templateId;
  const tpl = avatarManifest.templates[tid];
  const headAsset = avatarManifest.layers[tpl.base];
  const headPng = loadPng(headAsset.file);
  const headFrame = {
    x: tpl.anchors[headAsset.anchor][0] - headAsset.pivot[0],
    y: tpl.anchors[headAsset.anchor][1] - headAsset.pivot[1],
    width: headAsset.size[0],
    height: headAsset.size[1],
  };

  const key = outfitFitKey(tid, entry.id);
  const savedFit = savedOverrides[key];
  const activeFit = savedFit ?? defaultOutfitFit(entry.id, tid, tpl);

  const outfitPng = loadPng(entry.outfitFile);
  const outfitFrame = applyOutfitFitToFrame(entry.outfitFrame, activeFit);
  const collarPng = entry.collarFile ? loadPng(entry.collarFile) : null;
  const collarFrame = entry.collarFrame ? applyOutfitFitToFrame(entry.collarFrame, activeFit) : null;

  const clothFn = (x, y) => Math.max(
    sampleAlpha(outfitPng, outfitFrame, x, y),
    collarPng && collarFrame ? sampleAlpha(collarPng, collarFrame, x, y) : 0,
  );
  const collarFn = collarPng && collarFrame
    ? (x, y) => sampleAlpha(collarPng, collarFrame, x, y)
    : null;

  const isAdultFemale = tid === 'adult-female' || tid === 'mature-female' || tid === 'elder-female';
  const fileName = entry.sourceFile.split('/').at(-1) ?? '';
  const forceFemaleUpper = isAdultFemale && forceFemaleUpperBodyFiles.has(fileName);
  const isOpenFolder = entry.neckline === 'open';
  const centerX = tpl.anchors.neck[0];

  // A. Female Upper Body evaluation (Adult / Mature / Elder Female ONLY)
  let upperBody;
  let detectedNeckline = entry.neckline === 'open' ? 'open' : 'closed';
  const notes = [];
  if (isAdultFemale) {
    const refined = computeRefinedFemaleExposedSkin(clothFn, isOpenFolder || forceFemaleUpper, centerX);
    if (refined.needsUpperBody) {
      upperBody = {
        asset: 'body_female_adult_upper',
        exposedSkin: refined.exposedSkin,
        neckJoin: femaleNeckJoin,
      };
      stats.upperBodyEnabled++;
      if (forceFemaleUpper && !isOpenFolder) {
        stats.upperBodyAddedClosed++;
        detectedNeckline = 'wide-closed';
        notes.push('Enabled female upper body (body_female_adult_upper) for improved shoulder & neckline fit.');
      } else if (!isOpenFolder) {
        stats.upperBodyAddedClosed++;
        detectedNeckline = refined.outerShoulderExposure >= 24000 ? 'open' : 'wide-closed';
        notes.push(
          refined.outerShoulderExposure >= 28000
            ? 'Sleeveless/shoulder exposure detected in closed folder; enabled female upper body.'
            : `Wide collar/chest opening (${refined.upperChestExposure}px) detected; enabled sleeve-clipped female upper body.`,
        );
      } else {
        detectedNeckline = 'open';
        notes.push('Open neckline/shoulder silhouette; refined female upper body exposed-skin mask.');
      }
    }
  }

  // B. Precision Neck Aperture (for all non-upperBody outfits)
  let neckAperture;
  let rimY = -1;
  let highBackGarment = false;
  if (!upperBody) {
    const ap = computePrecisionNeckAperture(clothFn, collarFn, tpl, headPng, headFrame);
    neckAperture = ap.neckAperture;
    rimY = ap.rimY;
    highBackGarment = ap.highBackGarment;
    if (neckAperture) stats.precisionApertureCount++;
  }

  // C. Age-specific Neck Extension evaluation (Male & Minor templates)
  const extObj = !isAdultFemale ? neckExtensionPngs[entry.fitGroup] : null;
  const extAnalysis = analyzeNeckExtensionNeed(clothFn, headPng, headFrame, extObj, tpl, Boolean(upperBody));
  let neckExtension;
  let neckExtensionStatus = isAdultFemale
    ? (upperBody ? 'handled-by-upper-body' : 'not-needed')
    : 'not-needed';

  if (!upperBody && extObj && extAnalysis.clipPolygon) {
    neckExtension = {
      fitGroup: entry.fitGroup,
      frame: neckExtensionAssets[entry.fitGroup].frame,
      clipShape: extAnalysis.clipPolygon,
      coveredGapPx: extAnalysis.coveredGapPx,
    };
    neckExtensionStatus = 'active';
    stats.neckExtActive++;
    notes.push(`Non-destructive ${entry.fitGroup} neck extension bridges ${extAnalysis.coveredGapPx}px interior neckline gap.`);
  }

  // D. Check chin proximity & residual gaps for advisory flags
  let highestCollarY = canvas;
  for (let y = tpl.anchors.chin[1] - 30; y < canvas; y += 2) {
    let found = false;
    for (let x = tpl.anchors.leftCollar[0] - 20; x <= tpl.anchors.rightCollar[0] + 20; x += 4) {
      if (clothFn(x, y) >= 128) { found = true; break; }
    }
    if (found) { highestCollarY = y; break; }
  }
  const chinClearance = rimY !== -1 ? rimY - tpl.anchors.chin[1] : highestCollarY - tpl.anchors.chin[1];

  // Determine non-binding technical advisory (NEVER auto-approves!)
  let advisory = 'ready-for-review';
  let bodyAssetStatus = upperBody
    ? 'body_female_adult_upper'
    : 'Base head only';

  if (!isAdultFemale && extAnalysis.remainingGapPx >= 500) {
    advisory = 'requires-body-asset';
    bodyAssetStatus = 'Requires Body Asset';
    neckExtensionStatus = neckExtension ? 'partial-needs-body-asset' : 'unavailable-needs-body-asset';
    notes.push(`Wide neckline/chest opening (${extAnalysis.remainingGapPx}px remaining beyond natural ${entry.fitGroup} neck); dedicated body asset required.`);
    if (!tid.startsWith('mature-') && !tid.startsWith('elder-')) {
      stats.requiresBodyAsset.push(`${tid} · ${entry.label} (${extAnalysis.remainingGapPx}px open beyond neck)`);
    }
  } else if (!highBackGarment && rimY !== -1 && chinClearance < 18) {
    advisory = 'requires-artwork-revision';
    notes.push(`Collar rim sits very close to chin (clearance ${chinClearance}px); review manually or revise artwork.`);
    if (!tid.startsWith('mature-') && !tid.startsWith('elder-')) {
      stats.requiresArtworkRevision.push(`${tid} · ${entry.label} (chin clearance ${chinClearance}px)`);
    }
  } else if (!isAdultFemale && extAnalysis.remainingGapPx >= 150) {
    advisory = 'requires-neckline-correction';
    notes.push(`Minor residual neckline gap (${extAnalysis.remainingGapPx}px) after neck extension; inspect manually.`);
    if (!tid.startsWith('mature-') && !tid.startsWith('elder-')) {
      stats.requiresNecklineCorrection.push(`${tid} · ${entry.label} (${extAnalysis.remainingGapPx}px residual)`);
    }
  } else if (entry.status === 'needs-fitting' && !savedFit) {
    advisory = 'requires-manual-fit';
    notes.push('Flagged during initial fit check; calibrate manually in Outfit Fit Editor.');
    if (!tid.startsWith('mature-') && !tid.startsWith('elder-')) {
      stats.requiresManualFit.push(`${tid} · ${entry.label}`);
    }
  }

  // Flag high-offset female remaps or tan-pixel check for manual inspection without overwriting fits
  if (entry.notes.some((n) => n.includes('skin-like pixels'))) {
    notes.push('Verify warm tan fabric vs. stray skin pixels visually.');
  }
  if (savedFit) {
    notes.push('Preserves user-saved manual fit from src/portraits/outfitFitOverrides.json.');
  }

  anatomyEntries[key] = {
    key,
    assetId: entry.id,
    templateId: tid,
    fitGroup: entry.fitGroup,
    detectedNeckline,
    bodyAsset: bodyAssetStatus,
    neckExtensionStatus,
    advisory,
    basisFit: savedFit ? 'saved-manual' : 'initial-auto',
    chinClearance,
    gapPxBefore: extAnalysis.gapPx,
    gapPxRemaining: extAnalysis.remainingGapPx,
    ...(upperBody ? { upperBody } : {}),
    ...(neckAperture ? { neckAperture } : {}),
    ...(neckExtension ? { neckExtension } : {}),
    notes,
  };
}

// 4. Write preview-only TypeScript module web/outfitAnatomyCatalog.ts
const outTs = `// Generated by scripts/prepare-outfit-anatomy.mjs.
// Phase 2 preview-only anatomy & neckline corrections — isolated from active gameplay.
// Preserves all user-saved manual fits in src/portraits/outfitFitOverrides.json untouched.
import type { AvatarPoint, AvatarTemplateId } from '../src/portraits/avatarManifest';

export type OutfitAnatomyReviewStatus =
  | 'pending-review'
  | 'anatomy-approved'
  | 'requires-manual-fit'
  | 'requires-neckline-correction'
  | 'requires-body-asset'
  | 'requires-artwork-revision';

export type NeckExtensionStatus =
  | 'not-needed'
  | 'active'
  | 'handled-by-upper-body'
  | 'partial-needs-body-asset'
  | 'unavailable-needs-body-asset';

export type NeckExtensionTemplateAsset = {
  fitGroup: AvatarTemplateId;
  seamY: number;
  frame: readonly [number, number, number, number];
  files: Readonly<Record<number, string>>;
};

export type OutfitAnatomyProfile = {
  key: string;
  assetId: string;
  templateId: AvatarTemplateId;
  fitGroup: AvatarTemplateId;
  detectedNeckline: 'closed' | 'open' | 'wide-closed';
  bodyAsset: string;
  neckExtensionStatus: NeckExtensionStatus;
  advisory: 'ready-for-review' | Exclude<OutfitAnatomyReviewStatus, 'pending-review' | 'anatomy-approved'>;
  basisFit: 'saved-manual' | 'initial-auto';
  chinClearance: number;
  gapPxBefore: number;
  gapPxRemaining: number;
  upperBody?: { asset: string; exposedSkin: readonly AvatarPoint[]; neckJoin: number };
  neckAperture?: readonly AvatarPoint[];
  neckExtension?: {
    fitGroup: AvatarTemplateId;
    frame: readonly [number, number, number, number];
    clipShape: readonly AvatarPoint[];
    coveredGapPx: number;
  };
  notes: readonly string[];
};

export const neckExtensionAssets: Readonly<Partial<Record<AvatarTemplateId, NeckExtensionTemplateAsset>>> = ${JSON.stringify(neckExtensionAssets, null, 2)};

export const outfitAnatomyProfiles: Readonly<Record<string, OutfitAnatomyProfile>> = ${JSON.stringify(anatomyEntries, null, 2)};
`;

writeFileSync(join(repoRoot, 'web/outfitAnatomyCatalog.ts'), outTs, 'utf8');

console.log('=== PHASE 2 ANATOMY GENERATION SUMMARY ===');
console.log(`Total outfits processed: ${stats.total}`);
console.log(`Neck extension templates generated: ${Object.keys(neckExtensionAssets).length} (× 6 skin tones = ${Object.keys(neckExtensionAssets).length * 6} PNGs)`);
console.log(`Female upperBody enabled: ${stats.upperBodyEnabled} (including ${stats.upperBodyAddedClosed} from closed/ folder with actual shoulder/collar exposure)`);
console.log(`Precision neckAperture generated: ${stats.precisionApertureCount}`);
console.log(`Age-specific neckExtension activated: ${stats.neckExtActive}`);
console.log(`\nRequires Body Asset (${stats.requiresBodyAsset.length}):`);
for (const x of stats.requiresBodyAsset) console.log('  -', x);
console.log(`\nRequires Artwork Revision (${stats.requiresArtworkRevision.length}):`);
for (const x of stats.requiresArtworkRevision) console.log('  -', x);
console.log(`\nRequires Neckline Correction (${stats.requiresNecklineCorrection.length}):`);
for (const x of stats.requiresNecklineCorrection) console.log('  -', x);
console.log(`\nRequires Manual Fit (${stats.requiresManualFit.length}):`);
for (const x of stats.requiresManualFit) console.log('  -', x);
