import { countries, isCity, isCountryId } from '../data/geography.ts';
import { maxLegacyYear, willModes } from '../engine/legacyTypes.ts';
import type { Life } from '../engine/types.ts';

const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const nonEmpty = (value: unknown, maxLen = 120): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;

export function validateLegacy(life: Life): boolean {
  const state = life.legacy;
  if (state === undefined) return true;
  if (!obj(state) || !nonEmpty(state.dynastyId, 120) || !nonEmpty(state.familyName, 60) ||
    !integer(state.generation, 1, 500) || !Array.isArray(state.ancestors)) return false;

  if (state.ancestors.length !== state.generation - 1) return false;

  for (const [index, entry] of state.ancestors.entries()) {
    if (!obj(entry) ||
      entry.generation !== index + 1 ||
      !nonEmpty(entry.name, 80) ||
      !integer(entry.birthYear, 1950, maxLegacyYear) ||
      !integer(entry.deathYear, entry.birthYear, maxLegacyYear + 115) ||
      entry.age !== entry.deathYear - entry.birthYear ||
      !integer(entry.age, 0, 115) ||
      !nonEmpty(entry.causeOfDeath, 160) ||
      !isCity(entry.city) ||
      !isCountryId(entry.countryId) ||
      entry.country !== countries[entry.countryId].name ||
      !nonEmpty(entry.education, 120) ||
      !nonEmpty(entry.career, 160) ||
      !integer(entry.netWorth, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER) ||
      !integer(entry.estateTransferred, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(entry.estateTax, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(entry.inheritedAssets, 0, 500) ||
      !integer(entry.childrenCount, 0, 100) ||
      (entry.heirName !== undefined && !nonEmpty(entry.heirName, 80))) {
      return false;
    }
  }

  if (state.will !== undefined) {
    const will = state.will;
    if (!obj(will) || !willModes.some((mode) => mode === will.mode) ||
      !integer(will.updatedYear, life.character.birthYear + 18, life.year) ||
      (will.mode === 'sole-heir' ? !nonEmpty(will.heirId, 80) : will.heirId !== undefined)) {
      return false;
    }
  }

  if (state.received !== undefined) {
    const receipt = state.received;
    if (!obj(receipt) ||
      !nonEmpty(receipt.fromName, 80) ||
      !integer(receipt.fromGeneration, 1, state.generation - 1) ||
      !integer(receipt.year, life.character.birthYear, life.year) ||
      !integer(receipt.grossEstate, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(receipt.liabilitiesSettled, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(receipt.estateTax, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(receipt.netCash, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(receipt.assetsInherited, 0, 500) ||
      !integer(receipt.sharePercent, 0, 100)) {
      return false;
    }
  }

  if (state.continuedTo !== undefined) {
    const next = state.continuedTo;
    if (!obj(next) ||
      !nonEmpty(next.heirId, 80) ||
      !nonEmpty(next.heirName, 80) ||
      (next.slotId !== undefined && !nonEmpty(next.slotId, 120)) ||
      !integer(next.year, life.character.birthYear, life.year)) {
      return false;
    }
  }

  return true;
}
