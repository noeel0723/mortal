import { countryOf } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { regionalSnapshot, worldForCity } from './internationalWorld.ts';
import { national } from './world.ts';
import type { Life } from './types.ts';
import type { DestinationMarket } from './travelTypes.ts';
import type { WorldState } from './worldTypes.ts';

export function destinationEconomy(seed: number, city: City, year: number): DestinationMarket {
  return marketIndices(regionalSnapshot(seed, countryOf(city), year), city);
}

function marketIndices(world: WorldState, city: City): DestinationMarket {
  const { priceIndex, medicalCost } = national(world);
  const local = world.cities[city];
  return { cost: local.cost, priceIndex, medicalIndex: medicalCost ?? 10000, qualityOfLife: local.qualityOfLife };
}

export const travelMarket = (life: Life, city: City) => marketIndices(worldForCity(life, city), city);
