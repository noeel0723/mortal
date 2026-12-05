import { worldForCity } from './internationalWorld.ts';
import { venueFor } from '../data/localVenues.ts';
import { clinicalDefinition, specialties } from '../data/medicalCatalog.ts';
import type { ClinicalDefinition, Specialty } from '../data/medicalCatalog.ts';
import type { ClinicScreening, MedicalEvent, MedicalVisit, TreatmentPlan } from './advancedMedicalTypes.ts';
import { clinicScreenings } from './advancedMedicalTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { familyMedicalOffer, payFamilyMedical } from './familyMedicalSupport.ts';
import type { FamilyMedicalSupport } from './familyMedicalSupport.ts';
import { canAccompany, caseVisibleToPlayer } from './health.ts';
import { caseId, illnesses, playerPatient } from './healthTypes.ts';
import type { IllnessCase } from './healthTypes.ts';
import { clamp, record } from './journal.ts';
import { commitMedicalPayment, coverageOffer, medicalEntry, medicalPayment, medicalState, updateCoverage } from './medicalFinance.ts';
import { archiveMedicalCase } from './medicalRecords.ts';
import { isFamily, npcRandom } from './npcs.ts';
import { healthExpense } from './pricing.ts';
import { relationshipMemory, takingSpace, togetherInPerson } from './relationships.ts';
import { findContact } from './school.ts';
import type { City, Contact, Life } from './types.ts';

export const screeningNames: Record<ClinicScreening, string> = {
  checkup: 'General Checkup', cardiometabolic: 'Cardiometabolic Screening', 'dental-exam': 'Dental Examination',
  'eye-exam': 'Routine Eye Exam', 'respiratory-vaccine': 'Seasonal Respiratory Vaccination', prenatal: 'Prenatal Care',
};
const screenings = {
  checkup: [5, 420], cardiometabolic: [30, 1050], 'dental-exam': [6, 620], 'eye-exam': [6, 620],
  'respiratory-vaccine': [6, 460], prenatal: [18, specialties.prenatal[2]],
} as const;
type CaseVisit = Extract<MedicalVisit, { caseId: string }>;
export type MedicalQuote = { fee: number; issue: string | null; payment?: ReturnType<typeof medicalPayment>; support?: FamilyMedicalSupport };
const blocked = (life: Life) => life.character.causeOfDeath ? 'This life has already ended.' :
  life.pending ? 'Resolve the pending decision first.' : null;
const screenService = (service: string): service is ClinicScreening => clinicScreenings.some((item) => item === service);

export function clinicalState(condition: IllnessCase) {
  return condition.clinical ??= { progress: 0 };
}

const pregnancyKey = (life: Life) => {
  const pregnancy = life.social.pregnancies?.find(({ mother }) => mother === playerPatient);
  return pregnancy ? `${pregnancy.mother}:${pregnancy.father}:${pregnancy.dueYear}` : undefined;
};

export function localSpecialist(life: Life, city: City, specialty: Specialty) {
  const [label, rating, base] = specialties[specialty];
  const venue = venueFor(city, 'hospital');
  return { id: `${venue.id}:${specialty}`, label: `${label} · ${venue.name}`, city, specialty, rating, fee: healthExpense(worldForCity(life, city), city, base) };
}

function findCase(life: Life, id: string) {
  return life.illnesses.find((condition) => caseId(condition) === id);
}

export function inpatient(condition: IllnessCase) {
  const stage = condition.clinical?.hospital?.stage;
  return stage === 'admitted' || stage === 'treated' || stage === 'monitoring';
}

function hospitalIssue(life: Life, condition: IllnessCase, definition: ClinicalDefinition, step: Extract<MedicalVisit, { service: 'hospital' }>['step']) {
  const episode = condition.clinical?.hospital;
  if (!definition.hospital) return 'This case does not require hospital care.';
  if (step === 'admit') {
    if (inpatient(condition)) return 'This patient is already admitted.';
    if (episode && episode.last >= life.year) return 'A new admission needs a later clinical review.';
    if (condition.level !== 'severe' && condition.status !== 'stabilized' &&
      !(condition.illness === 'cancer' && condition.diagnosis === 'diagnosed' && !episode && condition.status !== 'remission')) {
      return 'Admission requires a serious episode or an indicated procedure.';
    }
    return null;
  }
  const before = { treat: 'admitted', monitor: 'treated', discharge: 'monitoring' } as const;
  return episode?.stage === before[step] ? null : 'Finish the previous hospital step first.';
}

