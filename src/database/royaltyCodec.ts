import { isCountryId } from '../data/geography.ts';
import { royalRanks } from '../engine/royaltyTypes.ts';
import type { Life } from '../engine/types.ts';

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const str = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const validEndReasons = new Set(['abdicated', 'deposed', 'emigrated', 'incarcerated', 'died']);

export function validateRoyalty(life: Life): boolean {
  const state: unknown = life.royalty;
  if (state === undefined) return true;
  if (!rec(state)) return false;
  if (!str(state.houseName, 120) || !isCountryId(state.country)) return false;
  if (!royalRanks.includes(state.rank as never)) return false;
  if (state.origin !== 'birth' && state.origin !== 'marriage') return false;
  if (!int(state.respect, 0, 100) || !int(state.stipendAnnual, 1)) return false;
  if (!int(state.startedYear, life.character.birthYear, life.year)) return false;
  if (!int(state.yearsReigned, 0, 130) || !int(state.decreesIssued, 0, 200) || !int(state.publicServices, 0, 200)) return false;
  if (typeof state.active !== 'boolean') return false;
  if (state.active) {
    if (state.endedYear !== undefined || state.endReason !== undefined) return false;
  } else {
    if (!int(state.endedYear, state.startedYear, life.year)) return false;
    if (typeof state.endReason !== 'string' || !validEndReasons.has(state.endReason)) return false;
  }
  for (const key of ['lastServiceYear', 'lastDecreeYear', 'lastBanquetYear', 'lastGalaYear'] as const) {
    if (state[key] !== undefined && !int(state[key], life.character.birthYear, life.year)) return false;
  }
  return true;
}
