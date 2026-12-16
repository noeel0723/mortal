import { footballClub, legacyFootballClub } from './footballWorld.ts';
import { basketballTeam, primaryBasketballTeam } from './basketballWorld.ts';
import type { City } from './geography.ts';
import { skills } from './skills.ts';
import type { SkillId } from './skills.ts';
import type { SchoolClubId } from './schoolClubs.ts';

export const sportsDirectory = [
  { id: 'football', name: 'Football', skill: 'football' },
  { id: 'basketball', name: 'Basketball', skill: 'basketball' },
  { id: 'tennis', name: 'Tennis', skill: 'tennis' },
  { id: 'volleyball', name: 'Volleyball', skill: 'volleyball' },
  { id: 'combat', name: 'Combat Sports', skill: 'martial-arts' },
  { id: 'swimming', name: 'Swimming', skill: 'swimming' },
  { id: 'athletics', name: 'Athletics', skill: 'running' },
] as const satisfies readonly { id: string; name: string; skill: SkillId }[];

const football = {
  ...sportsDirectory[0], icon: skills.football.icon, participationAge: skills.football.age,
  entryAge: 18, minimum: { skill: 55, athleticism: 50, health: 55, energy: 35 },
  schoolClub: 'football' satisfies SchoolClubId,
  weights: { skill: .53, athleticism: .20, discipline: .13, health: .14 },
  prime: { from: 24, to: 30, variation: 2, decline: 1.15 },
  competition: 'team',
  // `years` is the Phase 1 default and renewal term. New club offers vary between min and max years.
  contract: { years: 2, minYears: 1, maxYears: 3, weeklyHours: 40 },
  marketValue: { min: 2_500_000, max: 2_500_000_000 },
  academy: { minAge: 12, maxAge: 17, minimumSkill: 20, minimumHealth: 40, trainingLimit: 3, historyLimit: 8 },
  scouting: { minAge: 15, minimumSkill: 30, maxInterests: 3 },
} as const;

const basketball = {
  ...sportsDirectory[1], icon: skills.basketball.icon, participationAge: skills.basketball.age,
  entryAge: 18, minimum: { skill: 55, athleticism: 50, health: 55, energy: 35 },
  schoolClub: 'basketball' satisfies SchoolClubId,
  weights: { skill: .52, athleticism: .22, discipline: .12, health: .14 },
  prime: { from: 24, to: 31, variation: 2, decline: 1.1 },
  competition: 'team',
  contract: { years: 2, minYears: 1, maxYears: 3, weeklyHours: 40 },
  youth: { minAge: 12, maxAge: 17, minimumSkill: 20, minimumHealth: 40, trainingLimit: 3, historyLimit: 8 },
  scouting: { minAge: 15, minimumSkill: 30, maxInterests: 3 },
} as const;

// Playable professional sports definitions.
export const professionalSports = { football, basketball } as const;
export type ProfessionalSport = keyof typeof professionalSports;

// Resolve both Football clubs (`football:<cityId>...`) and Basketball teams (`basketball:<cityId>...`).
export const sportsOrganization = (id: string) => footballClub(id) ?? basketballTeam(id);
export const localFootballClub = (city: City) => legacyFootballClub(city);
export const localBasketballTeam = (city: City) => primaryBasketballTeam(city);
