import { cityCatalog, cityIdFor, cityIds, countries } from './geography.ts';
import type { City, CityId, Country, CountryId } from './geography.ts';

// Professional football world: Country → League → Division → Club.
// Compact, configuration-driven, and fictional. Club squads are not simulated.

export const footballPositionGroups = ['goalkeeper', 'defender', 'midfielder', 'forward'] as const;
export type FootballPositionGroup = typeof footballPositionGroups[number];

export const footballPositions = {
  GK: { name: 'Goalkeeper', group: 'goalkeeper' },
  CB: { name: 'Centre Back', group: 'defender' },
  LB: { name: 'Left Back', group: 'defender' },
  RB: { name: 'Right Back', group: 'defender' },
  CDM: { name: 'Defensive Midfielder', group: 'midfielder' },
  CM: { name: 'Central Midfielder', group: 'midfielder' },
  CAM: { name: 'Attacking Midfielder', group: 'midfielder' },
  LW: { name: 'Left Winger', group: 'forward' },
  RW: { name: 'Right Winger', group: 'forward' },
  ST: { name: 'Striker', group: 'forward' },
} as const satisfies Record<string, { name: string; group: FootballPositionGroup }>;
export type FootballPosition = keyof typeof footballPositions;
export const footballPositionForGroup = {
  goalkeeper: 'GK', defender: 'CB', midfielder: 'CM', forward: 'ST',
} as const satisfies Record<FootballPositionGroup, FootballPosition>;
export const footballPositionIds = Object.keys(footballPositions) as FootballPosition[];
export const isFootballPosition = (value: unknown): value is FootballPosition =>
  typeof value === 'string' && Object.hasOwn(footballPositions, value);
export const footballPositionLabel = (position: FootballPosition) => `${position} · ${footballPositions[position].name}`;

export type FootballDivisionLevel = 1 | 2 | 3;
export const divisionNames: Record<FootballDivisionLevel, string> = {
  1: 'National top division', 2: 'National second division', 3: 'Regional division',
};

// Division tuning. Difficulty is expressed on the same 0–100 scale as player readiness.
// Salary values are base annual cents calibrated to Mortal's compressed currency scale
// before the local earnings index is applied.
const divisionProfile = {
  1: { reputation: [68, 86], strength: [66, 84], academy: [60, 82], difficulty: [64, 72], salary: [680_000, 1_240_000] },
  2: { reputation: [48, 64], strength: [50, 64], academy: [42, 60], difficulty: [55, 62], salary: [320_000, 520_000] },
  3: { reputation: [28, 44], strength: [34, 48], academy: [24, 40], difficulty: [46, 53], salary: [160_000, 260_000] },
} as const satisfies Record<FootballDivisionLevel, Record<string, readonly [number, number]>>;

type LeagueConfig = { name: string; level: FootballDivisionLevel; reputation: number };
type CountryConfig = {
  leagues: readonly LeagueConfig[];
  // Legacy city clubs (Phase 1 identifiers) and the division they play in.
  legacy: Partial<Record<CityId, 1 | 2>>;
  regionalPattern?: (identity: string) => string;
};

