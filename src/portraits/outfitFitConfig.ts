import type { AvatarPoint, AvatarTemplate, AvatarTemplateId } from './avatarManifest';
import type { AvatarFrame } from './avatarScene';

export type OutfitFitConfig = {
  assetId: string;
  templateId: AvatarTemplateId;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  pivotX: number;
  pivotY: number;
  updatedAt?: string;
};

export type OutfitFitStore = {
  version: 1;
  fits: Record<string, OutfitFitConfig>;
};

export const outfitFitApiPath = '/__mortal-outfit-fits';
export const outfitFitStoragePath = 'src/portraits/outfitFitOverrides.json';
export const outfitFitLocalBackupKey = 'mortal.avatarPreview.outfitFitOverrides.v1';

export const outfitFitLimits = {
  offsetMin: -300,
  offsetMax: 300,
  scaleMin: 0.5,
  scaleMax: 1.6,
} as const;

export function outfitFitKey(templateId: AvatarTemplateId, assetId: string): string {
  return `${templateId}::${assetId}`;
}

export function roundFitValue(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clampFitOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return roundFitValue(Math.min(outfitFitLimits.offsetMax, Math.max(outfitFitLimits.offsetMin, value)), 2);
}

export function clampFitScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return roundFitValue(Math.min(outfitFitLimits.scaleMax, Math.max(outfitFitLimits.scaleMin, value)), 4);
}

export function clampFitPivot(value: number, max: number): number {
  if (!Number.isFinite(value)) return Math.round(max / 2);
  return roundFitValue(Math.min(max, Math.max(0, value)), 2);
}

export function defaultOutfitFit(assetId: string, templateId: AvatarTemplateId, template: AvatarTemplate): OutfitFitConfig {
  const [pivotX, pivotY] = template.anchors.neck;
  return {
    assetId,
    templateId,
    offsetX: 0,
    offsetY: 0,
    scaleX: 1,
    scaleY: 1,
    pivotX,
    pivotY,
  };
}

export function isDefaultOutfitFit(fit: OutfitFitConfig, baseline: OutfitFitConfig): boolean {
  return fitEquals(fit, baseline);
}

export function fitEquals(a: OutfitFitConfig, b: OutfitFitConfig): boolean {
  return a.assetId === b.assetId
    && a.templateId === b.templateId
    && Math.abs(a.offsetX - b.offsetX) < 1e-4
    && Math.abs(a.offsetY - b.offsetY) < 1e-4
    && Math.abs(a.scaleX - b.scaleX) < 1e-4
    && Math.abs(a.scaleY - b.scaleY) < 1e-4
    && Math.abs(a.pivotX - b.pivotX) < 1e-4
    && Math.abs(a.pivotY - b.pivotY) < 1e-4;
}

/**
 * Applies non-destructive outfit transform in native 1254 × 1254 px canvas coordinates
 * using the template neckline pivot rather than the canvas center.
 */
export function applyOutfitFitToFrame(
  frame: readonly [number, number, number, number],
  fit: Pick<OutfitFitConfig, 'offsetX' | 'offsetY' | 'scaleX' | 'scaleY' | 'pivotX' | 'pivotY'>,
): AvatarFrame {
  const [x, y, width, height] = frame;
  return {
    x: roundFitValue(fit.pivotX + (x - fit.pivotX) * fit.scaleX + fit.offsetX, 3),
    y: roundFitValue(fit.pivotY + (y - fit.pivotY) * fit.scaleY + fit.offsetY, 3),
    width: roundFitValue(width * fit.scaleX, 3),
    height: roundFitValue(height * fit.scaleY, 3),
  };
}

/**
 * Keeps head neck-aperture polygons aligned with adjusted outfit coordinates.
 */
