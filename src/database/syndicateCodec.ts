import { isCity, isCountryId } from '../data/geography.ts';
import { syndicateRanks } from '../engine/syndicateTypes.ts';
import type { SyndicateRank } from '../engine/syndicateTypes.ts';
import type { Life } from '../engine/types.ts';

const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const nonEmpty = (value: unknown, maxLen = 80): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;

const endReasons = ['left', 'expelled', 'witsec', 'died'] as const;

export function validateSyndicate(life: Life): boolean {
  const state = life.syndicate;
  if (state === undefined) return true;
  if (!obj(state)) return false;

  const minYear = life.character.birthYear + 18;
  if (state.lastWorkYear !== undefined && !integer(state.lastWorkYear, minYear, life.year)) return false;
  if (state.annual !== undefined) {
    if (!obj(state.annual) || !integer(state.annual.year, minYear, life.year) || !integer(state.annual.operations, 0, 10)) {
      return false;
    }
  }

  const m = state.membership;
  if (m === null) return true;
  if (!obj(m)) return false;
  if (!nonEmpty(m.familyName, 60) ||
    !isCountryId(m.country) ||
    !isCity(m.city) ||
    !syndicateRanks.includes(m.rank as SyndicateRank) ||
    !integer(m.joinedYear, minYear, life.year) ||
    !integer(m.standing, 0, 100) ||
    !integer(m.notoriety, 0, 100) ||
    !integer(m.missionsDone, 0, 500) ||
    !integer(m.lifetimeTake, 0, Number.MAX_SAFE_INTEGER) ||
    typeof m.informant !== 'boolean' ||
    typeof m.active !== 'boolean') {
    return false;
  }
  if (m.active) {
    return m.endedYear === undefined && m.endReason === undefined;
  }
  return integer(m.endedYear, m.joinedYear, life.year) &&
    typeof m.endReason === 'string' &&
    (endReasons as readonly string[]).includes(m.endReason);
}
