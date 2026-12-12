import { coverageCatalog, majorMedicalLimit, recentMedicalLimit } from './advancedMedicalTypes.ts';
import type { AdvancedMedical, Coverage, MedicalEntry, MedicalExpense, MedicalVisit } from './advancedMedicalTypes.ts';
import { caseId, playerPatient } from './healthTypes.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { activePrison } from './prisonState.ts';
import type { MedicalService } from '../data/nationalPolicies.ts';
import type { IllnessCase } from './healthTypes.ts';
import { healthExpense } from './pricing.ts';
import type { City, Contact, Life } from './types.ts';
import { record } from './journal.ts';
import { recordNotice } from './eventNotices.ts';
import { countries, countryOf } from '../data/geography.ts';
import { historicalCountry, worldForCity } from './internationalWorld.ts';
import { residentMedicalShare } from './residency.ts';

export function medicalState(life: Life) {
  life.medical ??= {};
  return life.medical.advanced ??= {};
}

const major = new Set(['diagnosis', 'death', 'admission', 'procedure', 'discharge', 'remission', 'recurrence', 'complication', 'recovery']);
export function medicalEntry(life: Life, data: Omit<MedicalEntry, 'id' | 'year'>, condition?: IllnessCase, includeExpense = true) {
  const state = medicalState(life);
  const entry: MedicalEntry = { ...data, year: life.year, id: (state.serial ?? 0) + 1,
    ...(condition ? { patient: condition.patient, caseId: caseId(condition), condition: condition.illness,
      ...(condition.disclosed || !condition.id && condition.patient !== playerPatient ? { shared: true as const } : {}),
      ...(condition.diagnosis === 'diagnosed' ? { known: true as const } : {}) } : {}) };
  state.serial = entry.id;
  const keep = major.has(entry.event) && (entry.patient === playerPatient || condition?.disclosed === true) &&
    (entry.event !== 'recovery' || !condition || !!clinicalDefinition(condition.illness) || condition.level === 'severe');
  if (keep) {
    const retained = [...(state.milestones ?? []), entry];
    if (retained.length > majorMedicalLimit) {
      const shared = retained.findIndex((item) => item.patient !== playerPatient);
      retained.splice(Math.max(0, shared), 1);
    }
    state.milestones = retained;
  }
  else state.recent = [...(state.recent ?? []), entry].slice(-recentMedicalLimit);
  if (entry.expense && includeExpense) {
    const current = state.expenses ?? { gross: 0, patient: 0, public: 0, insurer: 0 };
    const family = (current.family ?? 0) + (entry.expense.family ?? 0);
    state.expenses = { gross: current.gross + entry.expense.gross, patient: current.patient + entry.expense.patient,
      public: current.public + entry.expense.public, insurer: current.insurer + entry.expense.insurer,
      ...(family ? { family } : {}) };
  }
}

export type MedicalPayment = MedicalExpense & { deductible: number };

export function medicalVisitCity(life: Life, patient?: Contact) {
  return patient?.city ?? life.travel?.active?.destination.city ?? life.character.city;
}

export function coverageCountry(life: Life, policy: Coverage) {
  if (policy.country) return policy.country;
  const index = life.transactions.findLastIndex(({ year, category, label }) => year === policy.year && category === 'medical' &&
    (label === 'My private healthcare coverage is active for this year.' || label === 'My health coverage renewed for the year.'));
  return historicalCountry(life, policy.year, index < 0 ? Infinity : index);
}

export function medicalPayment(life: Life, gross: number, options: { service?: MedicalService; city?: City; visitor?: boolean;
  publicCare?: boolean; noCharge?: boolean; insured?: boolean; patient?: Contact; cash?: number } = {}): MedicalPayment {
  const city = options.city ?? life.character.city;
  const rules = policyForCity(city).health;
  const share = options.visitor ? 0 : residentMedicalShare(life, countryOf(city), options.patient);
  if (share === 1 && options.noCharge && rules.freeMinorPrimaryCare) return { gross, patient: 0, public: gross, insurer: 0, deductible: 0 };
  const publicBase = Math.round(gross * share * rules.coverage[options.service ?? 'consultation'] / 100);
  const balance = gross - publicBase;
  const policy = life.medical?.advanced?.coverage;
  const enrolled = !options.visitor && countryOf(city) === countryOf(life.character.city) &&
    options.insured !== false && !options.patient && policy?.status === 'active' && policy.year === life.year && coverageCountry(life, policy) === countryOf(city);
  const plan = enrolled ? coverageCatalog[policy.id] : undefined;
  const deductible = plan && policy ? Math.min(balance, Math.max(0, plan.deductible - policy.deductible)) : 0;
  const insurer = plan && policy ? Math.min(Math.max(0, plan.limit - policy.insurer), Math.round((balance - deductible) * plan.percent)) : 0;
  const due = balance - insurer;
  const prisonCare = !options.patient && !options.visitor && !!activePrison(life);
  const patient = prisonCare || options.publicCare && rules.protectEmergency ? Math.min(options.cash ?? life.character.bank, due) : due;
  return { gross, insurer, patient, public: publicBase + (due - patient), deductible: Math.min(deductible, patient) };
}

