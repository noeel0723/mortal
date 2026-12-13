import { professionalSports } from '../data/professionalSports.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import type { Life } from './types.ts';

export const sportsEndReasons = ['expired', 'left', 'retired', 'died'] as const;
export const sportsAvailability = ['available', 'medical', 'unavailable'] as const;
export type SportsAvailability = typeof sportsAvailability[number];

export type SportsTerms = {
  sport: ProfessionalSport; organization: string; start: number; end: number; salary: number;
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
export type SportsCareer = {
  contracts: SportsContract[];
  seasons: SportsSeason[];
  lastTrial?: number;
  offer?: SportsOffer;
  training?: { year: number; sessions: number };
  retired?: { sport: ProfessionalSport; year: number };
};
export type SportsAction =
  | { type: 'sports-trial'; sport: ProfessionalSport }
  | { type: 'sports-offer'; start: number; accept: boolean }
  | { type: 'sports-train' }
  | { type: 'sports-leave'; retire: boolean };

export const sportsTrainingLimit = 3;

export function currentSportsContract(life: Pick<Life, 'sports'>) {
  const contract = life.sports?.contracts.at(-1);
  return contract && !contract.ended ? contract : undefined;
}

export function sportsWorkHours(life: Pick<Life, 'sports'>) {
  const contract = currentSportsContract(life);
  return contract ? professionalSports[contract.sport].contract.weeklyHours : 0;
}
