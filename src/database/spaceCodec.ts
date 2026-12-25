import { isCity, isCountryId } from '../data/geography.ts';
import { astronautRanks, spaceEndReasons } from '../engine/spaceTypes.ts';
import type { Life } from '../engine/types.ts';

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const str = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

function validRecord(item: unknown, life: Life, active: boolean): boolean {
  if (!rec(item)) return false;
  if (!str(item.agencyName, 80) || !isCountryId(item.country) || !isCity(item.city)) return false;
  if (!astronautRanks.includes(item.rank as never)) return false;
  if (!int(item.startYear, life.character.birthYear, life.year)) return false;
  if (!int(item.yearsServed, 0, 80) || !int(item.readiness, 0, 100) || !int(item.performance, 0, 100)) return false;
  if (!int(item.missionsCompleted, 0, 200) || !int(item.moonWalks, 0, 100) || !int(item.marsLandings, 0, 100)) return false;
  if (!int(item.medals, 0, 100) || !int(item.salary, 1)) return false;
  if (active) return item.endYear === undefined && item.endReason === undefined;
  return int(item.endYear, item.startYear, life.year) && spaceEndReasons.includes(item.endReason as never);
}

export function validateSpace(life: Life): boolean {
  const state: unknown = life.space;
  if (state === undefined) return true;
  if (!rec(state)) return false;
  if (state.active !== null && !validRecord(state.active, life, true)) return false;
  if (!Array.isArray(state.history) || state.history.length > 20) return false;
  if (!state.history.every((item) => validRecord(item, life, false))) return false;
  if (!int(state.tourismFlights, 0, 100)) return false;
  for (const key of ['lastApplyYear', 'lastTrainYear', 'lastMissionYear', 'lastTourismYear'] as const) {
    if (state[key] !== undefined && !int(state[key], life.character.birthYear, life.year)) return false;
  }
  return true;
}
