import type { AvatarPoint, AvatarTemplate, AvatarTemplateId } from './avatarManifest.ts';
import { outfitFitKey, roundFitValue } from './outfitFitConfig.ts';
import type { OutfitFitConfig } from './outfitFitConfig.ts';

export type FrontCollarBrushStroke = {
  mode: 'brush' | 'erase';
  size: number; // brush radius in 1254 × 1254 base-garment space
  points: readonly AvatarPoint[];
};

export type OutfitNecklineConfig = {
  assetId: string;
  templateId: AvatarTemplateId;
  neckExtensionEnabled: boolean;
  neckOffsetX: number;
  neckOffsetY: number;
  neckWidth: number;
  neckDepth: number;
  neckTaper: number;
  necklineMaskEnabled: boolean;
  /** Stored in canonical 1254 × 1254 base-garment coordinates (transformed once by active fit). */
  necklineMaskPoints: readonly AvatarPoint[];
  frontCollarMaskEnabled: boolean;
  /** Optional polygon region for front collar occlusion (1254 × 1254 base-garment space). */
  frontCollarPolygon: readonly AvatarPoint[];
  /** Optional brush & eraser strokes for pixel-level front collar occlusion (1254 × 1254 base-garment space). */
  frontCollarStrokes: readonly FrontCollarBrushStroke[];
  updatedAt?: string;
};

export type OutfitNecklineStore = {
  version: 1;
  necklines: Record<string, OutfitNecklineConfig>;
};

export const outfitNecklineApiPath = '/__mortal-outfit-necklines';
export const outfitNecklineStoragePath = 'src/portraits/outfitNecklineOverrides.json';
export const outfitNecklineLocalBackupKey = 'mortal.avatarPreview.outfitNecklineOverrides.v1';

export const necklineLimits = {
  offsetMin: -120,
  offsetMax: 120,
  widthMin: 0.6,
  widthMax: 1.5,
  depthMin: 12,
  depthMax: 200,
  taperMin: -24,
  taperMax: 85,
  brushMin: 6,
  brushMax: 90,
} as const;

export const templateNeckSeamSpecs: Record<AvatarTemplateId, { seamY: number; defaultDepth: number; defaultTaper: number; chinSafeOffset: number }> = {
  'infant-male': { seamY: 998, defaultDepth: 56, defaultTaper: 18, chinSafeOffset: 10 },
  'infant-female': { seamY: 990, defaultDepth: 56, defaultTaper: 18, chinSafeOffset: 10 },
  'child-male': { seamY: 948, defaultDepth: 74, defaultTaper: 26, chinSafeOffset: 12 },
  'child-female': { seamY: 966, defaultDepth: 74, defaultTaper: 26, chinSafeOffset: 12 },
  'teen-male': { seamY: 944, defaultDepth: 88, defaultTaper: 32, chinSafeOffset: 14 },
  'teen-female': { seamY: 944, defaultDepth: 88, defaultTaper: 32, chinSafeOffset: 14 },
  'adult-male': { seamY: 1018, defaultDepth: 112, defaultTaper: 36, chinSafeOffset: 14 },
  'mature-male': { seamY: 1018, defaultDepth: 112, defaultTaper: 36, chinSafeOffset: 14 },
  'elder-male': { seamY: 1018, defaultDepth: 112, defaultTaper: 36, chinSafeOffset: 14 },
  'adult-female': { seamY: 990, defaultDepth: 104, defaultTaper: 34, chinSafeOffset: 14 },
  'mature-female': { seamY: 990, defaultDepth: 104, defaultTaper: 34, chinSafeOffset: 14 },
  'elder-female': { seamY: 990, defaultDepth: 104, defaultTaper: 34, chinSafeOffset: 14 },
};

export type NecklineMaskShapeId =
  | 'crew'
  | 'v-neck'
  | 'polo'
  | 'shirt'
  | 'jacket'
  | 'hoodie'
  | 'turtleneck'
  | 'open'
  | 'off-shoulder';

export const necklineShapeLabels: Record<NecklineMaskShapeId, string> = {
  crew: 'Crew Neck',
  'v-neck': 'V-Neck',
  polo: 'Polo Collar',
  shirt: 'Shirt Collar',
  jacket: 'Jacket Collar',
  hoodie: 'Hoodie',
  turtleneck: 'Turtleneck',
  open: 'Open Neckline',
  'off-shoulder': 'Off-Shoulder',
};

/**
 * Generates an initial editable neckline mask polygon in live 1254 × 1254 canvas space
 * tailored to the active template's chin, collar, and neck anchors.
 */
