import { clinicalDefinition, specialties } from '../data/medicalCatalog.ts';
import { doctors, doctorName } from '../data/doctors.ts';
import { venueFor } from '../data/localVenues.ts';
import { advancedOffer, hospitalProcedure, inpatient, leaveWithoutProcedure, performMedical, recommendedAnnualFee } from './advancedMedical.ts';
import type { MedicalExpense, MedicalVisit } from './advancedMedicalTypes.ts';
import { healthcareQuote, visitHealthcare } from './health.ts';
import { caseId, eyeCase, playerPatient } from './healthTypes.ts';
import type { HealthVisit, IllnessCase } from './healthTypes.ts';
import { record } from './journal.ts';
import { activePrison, incarcerationIssue } from './prisonState.ts';
import { hospitalizationIssue } from './medicalFunction.ts';
import { medicalVisitCity } from './medicalFinance.ts';
import { findContact } from './school.ts';
import type { Action, Life } from './types.ts';

type CareAction = Extract<Action, { type: 'medical' | 'healthcare' }>;
export type CareOption = { label: string; action: CareAction; fee: number; issue: string | null; annualFee?: number; asksParent: boolean;
  payment?: MedicalExpense; facility?: string; provider?: string; reputation?: number };

export function recommendedCare(life: Life, condition: IllnessCase): { summary: string; option?: CareOption; alternative?: CareOption } {
  const id = caseId(condition);
  const definition = clinicalDefinition(condition.illness);
  const hospital = condition.clinical?.hospital;
  const plan = condition.clinical?.plan;
  const basic = (label: string, visit: HealthVisit) => careOption(life, label, { type: 'healthcare', visit });
  const clinical = (label: string, visit: MedicalVisit) => careOption(life, label, { type: 'medical', visit }, condition);

  if (inpatient(condition)) {
    if (hospital?.stage === 'admitted' && hospitalProcedure(condition)) return {
      summary: 'The hospital recommends a procedure. The admission fee covers it. Monitoring and recovery follow automatically.',
      option: clinical('Accept Procedure', { service: 'hospital', step: 'treat', caseId: id }),
    };
    return { summary: 'The hospital is monitoring your recovery. Care will continue automatically at Age Up.' };
  }
  if (definition?.hospital && (condition.urgent || condition.level === 'severe' && condition.diagnosis === 'diagnosed' && hospital?.last !== life.year ||
      condition.illness === 'cancer' && condition.diagnosis === 'diagnosed' && (!hospital || hospital.stage === 'closed') && condition.status !== 'remission')) {
    const operation = hospitalProcedure(condition);
    const option = clinical('Accept Hospital Care', { service: 'hospital', step: 'admit', caseId: id });
    return { summary: operation ? 'Hospital admission is recommended. The fee includes the indicated procedure if you consent to it.' :
      'Hospital care is recommended to stabilize the condition.', option };
  }
  if (condition.urgent) return { summary: 'The symptoms need immediate medical attention.',
    option: basic('Accept Emergency Care', { service: 'emergency', patient: playerPatient, caseId: id }) };
  if (condition.diagnosis !== 'diagnosed') {
    if (eyeCase(condition)) return { summary: 'The optometrist can examine your symptoms and determine whether you need a prescription.',
      option: basic('Book Eye Exam', { service: 'optometrist', patient: playerPatient, caseId: id }) };
    if (definition?.specialty === 'dental') return { summary: 'The dentist can examine the problem and treat it during the visit.',
      option: clinical('Book Dental Treatment', { service: 'specialist', caseId: id }) };
    const referral = definition?.referral && condition.clinical?.referred !== undefined ? definition.specialty : undefined;
    const label = referral ? 'Complete Specialist Assessment' : 'Get an Assessment';
    return { summary: referral ? `Complete the assessment with ${specialties[referral][0]}.` : 'A clinician can assess these symptoms.',
      option: clinical(label, { service: 'assessment', caseId: id }) };
  }
  if (plan?.status === 'active' || plan?.status === 'paused') {
    const active = plan.status === 'active';
    if (!active && plan.followUp <= life.year && plan.last < life.year) return {
      summary: 'Care is paused. Confirm a review to restart treatment and automatic follow-up.',
      option: clinical('Resume Care with Review', { service: 'plan', change: 'review', caseId: id }),
    };
    return { summary: active ? 'Care is reviewed and billed automatically at Age Up. It pauses if the fee cannot be covered.' :
      'Care is paused. Resume it to restart automatic treatment and billing at Age Up.',
      option: clinical(active ? 'Pause Ongoing Care' : 'Resume Ongoing Care', { service: 'plan', change: active ? 'pause' : 'resume', caseId: id }) };
  }
  if (condition.clinical?.residual) return { summary: 'Recovery is complete. The remaining mobility limitation is on file.' };
  if (condition.status === 'remission' || condition.status === 'managed') {
    return { summary: condition.illness === 'vision-limitation' ? 'Your current prescription is on file.' :
      'No additional treatment is recommended right now.' };
  }
  const rehab = definition?.kind === 'injury' && definition.function !== 'comfort' && definition.recovery < .8;
  if ((condition.recheck ?? -1) > life.year || condition.clinical?.lastDecision === life.year || condition.status === 'recovering' && !rehab) {
    return { summary: 'Allow time for recovery. The condition will be reviewed at Age Up.' };
  }
  if (eyeCase(condition)) return { summary: condition.illness === 'vision-limitation' ? 'The optometrist recommends prescription lenses.' :
    'The optometrist recommends care for the temporary eye strain.',
    option: basic(condition.illness === 'vision-limitation' ? 'Accept Prescription' : 'Accept Treatment',
      { service: 'optometrist', patient: playerPatient, caseId: id }) };
  if (!definition) return { summary: 'The doctor recommends a course of treatment. Recovery depends on how the symptoms respond.',
    option: basic('Accept Treatment', { service: 'doctor', provider: condition.level === 'severe' && !activePrison(life) ? 'experienced' : 'community',
      patient: playerPatient, caseId: id }) };
  if (definition.kind === 'mental') {
    const therapy = clinical('Start Therapy', { service: 'therapy', caseId: id });
    if (condition.level === 'severe') return { summary: 'The psychiatrist recommends medication for a stronger initial response. Therapy is a lower-cost option.',
      option: clinical('Start Medication', { service: 'medication', caseId: id }), alternative: therapy };
    return { summary: 'The psychiatrist recommends therapy with automatic follow-up.', option: therapy };
  }
  const label = condition.illness === 'cataract' ? 'Accept Eye Procedure' : rehab ? 'Start Rehabilitation' : 'Accept Treatment';
  const option = clinical(label, { service: rehab ? 'rehab' : 'specialist', caseId: id });
  const provider = definition.specialty === 'dental' ? 'dentist' : rehab ? 'physiotherapist' : 'specialist';
  return { summary: condition.illness === 'cataract' ? 'An eye procedure is recommended. Improvement is possible after treatment.' :
    option.annualFee === undefined ? `The ${provider} recommends one course of treatment.` :
      `The ${provider} recommends treatment with automatic follow-up.`, option };
}

