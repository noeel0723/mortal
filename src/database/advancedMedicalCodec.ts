import { isCity, isCountryId } from '../data/geography.ts';
import { clinicalDefinition, specialties } from '../data/medicalCatalog.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import type { MedicalService } from '../data/nationalPolicies.ts';
import { clinicScreenings, coverageCatalog, hospitalStages, majorMedicalLimit, medicalEvents, planCategories, recentMedicalLimit } from '../engine/advancedMedicalTypes.ts';
import type { MedicalExpense } from '../engine/advancedMedicalTypes.ts';
import { illnesses, playerPatient } from '../engine/healthTypes.ts';
import type { Life } from '../engine/types.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const cents = (value: unknown): value is number => integer(value, 0, Number.MAX_SAFE_INTEGER);
const text = (value: unknown, max = 256): value is string => typeof value === 'string' && value.length > 0 && value.length <= max;
const city = isCity;
const expenseAmounts = (record: unknown): record is MedicalExpense => object(record) && cents(record.patient) && cents(record.public) &&
  cents(record.insurer) && cents(record.gross) && (record.family === undefined || cents(record.family));
const unallocated = ({ gross, patient, public: publicPaid, insurer, family = 0 }: MedicalExpense) =>
  gross - patient - publicPaid - insurer - family;
const amount = (record: unknown) => expenseAmounts(record) && unallocated(record) === 0;

const visitSubsidies: readonly MedicalService[] = ['consultation', 'mental', 'medication', 'dental', 'optometry'];

function subsidyServices(entry: Record<string, unknown>, publicPaid: number): readonly MedicalService[] {
  // The only contribution the old quote retained on an underallocated expense was emergency shortfall protection.
  if (publicPaid) return entry.event === 'admission' || entry.event === 'treatment' ? ['emergency'] : [];
  if (entry.event === 'admission') return ['emergency', 'hospital', 'surgery'];
  if (entry.event === 'prevention') return ['preventive', 'dental', 'optometry', 'medication'];
  if (entry.event === 'procedure') return entry.detail === 'IVF' ? ['fertility'] : [];
  if (entry.event === 'treatment') return [...visitSubsidies, 'emergency'];
  if (entry.event === 'diagnosis' || entry.event === 'recovery') return visitSubsidies;
  return [];
}

export function repairPhase4MedicalSubsidies(life: Life) {
  const state: unknown = life.medical?.advanced;
  if (!object(state) || !cents(state.serial)) return;
  const { coverage } = policyForCity(life.character.city).health;
  const highestRate = Math.max(...Object.values(coverage));
  if (!highestRate) return;
  const recent = state.recent ?? [];
  const milestones = state.milestones ?? [];
  if (!Array.isArray(recent) || recent.length > recentMedicalLimit ||
    !Array.isArray(milestones) || milestones.length > majorMedicalLimit) return;

  const repairs: { expense: MedicalExpense; missing: number }[] = [];
  let retainedShortfall = 0;
  let playerShortfall = 0;
  let playerGross = 0;
  for (const entry of [...recent, ...milestones] as unknown[]) {
    if (!object(entry)) return;
    const expense = entry.expense;
    if (expense === undefined) continue;
    if (!expenseAmounts(expense)) return;
    if (entry.patient === playerPatient) playerGross += expense.gross;
    const missing = unallocated(expense);
    if (!missing) continue;
    if (missing < 0 || !subsidyServices(entry, expense.public).some((service) =>
      missing === Math.round(expense.gross * coverage[service] / 100))) return;
    retainedShortfall += missing;
    if (entry.patient === playerPatient) playerShortfall += missing;
    repairs.push({ expense, missing });
  }

  const summary = state.expenses;
  if (summary !== undefined && !expenseAmounts(summary)) return;
  const missing = summary ? unallocated(summary) : 0;
  // The summary is cumulative and excludes independently funded NPC care. A retained history is not a ledger.
  const evicted = state.serial > recent.length + milestones.length &&
    (recent.length === recentMedicalLimit || milestones.length === majorMedicalLimit);
  const maxMissing = evicted && summary
    ? Math.round(summary.gross * highestRate / 100) + Math.ceil(state.serial / 2)
    : retainedShortfall;
  if (missing < playerShortfall || missing > maxMissing ||
    (missing > 0 && summary && missing > playerShortfall + summary.gross - playerGross)) return;

  for (const { expense, missing: subsidy } of repairs) expense.public += subsidy;
  if (summary && missing > 0) summary.public += missing;
}

