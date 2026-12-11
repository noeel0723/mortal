import type { Person } from './types.ts';

export const industries = ['Technology', 'Healthcare', 'Finance', 'Education', 'Engineering', 'Administration', 'Hospitality', 'Retail', 'Legal', 'Creative & Media'] as const;
export type Industry = typeof industries[number];
export type EmploymentType = 'part-time' | 'full-time';
export const interviewEvent = 'job-interview';
export const jobOfferEvent = 'job-offer-decision';
export const interviewChoices = ['a', 'b', 'c'] as const;
export type EndReason = 'resigned' | 'changed jobs' | 'dismissed' | 'redundant' | 'retired' | 'died' | 'incarcerated';
export const workRoles = ['Supervisor', 'Manager', 'Co-worker'] as const;
export type WorkplaceRole = typeof workRoles[number];
export type NpcPosition = { employerId: string; jobId: string; salary: number; role: WorkplaceRole;
  startedYear?: number; endedYear: number; reason: EndReason | 'promotion'; specialty?: string };
export type WorkContact = Person<typeof workRoles[number]> & { employerId: string; friend: boolean; department?: Industry;
  departure?: { year: number; reason: EndReason }; positionStartedYear?: number; positions?: NpcPosition[] };
export const workplaceEventIds = ['workplace-bullying', 'workplace-workload', 'workplace-assignment', 'workplace-conflict',
  'workplace-recognition', 'workplace-gossip', 'workplace-unfair', 'workplace-outing'] as const;
export type WorkplaceEventId = typeof workplaceEventIds[number];
export const workplaceIssues = ['bullying', 'conflict', 'unfair'] as const;
export type WorkplaceIssueKind = typeof workplaceIssues[number];
export type WorkplaceIssue = { employerId: string; person: string; kind: WorkplaceIssueKind; year: number; severity: number;
  resolvedYear?: number; playerConduct?: true };
export type WorkplaceDecision = { id: WorkplaceEventId; employerId: string; person: string; supportingPerson?: string; year: number };
export const workInteractions = ['conversation', 'compliment', 'discuss-work', 'advice', 'feedback', 'report', 'argue', 'help', 'time'] as const;
export type WorkInteraction = typeof workInteractions[number];
export type SalaryChange = { year: number; salary: number; reason: 'raise' | 'merit' | 'promotion' | 'demotion'; factor?: number };
export type RoleChange = { year: number; from: string; to: string };
export const performanceRatings = ['Excellent', 'Good', 'Satisfactory', 'Needs Improvement', 'Poor', 'Medical Leave'] as const;
export type PerformanceRating = typeof performanceRatings[number];
export type PerformanceReview = { year: number; jobId: string } & (
  { rating: Exclude<PerformanceRating, 'Medical Leave'>; score: number } | { rating: 'Medical Leave'; score?: never }
);
export type CareerAchievement = { year: number; jobId: string } & (
  { title: 'Outstanding Performance' } | { title: 'Professional Excellence'; scenario: string }
);
export type ProfessionalTraining = { id: string; startedYear: number; completedYear?: number };
export type SpecialtyAssignment = { id: string; year: number; jobId: string };
export const professionalEvent = 'professional-decision';
export type ProfessionalDecision = { scenario: string; employerId: string; jobId: string; year: number; colleague?: string };

export type JobRecord = {
  jobId: string;
  initialJobId: string;
  employerId: string;
  startedYear: number;
  startingSalary: number;
  startingFactor?: number;
  salary: number;
  salaryHistory: SalaryChange[];
  promotions: RoleChange[];
  demotions?: RoleChange[];
  performanceReviews?: PerformanceReview[];
  achievements?: CareerAchievement[];
  specialties?: SpecialtyAssignment[];
};
export type CurrentJob = JobRecord & {
  hours: number;
  performance: number;
  satisfaction: number;
  security: number;
  stress: number;
  warnings: number;
  review: 'new' | 'steady' | 'strong' | 'warning' | 'promoted';
};
export type PastJob = JobRecord & { endedYear: number; reason: EndReason; finalPay?: number };
export type ApplicationResult = 'interview' | 'offered' | 'rejected' | 'ineligible' | 'accepted' | 'declined' | 'expired';
export type JobApplication = {
  id: string;
  jobId: string;
  employerId: string;
  salary: number;
  year: number;
  validUntil?: number;
  factor?: number;
  competition?: number;
  interviewResponse?: typeof interviewChoices[number];
  result: ApplicationResult;
  reason?: string;
};
export type CareerState = {
  current: CurrentJob | null;
  seeking: boolean;
  retiredYear: number | null;
  experience: number;
  experienceHalf?: 1;
  industryExperience: Partial<Record<Industry, number>>;
  industryExperienceHalf?: Partial<Record<Industry, number>>;
  lastExperienceYear?: number;
  reputation: number;
  history: PastJob[];
  applications: JobApplication[];
  recruitment?: string;
  workplaceDecision?: WorkplaceDecision;
  workplaceEventYear?: number;
  workplaceIssues?: WorkplaceIssue[];
  professionalTraining?: ProfessionalTraining[];
  professionalDecision?: ProfessionalDecision;
  professionalEventYear?: number;
  contacts: WorkContact[];
};
export type CareerAction =
  | { type: 'seek-work' | 'work-harder' | 'request-raise' | 'request-promotion' | 'resign' | 'retire' }
  | { type: 'apply-job' | 'accept-job' | 'decline-job'; vacancy: string }
  | { type: 'workplace-interact'; person: string; activity: WorkInteraction }
  | { type: 'professional-specialization' | 'professional-training'; specialty: string }
  | { type: 'professional-activity' }
  | { type: 'work-hours'; hours: number };
export type CareerEffect = Partial<Pick<CurrentJob, 'performance' | 'satisfaction' | 'security' | 'stress'>> & { reputation?: number };