export function careOption(life: Life, label: string, action: CareAction, condition?: IllnessCase): CareOption {
  const quote = action.type === 'medical' ? advancedOffer(life, action.visit) : healthcareQuote(life, action.visit);
  const issue = incarcerationIssue(life, action) ?? hospitalizationIssue(life, action) ??
    quote.issue ?? (quote.support && 'refusal' in quote.support ? quote.support.refusal : null);
  const asksParent = !!quote.support && 'parent' in quote.support;
  const annualFee = condition && action.type === 'medical' ? recommendedAnnualFee(life, condition, action.visit) : undefined;
  const visit = action.visit;
  const npc = 'patient' in visit && visit.patient !== playerPatient ? findContact(life, visit.patient) :
    condition && condition.patient !== playerPatient ? findContact(life, condition.patient) : undefined;
  const city = visit.service === 'hospital' && visit.step !== 'admit' ?
    condition?.clinical?.hospital?.city ?? medicalVisitCity(life, npc) : medicalVisitCity(life, npc);
  const hospital = visit.service === 'emergency' || visit.service === 'hospital' ||
    visit.service === 'rehab' || visit.service === 'therapy' || visit.service === 'medication' || visit.service === 'specialist';
  const doctor = visit.service === 'doctor' ? doctors.find(({ id }) => id === visit.provider) : undefined;
  const referring = visit.service === 'assessment' && condition?.clinical?.referred !== undefined;
  const specialist = referring || visit.service === 'specialist' ? condition && clinicalDefinition(condition.illness)?.specialty :
    visit.service === 'rehab' ? 'rehabilitation' : visit.service === 'therapy' ? 'therapy' : visit.service === 'medication' ? 'psychiatry' : undefined;
  const facility = visit.service === 'monitor' || visit.service === 'plan' || visit.service === 'caregiving' ?
    undefined : venueFor(city, hospital || !!referring ? 'hospital' : 'clinic').name;
  const payment = quote.payment && (quote.support && 'parent' in quote.support ?
    { ...quote.payment, patient: 0, family: quote.support.amount } : quote.payment);
  return { label, action, fee: payment?.patient ?? quote.fee, issue, annualFee, asksParent, payment, facility,
    ...(doctor ? { provider: doctorName(doctor, city), reputation: doctor.reputation } : specialist ?
      { provider: specialties[specialist][0], reputation: specialties[specialist][1] } : {}) };
}

export function respondToMedicalCare(life: Life, action: Extract<Action, { type: 'respond-medical' }>) {
  const notice = life.notices[0];
  const detail = notice?.details;
  if (notice?.entry !== action.entry || detail?.kind !== 'medical-care') return 'This recommendation is no longer available.';
  const condition = life.illnesses.find((item) => item.patient === playerPatient && caseId(item) === detail.caseId);
  if (action.response === 'later' || action.response === 'decline') {
    if (condition) {
      if (action.response === 'decline' && hospitalProcedure(condition) && condition.clinical?.hospital?.stage === 'admitted') {
        leaveWithoutProcedure(life, condition, 'I declined the procedure and left the hospital after stabilization.');
      } else record(life, 'health', action.response === 'later' ? 'I decided to wait before starting the recommended care.' :
        'I declined the recommended care and will see how the condition progresses.');
    }
  } else {
    const care = condition && recommendedCare(life, condition);
    const option = action.response === 'accept' ? care?.option : action.response === 'alternative' ? care?.alternative : undefined;
    if (!option) return 'This treatment is no longer available.';
    if (option.issue) return option.issue;
    const selected = option.action;
    const issue = selected.type === 'medical' ? performMedical(life, selected.visit) : visitHealthcare(life, selected.visit);
    if (issue) return issue;
  }
  life.notices.shift();
  return null;
}
