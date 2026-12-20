import type { City, CountryId } from '../data/geography.ts';

export const militaryBranches = ['army', 'navy', 'air-force'] as const;
export type MilitaryBranch = typeof militaryBranches[number];

export const militaryTracks = ['enlisted', 'officer'] as const;
export type MilitaryTrack = typeof militaryTracks[number];

export const enlistedRanks = ['private', 'corporal', 'sergeant', 'staff-sergeant', 'master-sergeant', 'sergeant-major'] as const;
export type EnlistedRank = typeof enlistedRanks[number];

export const officerRanks = ['second-lieutenant', 'first-lieutenant', 'captain', 'major', 'colonel', 'general'] as const;
export type OfficerRank = typeof officerRanks[number];

export type MilitaryRank = EnlistedRank | OfficerRank;

export const agencyRanks = ['analyst', 'field-operative', 'senior-spy', 'station-chief', 'director'] as const;
export type AgencyRank = typeof agencyRanks[number];

export const espionageMissionKinds = ['intel', 'infiltration', 'sabotage'] as const;
export type EspionageMissionKind = typeof espionageMissionKinds[number];

export const serviceDilemmaKinds = [
  'deployment-crisis',
  'command-order',
  'agency-recruit',
  'double-agent',
  'blown-cover',
] as const;
export type ServiceDilemmaKind = typeof serviceDilemmaKinds[number];

export type ServiceDilemmaChoice = 'primary' | 'secondary' | 'tertiary';

export type ServiceEndReason = 'retired' | 'discharged' | 'burned' | 'incarcerated' | 'emigrated' | 'transferred' | 'died';

export type MilitaryServiceRecord = {
  kind: 'military';
  branch: MilitaryBranch;
  track: MilitaryTrack;
  rank: MilitaryRank;
  country: CountryId;
  city: City;
  startYear: number;
  yearsServed: number;
  performance: number; // 0-100
  deployments: number;
  medals: number;
  salary: number; // annual cents
  endYear?: number;
  endReason?: ServiceEndReason;
};

export type AgencyServiceRecord = {
  kind: 'agency';
  agencyName: string;
  codename: string;
  rank: AgencyRank;
  country: CountryId;
  city: City;
  startYear: number;
  yearsServed: number;
  cover: number; // 0-100 cover integrity
  standing: number; // 0-100 agency standing
  missionsDone: number;
  medals: number;
  salary: number; // annual cents
  endYear?: number;
  endReason?: ServiceEndReason;
};

export type ServiceRecord = MilitaryServiceRecord | AgencyServiceRecord;

export type ServiceState = {
  active: ServiceRecord | null;
  history: ServiceRecord[];
  pensionAnnual: number; // cents/year paid in retirement
  lastDrillYear?: number;
  lastDeployYear?: number;
  lastMissionYear?: number;
  lastCoverYear?: number;
  lastApplyYear?: number;
};

export type ServiceAction =
  | { type: 'military-enlist'; branch: MilitaryBranch; track: MilitaryTrack }
  | { type: 'military-drill' }
  | { type: 'military-deploy' }
  | { type: 'military-promote' }
  | { type: 'military-retire' }
  | { type: 'agency-apply' }
  | { type: 'agency-mission'; mission: EspionageMissionKind }
  | { type: 'agency-cover' }
  | { type: 'agency-drill' }
  | { type: 'agency-promote' }
  | { type: 'agency-retire' }
  | { type: 'service-dilemma'; dilemma: ServiceDilemmaKind; choice: ServiceDilemmaChoice };
