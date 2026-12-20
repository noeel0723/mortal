import { cityCatalog, cityIdFor, cityIds, countries } from './geography.ts';
import type { City, CityId, Country, CountryId } from './geography.ts';

// Professional basketball world: Country → League → Team.
// Compact, configuration-driven, fictional teams aligned with Mortal geography.

export const basketballPositionGroups = ['guard', 'wing', 'interior'] as const;
export type BasketballPositionGroup = typeof basketballPositionGroups[number];

export const basketballPositions = {
  PG: { name: 'Point Guard', group: 'guard' },
  SG: { name: 'Shooting Guard', group: 'guard' },
  SF: { name: 'Small Forward', group: 'wing' },
  PF: { name: 'Power Forward', group: 'interior' },
  C: { name: 'Center', group: 'interior' },
} as const satisfies Record<string, { name: string; group: BasketballPositionGroup }>;
export type BasketballPosition = keyof typeof basketballPositions;
export const basketballPositionIds = Object.keys(basketballPositions) as BasketballPosition[];
export const isBasketballPosition = (value: unknown): value is BasketballPosition =>
  typeof value === 'string' && Object.hasOwn(basketballPositions, value);
export const basketballPositionLabel = (position: BasketballPosition) =>
  `${position} · ${basketballPositions[position].name}`;

export type BasketballLevel = 1 | 2 | 3;
export const basketballLevelNames: Record<BasketballLevel, string> = {
  1: 'Top professional league',
  2: 'National second division',
  3: 'Regional pro league',
};

// Base annual salaries in cents calibrated to Mortal's compressed currency scale
// before the local earnings factor is applied.
const levelProfile = {
  1: { reputation: [70, 90], strength: [68, 86], youth: [60, 84], difficulty: [63, 72], salary: [720_000, 1_350_000] },
  2: { reputation: [48, 65], strength: [50, 65], youth: [44, 62], difficulty: [54, 62], salary: [320_000, 540_000] },
  3: { reputation: [30, 46], strength: [36, 50], youth: [26, 44], difficulty: [45, 53], salary: [150_000, 260_000] },
} as const satisfies Record<BasketballLevel, Record<string, readonly [number, number]>>;

export type BasketballRecruitmentModel = 'direct' | 'draft';

type BasketballLeagueConfig = {
  name: string;
  level: BasketballLevel;
  reputation: number;
  teams: number;
  games: number;
  recruitment?: BasketballRecruitmentModel;
};

type BasketballCountryConfig = {
  leagues: readonly BasketballLeagueConfig[];
  cityLevel: Partial<Record<CityId, 1 | 2>>;
  suffix: (identity: string) => string;
  regionalSuffix?: (identity: string) => string;
};