function caseOffer(life: Life, visit: CaseVisit, condition: IllnessCase, definition: ClinicalDefinition, npc?: Contact) {
  const state = condition.clinical;
  const plan = state?.plan;
  const providerCity = npc?.city ?? life.character.city;
  const provider = localSpecialist(life, providerCity, definition.specialty);
  const self = condition.patient === playerPatient;
  const clinicallyKnown = condition.diagnosis === 'diagnosed';
  const kind = definition.kind;
  const label = visit.service;
  if (inpatient(condition) && label !== 'hospital' && label !== 'caregiving') {
    return { fee: 0, issue: 'The hospital team is handling this case during admission.' };
  }
  let issue: string | null = null;
  let price = 0;
  let emergency = false;
  if (label === 'hospital') {
    issue = hospitalIssue(life, condition, definition, visit.step);
    if (visit.step === 'admit') {
      emergency = condition.urgent === true || condition.level === 'severe' || condition.status === 'stabilized';
      price = healthExpense(worldForCity(life, providerCity), providerCity, kind === 'injury' ? 6800 : 9200);
    }
  } else if (label === 'plan') {
    if (!plan || plan.status === 'completed' || plan.status === 'discontinued') issue = 'This case has no ongoing care plan.';
    else if (visit.change === 'review' && plan.last >= life.year) issue = 'A treatment review is already recorded this year.';
    else if (visit.change === 'pause' && plan.status !== 'active') issue = 'This plan is already paused.';
    else if (visit.change === 'resume' && (plan.status !== 'paused' || plan.last >= life.year)) issue = 'The paused plan can resume next year.';
    if (plan && visit.change === 'review') price = healthExpense(worldForCity(life, providerCity), providerCity, plan.annualBase);
  } else if (label === 'caregiving') {
    if (!npc || !canAccompany(life, npc)) issue = 'Choose a case shared by a family member or friend.';
    else if (state?.support === life.year) issue = 'You already offered support for this case this year.';
  } else if (condition.status === 'remission') {
    issue = 'This case is in remission. Continue the care plan or monitor it at Age Up.';
  } else if (label === 'rehab') {
    if (kind !== 'injury' || !clinicallyKnown) issue = 'Rehabilitation requires an assessed injury.';
    else if (definition.function === 'comfort') issue = 'This case is handled by a medical specialist.';
    else if (state?.plan?.last === life.year && state.plan.kind === 'rehabilitation') issue = 'Rehabilitation is already recorded this year.';
    price = localSpecialist(life, providerCity, 'rehabilitation').fee;
  } else if (label === 'therapy' || label === 'medication') {
    if (kind !== 'mental') issue = 'Choose a clinical mental-health concern.';
    else if (label === 'medication' && !clinicallyKnown) issue = 'A clinical assessment is needed before psychiatric management.';
    else if (condition.diagnosis === 'under-review' && state?.referred === life.year) issue = 'Return after Age Up for the full assessment.';
    else if (state?.lastDecision === life.year || (plan?.last === life.year && plan.kind === (label === 'therapy' ? 'therapy' : 'medication'))) {
      issue = 'A clinical session has already been recorded for this case this year.';
    }
    price = localSpecialist(life, providerCity, label === 'therapy' ? 'therapy' : 'psychiatry').fee;
  } else {
    if (label !== 'specialist' || kind === 'mental') issue = 'Use Mental Healthcare for this case.';
    else if (definition.referral && state?.referred === undefined && !clinicallyKnown) issue = 'Visit a general doctor for a referral first.';
    else if (plan?.last === life.year) issue = 'The specialist has already reviewed this case this year.';
    price = provider.fee;
  }
  const procedure = condition.illness === 'cancer' || definition.kind === 'injury';
  const service = label === 'hospital' ? (emergency ? 'emergency' : procedure ? 'surgery' : 'hospital') : label === 'therapy' ? 'mental' :
    label === 'medication' ? 'medication' : definition.specialty === 'dental' ? 'dental' : definition.specialty === 'eye' ? 'optometry' : 'consultation';
  const payment = medicalPayment(life, price, { service, city: providerCity, publicCare: emergency, insured: self, patient: npc,
    noCharge: (npc?.age ?? life.character.age) < 18 && (label === 'hospital' && emergency || label === 'therapy') });
  return { fee: payment.patient, payment, ...familyMedicalOffer(life, payment.patient, self, issue, 'Your balance does not cover this visit.') };
}

