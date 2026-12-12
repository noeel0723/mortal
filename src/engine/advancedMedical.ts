import { worldForCity } from './internationalWorld.ts';
import { venueFor } from '../data/localVenues.ts';
import { clinicalDefinition, specialties } from '../data/medicalCatalog.ts';
import type { ClinicalDefinition, Specialty } from '../data/medicalCatalog.ts';
import type { ClinicScreening, MedicalEvent, MedicalVisit, TreatmentPlan } from './advancedMedicalTypes.ts';
import { clinicScreenings } from './advancedMedicalTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { familyMedicalOffer, payFamilyMedical } from './familyMedicalSupport.ts';
import type { FamilyMedicalSupport } from './familyMedicalSupport.ts';
import { accompanimentIssue, canAccompany, caseVisibleToPlayer } from './health.ts';
import { caseId, illnesses, playerPatient } from './healthTypes.ts';
import type { IllnessCase } from './healthTypes.ts';
import { clamp, record } from './journal.ts';
import { commitMedicalPayment, coverageOffer, medicalEntry, medicalPayment, medicalState, medicalVisitCity, updateCoverage } from './medicalFinance.ts';
import { archiveMedicalCase } from './medicalRecords.ts';
import { npcRandom } from './npcs.ts';
import { healthExpense } from './pricing.ts';
import { relationshipMemory } from './relationships.ts';
import { pickStory } from './stories.ts';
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

export function hospitalProcedure(condition: IllnessCase) {
  return condition.illness === 'cancer' || condition.illness === 'major-trauma' ||
    condition.illness === 'fracture' && condition.level === 'severe';
}

export function leaveWithoutProcedure(life: Life, condition: IllnessCase, detail: string) {
  const episode = condition.clinical?.hospital;
  if (episode?.stage !== 'admitted') return;
  episode.stage = 'closed';
  episode.last = life.year;
  condition.status = 'follow-up';
  if (condition.clinical?.plan?.followUp === life.year) condition.clinical.plan.followUp = life.year + 1;
  medicalEntry(life, { patient: condition.patient, event: 'discharge', detail }, condition);
  record(life, 'health', detail);
}

function assessmentOffer(life: Life, condition: IllnessCase): MedicalQuote {
  if (condition.patient !== playerPatient || condition.diagnosis === 'diagnosed' || condition.urgent || inpatient(condition)) {
    return { fee: 0, issue: 'This case does not need this assessment.' };
  }
  if ((condition.recheck ?? 0) > life.year || condition.clinical?.lastDecision === life.year) {
    return { fee: 0, issue: 'The next assessment is available after Age Up.' };
  }
  const definition = clinicalDefinition(condition.illness);
  const city = medicalVisitCity(life);
  const price = definition?.referral && condition.clinical?.referred !== undefined ?
    Math.round(localSpecialist(life, city, definition.specialty).fee * .4) : 0;
  const payment = medicalPayment(life, price, { city, service: 'consultation' });
  return { fee: payment.patient, payment, ...familyMedicalOffer(life, payment.patient, true, null, 'Your balance does not cover this assessment.') };
}

type PlanKind = TreatmentPlan['kind'];

function planProvider(definition: ClinicalDefinition, kind: PlanKind): Specialty {
  return kind === 'rehabilitation' ? 'rehabilitation' : kind === 'medication' ? 'psychiatry' : definition.specialty;
}

function annualPlanBase(definition: ClinicalDefinition, kind: PlanKind) {
  return Math.round(specialties[planProvider(definition, kind)][2] * .55);
}

export function annualCarePayment(life: Life, kind: PlanKind, base: number, npc?: Contact) {
  const city = medicalVisitCity(life, npc);
  return medicalPayment(life, healthExpense(worldForCity(life, city), city, base), { city, insured: !npc, patient: npc,
    service: kind === 'therapy' ? 'mental' : kind === 'medication' ? 'medication' : 'consultation',
    noCharge: (npc?.age ?? life.character.age) < 18 && kind === 'therapy' });
}

export function treatmentPlanKind(condition: IllnessCase, definition: ClinicalDefinition, service: CaseVisit['service']): PlanKind | undefined {
  if (condition.illness === 'cavity' || condition.illness === 'cataract' ||
      (definition.kind === 'injury' && condition.level === 'mild' && definition.recovery >= .8)) return;
  if (service === 'therapy' || service === 'medication') return service;
  if (definition.kind === 'injury' && definition.function !== 'comfort') return 'rehabilitation';
  return 'management';
}