const footballCountries: Record<CountryId, CountryConfig> = {
  veyra: {
    leagues: [{ name: 'Veyran Premier League', level: 1, reputation: 62 }, { name: 'Veyra Regional League', level: 3, reputation: 30 }],
    legacy: { 'alder-bay': 1, bellmere: 1, northwick: 1 }, regionalPattern: (identity) => `${identity} Town`,
  },
  us: {
    leagues: [{ name: 'Continental Soccer League', level: 1, reputation: 70 }, { name: 'National Soccer Championship', level: 2, reputation: 50 }],
    legacy: { 'new-york': 1, 'los-angeles': 1, chicago: 1, houston: 2, miami: 2 },
  },
  jp: {
    leagues: [{ name: 'Hinode League One', level: 1, reputation: 72 }, { name: 'Hinode League Two', level: 2, reputation: 52 },
      { name: 'Prefectural Football League', level: 3, reputation: 32 }],
    legacy: { tokyo: 1, osaka: 1, yokohama: 1, kyoto: 2, fukuoka: 2 }, regionalPattern: (identity) => `${identity} SC`,
  },
  id: {
    leagues: [{ name: 'Liga Nusantara Utama', level: 1, reputation: 64 }, { name: 'Liga Nusantara Dua', level: 2, reputation: 46 },
      { name: 'Liga Daerah', level: 3, reputation: 28 }],
    legacy: { jakarta: 1, surabaya: 1, bandung: 1, medan: 2, makassar: 2 }, regionalPattern: (identity) => `Persatuan ${identity}`,
  },
  gb: {
    leagues: [{ name: 'Albion Premier Division', level: 1, reputation: 86 }, { name: 'Albion Championship', level: 2, reputation: 64 },
      { name: 'Albion County League', level: 3, reputation: 38 }],
    legacy: { london: 1, manchester: 1, liverpool: 1, birmingham: 2, edinburgh: 2 }, regionalPattern: (identity) => `${identity} Town`,
  },
  kr: {
    leagues: [{ name: 'Hanbit Premier League', level: 1, reputation: 68 }, { name: 'Hanbit Challenge League', level: 2, reputation: 48 }],
    legacy: { seoul: 1, busan: 1, incheon: 1, daegu: 2, daejeon: 2 },
  },
  fr: {
    leagues: [{ name: 'Ligue Étoile', level: 1, reputation: 82 }, { name: 'Ligue Étoile 2', level: 2, reputation: 60 },
      { name: 'Championnat Régional', level: 3, reputation: 36 }],
    legacy: { paris: 1, lyon: 1, marseille: 1, bordeaux: 2, toulouse: 2 }, regionalPattern: (identity) => `AS ${identity}`,
  },
  de: {
    leagues: [{ name: 'Adlerliga', level: 1, reputation: 84 }, { name: 'Adlerliga Zwei', level: 2, reputation: 62 },
      { name: 'Regionalliga', level: 3, reputation: 38 }],
    legacy: { munich: 1, berlin: 1, frankfurt: 1, hamburg: 2, cologne: 2 }, regionalPattern: (identity) => `SV ${identity}`,
  },
  it: {
    leagues: [{ name: 'Lega Aurea', level: 1, reputation: 84 }, { name: 'Lega Argentea', level: 2, reputation: 60 },
      { name: 'Campionato Regionale', level: 3, reputation: 36 }],
    legacy: { milan: 1, rome: 1, turin: 1, naples: 2, florence: 2 }, regionalPattern: (identity) => `US ${identity}`,
  },
  cn: {
    leagues: [{ name: 'Longteng Super League', level: 1, reputation: 66 }, { name: 'Longteng League One', level: 2, reputation: 46 }],
    legacy: { beijing: 1, shanghai: 1, guangzhou: 1, shenzhen: 2, chengdu: 2 },
  },
  au: {
    leagues: [{ name: 'Southern Cross League', level: 1, reputation: 64 }, { name: 'Southern Cross Championship', level: 2, reputation: 44 }],
    legacy: { sydney: 1, melbourne: 1, brisbane: 2, perth: 2, adelaide: 2 },
  },
};

// Stable, catalog-local hash so club attributes never depend on a save seed.
function stableFraction(key: string) {
  let hash = 0x811c9dc5;
  for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return (hash >>> 0) / 0x1_0000_0000;
}
const within = (range: readonly [number, number], key: string) =>
  Math.round(range[0] + (range[1] - range[0]) * stableFraction(key));

export type FootballLeague = {
  id: string; name: string; country: CountryId; level: FootballDivisionLevel; division: string; divisionId: string;
  reputation: number; difficulty: number; clubs: string[];
  teams: number;
  fixtures: number;
};

export type FootballClub = {
  // `country` stays a CountryId, matching Phase 1 organizations and salary receipt validation.
  id: string; sport: 'football'; name: string; country: CountryId; countryName: Country; city: City; cityId: CityId;
  league: string; divisionId: string; level: FootballDivisionLevel; reputation: number; strength: number;
  academy: number; salary: { min: number; max: number }; difficulty: number;
};

