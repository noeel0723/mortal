import { cityCatalog, cityIdFor, cityIds } from './geography.ts';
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
  contract: { years: 2, annualSalary: 3_200_000, weeklyHours: 40 },
} as const;

// Only the team-contract model is playable. Future individual or combat
// definitions can describe their own competition and earnings models here.
export const professionalSports = { football } as const;
export type ProfessionalSport = keyof typeof professionalSports;

const organizations = new Map(cityIds.map((id) => {
  const { name: city, identity, countryId: country } = cityCatalog[id];
  const name = country === 'id' ? `PS ${identity}` :
    country === 'veyra' || country === 'gb' ? `${identity} Athletic` : `${identity} FC`;
  const organization = { id: `football:${id}`, sport: football.id, city, country, name };
  return [organization.id, organization] as const;
}));

export const sportsOrganization = (id: string) => organizations.get(id);
export const localFootballClub = (city: City) => organizations.get(`football:${cityIdFor(city)}`)!;