export function recommendedAnnualFee(life: Life, condition: IllnessCase, visit: MedicalVisit) {
  const definition = clinicalDefinition(condition.illness);
  if (!definition || condition.patient !== playerPatient || !('caseId' in visit)) return;
  const plan = condition.clinical?.plan;
  if (visit.service === 'plan') return plan && annualCarePayment(life, plan.kind, plan.annualBase).patient;
  const kind = visit.service === 'hospital' ? (definition.kind === 'injury' ? undefined : 'management') :
    visit.service === 'assessment' || visit.service === 'caregiving' ? undefined : treatmentPlanKind(condition, definition, visit.service);
  return kind && annualCarePayment(life, kind, annualPlanBase(definition, kind)).patient;
}

function hospitalIssue(life: Life, condition: IllnessCase, definition: ClinicalDefinition, step: Extract<MedicalVisit, { service: 'hospital' }>['step']) {
  const episode = condition.clinical?.hospital;
  if (!definition.hospital) return 'This case does not require hospital care.';
  if (step === 'admit') {
    if (life.illnesses.some((item) => item.patient === condition.patient && inpatient(item))) return 'This patient is already admitted.';
    if (episode && episode.last >= life.year) return 'A new admission needs a later clinical review.';
    if (condition.level !== 'severe' && condition.status !== 'stabilized' &&
      !(condition.illness === 'cancer' && condition.diagnosis === 'diagnosed' && (!episode || episode.stage === 'closed') && condition.status !== 'remission')) {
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
  const providerCity = visit.service === 'hospital' && visit.step !== 'admit' ?
    state?.hospital?.city ?? medicalVisitCity(life, npc) : medicalVisitCity(life, npc);
  const provider = localSpecialist(life, providerCity, definition.specialty);
  const self = condition.patient === playerPatient;
  const clinicallyKnown = condition.diagnosis === 'diagnosed';
  const kind = definition.kind;
  const label = visit.service;
  if (inpatient(condition) && label !== 'hospital' && label !== 'caregiving') {
    return { fee: 0, issue: 'The hospital team is handling this case during admission.' };
  }
  if (condition.urgent && label !== 'hospital' && label !== 'caregiving') return { fee: 0, issue: 'Start with urgent medical care.' };
  if ((label === 'specialist' || label === 'rehab' || label === 'therapy' || label === 'medication') &&
    (plan?.last === life.year || state?.lastDecision === life.year)) {
    return { fee: 0, issue: 'A treatment visit is already recorded for this case this year.' };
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
    else if (visit.change === 'review' && (plan.last >= life.year || plan.followUp > life.year)) issue = 'The next treatment review is not due yet.';
    else if (visit.change === 'pause' && plan.status !== 'active') issue = 'This plan is already paused.';
    else if (visit.change === 'resume' && (plan.status !== 'paused' || !self && plan.last >= life.year)) {
      issue = plan.status === 'paused' ? 'The paused plan can resume next year.' : 'Only a paused plan can resume.';
    }
    if (plan && visit.change === 'review' && !issue) {
      const payment = annualCarePayment(life, plan.kind, plan.annualBase, npc);
      return { fee: payment.patient, payment, ...familyMedicalOffer(life, payment.patient, self, issue, 'Your balance does not cover this visit.') };
    }
  } else if (label === 'caregiving') {
    if (!npc || !canAccompany(life, npc)) issue = 'Choose a case shared by a family member or friend.';
    else if (state?.support === life.year) issue = 'You already offered support for this case this year.';
  } else if (condition.status === 'remission') {
    issue = 'This case is in remission. Continue the care plan or monitor it at Age Up.';
  } else if (label === 'rehab') {
    if (kind !== 'injury' || !clinicallyKnown) issue = 'Rehabilitation requires an assessed injury.';
    else if (definition.function === 'comfort') issue = 'This case is handled by a medical specialist.';
    else if (state?.residual) issue = 'The recovery plan is complete. The mobility limitation remains on file.';
    price = localSpecialist(life, providerCity, 'rehabilitation').fee;
  } else if (label === 'therapy' || label === 'medication') {
    if (kind !== 'mental') issue = 'Choose a clinical mental-health concern.';
    else if (label === 'medication' && !clinicallyKnown) issue = 'A clinical assessment is needed before psychiatric management.';
    else if (condition.diagnosis === 'under-review' && state?.referred === life.year) issue = 'Return after Age Up for the full assessment.';
    price = localSpecialist(life, providerCity, label === 'therapy' ? 'therapy' : 'psychiatry').fee;
  } else {
    if (label !== 'specialist' || kind === 'mental') issue = 'Use Mental Healthcare for this case.';
    else if (definition.referral && state?.referred === undefined && !clinicallyKnown) issue = 'Visit a general doctor for a referral first.';
    price = provider.fee;
  }
  const procedure = hospitalProcedure(condition);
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
    const city = medicalVisitCity(life);
    const payment = medicalPayment(life, healthExpense(worldForCity(life, city), city, base), { city,
      service: visit.service === 'dental-exam' ? 'dental' : visit.service === 'eye-exam' ? 'optometry' : 'preventive',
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
  if (condition && visit.service === 'assessment') return assessmentOffer(life, condition);
  const definition = condition && clinicalDefinition(condition.illness);
  if (!condition || !definition) return { fee: 0, issue: 'Choose an active case for this service.' };
  const npc = condition.patient === playerPatient ? undefined : findContact(life, condition.patient);
  if ((condition.patient !== playerPatient && !npc?.alive) || !caseVisibleToPlayer(life, condition, npc)) {
    return { fee: 0, issue: 'This medical case is private or unavailable.' };
  }
  const issue = npc && accompanimentIssue(life, npc, visit.service === 'hospital' && (!!condition.urgent || inpatient(condition)),
    visit.service === 'caregiving');
  if (issue) return { fee: 0, issue };
  return caseOffer(life, visit, condition, definition, npc);
}

export function noteClinical(life: Life, condition: IllnessCase, event: MedicalEvent, detail: string, payment?: ReturnType<typeof medicalPayment>, npc?: Contact, coveredBy?: string) {
  medicalEntry(life, { patient: condition.patient, event, detail, ...(payment?.gross ? { expense: commitMedicalPayment(life, payment) } : {}) }, condition);
  if (!npc || caseVisibleToPlayer(life, condition, npc)) {
    const title = npc ? 'Family & Friends Healthcare' : event === 'admission' ? 'Hospital Admission' : event === 'procedure' ? 'Procedure Result' :
      event === 'recovery' ? 'Treatment Result' : 'Medical Update';
    const effects = { bank: -(payment?.patient ?? 0), ...(!npc && event === 'admission' && { energy: -5, stress: 2 }),
      ...(!npc && event === 'procedure' && { energy: -4 }) };
    const text = npc ? `${npc.name} shared a medical update. ${detail}` : detail;
    if (!npc && (event === 'monitoring' || event === 'discharge')) record(life, 'health', text, effects, 'medical');
    else {
      const notice = recordNotice(life, 'health', title, text, effects, 'medical');
      if (!npc && (payment?.patient ?? 0) === 0 && coveredBy) notice.context = { coveredBy };
      if (!npc && event === 'admission' && hospitalProcedure(condition)) notice.details = { kind: 'medical-care', caseId: caseId(condition) };
    }
  }
}

export function makePlan(life: Life, condition: IllnessCase, definition: ClinicalDefinition, kind: TreatmentPlan['kind'], city: City) {
  const state = clinicalState(condition);
  const provider = planProvider(definition, kind);
  const last = state.plan;
  state.plan = { provider, city, kind, started: last?.kind === kind ? last.started : life.year, last: life.year, followUp: life.year + 1,
    adherence: Math.max(65, last?.adherence ?? 72), response: last?.response ?? 0, status: 'active',
    annualBase: annualPlanBase(definition, kind) };
  return state.plan;
}

export function advanceHospital(life: Life, condition: IllnessCase, step: Extract<MedicalVisit, { service: 'hospital' }>['step'], city: City) {
  const state = clinicalState(condition);
  const name = clinicalDefinition(condition.illness)!.name;
  if (step === 'admit') {
    state.hospital = { stage: 'admitted', admitted: life.year, last: life.year, city };
    const newlyDiagnosed = condition.diagnosis !== 'diagnosed';
    condition.diagnosis = 'diagnosed';
    delete condition.urgent;
    condition.status = 'stabilized';
    if (newlyDiagnosed) medicalEntry(life, { patient: condition.patient, event: 'diagnosis',
      detail: `The hospital identified ${name.toLowerCase()} during admission.` }, condition);
    if (condition.patient === playerPatient) {
      const medical = medicalState(life);
      medical.leave = life.year;
      medical.admissions = (medical.admissions ?? 0) + 1;
    }
    const hospital = venueFor(city, 'hospital').name;
    return { event: 'admission', detail: condition.patient === playerPatient ?
      `I was admitted to ${hospital}, where the care team stabilized my condition.` :
      `The hospital assessed the case at ${hospital} and stabilized the patient.` } as const;
  }
  const episode = state.hospital!;
  const self = condition.patient === playerPatient;
  episode.last = life.year;
  if (step === 'treat') {
    episode.stage = 'treated';
    const rng = npcRandom(life, `hospital-response:${caseId(condition)}:${episode.admitted}`, life.year);
    state.progress = clamp(state.progress + rng.integer(22, 43));
    return hospitalProcedure(condition) ?
      { event: 'procedure', detail: self ? `I had the recommended procedure for ${name.toLowerCase()} and stayed for monitoring.` :
        `The hospital completed the recommended procedure for ${name.toLowerCase()}.` } as const :
      { event: 'treatment', detail: self ? `I received hospital treatment for ${name.toLowerCase()} and began recovering under observation.` :
        `The hospital treated ${name.toLowerCase()} and began monitoring recovery.` } as const;
  }
  if (step === 'monitor') {
    episode.stage = 'monitoring';
    return { event: 'monitoring', detail: self ? 'I stayed under observation while the care team reviewed my recovery.' :
      'The hospital monitored recovery and prepared a discharge review.' } as const;
  }
  episode.stage = 'discharged';
  condition.status = 'recovering';
  if (condition.level === 'severe') condition.level = 'moderate';
  const definition = clinicalDefinition(condition.illness)!;
  if (definition.kind !== 'injury' && !state.plan) makePlan(life, condition, definition, 'management', city);
  return { event: 'discharge', detail: self ? 'I went home with instructions for recovery and follow-up.' :
    'The patient went home with instructions for recovery and follow-up.' } as const;
}

function assessCondition(life: Life, condition: IllnessCase, payment: ReturnType<typeof medicalPayment> | undefined, paymentStory: string) {
  const definition = clinicalDefinition(condition.illness);
  const referral = definition?.referral && condition.clinical?.referred === undefined;
  const name = illnesses[condition.illness].name;
  const detail = referral && definition ? `The doctor reviewed my symptoms and referred me to ${specialties[definition.specialty][0]} for a diagnosis.` :
    `The clinician diagnosed ${name.toLowerCase()}.`;
  if (referral) {
    clinicalState(condition).referred = life.year;
    condition.diagnosis = 'under-review';
    condition.status = 'follow-up';
  } else {
    condition.diagnosis = 'diagnosed';
    if (condition.clinical?.residual) condition.status = 'managed';
  }
  const text = detail + paymentStory;
  medicalEntry(life, { patient: playerPatient, event: referral ? 'treatment' : 'diagnosis', detail: text,
    ...(payment?.gross ? { expense: commitMedicalPayment(life, payment) } : {}) }, condition);
  recordNotice(life, 'health', referral ? 'Specialist Referral' : 'Diagnosis', text,
    { bank: -(payment?.patient ?? 0) }, 'medical').details = { kind: 'medical-care', caseId: caseId(condition) };
}

function screen(life: Life, service: ClinicScreening, payment: ReturnType<typeof medicalPayment>, paymentStory: string, coveredBy?: string) {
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
  const detail = `I visited ${venueFor(medicalVisitCity(life), 'clinic').name}. ${summary}${paymentStory}`;
  medicalEntry(life, { patient: playerPatient, event: 'prevention', detail: `${screeningNames[service]}. ${detail}`, expense: commitMedicalPayment(life, payment) });
  const notice = recordNotice(life, 'health', screeningNames[service], detail, { bank: -payment.patient }, 'medical');
  if (payment.patient === 0 && coveredBy) notice.context = { coveredBy };
}

export function performMedical(life: Life, visit: MedicalVisit) {
  const { issue, support, payment: quotedPayment } = advancedOffer(life, visit);
  if (issue) return issue;
  if (support && 'refusal' in support) return support.refusal;
  if (visit.service === 'coverage') return updateCoverage(life, visit);
  const payment = support && quotedPayment ? { ...quotedPayment, patient: 0, family: support.amount } : quotedPayment;
  const paymentStory = support ? payFamilyMedical(life, support) : '';
  const coveredBy = support
    ? `Paid by ${support.parent.role === 'Mother' || support.parent.role === 'Father' ? support.parent.role : support.parent.name}`
    : undefined;
  if (screenService(visit.service)) {
    screen(life, visit.service, payment!, paymentStory, coveredBy);
    return null;
  }
  if (!('caseId' in visit)) return 'Choose an available service.';
  const condition = findCase(life, visit.caseId)!;
  if (visit.service === 'assessment') {
    assessCondition(life, condition, payment, paymentStory);
    return null;
  }
  const definition = clinicalDefinition(condition.illness)!;
  const state = clinicalState(condition);
  const npc = condition.patient === playerPatient ? undefined : findContact(life, condition.patient);
  const city = visit.service === 'hospital' && visit.step !== 'admit' ?
    state.hospital?.city ?? medicalVisitCity(life, npc) : medicalVisitCity(life, npc);
  let event: MedicalEvent = 'treatment';
  let detail: string;
  if (visit.service === 'hospital') {
    ({ event, detail } = advanceHospital(life, condition, visit.step, city));
  } else if (visit.service === 'plan') {
    const plan = state.plan!;
    if (visit.change === 'pause') plan.status = 'paused';
    if (visit.change === 'resume') {
      plan.status = 'active';
      plan.followUp = Math.max(life.year + 1, plan.followUp);
    }
    if (visit.change === 'review') {
      plan.status = 'active';
      plan.last = life.year;
      plan.followUp = life.year + 1;
      plan.adherence = clamp(plan.adherence + 10);
      plan.city = city;
    }
    detail = visit.change === 'review' ? 'The clinician reviewed my response and scheduled the next follow-up.' :
      visit.change === 'pause' ? 'I paused the care plan. No future fees will be charged while it is paused.' : 'I resumed automatic care for the next Age Up.';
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
    state.lastDecision = life.year;
    detail = 'The therapist discussed how long the symptoms have affected everyday life and arranged a fuller assessment.';
  } else {
    const known = condition.diagnosis === 'diagnosed';
    condition.diagnosis = 'diagnosed';
    event = known ? 'treatment' : 'diagnosis';
    const kind = treatmentPlanKind(condition, definition, visit.service);
    const plan = kind ? makePlan(life, condition, definition, kind, city) : undefined;
    state.lastDecision = life.year;
    const competence = localSpecialist(life, city, plan?.provider ?? definition.specialty).rating;
    const age = npc?.age ?? life.character.age;
    const health = npc?.health ?? life.character.attributes.health;
    const rng = npcRandom(life, `clinical-plan:${caseId(condition)}`, life.year);
    const chance = definition.improvement + (competence - 75) / 140 + (health - 65) / 500 -
      Math.max(0, age - 65) / 360 - (condition.level === 'severe' ? .12 : 0) +
      Math.min(.10, (plan?.adherence ?? 0) / 900);
    const response = condition.illness === 'cavity' || rng.next() < Math.max(.18, Math.min(.95, chance));
    const improvement = kind === 'rehabilitation' ? 32 : kind === 'medication' && !npc ? 28 : 21;
    const change = response ? improvement : 0;
    if (plan) plan.response = change;
    state.progress = clamp(state.progress + change);
    condition.status = definition.kind === 'injury' && response ? 'recovering' : plan && response ? 'managed' : 'follow-up';
    const recovered = condition.illness === 'cavity' || condition.illness === 'cataract' && response ||
      definition.kind === 'injury' && response && state.progress >= 85;
    const outcome = npc ? recovered ? 'The clinician completed treatment and confirmed recovery.' :
      response ? 'The clinician found some improvement.' : 'The first treatment did not improve the symptoms.' :
      recovered ? pickStory(life, `clinical-recovery:${condition.illness}`, [
        'The clinician confirmed that I had recovered after treatment.', 'My symptoms cleared after treatment, and the clinician closed the case.',
      ], {}) : response ? pickStory(life, `clinical-improvement:${condition.illness}`, [
        'I felt some relief after treatment, though I still needed time to recover.', 'The treatment eased some of my symptoms.',
      ], {}) : pickStory(life, `clinical-unchanged:${condition.illness}`, [
        'My symptoms stayed the same after treatment.', 'I did not notice relief after the first treatment.',
      ], {});
    detail = `${known ? '' : `The assessment identified ${definition.name.toLowerCase()}. `}${outcome}${!recovered ? plan ?
      ' Ongoing care will be reviewed at Age Up.' : ' The condition will be reviewed at Age Up.' : ''}`;
    if (recovered) {
      if (plan) plan.status = 'completed';
      event = 'recovery';
      if (!known) medicalEntry(life, { patient: condition.patient, event: 'diagnosis', detail: 'The condition was assessed before treatment.' }, condition);
      archiveMedicalCase(life, condition);
    }
  }
  noteClinical(life, condition, event, detail + paymentStory, payment, npc, coveredBy);
  return null;
}