const basketballCountries: Record<CountryId, BasketballCountryConfig> = {
  veyra: {
    leagues: [
      { name: 'Veyra Basketball Premier', level: 1, reputation: 64, teams: 10, games: 36 },
      { name: 'Veyra Regional Hoops', level: 3, reputation: 34, teams: 8, games: 24 },
    ],
    cityLevel: { 'alder-bay': 1, bellmere: 1, northwick: 1 },
    suffix: (identity) => `${identity} Mariners`,
    regionalSuffix: (identity) => `${identity} Comets`,
  },
  us: {
    leagues: [
      { name: 'Continental Basketball Association', level: 1, reputation: 94, teams: 16, games: 58, recruitment: 'draft' },
      { name: 'National Development League', level: 2, reputation: 64, teams: 14, games: 40 },
    ],
    cityLevel: { 'new-york': 1, 'los-angeles': 1, chicago: 1, houston: 1, miami: 1 },
    suffix: (identity) => `${identity} Monarchs`,
    regionalSuffix: (identity) => `${identity} Sparks`,
  },
  jp: {
    leagues: [
      { name: 'Hinode B-Premier', level: 1, reputation: 72, teams: 14, games: 44 },
      { name: 'Hinode B-Second', level: 2, reputation: 50, teams: 12, games: 34 },
    ],
    cityLevel: { tokyo: 1, osaka: 1, yokohama: 1, kyoto: 2, fukuoka: 2 },
    suffix: (identity) => `${identity} Cranes`,
  },
  id: {
    leagues: [
      { name: 'Liga Basket Nusantara', level: 1, reputation: 60, teams: 12, games: 34 },
      { name: 'Liga Basket Daerah', level: 3, reputation: 32, teams: 10, games: 24 },
    ],
    cityLevel: { jakarta: 1, surabaya: 1, bandung: 1, medan: 1, makassar: 1 },
    suffix: (identity) => `${identity} Garuda BC`,
    regionalSuffix: (identity) => `${identity} Putra BC`,
  },
  gb: {
    leagues: [
      { name: 'Albion Basketball League', level: 1, reputation: 66, teams: 12, games: 36 },
      { name: 'Albion National Conference', level: 2, reputation: 46, teams: 10, games: 28 },
    ],
    cityLevel: { london: 1, manchester: 1, birmingham: 1, liverpool: 2, edinburgh: 2 },
    suffix: (identity) => `${identity} Royals`,
  },
  kr: {
    leagues: [
      { name: 'Hanbit Pro Basket', level: 1, reputation: 70, teams: 10, games: 42 },
      { name: 'Hanbit Challenge Basket', level: 2, reputation: 48, teams: 10, games: 30 },
    ],
    cityLevel: { seoul: 1, busan: 1, incheon: 1, daegu: 2, daejeon: 2 },
    suffix: (identity) => `${identity} Falcons`,
  },
  fr: {
    leagues: [
      { name: 'Ligue Étoile Basket', level: 1, reputation: 80, teams: 14, games: 42 },
      { name: 'Ligue Étoile Pro B', level: 2, reputation: 58, teams: 12, games: 34 },
    ],
    cityLevel: { paris: 1, lyon: 1, marseille: 1, bordeaux: 2, toulouse: 2 },
    suffix: (identity) => `BC ${identity}`,
  },
  de: {
    leagues: [
      { name: 'Adler Basketball Liga', level: 1, reputation: 82, teams: 14, games: 42 },
      { name: 'Adler ProA', level: 2, reputation: 58, teams: 12, games: 32 },
    ],
    cityLevel: { munich: 1, berlin: 1, frankfurt: 1, hamburg: 2, cologne: 2 },
    suffix: (identity) => `${identity} Baskets`,
  },
  it: {
    leagues: [
      { name: 'Lega Pallacanestro A', level: 1, reputation: 82, teams: 14, games: 40 },
      { name: 'Lega Pallacanestro B', level: 2, reputation: 58, teams: 12, games: 32 },
    ],
    cityLevel: { milan: 1, rome: 1, turin: 1, naples: 2, florence: 2 },
    suffix: (identity) => `Virtus ${identity}`,
  },
  cn: {
    leagues: [
      { name: 'Longteng Basketball League', level: 1, reputation: 74, teams: 14, games: 44 },
      { name: 'Longteng Second League', level: 2, reputation: 52, teams: 12, games: 32 },
    ],
    cityLevel: { beijing: 1, shanghai: 1, guangzhou: 1, shenzhen: 1, chengdu: 2 },
    suffix: (identity) => `${identity} Dragons`,
  },
  au: {
    leagues: [
      { name: 'Southern Cross NBL', level: 1, reputation: 76, teams: 10, games: 38 },
      { name: 'Southern Cross State League', level: 2, reputation: 52, teams: 10, games: 28 },
    ],
    cityLevel: { sydney: 1, melbourne: 1, brisbane: 1, perth: 1, adelaide: 2 },
    suffix: (identity) => `${identity} Breakers`,
  },
};

function stableFraction(key: string) {
  let hash = 0x811c9dc5;
  for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return (hash >>> 0) / 0x1_0000_0000;
}

const within = (range: readonly [number, number], key: string) =>
  Math.round(range[0] + (range[1] - range[0]) * stableFraction(key));

export type BasketballLeague = {
  id: string;
  name: string;
  country: CountryId;
  level: BasketballLevel;
  division: string;
  reputation: number;
  difficulty: number;
  teamsCount: number;
  games: number;
  recruitment: BasketballRecruitmentModel;
  teams: string[];
};

export type BasketballTeam = {
  id: string;
  sport: 'basketball';
  name: string;
  country: CountryId;
  countryName: Country;
  city: City;
  cityId: CityId;
  league: string;
  level: BasketballLevel;
  reputation: number;
  strength: number;
  youth: number;
  salary: { min: number; max: number };
  difficulty: number;
};

