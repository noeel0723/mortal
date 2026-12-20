import type { CountryId } from './geography.ts';
import type { SyndicateOperation, SyndicateRank } from '../engine/syndicateTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const syndicateMinimumAge = 18;
export const syndicateMaxOperationsPerYear = 2;

export type SyndicateRankSpec = {
  id: SyndicateRank;
  title: string;
  tier: number;
  cutPercent: number;       // share of operation haul player keeps
  annualTribute: number;    // base annual passive tribute (cents, Capo+)
  weeklyHours: number;
  minStanding: number;
  minMissions: number;
  icon: Emoji;
};

export const syndicateRankSpecs: Record<SyndicateRank, SyndicateRankSpec> = {
  associate: {
    id: 'associate',
    title: 'Associate',
    tier: 1,
    cutPercent: 35,
    annualTribute: 0,
    weeklyHours: 24,
    minStanding: 0,
    minMissions: 0,
    icon: 'fist',
  },
  soldier: {
    id: 'soldier',
    title: 'Soldier',
    tier: 2,
    cutPercent: 45,
    annualTribute: 0,
    weeklyHours: 30,
    minStanding: 35,
    minMissions: 2,
    icon: 'fist',
  },
  capo: {
    id: 'capo',
    title: 'Capo',
    tier: 3,
    cutPercent: 55,
    annualTribute: 140_000, // $1,400/yr crew tribute
    weeklyHours: 36,
    minStanding: 60,
    minMissions: 6,
    icon: 'leadership',
  },
  underboss: {
    id: 'underboss',
    title: 'Underboss',
    tier: 4,
    cutPercent: 65,
    annualTribute: 340_000, // $3,400/yr
    weeklyHours: 40,
    minStanding: 80,
    minMissions: 12,
    icon: 'fire',
  },
  godfather: {
    id: 'godfather',
    title: 'Godfather',
    tier: 5,
    cutPercent: 75,
    annualTribute: 750_000, // $7,500/yr syndicate boss cut
    weeklyHours: 44,
    minStanding: 92,
    minMissions: 18,
    icon: 'crown',
  },
};

const regionalSyndicates: Record<CountryId, string> = {
  id: 'Nusantara Syndicate',
  us: 'Cosa Nostra',
  it: 'Sicilian Mafia',
  jp: 'Kurokawa Yakuza',
  cn: 'Red Dragon Triad',
  kr: 'Busan Shadow Ring',
  gb: 'East End Firm',
  fr: 'Corsican Union',
  de: 'Rhine Cartel',
  au: 'Harbor Outlaws',
  veyra: 'Iron Harbor Syndicate',
};

export function syndicateFamilyForCountry(country: CountryId): string {
  return regionalSyndicates[country] ?? 'Underworld Syndicate';
}

export type SyndicateOperationSpec = {
  id: SyndicateOperation;
  label: string;
  tagline: string;
  icon: Emoji;
  baseHaul: number;        // gross haul in cents before local economy & cut
  baseSuccess: number;     // baseline success %
  standingGain: number;
  notorietyGain: number;
  combatScaled: boolean;
  bustFineRatio: number;
};

export const syndicateOperationSpecs: Record<SyndicateOperation, SyndicateOperationSpec> = {
  extortion: {
    id: 'extortion',
    label: 'Extortion Racket',
    tagline: 'Collect street protection money',
    icon: 'bank',
    baseHaul: 95_000, // $950 gross
    baseSuccess: 72,
    standingGain: 8,
    notorietyGain: 7,
    combatScaled: true,
    bustFineRatio: 0.45,
  },
  smuggling: {
    id: 'smuggling',
    label: 'Luxury Smuggling',
    tagline: 'Move stolen exotic cars & cargo',
    icon: 'car',
    baseHaul: 240_000, // $2,400 gross
    baseSuccess: 60,
    standingGain: 11,
    notorietyGain: 10,
    combatScaled: false,
    bustFineRatio: 0.55,
  },
  heist: {
    id: 'heist',
    label: 'Armored Vault Heist',
    tagline: 'High-risk jackpot score',
    icon: 'gem',
    baseHaul: 620_000, // $6,200 gross
    baseSuccess: 44,
    standingGain: 16,
    notorietyGain: 16,
    combatScaled: false,
    bustFineRatio: 0.70,
  },
  intimidation: {
    id: 'intimidation',
    label: 'Rival Intimidation',
    tagline: 'Send a message · Combat Talent shines',
    icon: 'fist',
    baseHaul: 65_000, // $650 gross
    baseSuccess: 68,
    standingGain: 14,
    notorietyGain: 13,
    combatScaled: true,
    bustFineRatio: 0.35,
  },
};
