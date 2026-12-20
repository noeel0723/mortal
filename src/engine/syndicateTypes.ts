import type { City, CountryId } from '../data/geography.ts';

export const syndicateRanks = ['associate', 'soldier', 'capo', 'underboss', 'godfather'] as const;
export type SyndicateRank = typeof syndicateRanks[number];

export const syndicateOperations = ['extortion', 'smuggling', 'heist', 'intimidation'] as const;
export type SyndicateOperation = typeof syndicateOperations[number];

export const syndicateDilemmaKinds = ['turf-war', 'suspected-rat', 'police-raid'] as const;
export type SyndicateDilemmaKind = typeof syndicateDilemmaKinds[number];

export type SyndicateDilemmaChoice = 'primary' | 'secondary' | 'tertiary';

export type SyndicateMembership = {
  familyName: string;
  country: CountryId;
  city: City;
  rank: SyndicateRank;
  joinedYear: number;
  standing: number;      // 0–100 trust inside the family
  notoriety: number;     // 0–100 street fear & police heat
  missionsDone: number;
  lifetimeTake: number;
  informant: boolean;
  active: boolean;
  endedYear?: number;
  endReason?: 'left' | 'expelled' | 'witsec' | 'died';
};

export type SyndicateState = {
  membership: SyndicateMembership | null;
  lastWorkYear?: number;
  annual?: {
    year: number;
    operations: number;
  };
};

export type SyndicateAction =
  | { type: 'syndicate-join' }
  | { type: 'syndicate-operation'; operation: SyndicateOperation }
  | { type: 'syndicate-work' }
  | { type: 'syndicate-promote' }
  | { type: 'syndicate-informant' }
  | { type: 'syndicate-leave' }
  | { type: 'syndicate-dilemma'; dilemma: SyndicateDilemmaKind; choice: SyndicateDilemmaChoice };
