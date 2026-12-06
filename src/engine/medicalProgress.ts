import { worldForCity } from './internationalWorld.ts';
import { careRiskFactor } from './personalStyle.ts';
import { clinicalDefinition, clinicalIds, specialties } from '../data/medicalCatalog.ts';
import type { ClinicalDefinition, ClinicalId } from '../data/medicalCatalog.ts';
import { advanceHospital, annualCarePayment, clinicalState, hospitalProcedure, inpatient, leaveWithoutProcedure, localSpecialist } from './advancedMedical.ts';
import type { MedicalEvent } from './advancedMedicalTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { canAccompany, caseVisibleToPlayer, startIllness } from './health.ts';
import { caseId, illnessLevels, patientCaseLimit, playerPatient } from './healthTypes.ts';
import type { IllnessCase } from './healthTypes.ts';
import { clamp, record } from './journal.ts';
import { commitMedicalPayment, medicalEntry, medicalPayment, medicalState, renewCoverage } from './medicalFinance.ts';
import { archiveMedicalCase } from './medicalRecords.ts';
import { ensureNpc, npcProfile, npcRandom } from './npcs.ts';
import { healthExpense } from './pricing.ts';
import { jobById } from '../data/jobs.ts';
import type { Contact, Life } from './types.ts';

export function beginMedicalYear(life: Life) {
  const state = life.medical?.advanced;
  if (life.character.age >= 12) {
    const pressures = life.character.attributes.stress >= 53 ||
      (life.career.current?.stress ?? 0) >= 60 || Object.values(life.social.relationships).some(({ grief }) => (grief?.intensity ?? 0) >= 45);
    if (!state && !pressures) return;
    const current = medicalState(life);
    current.pressure = { year: life.year, exposure: Math.max(0, Math.min(7, (current.pressure?.exposure ?? 0) + (pressures ? 1 : -1))) };
  }
}

function actor(life: Life, condition: IllnessCase, npc?: Contact) {
  return npc?.name ?? (condition.patient === playerPatient ? 'I' : 'The patient');
}

function annualRecord(life: Life, condition: IllnessCase, event: MedicalEvent, detail: string, npc?: Contact) {
  medicalEntry(life, { patient: condition.patient, event, detail }, condition);
  if (caseVisibleToPlayer(life, condition, npc)) {
    const serious = condition.level === 'severe' || condition.urgent || condition.illness === 'cancer';
    if (serious && (event === 'diagnosis' || event === 'complication')) {
      const notice = recordNotice(life, 'health', event === 'diagnosis' ? 'Serious Diagnosis' : 'Symptoms Worsened', detail,
        npc ? undefined : { energy: -3, stress: 2 });
      if (!npc) notice.details = { kind: 'medical-care', caseId: caseId(condition) };
    } else record(life, 'health', detail);
  }
}

function completeRecovery(life: Life, condition: IllnessCase, npc?: Contact) {
  if (condition.clinical?.plan) condition.clinical.plan.status = 'completed';
  annualRecord(life, condition, 'recovery', `${actor(life, condition, npc)} finished recovering from ${condition.diagnosis === 'diagnosed' ?
    clinicalDefinition(condition.illness)!.name.toLowerCase() : 'the earlier symptoms'}.`, npc);
  archiveMedicalCase(life, condition);
}

function automaticFollowUp(life: Life, condition: IllnessCase, npc?: Contact) {
  const plan = condition.clinical?.plan;
  if (plan?.status !== 'active' || plan.followUp > life.year || plan.last >= life.year) return;
  const city = npc?.city ?? life.character.city;
  const profile = npc && ensureNpc(life, npc);
  const charge = annualCarePayment(life, plan.kind, plan.annualBase, npc);
  if ((profile?.savings ?? life.character.bank) < charge.patient) {
    plan.status = 'paused';
    plan.adherence = Math.max(0, plan.adherence - 10);
    if (!npc) recordNotice(life, 'health', 'Treatment Plan Paused',
      `Care for ${clinicalDefinition(condition.illness)!.name.toLowerCase()} paused because I could not cover the cost.`);
    return;
  }
  if (profile) profile.savings -= charge.patient;
  const detail = `Ongoing care for ${clinicalDefinition(condition.illness)!.name.toLowerCase()} continued this year.`;
  medicalEntry(life, { patient: condition.patient, event: 'treatment', detail, expense: commitMedicalPayment(life, charge) }, condition, !npc);
  if (!npc) record(life, 'health', detail, { bank: -charge.patient }, 'medical');
  plan.last = life.year;
  plan.followUp = life.year + 1;
  plan.city = city;
  plan.adherence = clamp(plan.adherence + 3);
}

