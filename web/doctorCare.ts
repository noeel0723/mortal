import { clinicalDefinition } from '../src/data/medicalCatalog.ts';
import { venueFor } from '../src/data/localVenues.ts';
import { inpatient, screeningNames } from '../src/engine/advancedMedical.ts';
import { hasVisionPrescription, visionCorrected } from '../src/engine/appearance.ts';
import { caseVisibleToPlayer, matchesService } from '../src/engine/health.ts';
import { incarcerationIssue } from '../src/engine/prisonState.ts';
import { caseId, eyeCase, illnesses, playerPatient } from '../src/engine/healthTypes.ts';
import type { IllnessCase } from '../src/engine/healthTypes.ts';
import { hasMetPlayer } from '../src/engine/introductions.ts';
import { findContact } from '../src/engine/school.ts';
import type { Action, Life, Stat } from '../src/engine/types.ts';
import { careSelection, illnessSummary } from '../src/healthView.ts';
import type { VisitOption } from '../src/healthView.ts';
import { money, statLabels } from '../src/i18n/en.ts';
import { clinicalCaseOptions, medicalOption } from '../src/medicalView.ts';
import type { MedicalMenu, MedicalOption } from '../src/medicalView.ts';
import type { MedicalExpense } from '../src/engine/advancedMedicalTypes.ts';

export const doctorServices = {
  doctor: { title: 'Medical Doctor', detail: 'Visit a doctor.', icon: 'medical' },
  emergency: { title: 'Emergency Room', detail: 'Receive urgent care.', icon: 'ambulance' },
  optometrist: { title: 'Optometrist', detail: 'Get your eyes examined.', icon: 'eye' },
  psychiatrist: { title: 'Psychiatrist', detail: 'Seek mental health support.', icon: 'thoughts' },
} as const;
export type DoctorService = keyof typeof doctorServices;
export type DoctorSelection = DoctorService | 'dental';
export const doctorServiceIds = Object.keys(doctorServices) as DoctorService[];

export function doctorRoute(detail?: string) {
  const [origin, ...parts] = (detail ?? '').split('~');
  const contactPage = origin === 'person' || origin === 'class-person' || origin === 'tree-person' || origin === 'work-person' ? origin : undefined;
  const returnPage = contactPage ?? (origin === 'journal' || origin === 'player-profile' || origin === 'school-nurse' ||
      origin === 'style-care' || origin === 'plastic-surgery' || origin === 'prison' || origin === 'parole-supervision' || origin === 'mind-body' ? origin : 'activities');
  return { returnPage, returnDetail: parts.join('~') || undefined, patient: contactPage ? parts[0] ?? '' : playerPatient,
    initialService: origin === 'mind-body' ? 'psychiatrist' : origin === 'style-care' && parts[0] === 'oral' ? 'dental' : undefined } as const;
}

export function doctorCases(life: Life, patient = playerPatient) {
  const npc = patient === playerPatient ? undefined : findContact(life, patient);
  if (patient !== playerPatient && (!npc?.alive || !hasMetPlayer(life, patient))) return [];
  return life.illnesses.filter((item) => item.patient === patient && caseVisibleToPlayer(life, item, npc));
}

export function primaryCareService(item: IllnessCase): DoctorService {
  if (inpatient(item)) return 'doctor';
  if (item.urgent) return 'emergency';
  const definition = clinicalDefinition(item.illness);
  if (definition?.kind === 'mental') return 'psychiatrist';
  if (eyeCase(item) || definition?.specialty === 'eye') return 'optometrist';
  return 'doctor';
}

export type Appointment = { action: Action; label: string; facility?: string; fee?: string; coverage?: string; payment?: MedicalExpense;
  reputation?: number; issue: string | null; asksParent?: true };

export function medicalCostRows(payment: MedicalExpense) {
  return [
    { label: 'Gross treatment cost', value: money(payment.gross) },
    { label: 'Public coverage', value: money(payment.public) },
    { label: 'Private insurance', value: money(payment.insurer) },
    { label: 'Patient payment', value: money(payment.patient) },
  ];
}

export function basicAppointment({ label, visit, facility, fee, reputation, issue, covered, payment, asksParent }: VisitOption): Appointment {
  return { action: { type: 'healthcare', visit }, label, facility, fee, reputation, issue, payment, asksParent,
    coverage: covered && `Public care covers ${covered}.` };
}

