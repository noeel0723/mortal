import { professionalSports } from '../data/professionalSports.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import type { FootballPosition } from '../data/footballWorld.ts';
import type { City } from '../data/geography.ts';
import type { Life } from './types.ts';
import type { ClubCompetitions, FootballClubTeam, FootballEnrichmentAction, FootballInjury, NationalCareer } from './footballEnrichmentTypes.ts';

export const sportsEndReasons = ['expired', 'left', 'retired', 'died', 'transferred'] as const;
export const sportsAvailability = ['available', 'medical', 'unavailable'] as const;
export type SportsAvailability = typeof sportsAvailability[number];

export type SportsTerms = {
  sport: ProfessionalSport; organization: string; start: number; end: number; salary: number;
  position?: FootballPosition;
};
export type SportsContract = SportsTerms & {
  performance: number;
  ended?: { year: number; reason: typeof sportsEndReasons[number] };
};
export type SportsOffer = SportsTerms & { performance: number; renewal: boolean; negotiated?: true };
export const outfieldAttributes = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
export const goalkeeperAttributes = ['diving', 'handling', 'kicking', 'reflexes', 'speed', 'positioning'] as const;
export const footballAttributes = [...outfieldAttributes, ...goalkeeperAttributes] as const;
export type FootballAttribute = typeof footballAttributes[number];
export type FootballAttributes = Record<FootballAttribute, number>;
export const squadRoles = ['reserve', 'rotation', 'first-team', 'key-player'] as const;
export type SquadRole = typeof squadRoles[number];
export type FootballProfessional = {
  attributes: FootballAttributes;
  reputation: number;
  manager?: { contractStart: number; trust: number; role: SquadRole };
};
export type FootballSeasonStats = {
  position: FootballPosition; overall: number; role: SquadRole; nextRole: SquadRole; trust: number; reputation: number;
  fixtures: number; appearances: number; starts: number; minutes: number; rating?: number;
  yellows: number; reds: number; cleanSheets: number;
  goals?: number; assists?: number; saves?: number; conceded?: number;
  leagueTeams: number; finish: number; teamPerformance: number;
};
export type FootballMarketOffer = SportsOffer & {
  id: string; kind: 'renewal' | 'transfer'; sourceStart: number; release: boolean; interest: number;
};
export type FootballNegotiation = { request: 'salary' } | { request: 'duration'; years: number };
export const footballOfferId = (organization: string, year: number) => `football-offer:${year}:${organization}`;
export const footballMarketLimit = 3;
export type SportsSeason = {
  year: number; contractStart: number; performance: number; availability: SportsAvailability;
  sessions: number; earnings: number; receipt?: number;
  football?: FootballSeasonStats;
  competitions?: ClubCompetitions;
};

export const academyEndReasons = ['graduated', 'released', 'left', 'relocated', 'died'] as const;
export const academyEvaluations = ['promising', 'steady', 'at-risk'] as const;
export const footballInterestLevels = ['monitoring', 'interested', 'invited'] as const;
export type FootballInterest = { club: string; level: typeof footballInterestLevels[number] };
export type AcademyMembership = {
  club: string; joined: number; rating: number;
  training?: { year: number; sessions: number };
  evaluation?: { year: number; result: typeof academyEvaluations[number]; warnings: 0 | 1 };
};
export type AcademyRecord = Pick<AcademyMembership, 'club' | 'joined' | 'rating'> & {
  ended: number; reason: typeof academyEndReasons[number];
};
export type FootballDevelopment = {
  position?: FootballPosition;
  lastAcademyTrial?: { club: string; year: number };
  academyOffer?: { club: string; year: number; rating: number };
  academy?: AcademyMembership;
  academyHistory?: AcademyRecord[];
  scouting?: { year: number; city: City; position?: FootballPosition; interests: FootballInterest[] };
};

export type SportsCareer = {
  contracts: SportsContract[];
  seasons: SportsSeason[];
  lastTrial?: number;
  offer?: SportsOffer;
  training?: { year: number; sessions: number };
  retired?: { sport: ProfessionalSport; year: number };
  football?: FootballDevelopment;
  professional?: FootballProfessional;
  market?: { year: number; offers: FootballMarketOffer[]; interest: { organization: string; score: number }[] };
  national?: NationalCareer;
  injury?: FootballInjury;
  team?: FootballClubTeam;
};
export type FootballDevelopmentAction =
  | { type: 'football-position'; position: FootballPosition }
  | { type: 'football-academy-trial'; club: string }
  | { type: 'football-academy-offer'; club: string; year: number; accept: boolean }
  | { type: 'football-academy-train' }
  | { type: 'football-academy-leave' };
export type SportsAction =
  | { type: 'sports-trial'; sport: ProfessionalSport; club?: string }
  | { type: 'sports-offer'; start: number; accept: boolean; revision?: 0 | 1 }
  | { type: 'sports-train'; focus?: FootballAttribute }
  | ({ type: 'sports-negotiate'; offer: string; revision: 0; members?: string[] } & FootballNegotiation)
  | { type: 'football-market-offer'; offer: string; revision: 0 | 1; accept: boolean; members?: string[] }
  | { type: 'sports-leave'; retire: boolean }
  | FootballDevelopmentAction | FootballEnrichmentAction;

export const sportsTrainingLimit = 3;

export function currentSportsContract(life: Pick<Life, 'sports'>) {
  const contract = life.sports?.contracts.at(-1);
  return contract && !contract.ended ? contract : undefined;
}

export function sportsWorkHours(life: Pick<Life, 'sports'>) {
  const contract = currentSportsContract(life);
  return contract ? professionalSports[contract.sport].contract.weeklyHours : 0;
}
