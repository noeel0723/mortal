import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { avatarSkinTones, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { applyOutfitFitToFrame, applyOutfitFitToPolygon, defaultOutfitFit, outfitFitKey } from '../src/portraits/outfitFitConfig.ts';
import { baseToCanvasPoint, templateNeckSeamSpecs } from '../src/portraits/outfitNecklineConfig.ts';
import { neckExtensionAssets, outfitAnatomyProfiles } from '../web/outfitAnatomyCatalog.ts';
import { outfitPreviewCatalog } from '../web/outfitPreviewCatalog.ts';
import { encodeRgba, readRgba } from './lib/avatar-png.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const avatarsRoot = join(repoRoot, 'assets/avatars');
const gameplayOutDir = join(avatarsRoot, 'layers/gameplay-outfits');
const alignedDir = join(avatarsRoot, 'layers/aligned');
const palettesDir = join(avatarsRoot, 'layers/palettes');
const canvas = 1254;

mkdirSync(gameplayOutDir, { recursive: true });
mkdirSync(alignedDir, { recursive: true });
mkdirSync(palettesDir, { recursive: true });

// Read-only load of all user-saved overrides!
const fitOverrides = JSON.parse(readFileSync(join(repoRoot, 'src/portraits/outfitFitOverrides.json'), 'utf8')).fits ?? {};
const necklineOverrides = JSON.parse(readFileSync(join(repoRoot, 'src/portraits/outfitNecklineOverrides.json'), 'utf8')).necklines ?? {};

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

function walkPngs(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkPngs(full));
    else if (entry.name.toLowerCase().endsWith('.png')) out.push(full);
  }
  return out;
}

function slugify(value) {
  return value.toLowerCase().replace(/\.png$/i, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

// Blit a source PNG onto a 1254×1254 destination RGBA buffer at exact AvatarFrame using nearest-neighbor sampling (alpha-over).
function blitFrameNearest(dst, srcPng, frame) {
  const x0 = Math.max(0, Math.floor(frame.x));
  const y0 = Math.max(0, Math.floor(frame.y));
  const x1 = Math.min(canvas - 1, Math.ceil(frame.x + frame.width) - 1);
  const y1 = Math.min(canvas - 1, Math.ceil(frame.y + frame.height) - 1);
  if (x1 < x0 || y1 < y0) return;

  for (let y = y0; y <= y1; y++) {
    const v = (y + 0.5 - frame.y) / frame.height;
    if (v < 0 || v >= 1) continue;
    const sy = Math.min(srcPng.h - 1, Math.floor(v * srcPng.h));
    for (let x = x0; x <= x1; x++) {
      const u = (x + 0.5 - frame.x) / frame.width;
      if (u < 0 || u >= 1) continue;
      const sx = Math.min(srcPng.w - 1, Math.floor(u * srcPng.w));
      const si = (sy * srcPng.w + sx) * 4;
      const sa = srcPng.rgba[si + 3];
      if (sa === 0) continue;
      const di = (y * canvas + x) * 4;
      if (sa === 255 || dst[di + 3] === 0) {
        dst[di] = srcPng.rgba[si];
        dst[di + 1] = srcPng.rgba[si + 1];
        dst[di + 2] = srcPng.rgba[si + 2];
        dst[di + 3] = sa;
      } else {
        const inv = 255 - sa;
        const da = dst[di + 3];
        const outA = sa + Math.round((da * inv) / 255);
        if (outA > 0) {
          dst[di] = Math.round((srcPng.rgba[si] * sa + dst[di] * da * inv / 255) / outA);
          dst[di + 1] = Math.round((srcPng.rgba[si + 1] * sa + dst[di + 1] * da * inv / 255) / outA);
          dst[di + 2] = Math.round((srcPng.rgba[si + 2] * sa + dst[di + 2] * da * inv / 255) / outA);
          dst[di + 3] = outA;
        }
      }
    }
  }
}

// Rasterize a 2D polygon onto a 1254×1254 binary mask using exact scanline even-odd fill.
function fillPolygonMask(mask, points) {
  if (!points || points.length < 3) return;
  let minY = canvas, maxY = 0;
  for (const [, y] of points) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const yStart = Math.max(0, Math.floor(minY));
  const yEnd = Math.min(canvas - 1, Math.ceil(maxY));
  const n = points.length;
  for (let y = yStart; y <= yEnd; y++) {
    const py = y + 0.5;
    const xs = [];
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if ((yi > py) !== (yj > py)) {
        xs.push(xi + ((py - yi) * (xj - xi)) / (yj - yi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k] - 0.5));
      const x1 = Math.min(canvas - 1, Math.floor(xs[k + 1] - 0.5));
      const row = y * canvas;
      for (let x = x0; x <= x1; x++) mask[row + x] = 1;
    }
  }
}

// Rasterize round brush/eraser strokes onto a 1254×1254 binary mask.
function applyStrokesToMask(mask, strokes, fit) {
  if (!strokes || strokes.length === 0) return;
  const avgScale = (Math.abs(fit.scaleX) + Math.abs(fit.scaleY)) / 2 || 1;
  const stampCircle = (cx, cy, r, val) => {
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(canvas - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(canvas - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - cy;
      const dy2 = dy * dy;
      const row = y * canvas;
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        if (dx * dx + dy2 <= r2) mask[row + x] = val;
      }
    }
  };
  for (const stroke of strokes) {
    if (!stroke.points || stroke.points.length === 0) continue;
    const val = stroke.mode === 'erase' ? 0 : 1;
    const r = Math.max(2, stroke.size * avgScale);
    const pts = stroke.points.map((pt) => baseToCanvasPoint(pt, fit));
    stampCircle(pts[0][0], pts[0][1], r, val);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const dist = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(dist / Math.max(1, r * 0.35)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        stampCircle(ax + (bx - ax) * t, ay + (by - ay) * t, r, val);
      }
    }
  }
}

