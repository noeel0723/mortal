import { countries } from './geography.ts';
import type { CountryId } from './geography.ts';
import type { IllnessId } from '../engine/healthTypes.ts';

const regions = {
  europa: { name: 'Europa', primary: 'Europa Champions Series', secondary: 'Europa Federation Cup', offset: 2, cycle: 4 },
  pacific: { name: 'Pacific', primary: 'Pacific Champions Series', secondary: 'Pacific Confederation Cup', offset: 3, cycle: 4 },
  atlantic: { name: 'Atlantic', primary: 'Atlantic Champions Series', secondary: null, offset: 2, cycle: 3 },
} as const;
export const footballRegions = regions;
type Region = keyof typeof regions;
const nationProfiles = {
  veyra: ['europa', 44, 32, 48], us: ['atlantic', 66, 63, 62], jp: ['pacific', 73, 76, 70],
  id: ['pacific', 49, 43, 52], gb: ['europa', 86, 88, 80], kr: ['pacific', 71, 72, 68],
  fr: ['europa', 90, 92, 83], de: ['europa', 88, 89, 82], it: ['europa', 85, 86, 78],
  cn: ['pacific', 54, 51, 57], au: ['pacific', 62, 65, 62],
} as const satisfies Record<CountryId, readonly [Region, number, number, number]>;

export function nationalFootballTeam(country: CountryId) {
  const [region, reputation, strength, difficulty] = nationProfiles[country];
  return { id: `national:${country}`, country, name: countries[country].name, region, reputation, strength, difficulty };
}

export const worldChampionship = { cycle: 4, offset: 2, name: 'World Championship' } as const;
export const competitionKinds = ['cup', 'primary', 'secondary', 'fixtures', 'world', 'continental'] as const;
export type FootballCompetition = typeof competitionKinds[number];
export const competitionStages = ['early', 'knockout', 'quarterfinal', 'semifinal', 'runner-up', 'champion'] as const;
export type FootballStage = typeof competitionStages[number];
export const stageLabels: Record<FootballStage, string> = {
  early: 'Early elimination', knockout: 'Knockout round', quarterfinal: 'Quarterfinal',
  semifinal: 'Semifinal', 'runner-up': 'Runner-up', champion: 'Champion',
};

export function competitionName(kind: FootballCompetition | 'league', country: CountryId) {
  const region = regions[nationalFootballTeam(country).region];
  switch (kind) {
    case 'cup': return `${countries[country].name} National Cup`;
    case 'primary': return region.primary;
    case 'secondary': return region.secondary ?? 'Continental Federation Cup';
    case 'fixtures': return 'Senior International Fixtures';
    case 'world': return worldChampionship.name;
    case 'continental': return `${region.name} Championship`;
    case 'league': return 'Domestic League';
  }
}

export const footballAwards = {
  'golden-boot': 'League Golden Boot', 'best-playmaker': 'League Best Playmaker', 'golden-glove': 'League Golden Glove',
  'young-player': 'Young Player of the Year', 'player-of-year': 'League Player of the Year',
  'tournament-player': 'Tournament Best Player', 'tournament-scorer': 'Tournament Top Scorer', 'world-player': 'World Player of the Year',
} as const;
export type FootballAward = keyof typeof footballAwards;
export const youngPlayerMaxAge = 21;

export const footballInjuries = {
  strain: { name: 'Muscle strain', severity: 'minor', illness: 'muscle-strain', weeks: 3 },
  ankle: { name: 'Minor ankle sprain', severity: 'minor', illness: 'ankle-sprain', weeks: 4 },
  bruising: { name: 'Bruising', severity: 'minor', illness: 'muscle-strain', weeks: 2 },
  hamstring: { name: 'Hamstring injury', severity: 'moderate', illness: 'muscle-strain', weeks: 9 },
  ligament: { name: 'Ligament sprain', severity: 'moderate', illness: 'ligament-injury', weeks: 12 },
  muscle: { name: 'Significant muscle injury', severity: 'moderate', illness: 'muscle-strain', weeks: 10 },
  acl: { name: 'ACL injury', severity: 'major', illness: 'ligament-injury', weeks: 34 },
  fracture: { name: 'Severe fracture', severity: 'major', illness: 'fracture', weeks: 28 },
  achilles: { name: 'Achilles tendon injury', severity: 'major', illness: 'ligament-injury', weeks: 32 },
} as const satisfies Record<string, { name: string; severity: 'minor' | 'moderate' | 'major'; illness: IllnessId; weeks: number }>;
export type FootballInjuryId = keyof typeof footballInjuries;
