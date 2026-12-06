import type { prisonActivities, prisonJobs, prisonPrograms } from '../data/prisonPolicies.ts';
import type { City, CountryId } from '../data/geography.ts';
import type { SocialPerson } from './socialTypes.ts';

export type PrisonActivityId = keyof typeof prisonActivities;
export type PrisonJobId = keyof typeof prisonJobs;
export type PrisonProgramId = keyof typeof prisonPrograms;
export const inmateInteractions = ['conversation', 'spend-time', 'befriend', 'exercise-together', 'study-together', 'resolve', 'distance'] as const;
export type InmateInteraction = typeof inmateInteractions[number];
export function prisonActivityGroup(kind: PrisonActivityId | InmateInteraction) {
  if (kind === 'exercise-together') return 'exercise';
  if (kind === 'study-together') return 'study';
  return kind;
}
export const visitMethods = ['visit', 'call', 'letter'] as const;
export type VisitMethod = typeof visitMethods[number];
export type CustodialTerms = { id: string; years: number; paroleAfter: number };
export type PrisonInmate = {
  person: SocialPerson; admitted: number; born: number; release: number; background: 'property' | 'public-order';
  disposition: 'reserved' | 'social' | 'methodical'; conflict: boolean; deceased?: number;
  reintegrated?: number;
};
export const isFormerInmateId = (id: string) => /^sentence-case-incident-\d+-[1-9]\d*-inmate-[1-9]\d*$/.test(id);
export type PrisonRecord = {
  sentence: string; caseId: string; admitted: number; processed: number;
  facility: { id: string; name: string; city: City; country: CountryId; security: 'Standard' | 'Enhanced'; conditions: number;
    programs: PrisonProgramId[]; jobs: PrisonJobId[] };
  conduct: number; rehabilitation: number; adjustment: number;
  inmates: PrisonInmate[];
  activities: { year: number; kind: PrisonActivityId | InmateInteraction; person?: string; course?: PrisonProgramId }[];
  trackedActivitiesFrom?: number;
  reviews: { year: number; outcome: 'approved' | 'denied' | 'deferred'; reason: string }[];
  visits: { year: number; method: VisitMethod; person: string; outcome: 'supportive' | 'awkward' | 'declined' }[];
  discipline: { year: number; reason: 'disagreement' | 'adjustment' }[];
  job?: { id: PrisonJobId; since: number; pay: number };
  lastAssignment?: number;
  work: { year: number; id: PrisonJobId; amount: number }[];
  course?: { id: PrisonProgramId; since: number; units: number; legacyUnits?: number };
  courses: { id: PrisonProgramId; since: number; completed: number; legacyUnits?: number }[];
  childCare: Record<string, string>;
  petCare: Record<string, string>;
  exit?: { year: number; reason: 'completed' | 'parole' | 'death' };
};
export type PrisonState = { records: PrisonRecord[] };
export type PrisonAction =
  | { type: 'prison-activity'; sentence: string; activity: PrisonActivityId; person?: string }
  | { type: 'prison-inmate'; sentence: string; person: string; interaction: InmateInteraction }
  | { type: 'prison-job'; sentence: string; job: PrisonJobId | 'leave' }
  | { type: 'prison-course'; sentence: string; program: PrisonProgramId }
  | { type: 'prison-contact'; sentence: string; person: string; method: VisitMethod }
  | { type: 'prison-parole'; sentence: string };
