import { cityEconomies, nationalEconomies } from '../data/cityEconomies.ts';
import { cityIdFor, countryOf } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { seededRandom } from './random.ts';
import { knownWorld } from './internationalWorld.ts';
import { national } from './world.ts';
import type { Life } from './types.ts';
import type { DestinationMarket } from './travelTypes.ts';

export function destinationEconomy(seed: number, city: City, year: number): DestinationMarket {
  let key = seed ^ Math.imul(year, 0x85ebca6b);
  for (const letter of cityIdFor(city)) key = Math.imul(key ^ letter.charCodeAt(0), 16777619);
  const rng = seededRandom(key >>> 0);
  const local = cityEconomies[city];
  const country = nationalEconomies[countryOf(city)];
  return {
    cost: Math.max(7500, Math.min(16500, local.cost + country.cost - 10000 + rng.integer(-240, 240))),
    priceIndex: 10000 + rng.integer(-550, 1250),
    medicalIndex: 10000 + rng.integer(-480, 850),
    qualityOfLife: Math.max(0, Math.min(100, local.qualityOfLife + rng.integer(-4, 4))),
  };
}

export function travelMarket(life: Life, city: City): DestinationMarket {
  const world = knownWorld(life, countryOf(city));
  if (!world) return destinationEconomy(life.seed, city, life.year);
  const { priceIndex, medicalCost } = national(world);
  const local = world.cities[city];
  return { cost: local.cost, priceIndex, medicalIndex: medicalCost ?? 10000, qualityOfLife: local.qualityOfLife };
}
