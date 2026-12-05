import type { City, CityId, CountryId } from '../data/geography.ts';

export const travelEvent = 'vacation-experience';
export const vacationDurations = [3, 7, 14, 30] as const;
export const vacationTransport = ['road', 'train', 'flight'] as const;
export const flightClasses = ['economy', 'business', 'first'] as const;
export const accommodationTiers = ['budget', 'standard', 'luxury'] as const;
export const companionGroups = ['solo', 'partner', 'friends', 'family'] as const;
export const vacationScenarios = ['sightseeing', 'food', 'shopping', 'explore', 'cafe', 'meet', 'nightlife', 'romance',
  'bonding', 'delay', 'luggage', 'illness', 'expense', 'accident', 'disagreement'] as const;
export const tripLimit = 2;
export const companionLimit = 4;
export type VacationScenario = typeof vacationScenarios[number];
export type VacationPlan = {
  destination: City;
  transport: typeof vacationTransport[number];
  flightClass?: typeof flightClasses[number];
  accommodation: typeof accommodationTiers[number];
  days: typeof vacationDurations[number];
  group: typeof companionGroups[number];
  companions: string[];
  payment: 'split' | 'sponsor';
};
export type Passport = {
  fullName: string; nationality: CountryId; birthCity: City; issued: number; expires: number;
};
export type DestinationMarket = { cost: number; priceIndex: number; medicalIndex: number; qualityOfLife: number };
export type VacationCost = { transport: number; lodging: number; daily: number; fees: number; total: number };
type TripLocation = { city: City; cityId: CityId; countryId: CountryId };
export type TravelCompanion = { id: string; name: string; contribution: number };
type Trip = {
  id: string; origin: TripLocation; destination: TripLocation; year: number; age: number;
  market: DestinationMarket; plan: Omit<VacationPlan, 'companions' | 'destination'>;
  companions: TravelCompanion[]; cost: VacationCost; playerPaid: number; scenario: VacationScenario;
};
export type ActiveVacation = Trip & { status: 'active' };
export type CompletedVacation = Trip & { status: 'completed'; extras: number; experience: string };
export type TravelState = { passport?: Passport; active?: ActiveVacation; history: CompletedVacation[] };
export type TravelAction = { type: 'passport'; change: 'apply' | 'renew' | 'update' } |
  { type: 'book-vacation'; booking: string; plan: VacationPlan };

export const vacationBookingLabel = (id: string) => `Vacation booking · ${id}`;
export const vacationExtrasLabel = (id: string) => `Vacation expenses · ${id}`;
