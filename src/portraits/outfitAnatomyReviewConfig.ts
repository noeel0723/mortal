import type { AvatarTemplateId } from './avatarManifest';
import { outfitFitKey } from './outfitFitConfig';

export type OutfitAnatomyReviewStatus =
  | 'pending-review'
  | 'anatomy-approved'
  | 'requires-manual-fit'
  | 'requires-neckline-correction'
  | 'requires-body-asset'
  | 'requires-artwork-revision';

export type OutfitAnatomyReviewRecord = {
  assetId: string;
  templateId: AvatarTemplateId;
  status: OutfitAnatomyReviewStatus;
  note?: string;
  updatedAt?: string;
};

export type OutfitAnatomyReviewStore = {
  version: 1;
  reviews: Record<string, OutfitAnatomyReviewRecord>;
};

export const outfitAnatomyReviewApiPath = '/__mortal-outfit-anatomy-reviews';
export const outfitAnatomyReviewStoragePath = 'src/portraits/outfitAnatomyReviews.json';
export const outfitAnatomyReviewLocalBackupKey = 'mortal.avatarPreview.outfitAnatomyReviews.v1';

export const anatomyReviewStatusOrder: readonly OutfitAnatomyReviewStatus[] = [
  'pending-review',
  'anatomy-approved',
  'requires-manual-fit',
  'requires-neckline-correction',
  'requires-body-asset',
  'requires-artwork-revision',
];

export const anatomyReviewStatusLabels: Record<OutfitAnatomyReviewStatus, string> = {
  'pending-review': 'Pending Review',
  'anatomy-approved': 'Anatomy Approved',
  'requires-manual-fit': 'Requires Manual Fit',
  'requires-neckline-correction': 'Requires Neckline Correction',
  'requires-body-asset': 'Requires Body Asset',
  'requires-artwork-revision': 'Requires Artwork Revision',
};

const validStatuses = new Set<string>(anatomyReviewStatusOrder);
const validTemplatePattern = /^(?:infant|child|teen|adult|mature|elder)-(?:male|female)$/;

export function sanitizeAnatomyReviewRecord(raw: unknown): OutfitAnatomyReviewRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.assetId !== 'string' || !r.assetId.trim()) return undefined;
  if (typeof r.templateId !== 'string' || !validTemplatePattern.test(r.templateId)) return undefined;
  if (typeof r.status !== 'string' || !validStatuses.has(r.status)) return undefined;
  const record: OutfitAnatomyReviewRecord = {
    assetId: r.assetId.trim(),
    templateId: r.templateId as AvatarTemplateId,
    status: r.status as OutfitAnatomyReviewStatus,
  };
  if (typeof r.note === 'string' && r.note.trim()) record.note = r.note.trim();
  if (typeof r.updatedAt === 'string' && r.updatedAt.trim()) record.updatedAt = r.updatedAt;
  return record;
}

export function sanitizeAnatomyReviewStore(raw: unknown): OutfitAnatomyReviewStore {
  const reviews: Record<string, OutfitAnatomyReviewRecord> = {};
  if (!raw || typeof raw !== 'object') return { version: 1, reviews };
  const record = raw as Record<string, unknown>;
  const source = record.reviews && typeof record.reviews === 'object'
    ? Object.values(record.reviews as Record<string, unknown>)
    : Array.isArray(raw)
      ? raw
      : [];
  for (const item of source) {
    const clean = sanitizeAnatomyReviewRecord(item);
    if (!clean) continue;
    reviews[outfitFitKey(clean.templateId, clean.assetId)] = clean;
  }
  return { version: 1, reviews };
}
