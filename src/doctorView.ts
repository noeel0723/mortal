import { clinicalDefinition } from './data/medicalCatalog.ts';
import { inpatient, screeningNames } from './engine/advancedMedical.ts';
import { hasVisionPrescription, visionCorrected } from './engine/appearance.ts';
import { caseVisibleToPlayer, matchesService } from './engine/health.ts';
import { careOption, recommendedCare } from './engine/medicalCare.ts';
import type { CareOption } from './engine/medicalCare.ts';
import { incarcerationIssue } from './engine/prisonState.ts';
import { caseId, eyeCase, illnesses, illnessLevels, playerPatient } from './engine/healthTypes.ts';
import type { IllnessCase } from './engine/healthTypes.ts';
import { hasMetPlayer } from './engine/introductions.ts';
import { findContact } from './engine/school.ts';
import type { Action, Life } from './engine/types.ts';
import { careSelection, illnessSummary } from './healthView.ts';
import type { VisitOption } from './healthView.ts';
import { money } from './i18n/en.ts';
import { clinicalCaseOptions } from './medicalView.ts';
import type { MedicalMenu, MedicalOption } from './medicalView.ts';
import type { MedicalExpense } from './engine/advancedMedicalTypes.ts';

export const doctorServices = {
  doctor: { title: 'Medical Doctor', detail: 'Get an assessment or general treatment.', icon: 'medical' },
  dental: { title: 'Dentist', detail: 'Get care for your teeth and gums.', icon: 'tooth' },
  optometrist: { title: 'Optometrist', detail: 'Check your vision and eye health.', icon: 'eye' },
  psychiatrist: { title: 'Psychiatrist', detail: 'Get mental health care.', icon: 'thoughts' },
} as const;
export type DoctorSelection = keyof typeof doctorServices;
export const doctorServiceIds = Object.keys(doctorServices) as DoctorSelection[];
export const emergencyDoctorService = { title: 'Emergency Care', detail: 'Get immediate care for urgent symptoms.', icon: 'ambulance' } as const;

export function doctorRoute(detail?: string) {
  const [origin, ...parts] = (detail ?? '').split('~');
  const contactPage = origin === 'person' || origin === 'class-person' || origin === 'tree-person' || origin === 'work-person' ? origin : undefined;
  const returnPage = contactPage ?? (origin === 'journal' || origin === 'player-profile' || origin === 'school-nurse' ||
      origin === 'style-care' || origin === 'plastic-surgery' || origin === 'prison' || origin === 'parole-supervision' ||
      origin === 'mind-body' || origin === 'football-injuries' ? origin : 'activities');
  return { returnPage, returnDetail: parts.join('~') || undefined, patient: contactPage ? parts[0] ?? '' : playerPatient,
    initialService: origin === 'mind-body' ? 'psychiatrist' : origin === 'style-care' && parts[0] === 'oral' ? 'dental' : undefined } as const;
}

export function doctorCases(life: Life, patient = playerPatient) {
  const npc = patient === playerPatient ? undefined : findContact(life, patient);
  if (patient !== playerPatient && (!npc?.alive || !hasMetPlayer(life, patient))) return [];
  return life.illnesses.filter((item) => item.patient === patient && caseVisibleToPlayer(life, item, npc));
}

export function primaryCareService(item: IllnessCase): DoctorSelection | 'emergency' {
  if (inpatient(item)) return 'doctor';
  if (item.urgent) return 'emergency';
  const definition = clinicalDefinition(item.illness);
  if (definition?.specialty === 'dental') return 'dental';
  if (definition?.kind === 'mental') return 'psychiatrist';
  if (eyeCase(item) || definition?.specialty === 'eye') return 'optometrist';
  return 'doctor';
}

export type Appointment = { action: Action; label: string; facility?: string; fee?: string; coverage?: string; payment?: MedicalExpense;
  annualFee?: string; provider?: string; reputation?: number; issue: string | null; asksParent?: boolean };

