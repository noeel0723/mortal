import { employerHasCapability } from './employers.ts';
import type { EmployerCapability } from './employers.ts';
import type { SkillId } from './skills.ts';
import type { QualificationLevel } from '../engine/academicTypes.ts';
import type { ProfessionalTraining } from '../engine/careerTypes.ts';

export type Specialty = {
  title: string; tags: readonly string[]; level: QualificationLevel; years: number;
  skill: SkillId; minimum: number; fee: number; premium: number; pressure: number;
  assignment: string; capability?: EmployerCapability;
};

const specialty = (title: string, tags: string | readonly string[], level: QualificationLevel, years: number, skill: SkillId,
  minimum: number, fee: number, premium: number, pressure: number, assignment: string, capability?: EmployerCapability): Specialty =>
  ({ title, tags: typeof tags === 'string' ? [tags] : tags, level, years, skill, minimum, fee, premium, pressure, assignment, capability });

export const workplaceSupportsSpecialty = (specialty: Specialty, employerId: string) =>
  !specialty.capability || employerHasCapability(employerId, specialty.capability);

type Profession = { title: string; jobs: readonly string[]; specialties: readonly string[]; activity: string };

export const professions = {
  medicine: { title: 'Medicine', jobs: ['doctor', 'senior-doctor', 'medical-director'],
    specialties: ['general-practice', 'surgery', 'pediatrics', 'psychiatry', 'emergency-medicine'], activity: 'medical-case' },
  law: { title: 'Law', jobs: ['lawyer', 'senior-lawyer', 'lead-counsel'],
    specialties: ['criminal-law', 'corporate-law', 'family-law', 'civil-law'], activity: 'legal-case' },
  dentistry: { title: 'Dentistry', jobs: ['dentist', 'senior-dentist'], specialties: ['general-dentistry', 'orthodontics'], activity: 'dental-case' },
  pharmacy: { title: 'Pharmacy', jobs: ['pharmacist', 'senior-pharmacist'], specialties: ['retail-pharmacy', 'clinical-pharmacy'], activity: 'pharmacy-review' },
  veterinary: { title: 'Veterinary Medicine', jobs: ['veterinarian', 'senior-veterinarian'], specialties: ['companion-animal', 'large-animal'], activity: 'veterinary-case' },
  nursing: { title: 'Nursing', jobs: ['registered-nurse', 'senior-nurse', 'charge-nurse'],
    specialties: ['general-nursing', 'emergency-nursing', 'critical-care'], activity: 'nursing-shift' },
  software: { title: 'Technology', jobs: ['junior-developer', 'software-engineer', 'senior-software', 'engineering-manager'],
    specialties: ['software-engineering', 'data-science', 'cybersecurity'], activity: 'software-project' },
  engineering: { title: 'Engineering', jobs: ['junior-engineer', 'senior-engineer', 'engineering-department-manager'],
    specialties: ['civil-engineering', 'mechanical-engineering', 'electrical-engineering'], activity: 'engineering-review' },
  accounting: { title: 'Accounting', jobs: ['accountant', 'senior-accountant', 'accounting-manager'],
    specialties: ['audit', 'tax', 'financial-accounting'], activity: 'financial-records' },
  teaching: { title: 'School Teaching', jobs: ['teacher', 'senior-teacher', 'department-head'],
    specialties: ['classroom-teaching', 'curriculum-teaching'], activity: 'conduct-lesson' },
  academia: { title: 'University Academia', jobs: ['lecturer', 'senior-lecturer', 'professor'],
    specialties: ['university-teaching', 'academic-research'], activity: 'conduct-research' },
} as const satisfies Record<string, Profession>;

export type ProfessionId = keyof typeof professions;
export const professionIds = Object.keys(professions) as ProfessionId[];
export const professionForJob = (jobId: string) =>
  professionIds.find((id) => (professions[id].jobs as readonly string[]).includes(jobId));
export const professionHasSpecialty = (profession: ProfessionId, id: string) =>
  (professions[profession].specialties as readonly string[]).includes(id);
export const hasProfessionalCertificate = (jobId: string, training: readonly ProfessionalTraining[] = []) => {
  const profession = professionForJob(jobId);
  return !!profession && training.some(({ id, completedYear }) =>
    completedYear !== undefined && professionHasSpecialty(profession, id));
};

