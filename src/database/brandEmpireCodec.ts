import {
  brandDealCategories,
  brandDealEndReasons,
  personalBrandCategories,
  publicistTiers,
} from '../engine/brandEmpireTypes.ts';
import type { Life } from '../engine/types.ts';

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const str = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

export function validateBrandEmpire(life: Life): boolean {
  const state: unknown = life.brandEmpire;
  if (state === undefined) return true;
  if (!rec(state)) return false;
  if (!Array.isArray(state.deals) || state.deals.length > 60) return false;
  if (!Array.isArray(state.brands) || state.brands.length > 30) return false;
  if (!publicistTiers.includes(state.publicist as never)) return false;
  if (state.lastDealYear !== undefined && !int(state.lastDealYear, life.character.birthYear, life.year)) return false;
  if (state.lastPaparazziYear !== undefined && !int(state.lastPaparazziYear, life.character.birthYear, life.year)) return false;

  const dealIds = new Set<string>();
  for (const deal of state.deals) {
    if (!rec(deal) || !str(deal.id, 60) || dealIds.has(deal.id)) return false;
    dealIds.add(deal.id);
    if (!brandDealCategories.includes(deal.category as never)) return false;
    if (!str(deal.brandName, 80)) return false;
    if (!int(deal.annualPay, 1) || !int(deal.signedYear, life.character.birthYear, life.year)) return false;
    if (!int(deal.endsYear, deal.signedYear, deal.signedYear + 10) || typeof deal.active !== 'boolean') return false;
    if (deal.endedYear !== undefined && !int(deal.endedYear, deal.signedYear, life.year)) return false;
    if (deal.endReason !== undefined && !brandDealEndReasons.includes(deal.endReason as never)) return false;
  }

  const brandIds = new Set<string>();
  for (const brand of state.brands) {
    if (!rec(brand) || !str(brand.id, 60) || brandIds.has(brand.id)) return false;
    brandIds.add(brand.id);
    if (!personalBrandCategories.includes(brand.category as never)) return false;
    if (!str(brand.name, 60)) return false;
    if (!int(brand.launchedYear, life.character.birthYear, life.year) || typeof brand.active !== 'boolean') return false;
    if (!int(brand.lifetimeProfit, 0)) return false;
    if (brand.lastCampaignYear !== undefined && !int(brand.lastCampaignYear, brand.launchedYear, life.year)) return false;
    if (brand.soldYear !== undefined && !int(brand.soldYear, brand.launchedYear, life.year)) return false;
    if (brand.saleProceeds !== undefined && !int(brand.saleProceeds, 0)) return false;
  }
  return true;
}
