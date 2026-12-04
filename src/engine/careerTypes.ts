import type { Person } from './types.ts';

export const industries = ['Technology', 'Healthcare', 'Finance', 'Education', 'Engineering', 'Administration', 'Hospitality', 'Retail', 'Legal', 'Creative & Media'] as const;
export type Industry = typeof industries[number];
export type EmploymentType = 'part-time' | 'full-time';
export const interviewEvent = 'job-interview';
export const jobOfferEvent = 'job-offer-decision';
export const interviewChoices = ['a', 'b', 'c'] as const;
export type EndReason = 'resigned' | 'changed jobs' | 'dismissed' | 'redundant' | 'retired' | 'died';
export const workRoles = ['Supervisor', 'Manager', 'Co-worker'] as const;
export type WorkContact = Person<typeof workRoles[number]> & { employerId: string; friend: boolean; department?: Industry;
  departure?: { year: number; reason: EndReason } };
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
export type SalaryChange = { year: number; salary: number; reason: 'raise' | 'promotion'; factor?: number };
export type Promotion = { year: number; from: string; to: string };

export type JobRecord = {
  jobId: string;
  initialJobId: string;
  employerId: string;
  startedYear: number;
  startingSalary: number;
  startingFactor?: number;
  salary: number;
  salaryHistory: SalaryChange[];
  promotions: Promotion[];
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
export type PastJob = JobRecord & { endedYear: number; reason: EndReason };
export type ApplicationResult = 'interview' | 'offered' | 'rejected' | 'ineligible' | 'accepted' | 'declined' | 'expired';
export type JobApplication = {
  id: string;
  jobId: string;
  employerId: string;
  salary: number;
  year: number;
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
  industryExperience: Partial<Record<Industry, number>>;
  reputation: number;
  history: PastJob[];
  applications: JobApplication[];
  recruitment?: string;
  workplaceDecision?: WorkplaceDecision;
  workplaceEventYear?: number;
  workplaceIssues?: WorkplaceIssue[];
  contacts: WorkContact[];
};
export type CareerAction =
  | { type: 'seek-work' | 'work-harder' | 'request-raise' | 'resign' | 'retire' }
  | { type: 'apply-job' | 'accept-job' | 'decline-job'; vacancy: string }
  | { type: 'workplace-interact'; person: string; activity: WorkInteraction }
  | { type: 'work-hours'; hours: number };
export type CareerEffect = Partial<Pick<CurrentJob, 'performance' | 'satisfaction' | 'security' | 'stress'>> & { reputation?: number };
