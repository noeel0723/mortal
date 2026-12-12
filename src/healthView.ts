import { doctorName, doctors } from './data/doctors.ts';
import { venueFor } from './data/localVenues.ts';
import { clinicalDefinition } from './data/medicalCatalog.ts';
import { hasVisionPrescription, visionCorrected } from './engine/appearance.ts';
import { findContact } from './engine/school.ts';
import { caseVisibleToPlayer, donationReward, healthcareQuote, matchesService } from './engine/health.ts';
import { caseId, illnesses, playerPatient } from './engine/healthTypes.ts';
import { medicalVisitCity } from './engine/medicalFinance.ts';
import type { CareOption } from './engine/medicalCare.ts';
import { isReproductiveService, reproductiveSummary } from './engine/reproductiveHealth.ts';
import type { HealthService, HealthVisit, IllnessCase, PatientService } from './engine/healthTypes.ts';
import type { Life } from './engine/types.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

export const careServices = {
  doctor: { title: 'Doctor', icon: 'medical', detail: 'Get an assessment, treatment, or a follow-up.',
    prompt: 'Choose a case and a local doctor. A complex case may need a second assessment.', empty: 'There are no cases to book with a general doctor.' },
  emergency: { title: 'Emergency Room', icon: 'ambulance', detail: 'Stabilize urgent symptoms.',
    prompt: 'Urgent care stabilizes the patient. The quote shows local emergency coverage and the amount due.', empty: 'No patient has urgent symptoms.' },
  optometrist: { title: 'Optometrist', icon: 'eye', detail: 'Get an eye exam or review a prescription.',
    prompt: 'An eye exam can identify temporary strain or a lasting vision limitation.', empty: 'No patient has an eye or vision concern.' },
  monitor: { title: 'Monitor Symptoms', icon: 'search', detail: 'See how non-urgent symptoms change.',
    prompt: 'Check whether the symptoms ease over the rest of this year.', empty: 'You have no symptoms suitable for monitoring.' },
  psychiatrist: { title: 'Psychiatrist', icon: 'thoughts', detail: 'Book a check-in or get support for stress, low mood, or grief.',
    prompt: 'Check in about your wellbeing or discuss a concern. The psychiatrist may recommend a follow-up.' },
  'sti-screening': { title: 'STI Screening', icon: 'search', detail: 'Check for chlamydia and hepatitis B.',
    prompt: 'Screen for both infections, even when you feel well.' },
  'sti-treatment': { title: 'STI Treatment', icon: 'medical', detail: 'Get care for a diagnosed infection.',
    prompt: 'Treatment can clear chlamydia. Chronic hepatitis B receives ongoing care.' },
  'sti-prevention': { title: 'Hepatitis B Vaccination', icon: 'syringe', detail: 'Protect against hepatitis B.',
    prompt: 'Complete the vaccine program. Its protection is specific to hepatitis B.' },
  'birth-control': { title: 'Birth Control Plan', icon: 'calendar', detail: 'Reduce pregnancy risk for this year.',
    prompt: 'Start a plan for pregnancy prevention. It does not reduce STI risk.' },
  'donate-blood': { title: 'Donate Blood', icon: 'blood', detail: 'Help the community with a blood donation.',
    prompt: 'The clinic allows one blood or plasma donation per year.' },
  'donate-plasma': { title: 'Donate Plasma', icon: 'syringe', detail: 'Make a compensated plasma donation.',
    prompt: 'The clinic allows one blood or plasma donation per year.' },
} as const satisfies Record<HealthService, { title: string; icon: Emoji; detail: string; prompt: string; empty?: string }>;

export function isPatientService(service: HealthService): service is PatientService {
  return service === 'doctor' || service === 'emergency' || service === 'optometrist' || service === 'monitor';
}

export const illnessName = (condition: IllnessCase) => condition.diagnosis === 'diagnosed' ? illnesses[condition.illness].name : illnesses[condition.illness].symptoms;
export const illnessSeverity = (condition: IllnessCase) => condition.level.charAt(0).toUpperCase() + condition.level.slice(1);

export function illnessStatus(condition: IllnessCase) {
  const hospital = condition.clinical?.hospital;
  if (condition.urgent) return 'Urgent';
  if (hospital?.stage === 'admitted' || hospital?.stage === 'treated' || hospital?.stage === 'monitoring') return 'In hospital';
  if (condition.status === 'recovering') return 'Recovering';
  if (condition.status === 'remission') return 'In remission';
  if (condition.status === 'stabilized') return 'Stabilized';
  if (condition.clinical?.plan?.status === 'paused') return 'Care paused';
  if (condition.diagnosis !== 'diagnosed') return 'Awaiting diagnosis';
  if (clinicalDefinition(condition.illness)?.kind === 'chronic') return 'Chronic';
  if (condition.status === 'managed') return condition.illness === 'vision-limitation' ? 'Prescription on file' : 'Under care';
  return 'Symptoms ongoing';
}

export function illnessSummary(condition: IllnessCase) {
  return `${illnessName(condition)} · ${illnessSeverity(condition)}`;
}

