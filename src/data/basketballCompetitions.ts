import { countries } from './geography.ts';
import type { CountryId } from './geography.ts';
import type { IllnessId } from '../engine/healthTypes.ts';

const regions = {
  europa: { name: 'Europa', continental: 'Europa Basketball Championship', offset: 1, cycle: 4 },
  pacific: { name: 'Pacific', continental: 'Pacific Basketball Championship', offset: 1, cycle: 4 },
  atlantic: { name: 'Atlantic', continental: 'Atlantic Basketball Championship', offset: 1, cycle: 4 },
} as const;
export const basketballRegions = regions;
type Region = keyof typeof regions;

// [region, reputation, strength, selectionDifficulty]
const nationProfiles = {
  us: ['atlantic', 96, 95, 86],
  fr: ['europa', 88, 87, 80],
  de: ['europa', 86, 86, 79],
  au: ['pacific', 84, 83, 77],
  it: ['europa', 80, 79, 74],
  cn: ['pacific', 72, 71, 66],
  jp: ['pacific', 71, 70, 66],
  kr: ['pacific', 68, 67, 64],
  gb: ['europa', 64, 63, 60],
  id: ['pacific', 54, 52, 53],
  veyra: ['europa', 50, 48, 50],
} as const satisfies Record<CountryId, readonly [Region, number, number, number]>;

export function nationalBasketballTeam(country: CountryId) {
  const [region, reputation, strength, difficulty] = nationProfiles[country];
  return { id: `basketball-national:${country}`, country, name: `${countries[country].name} National Team`, region, reputation, strength, difficulty };
}

export const internationalBasketballChampionship = { cycle: 4, offset: 3, name: 'International Basketball Championship' } as const;
export const globalSportsGames = { cycle: 4, offset: 0, name: 'Global Sports Games' } as const;

export const basketballPlayoffStages = ['missed', 'first-round', 'quarterfinal', 'semifinal', 'runner-up', 'champion'] as const;
export type BasketballPlayoffStage = typeof basketballPlayoffStages[number];

export const basketballPlayoffStageLabels: Record<BasketballPlayoffStage, string> = {
  missed: 'Failed to Qualify',
  'first-round': 'First Round Elimination',
  quarterfinal: 'Quarterfinal Elimination',
  semifinal: 'Semifinal Elimination',
  'runner-up': 'Finals Runner-up',
  champion: 'League Champion',
};

export function playoffSpotsForLeague(teamsCount: number) {
  return teamsCount >= 14 ? 8 : teamsCount >= 10 ? 6 : 4;
}

export const basketballInternationalKinds = ['fixtures', 'world', 'continental', 'games'] as const;
export type BasketballInternationalKind = typeof basketballInternationalKinds[number];

export const basketballCompetitionKinds = ['league', 'playoffs', ...basketballInternationalKinds] as const;
export type BasketballCompetitionKind = typeof basketballCompetitionKinds[number];

export function basketballCompetitionName(kind: BasketballCompetitionKind, country: CountryId, leagueName?: string) {
  const region = regions[nationalBasketballTeam(country).region];
  switch (kind) {
    case 'league': return leagueName ?? 'Domestic League';
    case 'playoffs': return leagueName ? `${leagueName} Playoffs` : 'League Playoffs';
    case 'fixtures': return 'Senior International Windows';
    case 'world': return internationalBasketballChampionship.name;
    case 'continental': return region.continental;
    case 'games': return globalSportsGames.name;
  }
}

export const basketballAwards = {
  mvp: 'Most Valuable Player (MVP)',
  roy: 'Rookie of the Year',
  dpoy: 'Defensive Player of the Year',
  'sixth-man': 'Sixth Man of the Year',
  mip: 'Most Improved Player',
  'finals-mvp': 'Finals MVP',
  'all-star': 'All-Star Selection',
  'all-league-first': 'All-League First Team',
  'all-league-second': 'All-League Second Team',
  'intl-mvp': 'International Tournament MVP',
  'intl-all-tournament': 'International All-Tournament Team',
} as const;
export type BasketballAward = keyof typeof basketballAwards;

export const basketballMedals = ['gold', 'silver', 'bronze'] as const;
export type BasketballMedal = typeof basketballMedals[number];
export const basketballMedalLabels: Record<BasketballMedal, string> = {
  gold: 'Gold Medal',
  silver: 'Silver Medal',
  bronze: 'Bronze Medal',
};

export const basketballTeamHonors = ['champion', 'runner-up'] as const;
export type BasketballTeamHonor = typeof basketballTeamHonors[number];

export const basketballInjuries = {
  ankle: { name: 'Ankle Sprain', severity: 'minor', illness: 'ankle-sprain', weeks: 3 },
  wrist: { name: 'Wrist Injury', severity: 'minor', illness: 'ligament-injury', weeks: 4 },
  hamstring: { name: 'Hamstring Strain', severity: 'moderate', illness: 'muscle-strain', weeks: 7 },
  shoulder: { name: 'Shoulder Injury', severity: 'moderate', illness: 'ligament-injury', weeks: 10 },
  knee: { name: 'Knee Injury', severity: 'moderate', illness: 'ligament-injury', weeks: 12 },
  achilles: { name: 'Achilles Injury', severity: 'major', illness: 'ligament-injury', weeks: 32 },
  acl: { name: 'ACL Injury', severity: 'major', illness: 'ligament-injury', weeks: 36 },
} as const satisfies Record<string, { name: string; severity: 'minor' | 'moderate' | 'major'; illness: IllnessId; weeks: number }>;
export type BasketballInjuryId = keyof typeof basketballInjuries;
export const basketballInjuryIds = Object.keys(basketballInjuries) as BasketballInjuryId[];
