import type { CountryId } from './geography.ts';
import type {
  AgencyRank,
  EnlistedRank,
  EspionageMissionKind,
  MilitaryBranch,
  MilitaryRank,
  OfficerRank,
} from '../engine/serviceTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export type MilitaryBranchSpec = {
  id: MilitaryBranch;
  name: string;
  icon: Emoji;
  minSmarts: number;
  minHealth: number;
  salaryFactor: number;
  shortDesc: string;
};

export const militaryBranchSpecs: Record<MilitaryBranch, MilitaryBranchSpec> = {
  army: {
    id: 'army',
    name: 'Army',
    icon: 'shield',
    minSmarts: 45,
    minHealth: 60,
    salaryFactor: 1.0,
    shortDesc: 'Ground combat, infantry tactics, and field command.',
  },
  navy: {
    id: 'navy',
    name: 'Navy',
    icon: 'yacht',
    minSmarts: 55,
    minHealth: 62,
    salaryFactor: 1.05,
    shortDesc: 'Maritime operations, fleet logistics, and naval defense.',
  },
  'air-force': {
    id: 'air-force',
    name: 'Air Force',
    icon: 'vacation',
    minSmarts: 70,
    minHealth: 65,
    salaryFactor: 1.12,
    shortDesc: 'Aviation, aerospace surveillance, and precision operations.',
  },
};

export type MilitaryRankSpec = {
  id: MilitaryRank;
  title: string;
  baseSalary: number; // annual cents before city cost indexing
  minYears: number;
  minPerf: number;
};

export const enlistedRankSpecs: Record<EnlistedRank, MilitaryRankSpec> = {
  private: { id: 'private', title: 'Private', baseSalary: 3_200_000, minYears: 0, minPerf: 0 },
  corporal: { id: 'corporal', title: 'Corporal', baseSalary: 4_100_000, minYears: 2, minPerf: 55 },
  sergeant: { id: 'sergeant', title: 'Sergeant', baseSalary: 5_200_000, minYears: 4, minPerf: 62 },
  'staff-sergeant': { id: 'staff-sergeant', title: 'Staff Sergeant', baseSalary: 6_500_000, minYears: 7, minPerf: 70 },
  'master-sergeant': { id: 'master-sergeant', title: 'Master Sergeant', baseSalary: 7_900_000, minYears: 10, minPerf: 76 },
  'sergeant-major': { id: 'sergeant-major', title: 'Sergeant Major', baseSalary: 9_500_000, minYears: 14, minPerf: 82 },
};

export const officerRankSpecs: Record<OfficerRank, MilitaryRankSpec> = {
  'second-lieutenant': { id: 'second-lieutenant', title: '2nd Lieutenant', baseSalary: 5_500_000, minYears: 0, minPerf: 0 },
  'first-lieutenant': { id: 'first-lieutenant', title: '1st Lieutenant', baseSalary: 7_200_000, minYears: 2, minPerf: 60 },
  captain: { id: 'captain', title: 'Captain', baseSalary: 9_600_000, minYears: 5, minPerf: 68 },
  major: { id: 'major', title: 'Major', baseSalary: 12_500_000, minYears: 8, minPerf: 75 },
  colonel: { id: 'colonel', title: 'Colonel', baseSalary: 15_800_000, minYears: 12, minPerf: 82 },
  general: { id: 'general', title: 'General', baseSalary: 19_500_000, minYears: 16, minPerf: 88 },
};

export type AgencyRankSpec = {
  id: AgencyRank;
  title: string;
  baseSalary: number;
  minMissions: number;
  minStanding: number;
};

export const agencyRankSpecs: Record<AgencyRank, AgencyRankSpec> = {
  analyst: { id: 'analyst', title: 'Intelligence Analyst', baseSalary: 6_500_000, minMissions: 0, minStanding: 0 },
  'field-operative': { id: 'field-operative', title: 'Field Operative', baseSalary: 9_500_000, minMissions: 2, minStanding: 58 },
  'senior-spy': { id: 'senior-spy', title: 'Senior Spy', baseSalary: 14_000_000, minMissions: 5, minStanding: 70 },
  'station-chief': { id: 'station-chief', title: 'Station Chief', baseSalary: 20_500_000, minMissions: 9, minStanding: 80 },
  director: { id: 'director', title: 'Agency Director', baseSalary: 31_000_000, minMissions: 14, minStanding: 88 },
};

export type EspionageMissionSpec = {
  id: EspionageMissionKind;
  title: string;
  icon: Emoji;
  shortDesc: string;
  basePayout: number; // cents bonus
  standingGain: number;
  coverRisk: number;
  kiaRisk: number; // base KIA chance on failure (0..1)
  difficulty: number; // 0..100 baseline check
  minRankIndex: number;
};

export const espionageMissionSpecs: Record<EspionageMissionKind, EspionageMissionSpec> = {
  intel: {
    id: 'intel',
    title: 'Intel Gathering',
    icon: 'eye',
    shortDesc: 'Intercept encrypted traffic and track targets quietly.',
    basePayout: 850_000,
    standingGain: 8,
    coverRisk: 6,
    kiaRisk: 0.015,
    difficulty: 36,
    minRankIndex: 0,
  },
  infiltration: {
    id: 'infiltration',
    title: 'Undercover Infiltration',
    icon: 'spy',
    shortDesc: 'Go deep under cover inside a hostile network.',
    basePayout: 2_200_000,
    standingGain: 14,
    coverRisk: 14,
    kiaRisk: 0.035,
    difficulty: 52,
    minRankIndex: 1,
  },
  sabotage: {
    id: 'sabotage',
    title: 'Sabotage & Extraction',
    icon: 'fire',
    shortDesc: 'High-stakes covert strike and asset extraction.',
    basePayout: 4_500_000,
    standingGain: 20,
    coverRisk: 20,
    kiaRisk: 0.06,
    difficulty: 66,
    minRankIndex: 2,
  },
};

export const agencyNameByCountry: Record<CountryId, string> = {
  id: 'BIN (Badan Intelijen Negara)',
  us: 'CIA',
  gb: 'MI6',
  jp: 'PSIA',
  de: 'BND',
  fr: 'DGSE',
  kr: 'NIS',
  au: 'ASIS',
  cn: 'MSS',
  it: 'AISE',
  veyra: 'Veyra Intelligence Service',
};

export const agencyCodenames = [
  'Kestrel',
  'Nightjar',
  'Viper',
  'Valkyrie',
  'Spectre',
  'Obsidian',
  'Rook',
  'Mirage',
  'Cipher',
  'Falcon',
  'Jackal',
  'Monarch',
] as const;

export const militaryPensionMinYears = 15;
export const agencyPensionMinYears = 12;
