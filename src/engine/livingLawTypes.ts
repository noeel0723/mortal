import type { CrimeId } from '../data/crimes.ts';
import type { City, CountryId } from '../data/geography.ts';
import type { VisitMethod } from './prisonTypes.ts';
import type { NpcProfile } from './socialTypes.ts';

export type LegalLocation = { year: number; city: City; country: CountryId };
export type NpcLegalCase = LegalLocation & {
  id: string; person: string; offense: CrimeId; age: number; known?: number;
  stage: 'incident' | 'encounter' | 'charged' | 'resolved';
  verdict?: 'unsuccessful' | 'no-proceedings' | 'warning' | 'diversion' | 'dismissed' | 'acquitted' | 'convicted' | 'terminated';
  resolved?: number; fine?: { due: number; paid: number };
  custody?: { admitted: number; duration: number; facility: string; previousOccupation: string;
    interruptedStudy?: NonNullable<NpcProfile['familyStudies']>; petCare?: Record<string, string>;
    exit?: { year: number; reason: 'completed' | 'death' | 'unavailable' } };
};
export const victimKinds = ['theft', 'property', 'fraud', 'harassment', 'assault', 'vehicle'] as const;
export type VictimIncident = LegalLocation & {
  id: string; age: number; kind: typeof victimKinds[number]; loss: number; healthLoss: number;
  asset?: string; damage?: number; damageEstimate?: number; repairReceipt?: number; npcCase?: string;
  report?: { status: 'declined' | 'pending' | 'closed' | 'identified' | 'terminated'; year: number; resolved?: number;
    recovered?: number; offender?: string };
};
export type CivilOrigin = LegalLocation & { id: string; person: string; loss: number; responsibility?: 'shared-property-accident' };
export type CivilCase = LegalLocation & {
  id: string; origin: string; direction: 'claimant' | 'respondent'; person: string;
  amount: number; proposal: number; strength: number; stage: 'settlement' | 'hearing' | 'closed';
  response?: { year: number; choice: 'accept' | 'decline' };
  feeQuote?: number;
  counsel?: { year: number; fee: number };
  result?: { year: number; outcome: 'settled' | 'dismissed' | 'partial' | 'upheld' | 'terminated'; award: number };
  terminal?: { year: number; reason: 'participant-deceased' | 'participant-unavailable' | 'player-deceased' };
  payments: { year: number; amount: number }[];
};
export type LivingLawState = {
  lastYear?: number;
  npcProgressYear?: number;
  npcCases: NpcLegalCase[]; victims: VictimIncident[]; npcLosses: CivilOrigin[]; civil: CivilCase[];
  contact: { year: number; caseId: string; method: VisitMethod; accepted: boolean }[];
  parole: { sentence: string; completed?: { year: number; reason: 'completed' | 'death' };
    reviews: { caseId: string; year: number; privilegeUntil?: number }[] }[];
  relief: { caseId: string; year: number; granted: boolean }[];
  childPlacement: Record<string, string>;
  minorCare?: string;
};
export type LivingLawAction =
  | { type: 'victim-report'; id: string; choice: 'report' | 'decline' }
  | { type: 'civil-file'; origin: string; confirmed: true }
  | { type: 'civil-settlement'; id: string; choice: 'accept' | 'decline'; confirmed: true }
  | { type: 'civil-counsel'; id: string; confirmed: true }
  | { type: 'civil-hearing'; id: string }
  | { type: 'civil-payment'; id: string; amount: number; expected: number }
  | { type: 'npc-legal-contact'; id: string; method: VisitMethod }
  | { type: 'record-relief'; id: string };
export type LivingLawReceipt = { kind: 'living-law'; ref: string; purpose: 'loss' | 'recovery' | 'fee' | 'award'; sequence: number };
