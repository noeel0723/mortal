import { cities } from '../data/veyra.ts';
import { caseId } from '../engine/healthTypes.ts';
import { cosmeticOutcomes, findProcedure, surgeons, validCosmeticTarget } from '../engine/plasticSurgery.ts';
import type { Life } from '../engine/types.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

export function validPersonalCare(life: Life) {
  const state: unknown = life.personalCare;
  if (state === undefined) return true;
  const { birthYear, causeOfDeath } = life.character;
  if (!object(state) || !integer(state.baseline, 0, 100) ||
    (state.styled !== undefined && !integer(state.styled, birthYear + 1, life.year))) return false;
  function validQuote(item: unknown): item is Record<string, unknown> & { year: number; procedure: string } {
    if (!object(item) || typeof item.procedure !== 'string' || !integer(item.year, birthYear + 18, life.year) ||
      !cities.some((city) => city === item.city) || !surgeons.some(({ id }) => id === item.surgeon) ||
      !integer(item.fee, 1, Number.MAX_SAFE_INTEGER)) return false;
    const procedure = findProcedure(item.procedure);
    return !!procedure && validCosmeticTarget(procedure, item.target);
  }
  if (state.assessed !== undefined && (causeOfDeath || !validQuote(state.assessed) || state.assessed.year !== life.year)) return false;
  let recovering = false;
  let previous = birthYear - 1;
  if (state.records !== undefined && (!Array.isArray(state.records) || state.records.length > 98 ||
    !state.records.every((item: unknown, index: number, all: unknown[]) => {
      if (!validQuote(item) || item.year <= previous || !cosmeticOutcomes.some((outcome) => outcome === item.outcome) ||
        !integer(item.ready, item.year, item.year + 1)) return false;
      previous = item.year;
      if (item.outcome === 'complication') {
        if (typeof item.medicalCase !== 'string' || !/^medical-[1-9]\d*$/.test(item.medicalCase) ||
          !integer(Number(item.medicalCase.slice(8)), 1, life.medical?.nextCase ?? 0) || item.ready !== item.year + 1) return false;
        const linked = life.illnesses.find((condition) => caseId(condition) === item.medicalCase) ??
          life.medical?.resolved?.find(({ id }) => id === item.medicalCase)?.case;
        if (linked && (linked.patient !== 'self' || linked.illness !== 'cosmetic-complication' || linked.started !== item.year)) return false;
      } else if (item.medicalCase !== undefined || item.ready !== item.year + findProcedure(item.procedure)!.recovery) return false;
      if (item.stage === 'complete') return integer(item.followUp, Number(item.ready), life.year) &&
        integer(item.change, -1, item.procedure === 'botox' ? 1 : 2);
      if (item.followUp !== undefined || item.change !== undefined || index !== all.length - 1) return false;
      if (item.stage === 'interrupted') return !!causeOfDeath;
      recovering = item.stage === 'recovering' && !causeOfDeath && state.assessed === undefined;
      return recovering;
    }))) return false;
  if (recovering && causeOfDeath) return false;
  const temporary = state.temporary;
  return temporary === undefined || (!causeOfDeath && object(temporary) && temporary.until === life.year + 1 &&
    temporary.change === 1 && Array.isArray(state.records) && state.records.some((item: unknown) => object(item) &&
      item.procedure === 'botox' && item.stage === 'complete' && item.followUp === life.year && item.change === temporary.change));
}