export function buildNecklineShapePreset(
  shape: NecklineMaskShapeId,
  template: AvatarTemplate,
): readonly AvatarPoint[] {
  const cx = template.anchors.neck[0];
  const chinY = template.anchors.chin[1];
  const collarY = template.anchors.leftCollar[1];
  const neckY = template.anchors.neck[1];
  const half = Math.max(60, Math.round((template.anchors.rightCollar[0] - template.anchors.leftCollar[0]) / 2));
  const topY = Math.max(0, chinY - 4);

  switch (shape) {
    case 'v-neck':
      return [
        [cx - half, topY],
        [cx + half, topY],
        [cx + Math.round(half * 0.92), neckY + 12],
        [cx, neckY + 106],
        [cx - Math.round(half * 0.92), neckY + 12],
      ];
    case 'polo':
      return [
        [cx - half, topY],
        [cx + half, topY],
        [cx + Math.round(half * 0.84), collarY + 34],
        [cx + Math.round(half * 0.34), neckY + 62],
        [cx, neckY + 96],
        [cx - Math.round(half * 0.34), neckY + 62],
        [cx - Math.round(half * 0.84), collarY + 34],
      ];
    case 'shirt':
      return [
        [cx - half, topY],
        [cx + half, topY],
        [cx + Math.round(half * 0.86), collarY + 28],
        [cx + Math.round(half * 0.42), neckY + 56],
        [cx, neckY + 84],
        [cx - Math.round(half * 0.42), neckY + 56],
        [cx - Math.round(half * 0.86), collarY + 28],
      ];
    case 'jacket':
      return [
        [cx - Math.round(half * 0.95), topY],
        [cx + Math.round(half * 0.95), topY],
        [cx + Math.round(half * 0.88), collarY + 42],
        [cx + Math.round(half * 0.56), neckY + 68],
        [cx, neckY + 94],
        [cx - Math.round(half * 0.56), neckY + 68],
        [cx - Math.round(half * 0.88), collarY + 42],
      ];
    case 'hoodie':
      return [
        [cx - Math.round(half * 0.92), topY],
        [cx + Math.round(half * 0.92), topY],
        [cx + Math.round(half * 0.84), neckY + 10],
        [cx + Math.round(half * 0.45), neckY + 38],
        [cx, neckY + 48],
        [cx - Math.round(half * 0.45), neckY + 38],
        [cx - Math.round(half * 0.84), neckY + 10],
      ];
    case 'turtleneck':
      return [
        [cx - Math.round(half * 0.88), topY],
        [cx + Math.round(half * 0.88), topY],
        [cx + Math.round(half * 0.82), collarY + 6],
        [cx, collarY + 14],
        [cx - Math.round(half * 0.82), collarY + 6],
      ];
    case 'open':
      return [
        [cx - Math.round(half * 1.1), topY],
        [cx + Math.round(half * 1.1), topY],
        [cx + Math.round(half * 1.42), neckY + 26],
        [cx + Math.round(half * 0.95), neckY + 92],
        [cx, neckY + 114],
        [cx - Math.round(half * 0.95), neckY + 92],
        [cx - Math.round(half * 1.42), neckY + 26],
      ];
    case 'off-shoulder':
      return [
        [cx - Math.round(half * 1.25), topY],
        [cx + Math.round(half * 1.25), topY],
        [cx + Math.round(half * 1.95), neckY + 34],
        [cx + Math.round(half * 1.75), neckY + 86],
        [cx, neckY + 96],
        [cx - Math.round(half * 1.75), neckY + 86],
        [cx - Math.round(half * 1.95), neckY + 34],
      ];
    case 'crew':
    default:
      return [
        [cx - half, topY],
        [cx + half, topY],
        [cx + Math.round(half * 0.98), neckY + 14],
        [cx + Math.round(half * 0.62), neckY + 52],
        [cx, neckY + 66],
        [cx - Math.round(half * 0.62), neckY + 52],
        [cx - Math.round(half * 0.98), neckY + 14],
      ];
  }
}

/**
 * Generates an initial front-collar occlusion polygon positioned across the lower collar/lapels
 * in live 1254 × 1254 canvas space.
 */
export function buildDefaultFrontCollarPolygon(template: AvatarTemplate): readonly AvatarPoint[] {
  const cx = template.anchors.neck[0];
  const collarY = template.anchors.leftCollar[1];
  const neckY = template.anchors.neck[1];
  const half = Math.max(85, Math.round((template.anchors.rightCollar[0] - template.anchors.leftCollar[0]) / 2));
  return [
    [cx - Math.round(half * 1.55), collarY + 28],
    [cx - Math.round(half * 0.78), neckY + 20],
    [cx, neckY + 64],
    [cx + Math.round(half * 0.78), neckY + 20],
    [cx + Math.round(half * 1.55), collarY + 28],
    [cx + Math.round(half * 1.75), Math.min(1254, neckY + 220)],
    [cx - Math.round(half * 1.75), Math.min(1254, neckY + 220)],
  ];
}