export function medicalCostRows(payment: MedicalExpense, showPayment = true) {
  return [
    ...(payment.public || payment.insurer || payment.family ? [{ label: 'Total cost', value: money(payment.gross) }] : []),
    ...(payment.public ? [{ label: 'Public coverage', value: money(payment.public) }] : []),
    ...(payment.insurer ? [{ label: 'Private insurance', value: money(payment.insurer) }] : []),
    ...(payment.family ? [{ label: 'Caregiver contribution', value: money(payment.family) }] : []),
    ...(showPayment ? [{ label: 'Patient payment', value: money(payment.patient) }] : []),
  ];
}

export function basicAppointment({ label, visit, facility, fee, reputation, issue, covered, payment, asksParent }: VisitOption): Appointment {
  return { action: { type: 'healthcare', visit }, label, facility, fee, reputation, issue, payment, asksParent,
    coverage: covered && `Public care covers ${covered}.` };
}

export function clinicalAppointment({ label, visit, price, coverage, payment, issue, asksParent }: MedicalOption): Appointment {
  return { action: { type: 'medical', visit }, label, fee: price, payment, coverage, issue, asksParent };
}

function familyTreatmentMenus(item: IllnessCase, service: DoctorSelection | 'emergency'): MedicalMenu[] {
  const definition = clinicalDefinition(item.illness);
  if (!definition) return [];
  if (inpatient(item)) return ['hospital'];
  const menus: MedicalMenu[] = [];
  if (definition.hospital && (item.urgent || item.level === 'severe' || item.status === 'stabilized' ||
    (item.illness === 'cancer' && item.diagnosis === 'diagnosed' && !item.clinical?.hospital && item.status !== 'remission'))) menus.push('hospital');
  if (item.urgent) return menus;
  if (definition.kind === 'mental') menus.push('mental-clinic');
  else if (!matchesService(item, 'doctor') || service === 'optometrist' || service === 'dental') menus.push('specialists');
  if (definition.kind === 'injury' && definition.function !== 'comfort' && item.diagnosis === 'diagnosed') menus.push('rehab');
  if (item.clinical?.plan?.status === 'active' || item.clinical?.plan?.status === 'paused') menus.push('plans');
  return menus;
}

function simpleAppointment({ action, label, fee, annualFee, issue, asksParent, payment, facility, provider, reputation }: CareOption): Appointment {
  return { action, label, fee: money(fee), annualFee: annualFee === undefined ? undefined : money(annualFee),
    issue, asksParent, payment, facility, provider, reputation };
}