const leagues = new Map<string, BasketballLeague>();
const teams = new Map<string, BasketballTeam>();

function addTeam(id: string, name: string, cityId: CityId, league: BasketballLeague) {
  const profile = levelProfile[league.level];
  const { name: city, countryId } = cityCatalog[cityId];
  const prestigeBoost = Math.round((league.reputation - 60) / 5);
  const eliteBonus = league.reputation >= 88 ? .55 : 0;
  const salaryScale = 1 + Math.max(-0.18, Math.min(0.60, (league.reputation - 64) / 55)) + eliteBonus;
  const salaryMin = Math.round(within(profile.salary, `${id}:salary`) * salaryScale);
  const team: BasketballTeam = {
    id,
    sport: 'basketball',
    name,
    country: countryId,
    countryName: countries[countryId].name,
    city,
    cityId,
    league: league.id,
    level: league.level,
    reputation: Math.max(20, Math.min(98, within(profile.reputation, `${id}:reputation`) + prestigeBoost)),
    strength: Math.max(30, Math.min(94, within(profile.strength, `${id}:strength`) + Math.round(prestigeBoost * 0.7))),
    youth: Math.max(20, Math.min(92, within(profile.youth, `${id}:youth`) + Math.round(prestigeBoost * 0.5))),
    salary: { min: salaryMin, max: Math.round(salaryMin * (league.level === 1 ? 1.85 : 1.55)) },
    difficulty: Math.max(42, Math.min(82, within(profile.difficulty, `${id}:difficulty`) + Math.round(prestigeBoost * 0.6))),
  };
  teams.set(id, team);
  league.teams.push(id);
}

for (const countryId of Object.keys(basketballCountries) as CountryId[]) {
  const config = basketballCountries[countryId];
  const byLevel = new Map<BasketballLevel, BasketballLeague>();
  for (const item of config.leagues) {
    const profile = levelProfile[item.level];
    const baseDiff = Math.round((profile.difficulty[0] + profile.difficulty[1]) / 2);
    const league: BasketballLeague = {
      id: `basketball:${countryId}:${item.level}`,
      name: item.name,
      country: countryId,
      level: item.level,
      division: basketballLevelNames[item.level],
      reputation: item.reputation,
      difficulty: Math.max(44, Math.min(82, baseDiff + Math.round((item.reputation - 65) / 6))),
      teamsCount: item.teams,
      games: item.games,
      recruitment: item.recruitment ?? 'direct',
      teams: [],
    };
    leagues.set(league.id, league);
    byLevel.set(item.level, league);
  }
  for (const cityId of countries[countryId].cities as readonly CityId[]) {
    const level = config.cityLevel[cityId] ?? 2;
    const league = byLevel.get(level) ?? byLevel.get(1)!;
    const identity = cityCatalog[cityId].identity;
    addTeam(`basketball:${cityId}`, config.suffix(identity), cityId, league);
    const secondary = byLevel.get(3) ?? (level === 1 ? byLevel.get(2) : undefined);
    if (secondary && config.regionalSuffix) {
      addTeam(`basketball:${cityId}:dev`, config.regionalSuffix(identity), cityId, secondary);
    }
  }
}

for (const id of cityIds) {
  if (!teams.has(`basketball:${id}`)) throw new Error(`Missing basketball team for ${id}`);
}

export const basketballTeam = (id: string) => teams.get(id);
export const basketballLeague = (id: string) => leagues.get(id);
export const basketballTeams = () => [...teams.values()];
export const countryBasketballLeagues = (country: CountryId) =>
  [...leagues.values()].filter((league) => league.country === country).sort((a, b) => a.level - b.level);
export const cityBasketballTeams = (city: City) => {
  const cityId = cityIdFor(city);
  return [...teams.values()].filter((team) => team.cityId === cityId).sort((a, b) => a.level - b.level);
};
export const primaryBasketballTeam = (city: City) => teams.get(`basketball:${cityIdFor(city)}`)!;
export const draftLeagueForCountry = (country: CountryId) =>
  [...leagues.values()].find((league) => league.country === country && league.recruitment === 'draft');

export function basketballTeamPositionNeed(teamId: string, year: number): BasketballPosition {
  return basketballPositionIds[Math.floor(stableFraction(`${teamId}:need:${year}`) * basketballPositionIds.length)]!;
}