export function clinicalAppointment({ label, visit, price, coverage, payment, issue, asksParent }: MedicalOption): Appointment {
  return { action: { type: 'medical', visit }, label, fee: price, payment, coverage, issue, asksParent };
}

function routine(life: Life, service: keyof typeof screeningNames) {
  return { ...clinicalAppointment(medicalOption(life, screeningNames[service], { service })), facility: venueFor(life.character.city, 'clinic').name };
}

function clinicalTreatmentMenus(item: IllnessCase, service: DoctorSelection): MedicalMenu[] {
  const definition = clinicalDefinition(item.illness);
  if (!definition) return [];
  if (inpatient(item)) return ['hospital'];
  const menus: MedicalMenu[] = [];
  if (definition.hospital && (item.urgent || item.level === 'severe' || item.status === 'stabilized' ||
    (item.illness === 'cancer' && item.diagnosis === 'diagnosed' && !item.clinical?.hospital && item.status !== 'remission'))) menus.push('hospital');
  if (service === 'emergency') return menus;
  if (definition.kind === 'mental') menus.push('mental-clinic');
  else if (!matchesService(item, 'doctor') || service === 'optometrist' || service === 'dental') menus.push('specialists');
  if (definition.kind === 'injury' && definition.function !== 'comfort' && item.diagnosis === 'diagnosed') menus.push('rehab');
  if (item.clinical?.plan?.status === 'active' || item.clinical?.plan?.status === 'paused') menus.push('plans');
  return menus;
}

export function doctorAppointments(life: Life, service: DoctorSelection, patient = playerPatient, selected?: string) {
  const self = patient === playerPatient;
  const cases = doctorCases(life, patient).filter((item) => service === 'dental' ?
    clinicalDefinition(item.illness)?.specialty === 'dental' && !item.urgent && !inpatient(item) :
    primaryCareService(item) === service)
    .sort((a, b) => Number(inpatient(b)) - Number(inpatient(a)));
  const current = cases.find((item) => caseId(item) === selected) ?? cases[0];
  const appointments: Appointment[] = [];
  if (current) {
    if (service !== 'dental' && service !== 'psychiatrist' && matchesService(current, service)) {
      const options = careSelection(life, { service, caseId: caseId(current) }, patient)?.options ?? [];
      appointments.push(...options.map(basicAppointment));
    }
    const menus = clinicalTreatmentMenus(current, service);
    if (!self && clinicalDefinition(current.illness)) menus.push('conditions');
    appointments.push(...menus.flatMap((menu) => clinicalCaseOptions(life, menu, current)).map(clinicalAppointment));
  }
  if (self) {
    if (service === 'doctor' && !current && !doctorCases(life).some((item) => item.urgent || inpatient(item))) appointments.push(routine(life, 'checkup'));
    if (service === 'optometrist' && (!current || clinicalDefinition(current.illness)?.specialty === 'eye')) appointments.push(routine(life, 'eye-exam'));
    if (service === 'dental' || (service === 'doctor' && current && clinicalDefinition(current.illness)?.specialty === 'dental')) {
      appointments.push(routine(life, 'dental-exam'));
    }
    if (service === 'psychiatrist') {
      const counseling = careSelection(life, { service })?.options ?? [];
      appointments.push(...counseling.filter(({ issue }) => !current || !issue).map(basicAppointment));
    }
  }
  const prescription = self && service === 'optometrist' && hasVisionPrescription(life) ?
    (visionCorrected(life) ? 'Prescribed lenses equipped.' : 'A prescription is on file.') : undefined;
  const empty = service === 'emergency' ? 'No urgent condition qualifies for emergency care right now.' :
    'There is no available appointment for this patient under this service.';
  return { cases, current, appointments: appointments.filter(({ action }) => !incarcerationIssue(life, action)), prescription, empty,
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
    ...(record?.expense?.family ? [{ label: 'Paid by a parent', value: money(record.expense.family) }] : []),
    ...(paid || record?.expense ? [{ label: record?.expense?.family ? 'You paid' : 'Amount paid', value: money(paid) }] : []),
    ...Object.entries(entry.changes).filter(([key]) => key !== 'bank' && key !== 'energy')
      .map(([key, value]) => ({ label: statLabels[key as Stat], value: `${value > 0 ? '+' : ''}${value} pts` })),
  ];
}
