import type { DoctorId } from '../data/doctors.ts';
import { clinicalCatalog } from '../data/medicalCatalog.ts';
import type { AdvancedMedical, ClinicalCase } from './advancedMedicalTypes.ts';
import type { ReproductiveService } from './reproductiveHealth.ts';

export const illnessLevels = ['mild', 'moderate', 'severe'] as const;
export type IllnessLevel = typeof illnessLevels[number];
export const illnesses = {
  ...clinicalCatalog,
  cold: { name: 'Common cold', symptoms: 'Runny nose and a sore throat', onset: 'mild', max: 'mild', recovery: .99 },
  'stomach-bug': { name: 'Stomach bug', symptoms: 'Nausea and stomach cramps', onset: 'mild', max: 'moderate', recovery: .94 },
  migraine: { name: 'Migraine episode', symptoms: 'Headache and sensitivity to light', onset: 'moderate', max: 'moderate', recovery: .91 },
  'eye-strain': { name: 'Eye strain', symptoms: 'Tired, uncomfortable eyes', onset: 'mild', max: 'mild', recovery: .98 },
  'vision-limitation': { name: 'Persistent vision limitation', symptoms: 'Blurred vision during everyday tasks', onset: 'mild', max: 'mild', recovery: 0 },
  flu: { name: 'Flu', symptoms: 'Fever, fatigue and body aches', onset: 'moderate', max: 'severe', recovery: .83 },
  bronchitis: { name: 'Bronchitis', symptoms: 'A persistent cough and fatigue', onset: 'moderate', max: 'severe', recovery: .72 },
  pneumonia: { name: 'Pneumonia', symptoms: 'Fever, cough and breathing difficulty', onset: 'severe', max: 'severe', recovery: .44 },
} as const satisfies Record<string, { name: string; symptoms: string; onset: IllnessLevel; max: IllnessLevel; recovery: number }>;

export type IllnessId = keyof typeof illnesses;
export const caseStatuses = ['active', 'follow-up', 'stabilized', 'managed', 'recovering', 'remission', 'recurrent'] as const;
export const treatmentOutcomes = ['assessment', 'recovery', 'partial', 'stabilized', 'managed', 'follow-up', 'unchanged', 'complication', 'death'] as const;
export type Treatment = {
  year: number;
  kind: 'doctor' | 'emergency' | 'optometrist' | 'monitor' | 'annual';
  outcome: typeof treatmentOutcomes[number];
  paid: number;
  covered: number;
  payer: 'player' | 'patient';
};
export type IllnessCase = {
  patient: string; illness: IllnessId; level: IllnessLevel; started: number;
  id?: string;
  diagnosis?: 'under-review' | 'diagnosed';
  status?: typeof caseStatuses[number];
  urgent?: true;
  disclosed?: true;
  recheck?: number;
  history?: Treatment[];
  clinical?: ClinicalCase;
};
export type MedicalState = {
  nextCase?: number;
  lastProgressed?: number;
  advanced?: AdvancedMedical;
  resolved?: { id: string; year: number; case: IllnessCase }[];
  donations?: { year: number; service: 'donate-blood' | 'donate-plasma'; reward: number }[];
  counseling?: { last: number; followUp?: number };
  reproductiveVisits?: { year: number; service: ReproductiveService; paid: number; cases: string[] }[];
};
export const playerPatient = 'self';
export const patientCaseLimit = 3;
export const activeCaseLimit = 64;
export const caseHistoryLimit = 6;
export const medicalArchiveLimit = 32;
export const medicalVisitLimit = 12;
export const caseId = (condition: IllnessCase) => condition.id ?? `${condition.patient}:${condition.illness}:${condition.started}`;
export const visibleCase = (condition: IllnessCase) => condition.patient === playerPatient || condition.disclosed === true || !condition.id;
export const eyeCase = (condition: IllnessCase) => condition.illness === 'eye-strain' || condition.illness === 'vision-limitation';
export const mostSevereIllness = (cases: readonly IllnessCase[], patient = playerPatient) =>
  cases.reduce<IllnessCase | undefined>((highest, item) => item.patient === patient &&
    (!highest || illnessLevels.indexOf(item.level) > illnessLevels.indexOf(highest.level)) ? item : highest, undefined);
export type PatientService = 'doctor' | 'emergency' | 'optometrist' | 'monitor';
export type PersonalService = 'psychiatrist' | 'donate-blood' | 'donate-plasma' | ReproductiveService;
export type HealthService = PatientService | PersonalService;
export type HealthVisit =
  | { service: 'doctor'; patient: string; provider: DoctorId; caseId?: string }
  | { service: 'emergency' | 'optometrist' | 'monitor'; patient: string; caseId?: string }
  | { service: PersonalService };