function cropBounds(rgba) {
  let left = canvas, right = -1, top = canvas, bottom = -1;
  for (let y = 0; y < canvas; y++) {
    for (let x = 0; x < canvas; x++) {
      if (rgba[(y * canvas + x) * 4 + 3] < 1) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < left) return null;
  const w = right - left + 1;
  const h = bottom - top + 1;
  const cropped = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const start = ((top + y) * canvas + left) * 4;
    cropped.set(rgba.subarray(start, start + w * 4), y * w * 4);
  }
  return { frame: [left, top, w, h], png: encodeRgba(w, h, cropped, true) };
}

// Synthesize custom dynamic neck extension PNGs (all 6 skin palettes) matching web/necklineCanvas.ts verbatim!
function generateDynamicNeckExtension(headPng, templateId, params) {
  const spec = templateNeckSeamSpecs[templateId];
  let resolvedSeamY = Math.min(headPng.h - 2, Math.max(12, spec.seamY));
  const rowExtent = (y) => {
    if (y < 0 || y >= headPng.h) return null;
    let l = -1, r = -1;
    for (let x = 0; x < headPng.w; x++) {
      if (headPng.rgba[(y * headPng.w + x) * 4 + 3] >= 32) { if (l === -1) l = x; r = x; }
    }
    return l !== -1 ? [l, r] : null;
  };
  let seamSpan = rowExtent(resolvedSeamY);
  while (!seamSpan && resolvedSeamY > 400) {
    resolvedSeamY -= 2;
    seamSpan = rowExtent(resolvedSeamY);
  }
  if (!seamSpan) throw Error(`Cannot locate neck seam for ${templateId}`);
  const [seamL, seamR] = seamSpan;
  const seamW = seamR - seamL + 1;
  const seamCenter = (seamL + seamR) / 2;

  const depth = Math.max(12, Math.round(params.neckDepth));
  const overlapTop = 18;
  const startY = Math.max(0, Math.round(resolvedSeamY - overlapTop + params.neckOffsetY));
  const endY = Math.min(canvas - 1, Math.round(resolvedSeamY + depth + params.neckOffsetY));
  const scaledHalf = (seamW * params.neckWidth) / 2;
  const maxFlare = Math.max(0, params.neckTaper);
  const minX = Math.max(0, Math.floor(seamCenter + params.neckOffsetX - scaledHalf - maxFlare - 6));
  const maxX = Math.min(canvas - 1, Math.ceil(seamCenter + params.neckOffsetX + scaledHalf + maxFlare + 6));
  const boxW = maxX - minX + 1;
  const boxH = endY - startY + 1;
  const out = new Uint8Array(boxW * boxH * 4);
  const effectiveSeamY = resolvedSeamY + params.neckOffsetY;
  const centerX = seamCenter + params.neckOffsetX;

  for (let y = startY; y <= endY; y++) {
    const dy = y - effectiveSeamY;
    let dstL, dstR;
    if (dy <= 0) {
      const blendTop = Math.min(1, Math.max(0, (dy + overlapTop) / overlapTop));
      const baseRowY = Math.min(headPng.h - 1, Math.max(0, Math.round(resolvedSeamY + dy)));
      const baseSpan = rowExtent(baseRowY) ?? seamSpan;
      const baseHalf = (baseSpan[1] - baseSpan[0] + 1) / 2;
      const targetHalf = baseHalf * (1 - blendTop) + scaledHalf * blendTop;
      dstL = Math.round(centerX - targetHalf);
      dstR = Math.round(centerX + targetHalf);
    } else {
      const t = Math.min(1, dy / depth);
      const flare = params.neckTaper * Math.sin(Math.min(1, t * 1.15) * (Math.PI / 2));
      const bottomRound = t > 0.82 ? Math.pow((t - 0.82) / 0.18, 2) * (scaledHalf * 0.24) : 0;
      const half = Math.max(8, scaledHalf + flare - bottomRound);
      dstL = Math.round(centerX - half);
      dstR = Math.round(centerX + half);
    }
    if (dstR <= dstL + 4) continue;
    const dstW = dstR - dstL;
    const depthShade = dy > 0 ? 1 - 0.045 * Math.min(1, dy / depth) : 1;
    const bottomFade = y > endY - 4 ? (endY - y + 1) / 5 : 1;
    const srcRowY = dy <= 0 ? Math.min(headPng.h - 1, Math.max(0, Math.round(resolvedSeamY + dy))) : resolvedSeamY;
    const srcSpan = dy <= 0 ? (rowExtent(srcRowY) ?? seamSpan) : seamSpan;
    const [srcL, srcR] = srcSpan;
    const srcW = Math.max(1, srcR - srcL + 1);

    for (let x = dstL; x <= dstR; x++) {
      const ox = x - minX;
      const oy = y - startY;
      if (ox < 0 || ox >= boxW || oy < 0 || oy >= boxH) continue;
      const distL = x - dstL;
      const distR = dstR - x;
      let srcX;
      if (distL < 5) srcX = Math.min(srcR, srcL + distL);
      else if (distR < 5) srcX = Math.max(srcL, srcR - distR);
      else {
        const u = (x - (dstL + 5)) / Math.max(1, dstW - 10);
        srcX = Math.round((srcL + 5) + u * Math.max(1, (srcW - 1) - 10));
      }
      if (srcX < 0 || srcX >= headPng.w) continue;
      const si = (srcRowY * headPng.w + srcX) * 4;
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

// -----------------------------------------------------------------------------
// Explicit, deterministic mapping from every preview outfit -> gameplay choice!
// Preserves legacy basic indices (0=Formal Suit, 1=Blue Layers/Ribbon Blouse, etc.)
// and existing StyleItem IDs so existing player saves stay 100% compatible!
// -----------------------------------------------------------------------------
const basicOrderByTemplate = {
  'adult-male': [
    ['basic_formal_suit.png', 'Formal Suit'],
    ['basic_blue_layers.png', 'Blue Layers'],
    ['basic_black_tee.png', 'Black Tee'],
    ['basic_tee.png', 'Classic Tee'],
    ['basic_hoodie.png', 'Hoodie'],
    ['gray-shirt.png', 'Gray Shirt'],
    ['navy-polo-rugby.png', 'Navy Polo Rugby'],
    ['olive-field-jacket.png', 'Olive Field Jacket'],
  ],
  'adult-female': [
    ['basic_formal_suit.png', 'Formal Suit'],
    ['basic_blouse.png', 'Ribbon Blouse'],
    ['basic_halfzip.png', 'Half-Zip'],
    ['basic_hoodie.png', 'Hoodie'],
    ['basic_shirt.png', 'Lace Shirt'],
    ['basic_tee.png', 'Classic Tee'],
    ['navy-off-shoulder.png', 'Navy Off-Shoulder'],
  ],
  'mature-male': [
    ['basic_formal_suit.png', 'Formal Suit'],
    ['basic_blue_layers.png', 'Blue Layers'],
    ['basic_tee.png', 'Classic Tee'],
    ['green_jacket.png', 'Green Jacket'],
    ['polo_rugby.png', 'Polo Rugby'],
    ['tshirt.png', 'Everyday T-Shirt'],
  ],
  'elder-male': [
    ['basic_formal_suit.png', 'Formal Suit'],
    ['basic_blue_layers.png', 'Blue Layers'],
    ['basic_tee.png', 'Classic Tee'],
    ['green_jacket.png', 'Green Jacket'],
    ['polo_rugby.png', 'Polo Rugby'],
    ['tshirt.png', 'Everyday T-Shirt'],
  ],
  'mature-female': [
    ['basic_formal_suit.png', 'Formal Suit'],
    ['basic_hoodie.png', 'Hoodie'],
    ['blouse-maroon.png', 'Maroon Blouse'],
    ['cardigan.png', 'Cardigan'],
    ['red_dress.png', 'Red Dress'],
  ],
  'elder-female': [
    ['basic_formal_suit.png', 'Formal Suit'],
    ['basic_hoodie.png', 'Hoodie'],
    ['blouse-maroon.png', 'Maroon Blouse'],
    ['cardigan.png', 'Cardigan'],
    ['red_dress.png', 'Red Dress'],
  ],
  'infant-male': [
    ['bear_shirt.png', 'Bear Shirt'],
    ['brown_tshirt.png', 'Brown T-Shirt'],
    ['white_tee.png', 'White Tee'],
  ],
  'infant-female': [
    ['bear_shirt.png', 'Bear Shirt'],
    ['brown_tshirt.png', 'Brown T-Shirt'],
    ['white_tee.png', 'White Tee'],
  ],
  'child-male': [
    ['black-tee.png', 'Black Tee'],
    ['gray_hoodie.png', 'Gray Hoodie'],
    ['jacket.png', 'Jacket'],
    ['star-tee.png', 'Star Tee'],
  ],
  'teen-male': [
    ['black-tee.png', 'Black Tee'],
    ['gray_hoodie.png', 'Gray Hoodie'],
    ['jacket.png', 'Jacket'],
    ['star-tee.png', 'Star Tee'],
  ],
  'child-female': [
    ['hoodie.png', 'Hoodie'],
    ['shirt_cat.png', 'Cat Shirt'],
    ['white_tee.png', 'White Tee'],
    ['white_tee2.png', 'Classic White Tee'],
  ],
  'teen-female': [
    ['hoodie.png', 'Hoodie'],
    ['shirt_cat.png', 'Cat Shirt'],
    ['white_tee.png', 'White Tee'],
    ['white_tee2.png', 'Classic White Tee'],
  ],
};

// Maps (stageGroup, gender, fileName) -> StyleItem ID in src/data/personalStyle.ts
function wardrobeStyleItemId(entry) {
  const file = entry.sourceFile.split('/').at(-1);
  const { stage, gender } = entry;
  if (stage === 'infant') {
    const map = {
      'hoodie_bear.png': 'infant-hoodie-bear',
      'puffer_jacket.png': 'infant-puffer-jacket',
      'blue_hoodie.png': 'infant-blue-hoodie',
      'teddy_jacket.png': 'infant-teddy-jacket',
    };
    if (map[file]) return map[file];
  }
  if (stage === 'child' || stage === 'teen') {
    const map = {
      'choengsam-jacket.png': 'youth-choengsam-jacket',
      'ferrari-jacket.png': 'ferrari-jacket',
      'hoodie-dogpatch.png': 'youth-hoodie-dogpatch',
      'hoodie-miles.png': 'youth-hoodie-miles',
      'hoodie-spidergwen.png': 'female-spidergwen',
      'jacket.png': 'youth-jacket',
      'jersey-football.png': 'youth-jersey-football',
      'newjeans-jersey.png': 'female-newjeans-jersey',
      'puffer-jacket.png': 'youth-puffer-jacket',
    };
    if (map[file]) return map[file];
  }
  if (gender === 'man') {
    const map = {
      'black_jacket.png': 'black-jacket',
      'brown_jacket.png': 'brown-jacket',
      'ferrari_jacket.png': 'ferrari-jacket',
      'hoodie_itadori.png': 'itadori-hoodie',
      'hoodie_spiderman.png': 'spidey-hoodie',
      'manchester_united_jersey.png': 'manchester-united',
      'planet_jacket.png': 'planet-jacket',
      'polo_ralph_lauren.png': 'polo-ralph-lauren',
      'spider_shirt.png': 'spidey-shirt',
      'tie_tshirt.png': 'tie-tshirt',
      'tshirt.png': 'classic-tshirt',
      'ucurse_jacket.png': 'ucurse-jacket',
      'winter_jacket.png': 'winter-jacket',
    };
    if (map[file]) return map[file];
  }
  if (gender === 'woman') {
    const map = {
      'outfit_female_wardrobe_off_shoulder.png': 'female-off-shoulder',
      'outfit_female_wardrobe_sports_bra.png': 'female-sports-bra',
      'wardrobe_bape_hoodie.png': 'female-bape-hoodie',
      'wardrobe_blouse.png': 'female-blouse',
      'wardrobe_blouse_vintage.png': 'female-blouse-vintage',
      'wardrobe_brown_jacket.png': 'female-brown-jacket',
      'wardrobe_busta_jacket.png': 'female-busta-jacket',
      'wardrobe_dress.png': 'female-blue-dress',
      'wardrobe_ferrari.png': 'female-ferrari',
      'wardrobe_formal.png': 'female-formal-shirt',
      'wardrobe_hoodie.png': 'female-hoodie',
      'wardrobe_jacket.png': 'female-jacket',
      'wardrobe_luxury_tee_ysl.png': 'female-luxury-tee-ysl',
      'wardrobe_newjeans.png': 'female-newjeans-jersey',
      'wardrobe_planet_jacket.png': 'female-planet-jacket',
      'wardrobe_ralph_lauren.png': 'female-ralph-lauren',
      'wardrobe_shirt_tee.png': 'female-sailor-tee',
      'wardrobe_spidergwen.png': 'female-spidergwen',
      'wardrobe_trench_jacket.png': 'female-trench-jacket',
    };
    if (map[file]) return map[file];
  }
  throw Error(`Unmapped wardrobe entry: ${entry.id} (${entry.sourceFile})`);
}

// Track generated files to clean stale files cleanly and deduplicate identical baked PNGs by SHA-256!
const generatedGameplayFiles = new Set();
const pngPathByHash = new Map();
const bakedNeckExtensions = {}; // assetId -> { file, frame, templates }
const bakedEntries = [];
let writtenCount = 0;

function writeDedupedBakedPng(templateId, slot, slug, pngBuffer) {
  const hash = createHash('sha256').update(pngBuffer).digest('hex').slice(0, 14);
  const existing = pngPathByHash.get(hash);
  if (existing) {
    generatedGameplayFiles.add(existing);
    return existing;
  }
  const rel = `layers/gameplay-outfits/${templateId}/${slot}_${slug}_${hash.slice(0, 8)}.png`;
  if (writeBinaryIfChanged(join(avatarsRoot, rel), pngBuffer)) writtenCount++;
  pngPathByHash.set(hash, rel);
  generatedGameplayFiles.add(rel);
  return rel;
}

// Helper: copy shared Phase 2 template neck extension (6 skin palettes) into layers/aligned + layers/palettes when referenced
function ensureTemplateNeckExtension(fitGroup, templateId) {
  const assetId = `neck_ext_gameplay_${fitGroup.replace('-', '_')}`;
  const extMeta = neckExtensionAssets[fitGroup];
  if (!extMeta) throw Error(`Missing template neck extension for ${fitGroup}`);
  if (!bakedNeckExtensions[assetId]) {
    const baseFile = `layers/aligned/${assetId}.png`;
    for (const skin of avatarSkinTones) {
      const srcRel = extMeta.files[skin] ?? extMeta.files[0];
      const dstRel = skin === 0 ? baseFile : avatarVariantFile(baseFile, 'skin', skin);
      const data = readFileSync(join(avatarsRoot, srcRel));
      writeBinaryIfChanged(join(avatarsRoot, dstRel), data);
    }
    bakedNeckExtensions[assetId] = {
      id: assetId,
      label: `${fitGroup} neck extension`,
      file: baseFile,
      frame: extMeta.frame,
      templates: [templateId],
    };
  } else if (!bakedNeckExtensions[assetId].templates.includes(templateId)) {
    bakedNeckExtensions[assetId].templates.push(templateId);
  }
  return assetId;
}

// Helper: synthesize custom parameterized neck extension (6 skin palettes) into layers/aligned + layers/palettes
function ensureCustomNeckExtension(slug, templateId, necklineCfg) {
  const assetId = `neck_ext_custom_${slug}`;
  const tpl = avatarManifest.templates[templateId];
  const headAsset = avatarManifest.layers[tpl.base];
  const baseFile = `layers/aligned/${assetId}.png`;
  let frame;
  for (const skin of avatarSkinTones) {
    const headFile = skin === 0 ? headAsset.file : avatarVariantFile(headAsset.file, 'skin', skin);
    const headPng = loadPng(headFile);
    const gen = generateDynamicNeckExtension(headPng, templateId, necklineCfg);
    if (skin === 0) frame = gen.frame;
    const dstRel = skin === 0 ? baseFile : avatarVariantFile(baseFile, 'skin', skin);
    writeBinaryIfChanged(join(avatarsRoot, dstRel), gen.png);
  }
  bakedNeckExtensions[assetId] = {
    id: assetId,
    label: `${slug} neck extension`,
    file: baseFile,
    frame,
    templates: [templateId],
  };
  return { assetId, frame };
}

for (const entry of outfitPreviewCatalog) {
  const tid = entry.templateId;
  const tpl = avatarManifest.templates[tid];
  const key = outfitFitKey(tid, entry.id);
  const anatomy = outfitAnatomyProfiles[key];
  const savedFit = fitOverrides[key];
  const fit = savedFit ?? defaultOutfitFit(entry.id, tid, tpl);
  const necklineCfg = necklineOverrides[key];

  // Determine gameplay key (choice) & label
  const fileName = entry.sourceFile.split('/').at(-1);
  let choice;
  let label = entry.label;
  if (entry.category === 'basic') {
    const list = basicOrderByTemplate[tid];
    const idx = list.findIndex(([f]) => f === fileName);
    if (idx === -1) throw Error(`Basic outfit missing from basicOrderByTemplate[${tid}]: ${fileName}`);
    choice = String(idx);
    label = list[idx][1];
  } else if (entry.category === 'wardrobe') {
    choice = wardrobeStyleItemId(entry);
  } else {
    choice = entry.uniformContext;
  }

  const slug = slugify(`${tid}_${entry.category}_${choice}`);
  const outfitSrc = loadPng(entry.outfitFile);
  const collarSrc = entry.collarFile ? loadPng(entry.collarFile) : null;
  const fittedOutfitFrame = applyOutfitFitToFrame(entry.outfitFrame, fit);
  const fittedCollarFrame = entry.collarFrame ? applyOutfitFitToFrame(entry.collarFrame, fit) : null;

  const usesCustomFrontCollar = Boolean(necklineCfg?.frontCollarMaskEnabled);
  const isAdultFemale = tid === 'adult-female' || tid === 'mature-female' || tid === 'elder-female';
  const femaleUpper = isAdultFemale && anatomy?.upperBody ? anatomy.upperBody : undefined;

  let bakedOutfit;
  let bakedCollar = null;

  if (usesCustomFrontCollar) {
    // Exact Neckline Corrected Fit: Rear garment = full intact garment; Front collar = masked original pixels!
    const fullGarment = new Uint8Array(canvas * canvas * 4);
    blitFrameNearest(fullGarment, outfitSrc, fittedOutfitFrame);
    if (collarSrc && fittedCollarFrame) blitFrameNearest(fullGarment, collarSrc, fittedCollarFrame);
    bakedOutfit = cropBounds(fullGarment);

    const hasPoly = (necklineCfg.frontCollarPolygon?.length ?? 0) >= 3;
    const hasStrokes = (necklineCfg.frontCollarStrokes?.length ?? 0) > 0;
    if (hasPoly || hasStrokes) {
      const mask = new Uint8Array(canvas * canvas);
      if (hasPoly) {
        const canvasPoly = necklineCfg.frontCollarPolygon.map((pt) => baseToCanvasPoint(pt, fit));
        fillPolygonMask(mask, canvasPoly);
      }
      if (hasStrokes) {
        applyStrokesToMask(mask, necklineCfg.frontCollarStrokes, fit);
      }
      const frontBuf = new Uint8Array(canvas * canvas * 4);
      for (let p = 0; p < canvas * canvas; p++) {
        if (!mask[p]) continue;
        const i = p * 4;
        if (fullGarment[i + 3] < 1) continue;
        frontBuf[i] = fullGarment[i];
        frontBuf[i + 1] = fullGarment[i + 1];
        frontBuf[i + 2] = fullGarment[i + 2];
        frontBuf[i + 3] = fullGarment[i + 3];
      }
      bakedCollar = cropBounds(frontBuf);
    }
  } else {
    const outfitBuf = new Uint8Array(canvas * canvas * 4);
    blitFrameNearest(outfitBuf, outfitSrc, fittedOutfitFrame);
    bakedOutfit = cropBounds(outfitBuf);

    if (collarSrc && fittedCollarFrame) {
      const collarBuf = new Uint8Array(canvas * canvas * 4);
      blitFrameNearest(collarBuf, collarSrc, fittedCollarFrame);
      bakedCollar = cropBounds(collarBuf);
    }
  }

  if (!bakedOutfit) throw Error(`Empty baked outfit for ${key}`);

  const outfitFile = writeDedupedBakedPng(tid, 'outfit', slug, bakedOutfit.png);
  const collarFile = bakedCollar ? writeDedupedBakedPng(tid, 'collar', slug, bakedCollar.png) : undefined;

  // Polygon delta relative to anatomy basis fit (matches Avatar Preview verbatim)
  const polygonDelta = anatomy?.basisFit === 'saved-manual' && savedFit
    ? { offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1, pivotX: fit.pivotX, pivotY: fit.pivotY }
    : fit;

  // Upper body OR non-destructive Neck Extension (6 skin palettes)
  let upperBody;
  if (femaleUpper) {
    upperBody = {
      asset: femaleUpper.asset,
      exposedSkin: femaleUpper.exposedSkin,
      neckJoin: femaleUpper.neckJoin,
    };
  } else if (necklineCfg?.neckExtensionEnabled) {
    const { assetId, frame } = ensureCustomNeckExtension(slug, tid, necklineCfg);
    const [fx, fy, fw, fh] = frame;
    upperBody = {
      asset: assetId,
      exposedSkin: [[fx, fy], [fx + fw, fy], [fx + fw, fy + fh], [fx, fy + fh]],
      // No head neckJoin clip — head stays natural above neck extension!
    };
  } else if (anatomy?.neckExtension) {
    const assetId = ensureTemplateNeckExtension(anatomy.neckExtension.fitGroup, tid);
    const clip = applyOutfitFitToPolygon(anatomy.neckExtension.clipShape, polygonDelta, [canvas, canvas]);
    upperBody = {
      asset: assetId,
      exposedSkin: clip,
    };
  }

  // Head neckAperture (matches Avatar Preview verbatim: disabled when upperBody female neckJoin OR usesCustomFrontCollar!)
  const neckAperture = !femaleUpper && !usesCustomFrontCollar && anatomy?.neckAperture
    ? applyOutfitFitToPolygon(anatomy.neckAperture, polygonDelta, [canvas, canvas])
    : undefined;

  bakedEntries.push({
    id: `gp_${slug}`,
    templateId: tid,
    category: entry.category,
    choice,
    label,
    sourceFile: entry.sourceFile,
    outfitFile,
    outfitFrame: bakedOutfit.frame,
    ...(collarFile && bakedCollar ? { collarFile, collarFrame: bakedCollar.frame } : {}),
    ...(upperBody ? { upperBody } : {}),
    ...(neckAperture ? { neckAperture } : {}),
  });
}

// Clean up any stale files inside assets/avatars/layers/gameplay-outfits/
for (const file of walkPngs(gameplayOutDir)) {
  const rel = relative(avatarsRoot, file).replaceAll('\\', '/');
  if (!generatedGameplayFiles.has(rel)) unlinkSync(file);
}

// Build basic outfit labels table per template
const basicLabelsByTemplate = Object.fromEntries(
  Object.entries(basicOrderByTemplate).map(([tid, list]) => [tid, list.map(([, label]) => label)]),
);

const outTs = `// Generated by scripts/bake-gameplay-outfits.mjs.
// Baked Neckline Corrected Fit runtime outfits integrated into active gameplay.
// Preserves all original PNGs, user overrides, and legacy outfit compatibility.
import type { AvatarPoint, AvatarTemplateId } from './avatarManifest.ts';

export type BakedNeckExtensionAsset = {
  id: string;
  label: string;
  file: string;
  frame: readonly [number, number, number, number];
  templates: readonly AvatarTemplateId[];
};

export type BakedGameplayOutfit = {
  id: string;
  templateId: AvatarTemplateId;
  category: 'basic' | 'wardrobe' | 'uniforms';
  choice: string;
  label: string;
  sourceFile: string;
  outfitFile: string;
  outfitFrame: readonly [number, number, number, number];
  collarFile?: string;
  collarFrame?: readonly [number, number, number, number];
  upperBody?: { asset: string; exposedSkin: readonly AvatarPoint[]; neckJoin?: number };
  neckAperture?: readonly AvatarPoint[];
};

export const bakedBasicOutfitLabels: Readonly<Record<AvatarTemplateId, readonly string[]>> = ${JSON.stringify(basicLabelsByTemplate, null, 2)};

export const bakedNeckExtensionAssets: Readonly<Record<string, BakedNeckExtensionAsset>> = ${JSON.stringify(bakedNeckExtensions, null, 2)};

export const bakedGameplayOutfits: readonly BakedGameplayOutfit[] = ${JSON.stringify(bakedEntries, null, 2)};
`;

writeFileSync(join(repoRoot, 'src/portraits/bakedGameplayOutfits.ts'), outTs, 'utf8');

console.log('=== GAMEPLAY OUTFIT BAKING COMPLETE ===');
console.log(`Total baked entries: ${bakedEntries.length}`);
console.log(`Unique deduplicated gameplay PNGs: ${generatedGameplayFiles.size} (${writtenCount} newly written)`);
console.log(`Neck extension assets (×6 skin palettes): ${Object.keys(bakedNeckExtensions).length}`);
console.log(`With female upperBody: ${bakedEntries.filter((e) => e.upperBody?.asset === 'body_female_adult_upper').length}`);
console.log(`With neck extension: ${bakedEntries.filter((e) => e.upperBody && e.upperBody.asset !== 'body_female_adult_upper').length}`);
console.log(`With front collar: ${bakedEntries.filter((e) => e.collarFile).length}`);