export function validClinicalCase(item: Record<string, unknown>, latest: number) {
  if (typeof item.illness !== 'string' || typeof item.started !== 'number') return false;
  const definition = clinicalDefinition(item.illness);
  const state = item.clinical;
  if (!definition) return state === undefined;
  if (!object(state) || !integer(state.progress, 0, 100)) return false;
  const started = item.started;
  const year = (value: unknown) => integer(value, started, latest);
  if (['referred', 'rest', 'support', 'lastDecision'].some((key) => state[key] !== undefined && !year(state[key])) ||
    (state.episodes !== undefined && !integer(state.episodes, 0, latest - started)) ||
    (state.residual !== undefined && (definition.kind !== 'injury' || !integer(state.residual, 1, 100)))) return false;
  if (state.plan !== undefined) {
    const plan = state.plan;
    if (!object(plan) || !city(plan.city) || !year(plan.started) || !integer(plan.last, Number(plan.started), latest) ||
      !integer(plan.followUp, Number(plan.last), latest + 1) || !integer(plan.adherence, 0, 100) ||
      !integer(plan.response, 0, 100) || !cents(plan.annualBase) || plan.annualBase > 10000 ||
      typeof plan.provider !== 'string' || !Object.hasOwn(specialties, plan.provider) ||
      !planCategories.some((category) => plan.kind === category) ||
      !['active', 'paused', 'completed', 'discontinued'].some((status) => plan.status === status) ||
      (plan.kind === 'rehabilitation' && (definition.kind !== 'injury' || plan.provider !== 'rehabilitation' && plan.provider !== 'orthopedic')) ||
      (plan.kind === 'medication' && (definition.kind !== 'mental' || plan.provider !== 'psychiatry')) ||
      (plan.kind === 'therapy' && (definition.kind !== 'mental' || plan.provider !== 'therapy')) ||
      (plan.kind === 'management' && plan.provider !== definition.specialty)) return false;
  }
  const hospital = state.hospital;
  if (hospital !== undefined && (!definition.hospital || !object(hospital) || !city(hospital.city) ||
    !year(hospital.admitted) || !integer(hospital.last, Number(hospital.admitted), latest) ||
    !hospitalStages.some((stage) => stage === hospital.stage))) return false;
  return !(item.status === 'remission' && definition.kind !== 'mental' && definition.kind !== 'recurrent' && item.illness !== 'cancer');
}

export function validAdvancedMedical(life: Life) {
  const state: unknown = life.medical?.advanced;
  if (state === undefined) return true;
  const born = life.character.birthYear;
  const year = (value: unknown) => integer(value, born, life.year);
  if (!object(state) ||
    (state.serial !== undefined && !cents(state.serial)) ||
    (state.leave !== undefined && !year(state.leave)) ||
    (state.admissions !== undefined && !integer(state.admissions, 0, 400)) ||
    (state.expenses !== undefined && !amount(state.expenses)) ||
    (state.prenatalCase !== undefined && (!text(state.prenatalCase) || !state.prenatalCase.startsWith('self:'))) ||
    (state.pressure !== undefined && (!object(state.pressure) || !year(state.pressure.year) || !integer(state.pressure.exposure, 0, 7))) ||
    (state.prevention !== undefined && (!object(state.prevention) || !Object.entries(state.prevention).every(([screen, day]) =>
      clinicScreenings.some((item) => item === screen) && year(day))))) return false;
  if (state.coverage !== undefined) {
    const policy = state.coverage;
    if (!object(policy) || (policy.id !== 'standard' && policy.id !== 'extended') || !year(policy.year) ||
      policy.country !== undefined && !isCountryId(policy.country) ||
      !integer(policy.since, born + 18, Number(policy.year)) || !cents(policy.premium) || typeof policy.auto !== 'boolean' ||
      !['active', 'lapsed', 'cancelled'].some((status) => status === policy.status) ||
      !integer(policy.deductible, 0, coverageCatalog[policy.id].deductible) ||
      !integer(policy.insurer, 0, coverageCatalog[policy.id].limit) || !cents(policy.spent) ||
      (life.character.causeOfDeath && policy.status === 'active')) return false;
  }
  const seen = new Set<number>();
  function history(value: unknown, max: number) {
    if (value === undefined) return true;
    if (!Array.isArray(value) || value.length > max) return false;
    let previous = 0;
    return value.every((entry: unknown) => {
      if (!object(entry) || !integer(entry.id, previous + 1, Number((state as Record<string, unknown>).serial)) ||
        seen.has(entry.id) || !year(entry.year) || !text(entry.patient) || !text(entry.detail, 1000) ||
        !medicalEvents.some((event) => event === entry.event) ||
        (entry.expense !== undefined && !amount(entry.expense)) ||
        (entry.known !== undefined && entry.known !== true) || (entry.shared !== undefined && entry.shared !== true)) return false;
      if (entry.caseId !== undefined) {
        if (!text(entry.caseId) || !text(entry.condition) || !Object.hasOwn(illnesses, entry.condition)) return false;
        if (entry.caseId.startsWith('medical-')) {
          if (!/^medical-[1-9]\d*$/.test(entry.caseId) || !integer(Number(entry.caseId.slice(8)), 1, life.medical?.nextCase ?? 0)) return false;
        } else {
          const prefix = `${entry.patient}:${entry.condition}:`;
          if (!entry.caseId.startsWith(prefix) || !integer(Number(entry.caseId.slice(prefix.length)), born, entry.year)) return false;
        }
      } else if (entry.condition !== undefined || entry.known !== undefined || entry.shared !== undefined) return false;
      previous = entry.id;
      seen.add(entry.id);
      return true;
    });
  }
  return history(state.recent, recentMedicalLimit) && history(state.milestones, majorMedicalLimit);
}
