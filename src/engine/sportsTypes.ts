import { professionalSports } from '../data/professionalSports.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import type { BasketballPosition } from '../data/basketballWorld.ts';
import type { FootballPosition } from '../data/footballWorld.ts';
import type { City } from '../data/geography.ts';
import type { Life } from './types.ts';
import type { ClubCompetitions, FootballClubTeam, FootballEnrichmentAction, FootballInjury, NationalCareer } from './footballEnrichmentTypes.ts';
import type {
  BasketballEnrichmentAction, BasketballInjury, BasketballInjuryHistoryEntry,
  BasketballNationalCareer, BasketballSeasonCompetitions, BasketballTeamState,
} from './basketballEnrichmentTypes.ts';

export const sportsEndReasons = ['expired', 'left', 'retired', 'died', 'transferred'] as const;
export const sportsAvailability = ['available', 'medical', 'unavailable'] as const;
export type SportsAvailability = typeof sportsAvailability[number];

export type SportsTerms = {
  sport: ProfessionalSport; organization: string; start: number; end: number; salary: number;
  position?: FootballPosition | BasketballPosition;
};
export type SportsContract = SportsTerms & {
  performance: number;
  ended?: { year: number; reason: typeof sportsEndReasons[number] };
};
export type BasketballDraftRound = 'first' | 'second';
export type SportsOffer = SportsTerms & {
  performance: number; renewal: boolean; negotiated?: true; draftRound?: BasketballDraftRound;
};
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
export const basketballAttributes = [
  'finishing', 'shooting', 'playmaking', 'ballHandling',
  'perimeterDefense', 'interiorDefense', 'rebounding', 'athleticism',
] as const;
export type BasketballAttribute = typeof basketballAttributes[number];
export type BasketballAttributes = Record<BasketballAttribute, number>;
export const basketballTrainingFocuses = [
  'shooting', 'finishing', 'playmaking', 'ballHandling', 'defense', 'rebounding', 'conditioning',
] as const;
export type BasketballTrainingFocus = typeof basketballTrainingFocuses[number];
export const basketballRoles = ['reserve', 'rotation', 'starter', 'key-player'] as const;
export type BasketballRole = typeof basketballRoles[number];
export type BasketballProfessional = {
  attributes: BasketballAttributes;
  reputation: number;
  coach?: { contractStart: number; trust: number; role: BasketballRole };
};
export type BasketballSeasonStats = {
  position: BasketballPosition; overall: number; role: BasketballRole; nextRole: BasketballRole;
  trust: number; reputation: number;
  games: number; played: number; started: number; minutes: number; rating?: number;
  points: number; rebounds: number; assists: number; steals: number; blocks: number; turnovers: number;
  fga: number; fgm: number; tpa: number; tpm: number; fta: number; ftm: number;
  leagueTeams?: number; teamWins?: number; teamLosses?: number; finish?: number;
};
export type BasketballDraftResult = {
  year: number; league: string; round: BasketballDraftRound | 'undrafted'; team?: string;
};
export type BasketballMarketOffer = SportsOffer & {
  id: string; kind: 'renewal' | 'free-agent' | 'trade' | 'international'; sourceStart?: number; release: boolean; interest: number;
};
export const basketballOfferId = (organization: string, year: number) => `basketball-offer:${year}:${organization}`;
export const basketballMarketLimit = 3;
export type BasketballMarket = {
  year: number;
  offers: BasketballMarketOffer[];
  interest: { organization: string; score: number }[];
};
export type BasketballInterest = { team: string; level: typeof footballInterestLevels[number] };
export type BasketballYouthMembership = {
  team: string; joined: number; rating: number;
  training?: { year: number; sessions: number };
  evaluation?: { year: number; result: typeof academyEvaluations[number]; warnings: 0 | 1 };
};
export type BasketballYouthRecord = Pick<BasketballYouthMembership, 'team' | 'joined' | 'rating'> & {
  ended: number; reason: typeof academyEndReasons[number];
};
export type BasketballState = {
  position?: BasketballPosition;
  lastTryout?: number;
  lastDraft?: BasketballDraftResult;
  tradeRequestYear?: number;
  training?: { year: number; sessions: number };
  professional?: BasketballProfessional;
  market?: BasketballMarket;
  lastYouthTryout?: { team: string; year: number };
  youthOffer?: { team: string; year: number; rating: number };
  youth?: BasketballYouthMembership;
  youthHistory?: BasketballYouthRecord[];
  scouting?: { year: number; city: City; position?: BasketballPosition; interests: BasketballInterest[] };
  national?: BasketballNationalCareer;
  injury?: BasketballInjury;
  injuryHistory?: BasketballInjuryHistoryEntry[];
  team?: BasketballTeamState;
};

export type SportsSeason = {
  year: number; contractStart: number; performance: number; availability: SportsAvailability;
  sessions: number; earnings: number; receipt?: number;
  football?: FootballSeasonStats;
  basketball?: BasketballSeasonStats;
  competitions?: ClubCompetitions;
  basketballCompetitions?: BasketballSeasonCompetitions;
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
  transferRequestYear?: number;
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
  retiredSports?: Partial<Record<ProfessionalSport, number>>;
  football?: FootballDevelopment;
  professional?: FootballProfessional;
  basketball?: BasketballState;
  market?: { year: number; offers: FootballMarketOffer[]; interest: { organization: string; score: number }[] };
  national?: NationalCareer;
  injury?: FootballInjury;
  team?: FootballClubTeam;
};
export type BasketballAction =
  | { type: 'basketball-position'; position: BasketballPosition }
  | { type: 'basketball-train'; focus?: BasketballTrainingFocus }
  | { type: 'basketball-draft'; league: string }
  | ({ type: 'basketball-negotiate'; offer: string; revision: 0; members?: string[] } & FootballNegotiation)
  | { type: 'basketball-market-offer'; offer: string; revision: 0 | 1; accept: boolean; members?: string[] }
  | { type: 'basketball-trade-request' }
  | { type: 'basketball-youth-tryout'; team: string }
  | { type: 'basketball-youth-offer'; team: string; year: number; accept: boolean }
  | { type: 'basketball-youth-train' }
  | { type: 'basketball-youth-leave' }
  | BasketballEnrichmentAction;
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
  | { type: 'football-transfer-request' }
  | { type: 'sports-leave'; retire: boolean; sport?: ProfessionalSport }
  | FootballDevelopmentAction | FootballEnrichmentAction | BasketballAction;

export const sportsTrainingLimit = 3;

export function isSportRetired(life: Pick<Life, 'sports'>, sport: ProfessionalSport) {
  return life.sports?.retiredSports?.[sport] !== undefined || life.sports?.retired?.sport === sport;
}

export function sportRetiredYear(life: Pick<Life, 'sports'>, sport: ProfessionalSport) {
  return life.sports?.retiredSports?.[sport] ?? (life.sports?.retired?.sport === sport ? life.sports.retired.year : undefined);
}

export function currentSportsContract(life: Pick<Life, 'sports'>) {
  const contract = life.sports?.contracts.at(-1);
  return contract && !contract.ended ? contract : undefined;
}

export function currentSportContract(life: Pick<Life, 'sports'>, sport: ProfessionalSport) {
  const contract = currentSportsContract(life);
  return contract?.sport === sport ? contract : undefined;
}

export function sportsWorkHours(life: Pick<Life, 'sports'>) {
  const contract = currentSportsContract(life);
  return contract ? professionalSports[contract.sport].contract.weeklyHours : 0;
}