export function progressClinicalCase(life: Life, condition: IllnessCase, definition: ClinicalDefinition,
  npc: Contact | undefined, tier: number, lossBudget: Map<string, number>, renew: boolean) {
  if (condition.started >= life.year) return false;
  const state = clinicalState(condition);
  const random = npcRandom(life, `clinical-year:${caseId(condition)}`, life.year);
  const name = condition.diagnosis === 'diagnosed' ? definition.name.toLowerCase() : 'the ongoing symptoms';
  const profile = npc && npcProfile(life, npc);

  if (inpatient(condition)) {
    if (!npc) medicalState(life).leave = life.year;
    if (!npc && !renew) return false;
    const episode = state.hospital!;
    const { city } = episode;
    if (!npc && episode.stage === 'admitted' && hospitalProcedure(condition)) {
      leaveWithoutProcedure(life, condition, 'I left the hospital after stabilization. The recommended procedure was still pending.');
    } else {
      const step = episode.stage === 'admitted' ? 'treat' : episode.stage === 'treated' ? 'monitor' : 'discharge';
      const first = advanceHospital(life, condition, step, city);
      annualRecord(life, condition, first.event, first.detail, npc);
      if (!npc && step !== 'discharge') {
        if (step === 'treat') {
          const monitoring = advanceHospital(life, condition, 'monitor', city);
          annualRecord(life, condition, monitoring.event, monitoring.detail);
        }
        const discharge = advanceHospital(life, condition, 'discharge', city);
        annualRecord(life, condition, discharge.event, discharge.detail);
      }
      return false;
    }
  }

  if (npc && definition.hospital && condition.urgent && (state.hospital?.last ?? -1) < life.year) {
    const payer = ensureNpc(life, npc);
    const cost = medicalPayment(life, healthExpense(worldForCity(life, npc.city), npc.city, definition.kind === 'injury' ? 6800 : 9200),
      { city: npc.city, service: 'emergency', insured: false, patient: npc, publicCare: true, cash: payer.savings, noCharge: npc.age < 18 });
    payer.savings -= cost.patient;
    const { event, detail } = advanceHospital(life, condition, 'admit', npc.city);
    const { deductible: ignored, ...expense } = cost;
    void ignored;
    medicalEntry(life, { patient: condition.patient, event, detail, expense }, condition, false);
    if (caseVisibleToPlayer(life, condition, npc)) recordNotice(life, 'health', 'Hospital Admission', `${npc.name} told me they were admitted for care.`);
    return false;
  }

  if (npc && tier <= 2 && !state.plan && condition.status !== 'remission' && profile &&
    random.next() < .32 + profile.traits.discipline / 300 + (state.support === life.year - 1 ? .22 : 0)) {
    const provider = localSpecialist(life, npc.city, definition.specialty);
    const payer = ensureNpc(life, npc);
    const charge = medicalPayment(life, provider.fee, { city: npc.city, insured: false, patient: npc,
      service: definition.specialty === 'dental' ? 'dental' : definition.specialty === 'eye' ? 'optometry' :
        definition.kind === 'mental' ? 'mental' : 'consultation' });
    if (payer.savings >= charge.patient) {
      payer.savings -= charge.patient;
      const diagnosed = condition.diagnosis === 'diagnosed';
      condition.diagnosis = 'diagnosed';
      condition.status = definition.kind === 'injury' ? 'recovering' : 'managed';
      state.plan = { provider: definition.specialty, city: npc.city, kind: definition.kind === 'injury' ? 'rehabilitation' :
        definition.kind === 'mental' ? 'therapy' : 'management', started: life.year, last: life.year, followUp: life.year + 1,
      adherence: Math.round(52 + profile.traits.discipline / 2), response: 12, status: 'active',
      annualBase: Math.round(specialties[definition.specialty][2] * .48) };
      state.progress = clamp(state.progress + 12);
      const detail = diagnosed ? 'The patient arranged ongoing specialist care.' : 'The patient arranged specialist assessment and ongoing care.';
      medicalEntry(life, { patient: condition.patient, event: diagnosed ? 'treatment' : 'diagnosis', detail,
        expense: commitMedicalPayment(life, charge) }, condition, false);
      if (!diagnosed && caseVisibleToPlayer(life, condition, npc)) {
        const title = condition.level === 'severe' || condition.urgent || condition.illness === 'cancer' ? 'Serious Diagnosis' : 'Specialist Visit';
        recordNotice(life, 'health', title, `${npc.name} shared their diagnosis of ${definition.name.toLowerCase()}.`);
      }
      if (condition.illness === 'cavity') {
        completeRecovery(life, condition, npc);
        return false;
      }
    }
  }
  if (renew) automaticFollowUp(life, condition, npc);
  const managed = state.plan?.status === 'active' && state.plan.last >= life.year - 1;
  const support = state.support === life.year - 1 ? .12 : 0;
  if (condition.status === 'remission') {
    if (random.next() < definition.complication * (managed ? .28 : .57) - support / 2) {
      condition.status = 'recurrent';
      state.episodes = (state.episodes ?? 0) + 1;
      state.progress = 34;
      annualRecord(life, condition, 'recurrence', `${actor(life, condition, npc)} experienced recurring symptoms.`, npc);
    }
    return false;
  }

  const age = npc?.age ?? life.character.age;
  const progress = condition.clinical!.progress;
  if (definition.kind === 'injury') {
    if (state.residual && condition.status === 'managed') return false;
    const recovery = managed ? random.integer(24, 40) : random.integer(10, 35);
    state.progress = clamp(progress + recovery + (state.rest === life.year - 1 ? 12 : 0));
    if (state.progress >= 85 || random.next() < definition.recovery * (condition.level === 'severe' ? .18 : 1)) {
      if (condition.illness === 'major-trauma' && random.next() < .18) {
        state.residual = 18;
        condition.status = 'managed';
        condition.level = 'mild';
        delete condition.urgent;
        if (state.plan) state.plan.status = 'completed';
        annualRecord(life, condition, 'recovery', `${actor(life, condition, npc)} recovered with a lasting mobility limitation.`, npc);
      } else completeRecovery(life, condition, npc);
      return false;
    }
  } else if (managed || definition.kind === 'mental' || definition.kind === 'recurrent') {
    const chance = definition.improvement * (managed ? 1 : .26) + support;
    const change = random.next() < chance ? random.integer(14, 28) : random.integer(-5, 8);
    state.progress = clamp(progress + change);
    if (state.plan) state.plan.response = clamp(50 + change);
    const remissionAllowed = definition.kind === 'recurrent' || definition.kind === 'mental' || condition.illness === 'cancer';
    if (remissionAllowed && state.progress >= 75 && (condition.illness !== 'cancer' || state.hospital?.stage === 'discharged')) {
      condition.status = 'remission';
      condition.level = 'mild';
      delete condition.urgent;
      annualRecord(life, condition, 'remission', `${actor(life, condition, npc)} entered remission after the symptoms improved.`, npc);
      return false;
    }
    if (managed && state.progress > 45 && condition.level === 'severe') {
      condition.level = 'moderate';
      delete condition.urgent;
    }
  }

  const complications = definition.complication * (managed ? .18 : .62) * (age >= 70 ? 1.22 : 1) - support / 2;
  if (random.next() >= complications || condition.level === 'mild' && state.progress >= 65) return false;
  const previous = condition.level;
  const level = illnessLevels.indexOf(previous);
  if (level < illnessLevels.indexOf(definition.max)) condition.level = illnessLevels[level + 1]!;
  if (condition.level === 'severe' && definition.hospital && (definition.kind === 'injury' || random.next() < .44)) condition.urgent = true;
  if (condition.level !== previous || condition.urgent) {
    annualRecord(life, condition, 'complication', `A complication worsened ${name}.${condition.urgent ? ' A hospital visit is appropriate.' : ''}`, npc);
  }
  if (condition.level !== 'severe' || definition.kind === 'mental' || definition.function === 'comfort' || definition.kind === 'sensory') return false;
  const already = lossBudget.get(condition.patient) ?? 0;
  const health = npc?.health ?? life.character.attributes.health;
  const lethal = definition.hospital === true || condition.illness === 'kidney-disease';
  const loss = Math.max(0, Math.min(12 - already, managed ? 1 : 3, lethal ? health : health - 1));
  lossBudget.set(condition.patient, already + loss);
  if (npc) npc.health = clamp(health - loss);
  else if (loss) record(life, 'health', `My ${name} affected my physical health.`, { health: -loss });
  return lethal && health > 0 && health === loss;
}