export function applyOutfitFitToPolygon(
  points: readonly AvatarPoint[],
  fit: Pick<OutfitFitConfig, 'offsetX' | 'offsetY' | 'scaleX' | 'scaleY' | 'pivotX' | 'pivotY'>,
  [canvasWidth, canvasHeight]: readonly [number, number],
): readonly AvatarPoint[] {
  return points.map(([px, py]) => [
    Math.min(canvasWidth, Math.max(0, roundFitValue(fit.pivotX + (px - fit.pivotX) * fit.scaleX + fit.offsetX, 2))),
    Math.min(canvasHeight, Math.max(0, roundFitValue(fit.pivotY + (py - fit.pivotY) * fit.scaleY + fit.offsetY, 2))),
  ] as const);
}

const validTemplatePattern = /^(?:infant|child|teen|adult|mature|elder)-(?:male|female)$/;

export function sanitizeOutfitFitEntry(raw: unknown): OutfitFitConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const record = raw as Record<string, unknown>;
  if (typeof record.assetId !== 'string' || !record.assetId.trim()) return undefined;
  if (typeof record.templateId !== 'string' || !validTemplatePattern.test(record.templateId)) return undefined;
  const entry: OutfitFitConfig = {
    assetId: record.assetId.trim(),
    templateId: record.templateId as AvatarTemplateId,
    offsetX: clampFitOffset(Number(record.offsetX ?? 0)),
    offsetY: clampFitOffset(Number(record.offsetY ?? 0)),
    scaleX: clampFitScale(Number(record.scaleX ?? 1)),
    scaleY: clampFitScale(Number(record.scaleY ?? 1)),
    pivotX: clampFitPivot(Number(record.pivotX ?? 627), 1254),
    pivotY: clampFitPivot(Number(record.pivotY ?? 1000), 1254),
  };
  if (typeof record.updatedAt === 'string' && record.updatedAt.trim()) {
    entry.updatedAt = record.updatedAt;
  }
  return entry;
}

export function sanitizeOutfitFitStore(raw: unknown): OutfitFitStore {
  const fits: Record<string, OutfitFitConfig> = {};
  if (!raw || typeof raw !== 'object') return { version: 1, fits };
  const record = raw as Record<string, unknown>;
  const sourceFits = record.fits && typeof record.fits === 'object'
    ? Object.values(record.fits as Record<string, unknown>)
    : Array.isArray(raw)
      ? raw
      : [];
  for (const item of sourceFits) {
    const clean = sanitizeOutfitFitEntry(item);
    if (!clean) continue;
    fits[outfitFitKey(clean.templateId, clean.assetId)] = clean;
  }
  return { version: 1, fits };
}

/**
 * Template-specific shoulder guide bounds in 1254 × 1254 px canvas coordinates,
 * derived from Mortal's age/gender anatomical templates.
 */
export const templateShoulderGuides: Record<AvatarTemplateId, { leftX: number; rightX: number; shoulderY: number; necklineY: number }> = {
  'adult-male': { leftX: 256, rightX: 996, shoulderY: 1086, necklineY: 1011 },
  'mature-male': { leftX: 256, rightX: 996, shoulderY: 1086, necklineY: 1011 },
  'elder-male': { leftX: 256, rightX: 996, shoulderY: 1086, necklineY: 1011 },
  'adult-female': { leftX: 286, rightX: 968, shoulderY: 1072, necklineY: 1000 },
  'mature-female': { leftX: 286, rightX: 968, shoulderY: 1072, necklineY: 1000 },
  'elder-female': { leftX: 286, rightX: 968, shoulderY: 1072, necklineY: 1000 },
  'teen-male': { leftX: 320, rightX: 934, shoulderY: 1054, necklineY: 999 },
  'teen-female': { leftX: 314, rightX: 938, shoulderY: 1056, necklineY: 999 },
  'child-male': { leftX: 382, rightX: 876, shoulderY: 1044, necklineY: 975 },
  'child-female': { leftX: 362, rightX: 896, shoulderY: 1068, necklineY: 1005 },
  'infant-male': { leftX: 400, rightX: 854, shoulderY: 1094, necklineY: 1024 },
  'infant-female': { leftX: 396, rightX: 858, shoulderY: 1086, necklineY: 1012 },
};
