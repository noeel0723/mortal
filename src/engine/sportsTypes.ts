import { professionalSports } from '../data/professionalSports.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import type { FootballPosition } from '../data/footballWorld.ts';
import type { City } from '../data/geography.ts';
import type { Life } from './types.ts';

export const sportsEndReasons = ['expired', 'left', 'retired', 'died'] as const;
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
export type SportsOffer = SportsTerms & { performance: number; renewal: boolean };
export type SportsSeason = {
  year: number; contractStart: number; performance: number; availability: SportsAvailability;
  sessions: number; earnings: number; receipt?: number;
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
};
export type FootballDevelopmentAction =
  | { type: 'football-position'; position: FootballPosition }
  | { type: 'football-academy-trial'; club: string }
  | { type: 'football-academy-offer'; club: string; year: number; accept: boolean }
  | { type: 'football-academy-train' }
  | { type: 'football-academy-leave' };
export type SportsAction =
  | { type: 'sports-trial'; sport: ProfessionalSport; club?: string }
  | { type: 'sports-offer'; start: number; accept: boolean }
  | { type: 'sports-train' }
  | { type: 'sports-leave'; retire: boolean }
  | FootballDevelopmentAction;

export const sportsTrainingLimit = 3;

export function currentSportsContract(life: Pick<Life, 'sports'>) {
  const contract = life.sports?.contracts.at(-1);
  return contract && !contract.ended ? contract : undefined;
}

export function sportsWorkHours(life: Pick<Life, 'sports'>) {
  const contract = currentSportsContract(life);
  return contract ? professionalSports[contract.sport].contract.weeklyHours : 0;
}