const leagues = new Map<string, FootballLeague>();
const clubs = new Map<string, FootballClub>();

function legacyClubName(cityId: CityId) {
  const { identity, countryId } = cityCatalog[cityId];
  return countryId === 'id' ? `PS ${identity}` : countryId === 'veyra' || countryId === 'gb' ? `${identity} Athletic` : `${identity} FC`;
}

function addClub(id: string, name: string, cityId: CityId, league: FootballLeague) {
  const profile = divisionProfile[league.level];
  const { name: city, countryId } = cityCatalog[cityId];
  const salaryMin = within(profile.salary, `${id}:salary`);
  const club: FootballClub = {
    id, sport: 'football', name, country: countryId, countryName: countries[countryId].name, city, cityId,
    league: league.id, divisionId: league.divisionId, level: league.level,
    reputation: Math.min(100, within(profile.reputation, `${id}:reputation`) + Math.round((league.reputation - 55) / 6)),
    strength: within(profile.strength, `${id}:strength`),
    academy: within(profile.academy, `${id}:academy`),
    salary: { min: salaryMin, max: Math.round(salaryMin * 1.45) },
    difficulty: within(profile.difficulty, `${id}:difficulty`),
  };
  clubs.set(id, club);
  league.clubs.push(id);
}

for (const countryId of Object.keys(footballCountries) as CountryId[]) {
  const config = footballCountries[countryId];
  const byLevel = new Map<FootballDivisionLevel, FootballLeague>();
  for (const item of config.leagues) {
    const id = `football:${countryId}:${item.level}`;
    const league: FootballLeague = {
      id, name: item.name, country: countryId, level: item.level,
      division: divisionNames[item.level], divisionId: `${id}:division`, reputation: item.reputation,
      difficulty: Math.round((divisionProfile[item.level].difficulty[0] + divisionProfile[item.level].difficulty[1]) / 2),
      // The catalog names playable clubs. Anonymous league entries complete the same home-and-away schedule.
      teams: item.level === 1 ? 16 : item.level === 2 ? 14 : 12,
      fixtures: item.level === 1 ? 30 : item.level === 2 ? 26 : 22,
      clubs: [],
    };
    leagues.set(league.id, league);
    byLevel.set(item.level, league);
  }
  for (const cityId of countries[countryId].cities as readonly CityId[]) {
    const level = config.legacy[cityId] ?? 2;
    const league = byLevel.get(level) ?? byLevel.get(1)!;
    // Phase 1 identifiers stay exactly `football:<cityId>` so old contracts resolve.
    addClub(`football:${cityId}`, legacyClubName(cityId), cityId, league);
    const regional = byLevel.get(3);
    if (regional && config.regionalPattern) {
      addClub(`football:${cityId}:regional`, config.regionalPattern(cityCatalog[cityId].identity), cityId, regional);
    } else if (league.level === 1) {
      const second = byLevel.get(2);
      if (second) addClub(`football:${cityId}:second`, `${cityCatalog[cityId].identity} Union`, cityId, second);
    }
  }
}

// Every city must resolve to its legacy club.
for (const id of cityIds) if (!clubs.has(`football:${id}`)) throw new Error(`Missing football club for ${id}`);

export const footballClub = (id: string) => clubs.get(id);
export const footballLeague = (id: string) => leagues.get(id);
export const countryFootballLeagues = (country: CountryId) =>
  [...leagues.values()].filter((league) => league.country === country).sort((a, b) => a.level - b.level);
export const cityFootballClubs = (city: City) => {
  const cityId = cityIdFor(city);
  return [...clubs.values()].filter((club) => club.cityId === cityId).sort((a, b) => a.level - b.level);
};
export const legacyFootballClub = (city: City) => clubs.get(`football:${cityIdFor(city)}`)!;

// Deterministic, catalog-level positional need for a club in a given year.
export function clubPositionNeed(clubId: string, year: number): FootballPositionGroup {
  return footballPositionGroups[Math.floor(stableFraction(`${clubId}:need:${year}`) * footballPositionGroups.length)]!;
}