export function advancedOffer(life: Life, visit: MedicalVisit): MedicalQuote {
  const closed = blocked(life);
  if (closed) return { fee: 0, issue: closed };
  if (visit.service === 'coverage') return coverageOffer(life, visit);
  if (screenService(visit.service)) {
    const [age, base] = screenings[visit.service];
    const state = life.medical?.advanced;
    const due = state?.prevention?.[visit.service];
    const key = pregnancyKey(life);
    const payment = medicalPayment(life, healthExpense(life.world, life.character.city, base),
      { service: visit.service === 'dental-exam' ? 'dental' : visit.service === 'eye-exam' ? 'optometry' : 'preventive',
        noCharge: life.character.age < 18 && visit.service === 'checkup' });
    const issue = life.character.age < age ? `Available from age ${age}.` :
      visit.service === 'prenatal' && !key ? 'Prenatal care is available during a current pregnancy.' :
      visit.service === 'prenatal' && state?.prenatalCase === key ? 'This pregnancy already has a prenatal visit.' :
      visit.service !== 'prenatal' && due === life.year ? 'Already completed for this year.' :
      visit.service === 'cardiometabolic' && life.character.age < 40 &&
        (life.character.attributes.health >= 70 && !life.illnesses.some((item) => item.patient === playerPatient &&
          clinicalDefinition(item.illness)?.screen === 'cardiometabolic')) ? 'Available from age 40 or earlier with a relevant clinical concern.' : null;
    return { fee: payment.patient, payment, ...familyMedicalOffer(life, payment.patient, true, issue, 'Your balance does not cover the appointment.') };
  }
  if (!('caseId' in visit)) return { fee: 0, issue: 'Choose an available service.' };
  const condition = findCase(life, visit.caseId);
  const definition = condition && clinicalDefinition(condition.illness);
  if (!condition || !definition) return { fee: 0, issue: 'Choose an active case for this service.' };
  const npc = condition.patient === playerPatient ? undefined : findContact(life, condition.patient);
  if ((condition.patient !== playerPatient && !npc?.alive) || !caseVisibleToPlayer(life, condition, npc)) {
    return { fee: 0, issue: 'This medical case is private or unavailable.' };
  }
  const support = visit.service === 'caregiving';
  if (npc && ((!support && life.character.age < 18) || !togetherInPerson(life, npc) || takingSpace(life, npc.id) ||
    (npc.bond.resentment >= 65 || !isFamily(life, npc.id) && npc.bond.trust < 38))) {
    return { fee: 0, issue: 'Accompaniment requires the patient’s agreement and an in-person visit.' };
  }
  return caseOffer(life, visit, condition, definition, npc);
}

export function noteClinical(life: Life, condition: IllnessCase, event: MedicalEvent, detail: string, payment?: ReturnType<typeof medicalPayment>, npc?: Contact) {
  medicalEntry(life, { patient: condition.patient, event, detail, ...(payment ? { expense: commitMedicalPayment(life, payment) } : {}) }, condition);
  if (!npc || caseVisibleToPlayer(life, condition, npc)) {
    recordNotice(life, 'health', npc ? 'Family & Friends Healthcare' : 'Medical Update',
      npc ? `${npc.name} shared a medical update. ${detail}` : detail, { bank: -(payment?.patient ?? 0) }, 'medical');
  }
}

function makePlan(life: Life, condition: IllnessCase, definition: ClinicalDefinition, kind: TreatmentPlan['kind'], city: City) {
  const state = clinicalState(condition);
  const provider = kind === 'rehabilitation' ? 'rehabilitation' : kind === 'medication' ? 'psychiatry' : definition.specialty;
  const last = state.plan;
  state.plan = { provider, city, kind, started: last?.kind === kind ? last.started : life.year, last: life.year, followUp: life.year + 1,
    adherence: Math.max(65, last?.adherence ?? 72), response: last?.response ?? 0, status: 'active',
    annualBase: Math.round(specialties[provider][2] * .55) };
  return state.plan;
}

