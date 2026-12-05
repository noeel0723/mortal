import { countryIdFor, countryOf } from '../data/geography.ts';
import type { City, CountryId } from '../data/geography.ts';
import { advanceWorld, national, newWorld } from './world.ts';
import type { WorldState } from './worldTypes.ts';
import type { Life } from './types.ts';

export function knownWorld(life: Life, country: CountryId): WorldState | undefined {
  return countryIdFor(life.world.country) === country ? life.world : life.international?.archivedWorlds[country];
}

export function worldForCity(life: Life, city: City) {
  return knownWorld(life, countryOf(city)) ?? life.world;
}

function yearlyWorld(world: WorldState, year: number) {
  for (let next = national(world).year + 1; next <= year; next++) world = advanceWorld(world, next);
  return world;
}

export function destinationWorld(life: Life, country: CountryId) {
  const saved = knownWorld(life, country);
  if (saved) return yearlyWorld(saved, life.year);
  let seed = life.seed;
  for (const letter of country) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return newWorld(seed >>> 0, life.year, false, country);
}

export function progressWorlds(life: Life) {
  life.world = yearlyWorld(life.world, life.year);
  const worlds = life.international?.archivedWorlds;
  if (!worlds) return;
  for (const country of Object.keys(worlds) as CountryId[]) worlds[country] = yearlyWorld(worlds[country]!, life.year);
}
