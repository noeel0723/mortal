import { mogulProjectTiers, mogulStudioKinds } from '../engine/mogulTypes.ts';
import type { Life } from '../engine/types.ts';

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const str = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

function validStudio(item: unknown, life: Life): boolean {
  if (!rec(item)) return false;
  if (!str(item.id, 60) || !mogulStudioKinds.includes(item.kind as never) || !str(item.name, 60)) return false;
  if (!int(item.foundedYear, life.character.birthYear, life.year)) return false;
  if (!int(item.reputation, 0, 100) || !int(item.valuation, 0) || !int(item.awards, 0, 200)) return false;
  if (!int(item.lifetimeProfit, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER) || typeof item.active !== 'boolean') return false;
  if (item.lastRecruitYear !== undefined && !int(item.lastRecruitYear, item.foundedYear, life.year)) return false;
  if (item.lastProjectYear !== undefined && !int(item.lastProjectYear, item.foundedYear, life.year)) return false;
  if (item.soldYear !== undefined && !int(item.soldYear, item.foundedYear, life.year)) return false;
  if (item.saleProceeds !== undefined && !int(item.saleProceeds, 0)) return false;

  if (!Array.isArray(item.roster) || item.roster.length > 8) return false;
  for (const star of item.roster) {
    if (!rec(star) || !str(star.id, 60) || !str(star.name, 80) || !str(star.role, 40)) return false;
    if (!int(star.talentRating, 0, 100) || !int(star.starPower, 0, 100) || !int(star.annualFee, 0)) return false;
    if (!int(star.signedYear, item.foundedYear, life.year)) return false;
  }

  if (!Array.isArray(item.productions) || item.productions.length > 25) return false;
  for (const prod of item.productions) {
    if (!rec(prod) || !str(prod.id, 60) || !int(prod.year, item.foundedYear, life.year)) return false;
    if (!str(prod.title, 80) || !mogulProjectTiers.includes(prod.tier as never) || !str(prod.leadTalent, 80)) return false;
    if (!int(prod.budget, 0) || !int(prod.grossRevenue, 0) || !int(prod.netProfit, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)) return false;
    if (!int(prod.reception, 0, 100) || typeof prod.awardWon !== 'boolean') return false;
  }
  return true;
}

export function validateMogul(life: Life): boolean {
  const state: unknown = life.mogul;
  if (state === undefined) return true;
  if (!rec(state)) return false;
  if (state.studio !== null && !validStudio(state.studio, life)) return false;
  if (!Array.isArray(state.history) || state.history.length > 20) return false;
  return state.history.every((s) => validStudio(s, life));
}