export function advanceHospital(life: Life, condition: IllnessCase, step: Extract<MedicalVisit, { service: 'hospital' }>['step'], city: City) {
  const state = clinicalState(condition);
  const name = clinicalDefinition(condition.illness)!.name;
  if (step === 'admit') {
    state.hospital = { stage: 'admitted', admitted: life.year, last: life.year, city };
    condition.diagnosis = 'diagnosed';
    delete condition.urgent;
    condition.status = 'stabilized';
    if (condition.patient === playerPatient) {
      const medical = medicalState(life);
      medical.leave = life.year;
      medical.admissions = (medical.admissions ?? 0) + 1;
      record(life, 'health', 'My hospital stay was recorded as medical leave. I was excused from some classes or received limited duties where applicable.');
    }
    return { event: 'admission', detail: `${venueFor(city, 'hospital').name} assessed and stabilized the case of ${name.toLowerCase()}.` } as const;
  }
  const episode = state.hospital!;
  episode.last = life.year;
  if (step === 'treat') {
    episode.stage = 'treated';
    const rng = npcRandom(life, `hospital-response:${caseId(condition)}:${episode.admitted}`, life.year);
    state.progress = clamp(state.progress + rng.integer(22, 43));
    return { event: 'procedure', detail: `The hospital completed a procedure for ${name.toLowerCase()} and prepared a monitoring period.` } as const;
  }
  if (step === 'monitor') {
    episode.stage = 'monitoring';
    return { event: 'monitoring', detail: 'The hospital monitored recovery and prepared a discharge review.' } as const;
  }
  episode.stage = 'discharged';
  condition.status = 'recovering';
  if (condition.level === 'severe') condition.level = 'moderate';
  const definition = clinicalDefinition(condition.illness)!;
  if (definition.kind !== 'injury') makePlan(life, condition, definition, 'management', city);
  return { event: 'discharge', detail: 'The patient went home with a follow-up plan.' } as const;
}

function screen(life: Life, service: ClinicScreening, payment: ReturnType<typeof medicalPayment>, paymentStory: string) {
  const state = medicalState(life);
  state.prevention = { ...state.prevention, [service]: life.year };
  if (service === 'prenatal') state.prenatalCase = pregnancyKey(life);
  const cases = life.illnesses.filter((item) => item.patient === playerPatient && item.diagnosis !== 'diagnosed');
  const findings = cases.filter((item) => service === 'eye-exam' ? item.illness === 'vision-limitation' || clinicalDefinition(item.illness)?.screen === service :
    service !== 'checkup' && clinicalDefinition(item.illness)?.screen === service);
  for (const condition of findings) {
    condition.diagnosis = 'diagnosed';
    if (clinicalDefinition(condition.illness)) clinicalState(condition).referred = life.year;
    medicalEntry(life, { patient: playerPatient, event: 'diagnosis', detail: `${screeningNames[service]} identified a relevant condition.` }, condition);
  }
  if (service === 'checkup') {
    for (const condition of cases.filter((item) => clinicalDefinition(item.illness)?.referral)) clinicalState(condition).referred = life.year;
  }
  const summary = service === 'prenatal' ? 'The clinic reviewed this pregnancy and recorded a prenatal visit.' :
    service === 'respiratory-vaccine' ? 'The clinic recorded this year’s respiratory protection against flu.' :
    service === 'checkup' ? (cases.length ? 'The clinician reviewed current symptoms and recorded any appropriate referrals.' : 'The checkup found no symptoms needing further assessment.') :
    findings.length ? `The exam identified ${findings.length} relevant finding${findings.length > 1 ? 's' : ''}. ` +
      `The clinic recorded ${findings.map(({ illness }) => illnesses[illness].name.toLowerCase()).join(', ')}.` :
      'This exam found no new concerns in the areas it checked.';
  const detail = `${venueFor(life.character.city, 'clinic').name}: ${summary}${paymentStory}`;
  medicalEntry(life, { patient: playerPatient, event: 'prevention', detail: `${screeningNames[service]}. ${detail}`, expense: commitMedicalPayment(life, payment) });
  recordNotice(life, 'health', screeningNames[service], detail, { bank: -payment.patient }, 'medical');
}