function onset(life: Life, patient: string, age: number, npc?: Contact) {
  if (age < 5) return;
  const history = life.medical?.resolved ?? [];
  const prior = new Set(life.illnesses.filter((item) => item.patient === patient).map((item) => item.illness));
  if (prior.size >= patientCaseLimit) return;
  const family = new Set(life.family.map(({ id }) => id));
  const inherited = patient === playerPatient ? new Set([...life.illnesses, ...history.map(({ case: item }) => item)]
    .filter(({ patient: id }) => family.has(id)).map((item) => item.illness)) : new Set<string>();
  const random = npcRandom(life, `clinical-onset:${patient}`, life.year);
  const background = npcRandom(life, `clinical-background:${patient}`).next();
  const routines = patient === playerPatient ? life.lifestyle : undefined;
  const pressure = patient === playerPatient ? life.medical?.advanced?.pressure?.exposure ?? 0 : 0;
  const localExposure: Partial<Record<Life['character']['city'], number>> = { 'Alder Bay': 1.02, Bellmere: .92, Northwick: 1.10 };
  const exposure = localExposure[npc?.city ?? life.character.city] ?? 1;
  let pick: ClinicalId | undefined;
  for (const id of clinicalIds) {
    const item = clinicalDefinition(id)!;
    if (!item.incidence || age < item.age || prior.has(id)) continue;
    const aging = item.risk === 'age' ? 1 + Math.min(1.4, (age - item.age) / 34) : 1 + Math.min(.62, (age - item.age) / 88);
    const metabolic = item.risk === 'metabolic' ? 1 + Math.max(-.18, Math.min(.23, (58 - (routines?.nutrition ?? 58)) / 112)) : 1;
    const emotional = item.risk === 'stress' ? 1 + pressure * .10 : 1;
    const environment = item.risk === 'respiratory' ? exposure : 1;
    const familyRisk = inherited.has(id) ? 1.34 : 1;
    const care = patient === playerPatient ? careRiskFactor(life, id) : 1;
    if (random.next() < item.incidence * care * aging * metabolic * emotional * environment * familyRisk * (.7 + background * .60)) {
      pick = id;
      break;
    }
  }
  if (pick) startIllness(life, pick, npc);
}

