import type { CrimeId } from '../data/crimes.ts';
import type { City, CountryId } from '../data/geography.ts';
import type { CustodialTerms } from './prisonTypes.ts';

export const policeResponses = ['cooperate', 'representation', 'formal'] as const;
export const counselTiers = ['self', 'appointed', 'standard', 'experienced'] as const;
export const pleas = ['accept', 'contest'] as const;
export const penaltyKinds = ['fine', 'restitution'] as const;
export type PoliceResponse = typeof policeResponses[number];
export type CounselTier = typeof counselTiers[number];
export type Plea = typeof pleas[number];
export type PenaltyKind = typeof penaltyKinds[number];

export type Incident = {
  id: string; offense: CrimeId; year: number; age: number; city: City; country: CountryId;
  outcome: 'failed' | 'unreported' | 'police'; completed: boolean;
};
export type LegalTrack = 'child' | 'juvenile' | 'adult';
export type LegalVerdict = 'warning' | 'dismissed' | 'acquitted' | 'convicted' | 'diversion' | 'juvenile-finding' | 'ended';
export type LegalSentence = 'warning' | 'discharge' | 'financial' | 'juvenile' | 'custodial' | 'none';
export type LegalObligation = {
  id: string; kind: PenaltyKind; amount: number; payments: { year: number; amount: number; caregiver?: string }[];
};
export type LegalCase = {
  id: string; incident: string; track: LegalTrack;
  terms: { adulthood: number; responsibility: number; diversion: number; fine: number; restitution: number;
    fees: Partial<Record<CounselTier, number>> };
  stage: 'encounter' | 'charged' | 'court' | 'closed';
  police?: PoliceResponse;
  counsel?: { tier: CounselTier; year: number; fee: number };
  plea?: Plea;
  result?: { verdict: LegalVerdict; sentence: LegalSentence; year: number; obligations: LegalObligation[]; custody?: CustodialTerms };
  support?: { year: number; caregiver: string; obligation: string; amount: number }[];
};
export type JusticeState = { incidents: Incident[]; cases: LegalCase[] };
export type JusticeAction =
  | { type: 'commit-offense'; offense: CrimeId; attempt: string; confirmed: true }
  | { type: 'respond-police'; caseId: string; response: PoliceResponse }
  | { type: 'select-legal-representation'; caseId: string; tier: CounselTier; fee: number }
  | { type: 'respond-charge'; caseId: string; plea: Plea }
  | { type: 'attend-court'; caseId: string }
  | { type: 'pay-legal-obligation'; caseId: string; obligation: string; amount: number; expectedPayments: number }
  | { type: 'ask-legal-support'; caseId: string; obligation: string; caregiver: string };

export type LegalTransaction = { kind: 'legal'; caseId: string } & (
  { purpose: 'representation' } | { purpose: PenaltyKind; obligation: string; payment: number }
);