export function defaultOutfitNecklineConfig(
  assetId: string,
  templateId: AvatarTemplateId,
): OutfitNecklineConfig {
  const spec = templateNeckSeamSpecs[templateId];
  return {
    assetId,
    templateId,
    neckExtensionEnabled: false,
    neckOffsetX: 0,
    neckOffsetY: 0,
    neckWidth: 1,
    neckDepth: spec.defaultDepth,
    neckTaper: spec.defaultTaper,
    necklineMaskEnabled: false,
    necklineMaskPoints: [],
    frontCollarMaskEnabled: false,
    frontCollarPolygon: [],
    frontCollarStrokes: [],
  };
}

export function isNecklineConfigEmpty(config: OutfitNecklineConfig): boolean {
  return !config.neckExtensionEnabled
    && !config.necklineMaskEnabled
    && !config.frontCollarMaskEnabled
    && config.necklineMaskPoints.length === 0
    && config.frontCollarPolygon.length === 0
    && config.frontCollarStrokes.length === 0;
}

export function hasAnyActiveNecklineOverride(config?: OutfitNecklineConfig): boolean {
  if (!config) return false;
  return config.neckExtensionEnabled || config.necklineMaskEnabled || config.frontCollarMaskEnabled;
}

/**
 * Forward transform: base-garment 1254 × 1254 coordinates -> live fitted 1254 × 1254 canvas coordinates.
 * Applied ONCE at render time so mask coordinates stay locked to outfit offset/scale without double transformation.
 */
export function baseToCanvasPoint(
  [bx, by]: AvatarPoint,
  fit: Pick<OutfitFitConfig, 'offsetX' | 'offsetY' | 'scaleX' | 'scaleY' | 'pivotX' | 'pivotY'>,
): AvatarPoint {
  return [
    roundFitValue(fit.pivotX + (bx - fit.pivotX) * fit.scaleX + fit.offsetX, 2),
    roundFitValue(fit.pivotY + (by - fit.pivotY) * fit.scaleY + fit.offsetY, 2),
  ];
}

/**
 * Inverse transform: live fitted 1254 × 1254 canvas coordinates -> canonical base-garment 1254 × 1254 coordinates.
 */
export function canvasToBasePoint(
  [cx, cy]: AvatarPoint,
  fit: Pick<OutfitFitConfig, 'offsetX' | 'offsetY' | 'scaleX' | 'scaleY' | 'pivotX' | 'pivotY'>,
): AvatarPoint {
  const sx = Math.abs(fit.scaleX) > 1e-4 ? fit.scaleX : 1;
  const sy = Math.abs(fit.scaleY) > 1e-4 ? fit.scaleY : 1;
  return [
    roundFitValue(fit.pivotX + (cx - fit.pivotX - fit.offsetX) / sx, 2),
    roundFitValue(fit.pivotY + (cy - fit.pivotY - fit.offsetY) / sy, 2),
  ];
}

export function baseToCanvasPolygon(
  points: readonly AvatarPoint[],
  fit: Pick<OutfitFitConfig, 'offsetX' | 'offsetY' | 'scaleX' | 'scaleY' | 'pivotX' | 'pivotY'>,
): readonly AvatarPoint[] {
  return points.map((pt) => baseToCanvasPoint(pt, fit));
}

export function canvasToBasePolygon(
  points: readonly AvatarPoint[],
  fit: Pick<OutfitFitConfig, 'offsetX' | 'offsetY' | 'scaleX' | 'scaleY' | 'pivotX' | 'pivotY'>,
): readonly AvatarPoint[] {
  return points.map((pt) => canvasToBasePoint(pt, fit));
}

export function clampNeckOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return roundFitValue(Math.min(necklineLimits.offsetMax, Math.max(necklineLimits.offsetMin, value)), 2);
}

export function clampNeckWidth(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return roundFitValue(Math.min(necklineLimits.widthMax, Math.max(necklineLimits.widthMin, value)), 3);
}

export function clampNeckDepth(value: number): number {
  if (!Number.isFinite(value)) return 96;
  return roundFitValue(Math.min(necklineLimits.depthMax, Math.max(necklineLimits.depthMin, value)), 1);
}

export function clampNeckTaper(value: number): number {
  if (!Number.isFinite(value)) return 30;
  return roundFitValue(Math.min(necklineLimits.taperMax, Math.max(necklineLimits.taperMin, value)), 1);
}

function pointsEqual(a: readonly AvatarPoint[], b: readonly AvatarPoint[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i]![0] - b[i]![0]) > 1e-3 || Math.abs(a[i]![1] - b[i]![1]) > 1e-3) return false;
  }
  return true;
}

