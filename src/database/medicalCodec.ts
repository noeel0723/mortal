import { activeCaseLimit, caseHistoryLimit, caseId, caseStatuses, illnessLevels, illnesses, medicalArchiveLimit,
  medicalVisitLimit, patientCaseLimit, treatmentOutcomes } from '../engine/healthTypes.ts';
import type { IllnessCase } from '../engine/healthTypes.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { validAdvancedMedical, validClinicalCase } from './advancedMedicalCodec.ts';
import { isReproductiveService } from '../engine/reproductiveHealth.ts';
import type { Life } from '../engine/types.ts';

const object = (item: unknown): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item);
const whole = (item: unknown, min: number, max: number): item is number =>
  typeof item === 'number' && Number.isSafeInteger(item) && item >= min && item <= max;
const cents = (item: unknown) => whole(item, 0, Number.MAX_SAFE_INTEGER);
const flag = (item: unknown) => item === undefined || item === true;
const identifier = (item: unknown): item is string => typeof item === 'string' && item.length > 0 && item.length <= 256;
const list = (item: unknown, max: number, check: (entry: unknown) => boolean) =>
  Array.isArray(item) && item.length <= max && item.every(check);

export function repairLegacyTraumaRecovery(life: Life) {
  const repair = (item: unknown) => {
    if (object(item) && item.illness === 'major-trauma' && item.status === 'managed' && item.level === 'mild' &&
      item.urgent === undefined && (item.diagnosis === undefined || item.diagnosis === 'under-review') &&
      object(item.clinical) && item.clinical.residual === 18) item.status = 'follow-up';
  };
  if (Array.isArray(life.illnesses)) life.illnesses.forEach(repair);
  const resolved: unknown = life.medical?.resolved;
  if (Array.isArray(resolved)) resolved.forEach((entry: unknown) => { if (object(entry)) repair(entry.case); });
}

export function validMedicalCases(life: Life, patients: ReadonlySet<string>) {
  const { birthYear } = life.character;
  const serial = life.medical?.nextCase ?? 0;
  const seen = new Set<string>();
  const unique = (id: string) => !seen.has(id) && !!seen.add(id);
  function validCase(item: unknown, latest: number): item is IllnessCase {
    if (!object(item) || !identifier(item.patient) || typeof item.illness !== 'string' || !Object.hasOwn(illnesses, item.illness) ||
      !whole(item.started, birthYear, latest)) return false;
    const definition = illnesses[item.illness as keyof typeof illnesses];
    const level = illnessLevels.findIndex((entry) => entry === item.level);
    const stable = item.id === undefined || (typeof item.id === 'string' && /^medical-[1-9]\d*$/.test(item.id) &&
      whole(Number(item.id.slice(8)), 1, serial));
    if (!stable || level < 0 || level > illnessLevels.indexOf(definition.max) || !flag(item.urgent) || !flag(item.disclosed) ||
      (item.urgent && item.level !== 'severe') ||
      (item.diagnosis !== undefined && item.diagnosis !== 'under-review' && item.diagnosis !== 'diagnosed') ||
      (item.status !== undefined && !caseStatuses.some((status) => status === item.status)) ||
      (item.status === 'managed' && ((!clinicalDefinition(item.illness) && item.illness !== 'vision-limitation') || item.diagnosis !== 'diagnosed')) ||
      !validClinicalCase(item, latest) ||
      (item.recheck !== undefined && !whole(item.recheck, item.started, latest + 1))) return false;
    let previous = item.started;
    return item.history === undefined || list(item.history, caseHistoryLimit, (visit) => {
      if (!object(visit) || !whole(visit.year, previous, latest) || !treatmentOutcomes.some((entry) => entry === visit.outcome) ||
        !['doctor', 'emergency', 'optometrist', 'monitor', 'annual'].some((entry) => entry === visit.kind) ||
        !cents(visit.paid) || !cents(visit.covered) || (visit.payer !== 'patient' && visit.payer !== 'player')) return false;
      previous = visit.year;
      return true;
    });
  }
  let previousDonation = birthYear - 1;
  const state: unknown = life.medical;
  if (state !== undefined && (!object(state) ||
    (state.nextCase !== undefined && !whole(state.nextCase, 0, Number.MAX_SAFE_INTEGER)) ||
    (state.lastProgressed !== undefined && !whole(state.lastProgressed, birthYear, life.year)) ||
    (state.resolved !== undefined && !list(state.resolved, medicalArchiveLimit, (entry) => object(entry) &&
      whole(entry.year, birthYear, life.year) && validCase(entry.case, entry.year) && entry.id === caseId(entry.case) && unique(entry.id))) ||
    (state.donations !== undefined && !list(state.donations, medicalVisitLimit, (entry) => {
      if (!object(entry) || !whole(entry.year, Math.max(birthYear + 18, previousDonation + 1), life.year) ||
        (entry.service !== 'donate-blood' && entry.service !== 'donate-plasma') || !cents(entry.reward) ||
        (entry.service === 'donate-blood' && entry.reward !== 0)) return false;
      previousDonation = entry.year;
      return true;
    })) ||
    (state.counseling !== undefined && (!object(state.counseling) || !whole(state.counseling.last, birthYear + 13, life.year) ||
      (state.counseling.followUp !== undefined && state.counseling.followUp !== state.counseling.last + 1))) ||
    (state.reproductiveVisits !== undefined && !list(state.reproductiveVisits, medicalVisitLimit, (entry) => object(entry) &&
      whole(entry.year, birthYear + 18, life.year) && typeof entry.service === 'string' && isReproductiveService(entry.service) &&
      cents(entry.paid) && list(entry.cases, 2, (id) => {
        if (typeof id !== 'string') return false;
        const [person, illness, onset, extra] = id.split(':');
        return person === 'self' && (illness === 'chlamydia' || illness === 'hepatitisB') && extra === undefined &&
          whole(Number(onset), birthYear + 18, Number(entry.year));
      }))))) return false;
  const conditionsByPatient = new Map<string, Set<string>>();
  return validAdvancedMedical(life) && list(life.illnesses, activeCaseLimit, (item) => {
    if (!validCase(item, life.year) || !patients.has(item.patient) || !unique(caseId(item))) return false;
    const conditions = conditionsByPatient.get(item.patient) ?? new Set<string>();
    if (conditions.size >= patientCaseLimit || conditions.has(item.illness)) return false;
    conditions.add(item.illness);
    conditionsByPatient.set(item.patient, conditions);
    return true;
  });
}
