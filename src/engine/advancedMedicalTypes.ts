import type { Specialty } from '../data/medicalCatalog.ts';
import type { CountryId } from '../data/geography.ts';
import type { City } from './types.ts';

export const medicalServices = ['assessment', 'specialist', 'therapy', 'medication', 'rehab', 'hospital', 'plan', 'caregiving',
  'checkup', 'cardiometabolic', 'dental-exam', 'eye-exam', 'respiratory-vaccine', 'prenatal', 'coverage'] as const;
export type MedicalService = typeof medicalServices[number];
export const clinicScreenings = ['checkup', 'cardiometabolic', 'dental-exam', 'eye-exam', 'respiratory-vaccine', 'prenatal'] as const;
export type ClinicScreening = typeof clinicScreenings[number];
export const planCategories = ['management', 'therapy', 'medication', 'rehabilitation'] as const;
export type TreatmentPlan = {
  provider: Specialty; city: City; kind: typeof planCategories[number]; started: number; followUp: number;
  last: number; adherence: number; response: number; status: 'active' | 'paused' | 'completed' | 'discontinued'; annualBase: number;
};
export const hospitalStages = ['admitted', 'treated', 'monitoring', 'discharged', 'closed'] as const;
export type ClinicalCase = {
  progress: number; referred?: number; episodes?: number; rest?: number; support?: number; residual?: number; lastDecision?: number;
  plan?: TreatmentPlan;
  hospital?: { stage: typeof hospitalStages[number]; admitted: number; last: number; city: City };
};
export const coverageCatalog = {
  standard: { label: 'Community Plus', premium: 2550, deductible: 900, limit: 11000, percent: .60 },
  extended: { label: 'Veyra Extended', premium: 4600, deductible: 500, limit: 22000, percent: .78 },
} as const;
export type CoverageId = keyof typeof coverageCatalog;
export type Coverage = { id: CoverageId; year: number; since: number; premium: number; auto: boolean; status: 'active' | 'lapsed' | 'cancelled';
  deductible: number; spent: number; insurer: number; country?: CountryId };
export const medicalEvents = ['symptoms', 'diagnosis', 'recovery', 'remission', 'recurrence', 'complication', 'death',
  'admission', 'procedure', 'monitoring', 'discharge', 'treatment', 'prevention', 'support', 'coverage'] as const;
export type MedicalEvent = typeof medicalEvents[number];
export type MedicalExpense = { gross: number; patient: number; public: number; insurer: number; family?: number };
export type MedicalEntry = { id: number; year: number; event: MedicalEvent; patient: string; caseId?: string; condition?: string;
  known?: true; shared?: true; detail: string; expense?: MedicalExpense };
export const majorMedicalLimit = 256;
export const recentMedicalLimit = 24;
export type AdvancedMedical = {
  serial?: number;
  recent?: MedicalEntry[];
  milestones?: MedicalEntry[];
  expenses?: MedicalExpense;
  coverage?: Coverage;
  prevention?: Partial<Record<ClinicScreening, number>>;
  prenatalCase?: string;
  leave?: number;
  admissions?: number;
  pressure?: { year: number; exposure: number };
};
export type MedicalVisit =
  | { service: 'assessment'; caseId: string }
  | { service: 'specialist' | 'therapy' | 'medication' | 'rehab' | 'caregiving'; caseId: string }
  | { service: 'hospital'; caseId: string; step: 'admit' | 'treat' | 'monitor' | 'discharge' }
  | { service: 'plan'; caseId: string; change: 'review' | 'pause' | 'resume' }
  | { service: ClinicScreening }
  | { service: 'coverage'; change: 'join'; id: CoverageId }
  | { service: 'coverage'; change: 'renew' | 'cancel' | 'toggle' };