export function performMedical(life: Life, visit: MedicalVisit) {
  const { issue, support, payment: quotedPayment } = advancedOffer(life, visit);
  if (issue) return issue;
  if (support && 'refusal' in support) return support.refusal;
  if (visit.service === 'coverage') return updateCoverage(life, visit);
  const payment = support && quotedPayment ? { ...quotedPayment, patient: 0, family: support.amount } : quotedPayment;
  const paymentStory = support ? payFamilyMedical(life, support) : '';
  if (screenService(visit.service)) {
    screen(life, visit.service, payment!, paymentStory);
    return null;
  }
  if (!('caseId' in visit)) return 'Choose an available service.';
  const condition = findCase(life, visit.caseId)!;
  const definition = clinicalDefinition(condition.illness)!;
  const state = clinicalState(condition);
  const npc = condition.patient === playerPatient ? undefined : findContact(life, condition.patient);
  const city = npc?.city ?? life.character.city;
  let event: MedicalEvent = 'treatment';
  let detail: string;
  if (visit.service === 'hospital') {
    ({ event, detail } = advanceHospital(life, condition, visit.step, city));
  } else if (visit.service === 'plan') {
    const plan = state.plan!;
    if (visit.change === 'pause') plan.status = 'paused';
    if (visit.change === 'resume') plan.status = 'active';
    if (visit.change === 'review') {
      plan.status = 'active';
      plan.last = life.year;
      plan.followUp = life.year + 1;
      plan.adherence = clamp(plan.adherence + 10);
      plan.city = city;
    }
    detail = visit.change === 'review' ? 'The clinician reviewed my response and scheduled the next follow-up.' :
      visit.change === 'pause' ? 'I paused the care plan. No future fees will be charged while it is paused.' : 'I resumed the plan for the next follow-up.';
  } else if (visit.service === 'caregiving') {
    state.support = life.year;
    if (state.plan) state.plan.adherence = clamp(state.plan.adherence + 8);
    npc!.bond.trust = clamp(npc!.bond.trust + 2);
    relationshipMemory(life, npc!.id, 'support', 2, false, { text: 'I helped them manage practical needs during care.', source: 'experienced' });
    event = 'support';
    detail = 'I helped with practical needs and made time to listen.';
  } else if (visit.service === 'therapy' && !condition.diagnosis) {
    condition.diagnosis = 'under-review';
    condition.status = 'follow-up';
    state.referred = life.year;
    detail = 'The therapist discussed how long the symptoms have affected everyday life and arranged a fuller assessment.';
  } else {
    const known = condition.diagnosis === 'diagnosed';
    condition.diagnosis = 'diagnosed';
    event = known ? 'treatment' : 'diagnosis';
    const kind = visit.service === 'rehab' ? 'rehabilitation' : visit.service === 'therapy' ? 'therapy' :
      visit.service === 'medication' ? 'medication' : definition.kind === 'injury' && definition.function !== 'comfort' ? 'rehabilitation' : 'management';
    const plan = makePlan(life, condition, definition, kind, city);
    state.lastDecision = life.year;
    const competence = localSpecialist(life, city, plan.provider).rating;
    const rng = npcRandom(life, `clinical-plan:${caseId(condition)}:${kind}`, life.year);
    const response = rng.next() < definition.improvement + (competence - 75) / 140;
    const change = response ? (kind === 'rehabilitation' ? 32 : 21) : 8;
    plan.response = change;
    state.progress = clamp(state.progress + change);
    condition.status = definition.kind === 'injury' ? 'recovering' : 'managed';
    detail = `${known ? '' : `Assessment identified ${definition.name.toLowerCase()}. `}${response ?
      'The case showed some early improvement.' : 'The team set up a plan to monitor the response.'} Follow-up is due after Age Up.`;
    if (condition.illness === 'cavity' || condition.illness === 'cataract' && response ||
      definition.kind === 'injury' && state.progress >= 85) {
      plan.status = 'completed';
      event = 'recovery';
      detail += ' The course of treatment was completed.';
      if (!known) medicalEntry(life, { patient: condition.patient, event: 'diagnosis', detail: 'The condition was assessed before treatment.' }, condition);
      archiveMedicalCase(life, condition);
    }
  }
  noteClinical(life, condition, event, detail + paymentStory, payment, npc);
  return null;
}