export function careCostRows(option: CareOption, prefix = '') {
  return [
    ...(option.provider ? [{ label: `${prefix}Provider`, value: option.provider }] : []),
    ...(option.facility ? [{ label: `${prefix}Facility`, value: option.facility }] : []),
    { label: `${prefix}You pay`, value: option.asksParent ? `${money(option.fee)} if the caregiver pays` : money(option.fee) },
    ...(option.payment?.public ? [{ label: `${prefix}Public coverage`, value: money(option.payment.public) }] : []),
    ...(option.payment?.insurer ? [{ label: `${prefix}Private insurance`, value: money(option.payment.insurer) }] : []),
    ...(option.payment?.family ? [{ label: `${prefix}Caregiver contribution`, value: money(option.payment.family) }] : []),
    ...(option.annualFee === undefined ? [] : [{ label: `${prefix}Estimated cost per Age Up`, value: money(option.annualFee) }]),
  ];
}

export function carePatients(life: Life, service: HealthService, patientId?: string) {
  if (!isPatientService(service)) return [];
  return life.illnesses.flatMap((condition) => {
    if (!matchesService(condition, service)) return [];
    const id = condition.patient;
    if (patientId !== undefined && id !== patientId) return [];
    const self = id === playerPatient;
    const person = self ? undefined : findContact(life, id);
    if ((!self && !person?.alive) || !caseVisibleToPlayer(life, condition, person)) return [];
    return [{ id, caseId: caseId(condition), name: person?.name ?? 'You', condition: illnessSummary(condition), item: condition,
      city: medicalVisitCity(life, person) }];
  }).sort((first, second) => Number(second.id === playerPatient) - Number(first.id === playerPatient));
}

export type VisitOption = { visit: HealthVisit; label: string; facility?: string; fee?: string; covered?: string;
  payment?: ReturnType<typeof healthcareQuote>['payment']; reputation?: number; issue: string | null; asksParent?: true };

function careOptions(life: Life, service: HealthService, patient?: ReturnType<typeof carePatients>[number]): VisitOption[] {
  const option = (visit: HealthVisit, label: string, reputation?: number): VisitOption => {
    const { fee, covered, payment, issue, support } = healthcareQuote(life, visit);
    const showFee = 'patient' in visit ? !!patient : visit.service === 'psychiatrist' || isReproductiveService(visit.service);
    const town = patient?.city ?? medicalVisitCity(life);
    const facility = visit.service === 'monitor' ? undefined : venueFor(town, visit.service === 'emergency' ? 'hospital' : 'clinic').name;
    return { visit, label, facility, reputation, issue: issue ?? (support && 'refusal' in support ? support.refusal : null),
      payment, ...(support && 'parent' in support ? { asksParent: true } : {}), covered: covered ? money(covered) : undefined,
      fee: showFee ? (fee ? money(fee) : 'Free') : undefined };
  };

  if (!isPatientService(service)) {
    const labels = { 'sti-screening': 'Get Screened', 'sti-treatment': 'Start Treatment',
      'sti-prevention': 'Complete Vaccination', 'birth-control': 'Start Birth Control', psychiatrist: 'Book Session',
      'donate-blood': 'Confirm Donation', 'donate-plasma': 'Confirm Donation' };
    return [option({ service }, labels[service])];
  }
  if (!patient) return [];
  const target = { patient: patient.id, caseId: patient.caseId };
  if (service === 'doctor') return doctors.map((doctor) => option({ service, ...target, provider: doctor.id },
    doctorName(doctor, patient.city), doctor.reputation));
  const label = service === 'emergency' ? 'Visit Emergency Room' : service === 'monitor' ? 'Monitor This Case' :
    patient.item.status === 'managed' ? 'Review Prescription' :
      patient.item.diagnosis === 'diagnosed' ? 'Get Prescription Frames' : 'Book Eye Exam';
  return [option({ service, ...target }, label)];
}

export function careSelection(life: Life, selection?: { service: HealthService; caseId?: string }, patientId?: string) {
  if (!selection) return;
  const { service } = selection;
  const info = careServices[service];
  const patients = carePatients(life, service, patientId);
  const patient = patients.find((item) => item.caseId === selection.caseId) ?? patients[0];
  const options = careOptions(life, service, patient);
  const empty = !patient && 'empty' in info;
  const sharedIssue = options[0]?.issue && options.length > 1 && options.every((option) => option.issue === options[0]?.issue)
    ? options[0].issue : null;
  const reward = service === 'donate-plasma' && options[0]?.issue === null ? donationReward(life, service) : 0;
  const prompt = empty ? info.empty : reward ? `${info.prompt} Compensation today is ${money(reward)}.` : info.prompt;
  return { service, info, patients, patient, options, empty, sharedIssue, prompt };
}

export function profileHealthRows(life: Life, id = playerPatient) {
  const person = id === playerPatient ? undefined : findContact(life, id);
  const cases = life.illnesses.filter((item) => item.patient === id && caseVisibleToPlayer(life, item, person));
  return [...cases.map((condition, index) => ({ label: cases.length === 1 ? 'Medical Case' : `Medical Case ${index + 1}`,
    value: illnessSummary(condition) })),
    ...(id === playerPatient && hasVisionPrescription(life) ?
      [{ label: 'Vision correction', value: visionCorrected(life) ? 'Prescribed lenses equipped' : 'Prescription on file · Lenses inactive' }] : []),
    ...(id === playerPatient ? reproductiveSummary(life) : [])];
}