export const specialties: Readonly<Partial<Record<string, Specialty>>> = {
  'general-practice': specialty('General Practice', 'medical-practice', 'postgraduate', 1, 'communication', 20, 850, 3, 0, 'a difficult consultation'),
  surgery: specialty('Surgery', 'medical-practice', 'postgraduate', 4, 'leadership', 27, 2400, 13, 7, 'a surgical quality review', 'operating-theatre'),
  pediatrics: specialty('Pediatrics', 'medical-practice', 'postgraduate', 3, 'communication', 28, 1650, 7, 3, 'a pediatric case review'),
  psychiatry: specialty('Psychiatry', 'medical-practice', 'postgraduate', 3, 'communication', 31, 1800, 8, 2, 'a behavioral health case conference'),
  'emergency-medicine': specialty('Emergency Medicine', 'medical-practice', 'postgraduate', 3, 'leadership', 23, 1900, 10, 6,
    'an emergency department handoff', 'emergency-department'),
  'criminal-law': specialty('Criminal Law', 'legal-practice', 'postgraduate', 2, 'public-speaking', 25, 1250, 7, 5, 'a hearing with a contested witness'),
  'corporate-law': specialty('Corporate Law', 'legal-practice', 'postgraduate', 3, 'business-management', 26, 1750, 12, 4,
    'a contract dispute', 'corporate-law'),
  'family-law': specialty('Family Law', 'legal-practice', 'postgraduate', 2, 'communication', 25, 950, 4, 3, 'a difficult mediation'),
  'civil-law': specialty('Civil Law', 'legal-practice', 'postgraduate', 1, 'writing', 20, 900, 4, 1, 'a civil filing with conflicting records'),
  'general-dentistry': specialty('General Dentistry', 'dentistry', 'postgraduate', 1, 'communication', 20, 850, 3, 0, 'a restorative case review'),
  orthodontics: specialty('Orthodontics', 'dentistry', 'postgraduate', 4, 'drawing', 26, 2000, 12, 4, 'an orthodontic case review'),
  'retail-pharmacy': specialty('Retail Pharmacy', 'pharmacy', 'postgraduate', 1, 'communication', 20, 650, 3, 0, 'a dispensing workflow review'),
  'clinical-pharmacy': specialty('Clinical Pharmacy', 'pharmacy', 'postgraduate', 3, 'mathematics', 28, 1350, 8, 4,
    'a hospital medication review', 'clinical-pharmacy'),
  'companion-animal': specialty('Companion Animal', 'veterinary', 'postgraduate', 1, 'communication', 20, 750, 3, 0, 'a companion animal case'),
  'large-animal': specialty('Large Animal', 'veterinary', 'postgraduate', 3, 'mathematics', 25, 1400, 9, 3, 'a case referred by an outlying farm'),
  'general-nursing': specialty('General Nursing', 'nursing', 'undergraduate', 1, 'communication', 20, 600, 3, 0, 'a ward handoff'),
  'emergency-nursing': specialty('Emergency Nursing', 'nursing', 'undergraduate', 2, 'leadership', 23, 950, 7, 5, 'an emergency shift handoff'),
  'critical-care': specialty('Critical Care', 'nursing', 'undergraduate', 3, 'mathematics', 26, 1200, 9, 6,
    'an intensive care staffing review', 'critical-care'),
  'software-engineering': specialty('Software Engineering', ['software', 'advanced-software'], 'undergraduate', 1, 'programming', 21, 650, 3, 0, 'a software release'),
  'data-science': specialty('Data Science', ['data', 'computing-research', 'economic-research'], 'postgraduate', 2, 'mathematics', 28, 1200, 9, 2, 'a model evaluation'),
  cybersecurity: specialty('Cybersecurity', ['software', 'advanced-software', 'it-support'], 'undergraduate', 3, 'programming', 30, 1450, 10, 4,
    'a defensive security review', 'security-team'),
  'civil-engineering': specialty('Civil Engineering', 'engineering', 'undergraduate', 2, 'mathematics', 23, 950, 6, 2,
    'an infrastructure design review', 'civil-infrastructure'),
  'mechanical-engineering': specialty('Mechanical Engineering', 'engineering', 'undergraduate', 1, 'drawing', 21, 900, 5, 1, 'a prototype design review'),
  'electrical-engineering': specialty('Electrical Engineering', 'engineering', 'undergraduate', 2, 'mathematics', 29, 1200, 8, 3,
    'an electrical systems review', 'electrical-systems'),
  audit: specialty('Audit', 'accounting', 'undergraduate', 2, 'mathematics', 24, 900, 6, 3, 'a contested audit finding'),
  tax: specialty('Tax', 'accounting', 'undergraduate', 2, 'writing', 23, 1050, 7, 3, 'a tax filing review'),
  'financial-accounting': specialty('Financial Accounting', 'accounting', 'undergraduate', 1, 'business-management', 21, 700, 4, 1, 'a year-end close'),
  'classroom-teaching': specialty('Classroom Teaching', 'teaching', 'undergraduate', 1, 'communication', 20, 550, 3, 0, 'a lesson that needs a new approach'),
  'curriculum-teaching': specialty('Curriculum Design', 'education-leadership', 'postgraduate', 3, 'writing', 26, 950, 7, 3, 'a curriculum review'),
  'university-teaching': specialty('Teaching', 'academic-teaching', 'postgraduate', 1, 'public-speaking', 22, 650, 4, 1, 'a seminar redesign'),
  'academic-research': specialty('Research', 'academic-research', 'postgraduate', 2, 'writing', 27, 1150, 8, 3, 'a research replication'),
};
