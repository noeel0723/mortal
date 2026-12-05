import { countryIdFor, countryOf } from '../data/geography.ts';
import type { City, CountryId } from '../data/geography.ts';
import { advanceWorld, national, newWorld } from './world.ts';
import { migrationReceipt } from './migrationTypes.ts';
import type { WorldState } from './worldTypes.ts';
import type { Life } from './types.ts';

export function historicalCountry(life: Life, year: number, receiptIndex = Infinity): CountryId {
  const state = life.international;
  if (!state) return countryOf(life.character.city);
  let country = state.initialCountry;
  for (const move of state.moves) {
    if (move.year > year || move.year === year && receiptIndex !== Infinity &&
      life.transactions.findIndex(({ label }) => label === migrationReceipt(move.application)) >= receiptIndex) break;
    country = countryOf(move.destination);
  }
  return country;
}

export function knownWorld(life: Life, country: CountryId): WorldState | undefined {
  return countryIdFor(life.world.country) === country ? life.world : life.international?.archivedWorlds[country];
}

export function worldForCity(life: Life, city: City) {
  const country = countryOf(city);
  if (!life.world) return regionalSnapshot(life.seed, country, life.year);
  return knownWorld(life, country) ?? unvisitedMarket(life, country, national(life.world).year);
}

function yearlyWorld(world: WorldState, year: number) {
  for (let next = national(world).year + 1; next <= year; next++) world = advanceWorld(world, next);
  return world;
}

const snapshots = new WeakMap<WorldState, Map<string, WorldState>>();

export function regionalSnapshot(seed: number, country: CountryId, year: number) {
  for (const letter of country) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return newWorld(seed >>> 0, year, false, country);
}

export function unvisitedMarket(life: Life, country: CountryId, year: number) {
  let cached = snapshots.get(life.world);
  if (!cached) {
    cached = new Map();
    snapshots.set(life.world, cached);
  }
  const key = `${life.seed}:${country}:${year}`;
  const existing = cached.get(key);
  if (existing) return existing;
  const market = regionalSnapshot(life.seed, country, year);
  cached.set(key, market);
  return market;
}

export function destinationWorld(life: Life, country: CountryId) {
  const saved = knownWorld(life, country);
  return saved ? yearlyWorld(saved, life.year) : unvisitedMarket(life, country, life.year);
}

export function progressWorlds(life: Life) {
  life.world = yearlyWorld(life.world, life.year);
  const worlds = life.international?.archivedWorlds;
  if (!worlds) return;
  for (const country of Object.keys(worlds) as CountryId[]) worlds[country] = yearlyWorld(worlds[country]!, life.year);
}
