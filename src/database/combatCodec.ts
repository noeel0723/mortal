import {
  boutSlots,
  combatDisciplines,
  combatInjuryKinds,
  fightMethods,
  fightResults,
  promotionTiers,
  weightClasses,
} from '../engine/combatTypes.ts';
import type { Life } from '../engine/types.ts';

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isInt = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): v is T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v);

export function validateCombat(life: Life): boolean {
  const raw: unknown = life.combat;
  if (raw === undefined) return true;
  if (!isObj(raw)) return false;

  const minYear = life.character.birthYear + 18;
  if (!oneOf(raw.discipline, combatDisciplines)) return false;
  if (typeof raw.nickname !== 'string' || raw.nickname.length > 32) return false;
  if (!oneOf(raw.weightClass, weightClasses)) return false;
  if (!oneOf(raw.promotion, promotionTiers)) return false;
  if (!isInt(raw.startedYear, minYear, life.year)) return false;
  if (raw.retiredYear !== undefined && !isInt(raw.retiredYear, raw.startedYear, life.year)) return false;
  if (raw.hallOfFame !== undefined && typeof raw.hallOfFame !== 'boolean') return false;

  if (!isObj(raw.attributes)) return false;
  for (const key of ['striking', 'secondary', 'cardio', 'iq']) {
    if (!isInt(raw.attributes[key], 0, 100)) return false;
  }
  if (!isInt(raw.sharpness, 0, 100) || !isInt(raw.hype, 0, 100) || !isInt(raw.wear, 0, 100)) return false;
  if (raw.ranking !== null && !isInt(raw.ranking, 0, 15)) return false;
  if (raw.beltHeld !== null && !oneOf(raw.beltHeld, weightClasses)) return false;

  if (!isObj(raw.championships)) return false;
  for (const [wc, defenses] of Object.entries(raw.championships)) {
    if (!oneOf(wc, weightClasses) || !isInt(defenses, 0, 100)) return false;
  }

  if (!isInt(raw.wins, 0, 200) || !isInt(raw.losses, 0, 200) || !isInt(raw.draws, 0, 50)) return false;
  if (!isInt(raw.koWins, 0, raw.wins) || !isInt(raw.subWins, 0, raw.wins)) return false;
  if (!isInt(raw.careerEarnings, 0)) return false;

  if (!Array.isArray(raw.history) || raw.history.length > 50) return false;
  for (const entry of raw.history) {
    if (!isObj(entry)) return false;
    if (typeof entry.id !== 'string' || !entry.id.trim() || entry.id.length > 60) return false;
    if (!isInt(entry.year, raw.startedYear, life.year)) return false;
    if (typeof entry.opponent !== 'string' || !entry.opponent.trim() || entry.opponent.length > 60) return false;
    if (!isInt(entry.opponentOvr, 10, 100)) return false;
    if (!oneOf(entry.promotion, promotionTiers) || !oneOf(entry.weightClass, weightClasses) || !oneOf(entry.slot, boutSlots)) return false;
    if (!oneOf(entry.result, fightResults) || !oneOf(entry.method, fightMethods)) return false;
    if (!isInt(entry.round, 1, 15) || !isInt(entry.purse, 0)) return false;
    if (entry.titleBout !== undefined && typeof entry.titleBout !== 'boolean') return false;
  }

  if (raw.injury !== undefined) {
    const inj = raw.injury;
    if (!isObj(inj) || !oneOf(inj.kind, combatInjuryKinds) || typeof inj.caseId !== 'string' || !inj.caseId.trim() ||
        !isInt(inj.year, raw.startedYear, life.year)) {
      return false;
    }
  }

  if (raw.annual !== undefined) {
    const a = raw.annual;
    if (!isObj(a) || !isInt(a.year, raw.startedYear, life.year) || !isInt(a.camps, 0, 10) || !isInt(a.fights, 0, 10)) {
      return false;
    }
  }

  return true;
}
