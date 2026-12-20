import { isCity, isCountryId } from '../data/geography.ts';
import {
  agencyRanks,
  enlistedRanks,
  militaryBranches,
  militaryTracks,
  officerRanks,
} from '../engine/serviceTypes.ts';
import type { Life } from '../engine/types.ts';

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const str = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const validEndReasons = new Set(['retired', 'discharged', 'burned', 'incarcerated', 'emigrated', 'transferred', 'died']);

function validServiceRecord(item: unknown, life: Life, active: boolean): boolean {
  if (!rec(item)) return false;
  if (!isCountryId(item.country) || !isCity(item.city)) return false;
  if (!int(item.startYear, life.character.birthYear, life.year)) return false;
  if (!int(item.yearsServed, 0, 80) || !int(item.medals, 0, 200)) return false;
  if (!int(item.salary, 1, 500_000_000)) return false;
  if (active) {
    if (item.endYear !== undefined || item.endReason !== undefined) return false;
  } else {
    if (!int(item.endYear, item.startYear, life.year)) return false;
    if (typeof item.endReason !== 'string' || !validEndReasons.has(item.endReason)) return false;
  }

  if (item.kind === 'military') {
    if (!militaryBranches.includes(item.branch as never)) return false;
    if (!militaryTracks.includes(item.track as never)) return false;
    const validRank = item.track === 'enlisted'
      ? enlistedRanks.includes(item.rank as never)
      : officerRanks.includes(item.rank as never);
    if (!validRank) return false;
    return int(item.performance, 0, 100) && int(item.deployments, 0, 100);
  }
  if (item.kind === 'agency') {
    if (!str(item.agencyName, 120) || !str(item.codename, 60)) return false;
    if (!agencyRanks.includes(item.rank as never)) return false;
    return int(item.cover, 0, 100) && int(item.standing, 0, 100) && int(item.missionsDone, 0, 200);
  }
  return false;
}

export function validateService(life: Life): boolean {
  const state: unknown = life.service;
  if (state === undefined) return true;
  if (!rec(state)) return false;
  if (!int(state.pensionAnnual, 0, 500_000_000)) return false;
  if (state.active !== null && !validServiceRecord(state.active, life, true)) return false;
  if (!Array.isArray(state.history) || !state.history.every((item) => validServiceRecord(item, life, false))) return false;
  for (const key of ['lastDrillYear', 'lastDeployYear', 'lastMissionYear', 'lastCoverYear', 'lastApplyYear'] as const) {
    if (state[key] !== undefined && !int(state[key], life.character.birthYear, life.year)) return false;
  }
  return true;
}