export function doctorAppointments(life: Life, service: DoctorSelection | 'emergency', patient = playerPatient, selected?: string) {
  const self = patient === playerPatient;
  const all = doctorCases(life, patient);
  const cases = all.filter((item) => {
    const lane = primaryCareService(item);
    return lane === service || service === 'doctor' && lane === 'emergency';
  })
    .sort((a, b) => Number(inpatient(b)) - Number(inpatient(a)) || Number(!!b.urgent) - Number(!!a.urgent) ||
      illnessLevels.indexOf(b.level) - illnessLevels.indexOf(a.level));
  const current = cases.find((item) => caseId(item) === selected) ?? cases[0];
  const appointments: Appointment[] = [];
  const care = self && current ? recommendedCare(life, current) : undefined;
  if (care?.option) appointments.push(simpleAppointment(care.option));
  if (care?.alternative) appointments.push(simpleAppointment(care.alternative));
  const recommended = care?.option?.action;
  if (self && current?.level === 'severe' && recommended?.type === 'healthcare' &&
    recommended.visit.service === 'doctor' && recommended.visit.provider === 'experienced') {
    const affordable = careOption(life, 'Choose Community Doctor', { ...recommended, visit: { ...recommended.visit, provider: 'community' } }, current);
    if (!affordable.issue) appointments.push(simpleAppointment(affordable));
  }
  if (current) {
    if (!self) {
      const general = current.urgent ? 'emergency' : service;
      if ((general === 'doctor' || general === 'emergency' || general === 'optometrist') && matchesService(current, general) &&
        !(current.urgent && clinicalDefinition(current.illness)?.hospital)) {
        const options = careSelection(life, { service: general, caseId: caseId(current) }, patient)?.options ?? [];
        const suggested = options.find(({ issue }) => !issue) ?? options[0];
        if (suggested) appointments.push(basicAppointment(suggested));
      }
      const menus = familyTreatmentMenus(current, service);
      const choices = menus.flatMap((menu) => clinicalCaseOptions(life, menu, current));
      const treatment = choices.find(({ issue, visit }) => !issue && visit.service !== 'plan') ?? choices.find(({ issue }) => !issue) ?? choices[0];
      const support = clinicalCaseOptions(life, 'conditions', current).find(({ visit }) => visit.service === 'caregiving');
      if (treatment && !appointments.some(({ issue }) => !issue)) {
        appointments.push(simpleAppointment(careOption(life, treatment.label, { type: 'medical', visit: treatment.visit }, current)));
      }
      if (support && !inpatient(current) && !current.urgent) appointments.push(clinicalAppointment(support));
    }
  }
  const prenatal = self && !current && service === 'doctor' && life.social.pregnancies?.some(({ mother }) => mother === playerPatient);
  if (self && !current) {
    const exam = service === 'doctor' ? prenatal ? 'prenatal' : 'checkup' : service === 'dental' ? 'dental-exam' :
      service === 'optometrist' ? 'eye-exam' : undefined;
    if (exam && !all.some((item) => item.urgent || inpatient(item))) {
      appointments.push(simpleAppointment(careOption(life, screeningNames[exam], { type: 'medical', visit: { service: exam } })));
    }
    if (service === 'psychiatrist') for (const { label, visit } of careSelection(life, { service })?.options ?? []) {
      appointments.push(simpleAppointment(careOption(life, label, { type: 'healthcare', visit })));
    }
  }
  const prescription = self && service === 'optometrist' && hasVisionPrescription(life) ?
    (visionCorrected(life) ? 'Prescribed lenses equipped.' : 'A prescription is on file.') : undefined;
  const specialist = service === 'doctor' && self && !current ? all.find((item) => item.diagnosis !== 'diagnosed') : undefined;
  const referral = specialist && primaryCareService(specialist);
  const summary = care?.summary ?? (referral && referral !== 'emergency' ? `For your current symptoms, see the ${doctorServices[referral].title}.` :
    prenatal ? 'Prenatal care is available during this pregnancy.' : self && !current ? 'No condition needs care from this provider right now.' : undefined);
  return { cases, current, appointments: appointments.filter(({ action }) => !incarcerationIssue(life, action)), prescription, summary,
    caseLabels: cases.map((item) => ({ id: caseId(item), label: illnessSummary(item) })) };
}

export function medicalResultRows(life: Life, entryIndex: number) {
  const entry = life.journal[entryIndex];
  if (!entry || entry.category !== 'health') return [];
  const state = life.medical?.advanced;
  const year = life.character.birthYear + entry.age;
  const paid = Math.max(0, -(entry.changes.bank ?? 0));
  const record = [...(state?.recent ?? []), ...(state?.milestones ?? [])]
    .filter((item) => item.year === year && item.event !== 'symptoms' && item.event !== 'death' &&
      (item.patient === playerPatient || item.shared) && item.detail &&
      (entry.text.includes(item.detail) || item.detail.endsWith(entry.text)))
    .sort((a, b) => b.id - a.id).find((item) => !item.expense || item.expense.patient === paid);
  const diagnosis = record?.known && record.condition && Object.hasOwn(illnesses, record.condition) ?
    illnesses[record.condition as keyof typeof illnesses].name : undefined;
  return [
    ...(diagnosis ? [{ label: 'Diagnosis', value: diagnosis }] : []),
    ...(record?.expense?.public ? [{ label: 'Public coverage', value: money(record.expense.public) }] : []),
    ...(record?.expense?.insurer ? [{ label: 'Private insurance', value: money(record.expense.insurer) }] : []),
    ...(record?.expense?.family ? [{ label: 'Paid by a caregiver', value: money(record.expense.family) }] : []),
    ...(paid || record?.expense ? [{ label: record?.expense?.family ? 'You paid' : 'Amount paid', value: money(paid) }] : []),
  ];
}
