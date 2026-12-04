import type { SchoolClubId } from '../data/schoolClubs.ts';

export const academicLevels = ['primary', 'secondary', 'high', 'equivalency', 'vocational', 'undergraduate', 'postgraduate'] as const;
export type AcademicLevel = typeof academicLevels[number];
export type ProgramLevel = Exclude<AcademicLevel, 'primary' | 'secondary' | 'high'>;
export const educationPaths = ['undecided', 'university', 'vocational', 'workforce', 'gap-year', 'no-higher-education'] as const;
export type EducationPath = typeof educationPaths[number];
export type GraduationPath = Exclude<EducationPath, 'undecided'>;
export type QualificationLevel = 'high-school' | 'vocational' | 'undergraduate' | 'postgraduate';
export const tuitionFunding = ['cash', 'parents', 'student-loan'] as const;
export type TuitionFunding = typeof tuitionFunding[number];
export const scholarshipKinds = ['academic', 'athletic', 'need-based'] as const;
export type ScholarshipKind = typeof scholarshipKinds[number];
export const academicDecisionIds = ['academic-bullying', 'academic-poor-grades', 'academic-attendance', 'academic-competition', 'academic-probation'] as const;
export type AcademicDecisionId = typeof academicDecisionIds[number];
export type AcademicDecision = { id: AcademicDecisionId; enrollmentId: string; teacher: string; peer?: string; parent?: string };

export type Enrollment = {
  policyVersion?: 1;
  id: string;
  institutionId: string;
  programId: string;
  level: AcademicLevel;
  startedYear: number;
  duration: number;
  yearsCompleted: number;
  yearsFunded: number;
  tuition: number;
  performance: number;
  performanceRecorded: boolean;
  attendance: number;
  stress: number;
  extracurricular?: SchoolClubId;
  clubYears?: number;
  clubLeader?: true;
  clubPerformance?: number;
  studyEffort?: number;
  repeatedYear?: true;
  probation?: true;
  improvementPlan?: true;
  funding?: TuitionFunding;
};

export type AcademicRecord = {
  enrollmentId?: string;
  institutionId: string;
  programId: string;
  level: AcademicLevel;
  startedYear: number;
  endedYear: number;
  performance: number | null;
  outcome: 'completed' | 'graduated' | 'withdrawn' | 'failed' | 'transferred';
};

export type SchoolClubMembership = {
  club: SchoolClubId; enrollmentId: string; institutionId: string;
  members: string[]; adviser?: string; startedYear?: number;
  ended?: { year: number; reason: AcademicRecord['outcome'] | 'left'; performance: number; activeYears: number; leader?: true };
};

export type AcademicAchievement = {
  kind: 'academic' | 'extracurricular';
  title: string;
  year: number;
  institutionId: string;
  programId: string;
  club?: SchoolClubId;
};

export type Qualification = {
  level: QualificationLevel;
  title: string;
  institutionId: string;
  programId: string;
  year: number;
  performance: number | null;
  careerEligibility: string[];
};

export type Application = {
  id: string;
  programId: string;
  year: number;
  result: 'accepted' | 'rejected' | 'enrolled';
  score: number;
  tuition?: number;
};

export type Scholarship = {
  applicationId: string;
  programId: string;
  awardedYear: number;
  annualAmount: number;
  receivedTotal: number;
  kind?: ScholarshipKind;
  warningYear?: number;
  endedYear?: number;
};

export type AcademicState = {
  enrollment: Enrollment | null;
  path: EducationPath;
  gapUntil: number | null;
  leftSchool: boolean;
  history: AcademicRecord[];
  qualifications: Qualification[];
  applications: Application[];
  scholarships: Scholarship[];
  achievements?: AcademicAchievement[];
  clubHistory?: SchoolClubMembership[];
  decision?: AcademicDecision;
};

export type AcademicAction =
  | { type: 'apply-program'; programId: string }
  | { type: 'apply-scholarship'; programId: string; scholarship?: ScholarshipKind }
  | { type: 'enroll-program'; programId: string; funding?: TuitionFunding }
  | { type: 'change-school'; institutionId: string }
  | { type: 'school-club'; action: 'join' | 'leave' | 'practice'; club: SchoolClubId }
  | { type: 'pay-tuition'; funding?: TuitionFunding }
  | { type: 'drop-out' };