export function finishMedicalYear(life: Life, important: Contact[], playerAlive: boolean) {
  if (!playerAlive) return;
  onset(life, playerPatient, life.character.age);
  const candidates = important.filter((person) => person.alive && person.age >= 5 && canAccompany(life, person));
  if (candidates.length) {
    const offset = npcRandom(life, 'clinical-npc-roster', life.year).integer(0, candidates.length - 1);
    for (let i = 0; i < Math.min(2, candidates.length); i++) {
      const npc = candidates[(offset + i) % candidates.length]!;
      onset(life, npc.id, npc.age, npc);
    }
  }
  const current = life.career.current;
  const job = current && jobById.get(current.jobId);
  if (job && current && ['Engineering', 'Hospitality', 'Retail'].includes(job.industry) && current.hours >= 38) {
    const rng = npcRandom(life, 'workplace-injury', life.year);
    if (rng.next() < .015 + Math.min(.025, current.stress / 3600)) startIllness(life, rng.pick(['muscle-strain', 'back-injury', 'fracture']),
      undefined, 'I was injured during a busy shift.');
  } else if (life.character.age >= 9 && npcRandom(life, 'ordinary-accident', life.year).next() < .003) {
    startIllness(life, npcRandom(life, 'accident-type', life.year).pick(['ankle-sprain', 'fracture', 'major-trauma']));
  }
}

export function renewMedicalCoverage(life: Life) {
  renewCoverage(life, life.medical?.advanced);
}