function strokesEqual(a: readonly FrontCollarBrushStroke[], b: readonly FrontCollarBrushStroke[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const sa = a[i]!;
    const sb = b[i]!;
    if (sa.mode !== sb.mode || Math.abs(sa.size - sb.size) > 1e-3 || !pointsEqual(sa.points, sb.points)) return false;
  }
  return true;
}

export function necklineConfigEquals(a: OutfitNecklineConfig, b: OutfitNecklineConfig): boolean {
  return a.assetId === b.assetId
    && a.templateId === b.templateId
    && a.neckExtensionEnabled === b.neckExtensionEnabled
    && Math.abs(a.neckOffsetX - b.neckOffsetX) < 1e-3
    && Math.abs(a.neckOffsetY - b.neckOffsetY) < 1e-3
    && Math.abs(a.neckWidth - b.neckWidth) < 1e-4
    && Math.abs(a.neckDepth - b.neckDepth) < 1e-3
    && Math.abs(a.neckTaper - b.neckTaper) < 1e-3
    && a.necklineMaskEnabled === b.necklineMaskEnabled
    && pointsEqual(a.necklineMaskPoints, b.necklineMaskPoints)
    && a.frontCollarMaskEnabled === b.frontCollarMaskEnabled
    && pointsEqual(a.frontCollarPolygon, b.frontCollarPolygon)
    && strokesEqual(a.frontCollarStrokes, b.frontCollarStrokes);
}

const validTemplatePattern = /^(?:infant|child|teen|adult|mature|elder)-(?:male|female)$/;

function sanitizePoints(raw: unknown): AvatarPoint[] {
  if (!Array.isArray(raw)) return [];
  const out: AvatarPoint[] = [];
  for (const pt of raw) {
    if (Array.isArray(pt) && pt.length === 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1]))) {
      out.push([roundFitValue(Number(pt[0]), 2), roundFitValue(Number(pt[1]), 2)]);
    }
  }
  return out;
}

function sanitizeStrokes(raw: unknown): FrontCollarBrushStroke[] {
  if (!Array.isArray(raw)) return [];
  const out: FrontCollarBrushStroke[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const mode = rec.mode === 'erase' ? 'erase' : 'brush';
    const size = roundFitValue(Math.min(necklineLimits.brushMax, Math.max(necklineLimits.brushMin, Number(rec.size ?? 24))), 1);
    const points = sanitizePoints(rec.points);
    if (points.length > 0) out.push({ mode, size, points });
  }
  return out;
}

export function sanitizeOutfitNecklineConfig(raw: unknown): OutfitNecklineConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.assetId !== 'string' || !rec.assetId.trim()) return undefined;
  if (typeof rec.templateId !== 'string' || !validTemplatePattern.test(rec.templateId)) return undefined;
  const templateId = rec.templateId as AvatarTemplateId;
  const spec = templateNeckSeamSpecs[templateId];
  const clean: OutfitNecklineConfig = {
    assetId: rec.assetId.trim(),
    templateId,
    neckExtensionEnabled: Boolean(rec.neckExtensionEnabled),
    neckOffsetX: clampNeckOffset(Number(rec.neckOffsetX ?? 0)),
    neckOffsetY: clampNeckOffset(Number(rec.neckOffsetY ?? 0)),
    neckWidth: clampNeckWidth(Number(rec.neckWidth ?? 1)),
    neckDepth: clampNeckDepth(Number(rec.neckDepth ?? spec.defaultDepth)),
    neckTaper: clampNeckTaper(Number(rec.neckTaper ?? spec.defaultTaper)),
    necklineMaskEnabled: Boolean(rec.necklineMaskEnabled),
    necklineMaskPoints: sanitizePoints(rec.necklineMaskPoints),
    frontCollarMaskEnabled: Boolean(rec.frontCollarMaskEnabled),
    frontCollarPolygon: sanitizePoints(rec.frontCollarPolygon),
    frontCollarStrokes: sanitizeStrokes(rec.frontCollarStrokes),
  };
  if (typeof rec.updatedAt === 'string' && rec.updatedAt.trim()) clean.updatedAt = rec.updatedAt;
  return clean;
}

export function sanitizeOutfitNecklineStore(raw: unknown): OutfitNecklineStore {
  const necklines: Record<string, OutfitNecklineConfig> = {};
  if (!raw || typeof raw !== 'object') return { version: 1, necklines };
  const rec = raw as Record<string, unknown>;
  const list = rec.necklines && typeof rec.necklines === 'object'
    ? Object.values(rec.necklines as Record<string, unknown>)
    : Array.isArray(raw)
      ? raw
      : [];
  for (const item of list) {
    const clean = sanitizeOutfitNecklineConfig(item);
    if (!clean) continue;
    necklines[outfitFitKey(clean.templateId, clean.assetId)] = clean;
  }
  return { version: 1, necklines };
}
