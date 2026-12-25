import type { CountryId } from '../data/geography.ts';
import type { City } from './types.ts';

export const astronautRanks = [
  'cadet',
  'specialist',
  'commander',
  'lead-astronaut',
  'flight-director',
] as const;
export type AstronautRank = typeof astronautRanks[number];

export const spaceTrainingKinds = ['zero-g', 'simulator', 'eva-drill'] as const;
export type SpaceTrainingKind = typeof spaceTrainingKinds[number];

export const spaceMissionKinds = ['orbital-repair', 'station-expedition', 'lunar-surface', 'mars-pioneer'] as const;
export type SpaceMissionKind = typeof spaceMissionKinds[number];

export const spaceTourismPackages = ['sub-orbital', 'lunar-flyby'] as const;
export type SpaceTourismPackage = typeof spaceTourismPackages[number];

export const spaceDilemmaKinds = ['solar-flare', 'oxygen-leak', 'orbital-signal'] as const;
export type SpaceDilemmaKind = typeof spaceDilemmaKinds[number];
export type SpaceDilemmaChoice = 'primary' | 'secondary' | 'dismiss';

export const spaceEndReasons = ['retired', 'dismissed', 'emigrated', 'incarcerated', 'died'] as const;
export type SpaceEndReason = typeof spaceEndReasons[number];

export type SpaceCareerRecord = {
  agencyName: string;
  country: CountryId;
  city: City;
  rank: AstronautRank;
  startYear: number;
  yearsServed: number;
  readiness: number; // 0-100
  performance: number; // 0-100
  missionsCompleted: number;
  moonWalks: number;
  marsLandings: number;
  medals: number;
  salary: number; // cents/yr
  endYear?: number;
  endReason?: SpaceEndReason;
};

export type SpaceState = {
  active: SpaceCareerRecord | null;
  history: SpaceCareerRecord[];
  tourismFlights: number;
  lastApplyYear?: number;
  lastTrainYear?: number;
  lastMissionYear?: number;
  lastTourismYear?: number;
};

export type SpaceAction =
  | { type: 'space-apply' }
  | { type: 'space-train'; kind: SpaceTrainingKind }
  | { type: 'space-mission'; mission: SpaceMissionKind }
  | { type: 'space-promote' }
  | { type: 'space-retire' }
  | { type: 'space-tourism'; pkg: SpaceTourismPackage }
  | { type: 'space-dilemma'; dilemma: SpaceDilemmaKind; choice: SpaceDilemmaChoice };
