import { isCity, isCountryId } from '../data/geography.ts';
import {
  officeTiers,
  politicalPlatforms,
} from '../engine/politicsTypes.ts';
import type { OfficeTier, PoliticalEndReason, PoliticalOfficeTerm, PoliticalPlatform } from '../engine/politicsTypes.ts';
import type { Life } from '../engine/types.ts';

const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const nonEmpty = (value: unknown, maxLen = 80): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;

const endReasons: readonly PoliticalEndReason[] = ['completed', 'resigned', 'impeached', 'emigrated', 'incarcerated', 'died'];

function validTerm(term: unknown, life: Life, isActive: boolean): term is PoliticalOfficeTerm {
  if (!obj(term)) return false;
  if (!nonEmpty(term.id, 60) ||
    !officeTiers.includes(term.tier as OfficeTier) ||
    !nonEmpty(term.title, 80) ||
    !isCountryId(term.country) ||
    !isCity(term.city) ||
    !politicalPlatforms.includes(term.platform as PoliticalPlatform) ||
    !integer(term.startYear, life.character.birthYear + 21, life.year) ||
    !integer(term.termLength, 1, 8) ||
    !integer(term.yearsServed, 0, term.termLength) ||
    !integer(term.approval, 0, 100) ||
    !integer(term.policiesPassed, 0, 20) ||
    !integer(term.bribesTaken, 0, 20) ||
    !integer(term.salary, 1, Number.MAX_SAFE_INTEGER) ||
    !integer(term.voteShare, 50, 100)) {
    return false;
  }
  if (isActive) {
    return term.endYear === undefined && term.endReason === undefined;
  }
  return integer(term.endYear, term.startYear, life.year) &&
    endReasons.includes(term.endReason as PoliticalEndReason);
}

export function validatePolitics(life: Life): boolean {
  const state = life.politics;
  if (state === undefined) return true;
  if (!obj(state)) return false;
  if (state.active !== null && !validTerm(state.active, life, true)) return false;
  if (!Array.isArray(state.history) || state.history.length > 20 ||
    !state.history.every((term) => validTerm(term, life, false))) {
    return false;
  }
  const minYear = life.character.birthYear + 21;
  if ((state.lastRunYear !== undefined && !integer(state.lastRunYear, minYear, life.year)) ||
    (state.lastPolicyYear !== undefined && !integer(state.lastPolicyYear, minYear, life.year)) ||
    (state.lastRallyYear !== undefined && !integer(state.lastRallyYear, minYear, life.year)) ||
    (state.lastMediaYear !== undefined && !integer(state.lastMediaYear, minYear, life.year)) ||
    !integer(state.scandalCount, 0, 100) ||
    !integer(state.electionsWon, 0, 100) ||
    !integer(state.electionsLost, 0, 100)) {
    return false;
  }
  return true;
}