export function commitMedicalPayment(life: Life, payment: MedicalPayment): MedicalExpense {
  const { deductible, ...expense } = payment;
  const policy = life.medical?.advanced?.coverage;
  if (policy && (deductible || expense.insurer)) {
    policy.deductible += deductible;
    policy.insurer += expense.insurer;
    policy.spent += expense.patient;
  }
  return expense;
}

type CoverageVisit = Extract<MedicalVisit, { service: 'coverage' }>;
export function coverageOffer(life: Life, visit: CoverageVisit) {
  const policy = life.medical?.advanced?.coverage;
  const country = countryOf(life.character.city);
  const local = !!policy && coverageCountry(life, policy) === country;
  const current = local && policy?.year === life.year;
  const id = visit.change === 'join' ? visit.id : policy?.id;
  const plan = id && Object.hasOwn(coverageCatalog, id) ? coverageCatalog[id] : undefined;
  const purchase = visit.change === 'join' || visit.change === 'renew';
  const fee = purchase && plan ? healthExpense(worldForCity(life, life.character.city), life.character.city, plan.premium) : 0;
  const issue = life.character.age < 18 ? 'Coverage is available from age 18.' :
    !plan ? 'Select a local coverage plan.' :
    visit.change === 'join' && current && policy?.status !== 'lapsed' ? 'You can change plans next coverage year.' :
    visit.change !== 'join' && !policy ? 'Choose a plan first.' :
    visit.change === 'renew' && !local ? 'Choose a new plan in your current country.' :
    visit.change === 'renew' && policy?.status !== 'lapsed' ? 'Only a lapsed plan can be renewed.' :
    (visit.change === 'cancel' || visit.change === 'toggle') && policy?.status !== 'active' ? 'There is no active membership.' :
    purchase && life.character.bank < fee ? 'Your balance does not cover the premium.' : null;
  return { fee, issue, id, country };
}

export function updateCoverage(life: Life, visit: CoverageVisit) {
  const quote = coverageOffer(life, visit);
  if (quote.issue) return quote.issue;
  const state = medicalState(life);
  const policy = state.coverage;
  if (visit.change === 'toggle' && policy) policy.auto = !policy.auto;
  else if (visit.change === 'cancel' && policy) {
    policy.status = 'cancelled';
    policy.auto = false;
  } else if (quote.id) {
    state.coverage = { id: quote.id, since: visit.change === 'renew' ? policy?.since ?? life.year : life.year,
      year: life.year, country: quote.country, premium: quote.fee, status: 'active', auto: true, spent: 0, deductible: 0, insurer: 0 };
  }
  const detail = visit.change === 'toggle' ? `Automatic renewal is ${state.coverage?.auto ? 'on' : 'off'}.` :
    visit.change === 'cancel' ? 'I cancelled my private healthcare coverage.' : 'My private healthcare coverage is active for this year.';
  medicalEntry(life, { patient: playerPatient, event: 'coverage', detail,
    ...(quote.fee ? { expense: { gross: quote.fee, patient: quote.fee, public: 0, insurer: 0 } } : {}) });
  recordNotice(life, 'health', 'Health Coverage', detail, { bank: -quote.fee }, 'medical');
  return null;
}

export function renewCoverage(life: Life, state: AdvancedMedical | undefined) {
  const policy = state?.coverage;
  if (!policy || policy.status !== 'active' || policy.year >= life.year) return;
  const country = coverageCountry(life, policy);
  if (country !== countryOf(life.character.city)) {
    if (policy.auto) {
      state!.coverage = { ...policy, country, auto: false };
      record(life, 'health', `My private health plan in ${countries[country].name} did not renew after I moved abroad.`);
    }
    return;
  }
  const fee = healthExpense(worldForCity(life, life.character.city), life.character.city, coverageCatalog[policy.id].premium);
  const renewed = policy.auto && life.character.bank >= fee;
  state!.coverage = { ...policy, year: life.year, country, premium: renewed ? fee : 0, status: renewed ? 'active' : 'lapsed',
    spent: 0, deductible: 0, insurer: 0 };
  const detail = renewed ? 'My health coverage renewed for the year.' : 'My private coverage lapsed. Public emergency cover remains available.';
  medicalEntry(life, { patient: playerPatient, event: 'coverage', detail,
    ...(renewed ? { expense: { gross: fee, patient: fee, public: 0, insurer: 0 } } : {}) });
  record(life, 'health', detail, { bank: renewed ? -fee : 0 }, 'medical');
}
