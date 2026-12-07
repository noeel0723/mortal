import { cityIdFor, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { domesticPetSpeciesIds, exoticPetSpeciesIds, isDomesticSpecies, isExoticSpecies, petBreeds } from '../data/petBreeds.ts';
import type { PetBreed, PetCoatVariant, PetSpecies } from '../data/petBreeds.ts';
import { worldForCity } from './internationalWorld.ts';
import { npcRandom } from './npcs.ts';
import { petListingId, petMarketSlots, petTraits } from './petTypes.ts';
import type { PetListing, PetSource, PetTrait } from './petTypes.ts';
import { localExpense } from './pricing.ts';
import type { Life } from './types.ts';

function weightedBreed(pool: PetBreed[], source: PetSource, roll: number) {
  const weight = source === 'shelter' ? 'shelterWeight' : 'marketWeight';
  const total = pool.reduce((sum, breed) => sum + breed[weight], 0);
  if (total <= 0) return pool[0]!;
  let remaining = roll * total;
  for (const breed of pool) {
    remaining -= breed[weight];
    if (remaining < 0) return breed;
  }
  return pool[pool.length - 1]!;
}

export function buildPetListing(
  life: Life, breed: PetBreed, source: PetSource, id: string, price: number,
  options?: { sex?: 'Female' | 'Male'; variant?: PetCoatVariant },
): PetListing {
  const random = npcRandom(life, id, life.year);
  const shelter = source === 'shelter';
  const sanctuary = source === 'sanctuary';
  const maxShelterAge = Math.max(1, Math.min(8, breed.lifespan[0] - 1));
  const age = sanctuary ? random.integer(1, 4) :
    shelter ? random.integer(0, maxShelterAge) :
      breed.lifespan[0] <= 3 ? 0 : random.next() < 0.75 ? 0 : 1;
  const variation = breed.variation + (shelter ? 5 : 0);
  const vary = (value: number) => Math.max(0, Math.min(100, value + random.integer(-variation, variation)));
  const { energy, friendliness, independence, intelligence, trainability, vulnerability } = breed.tendencies;
  const personality: PetTrait[] = [
    random.pick(petTraits),
    random.pick<PetTrait>([energy > 65 ? 'Playful' : 'Easygoing', friendliness > 70 ? 'Affectionate' : 'Reserved',
      independence > 65 ? 'Independent' : 'Curious']),
  ];
  const sex = options?.sex ?? (random.next() < 0.5 ? 'Female' : 'Male');
  return {
    id, breedId: breed.id, species: breed.species,
    ...(options?.variant ? { variant: options.variant } : {}),
    sex, birthYear: life.year - age,
    health: Math.min(100, random.integer(shelter ? 68 : 82, 100) + 5 - Math.round(vulnerability / 12)),
    happiness: random.integer(shelter ? 57 : 70, 99),
    energy: vary(energy), friendliness: vary(friendliness), independence: vary(independence),
    intelligence: vary(intelligence), trainability: vary(trainability), personality: [...new Set(personality)], price,
  };
}

export function petMarket(life: Life, source: PetSource, species?: PetSpecies) {
  const city = life.character.city;
  const cityId = cityIdFor(city);
  const world = worldForCity(life, city);
  // Rehoming and death release ownership slots, while their original listings remain taken.
  const claimed = new Set(life.pets?.records.map((pet) => pet.id));
  const sanctuary = source === 'sanctuary';
  const allowedSpecies = species
    ? ((sanctuary ? isExoticSpecies(species) : isDomesticSpecies(species)) ? [species] : [])
    : (sanctuary ? exoticPetSpeciesIds : domesticPetSpeciesIds);
  return allowedSpecies.flatMap((kind) => {
    const pool = petBreeds.filter((breed) => breed.species === kind);
    const slots = source === 'store' ? Math.min(petMarketSlots.store, pool.length) : petMarketSlots[source];
    const listings: PetListing[] = [];
    for (let slot = 0; slot < slots && pool.length > 0; slot += 1) {
      const id = petListingId(source, life.year, cityId, kind, slot);
      const breed = sanctuary ? pool[0]! : weightedBreed(pool, source, npcRandom(life, `breed:${id}`, life.year).next());
      if (source === 'store') pool.splice(pool.indexOf(breed), 1);
      if (claimed.has(id)) continue;
      const price = Math.max(1, localExpense(world, city, source === 'shelter' ? breed.adoptionFee : breed.purchasePrice));
      const options = sanctuary
        ? (kind === 'lion'
          ? { sex: (slot === 0 ? 'Male' : 'Female') as 'Male' | 'Female' }
          : kind === 'tiger'
            ? { variant: (slot === 1 ? 'white' : 'classic') as PetCoatVariant }
            : undefined)
        : undefined;
      listings.push(buildPetListing(life, breed, source, id, price, options));
    }
    return listings;
  });
}

export function petAnnualCare(life: Life, breed: PetBreed, city = life.character.city, world = worldForCity(life, city)) {
  return Math.max(1, localExpense(world, city, breed.annualCare));
}

const generalNames = ['Max', 'Luna', 'Milo', 'Coco', 'Bella', 'Leo', 'Mochi', 'Simba', 'Oliver', 'Nala'] as const;
const regionalNames: Partial<Record<CountryId, readonly [string, ...string[]]>> = {
  jp: ['Sora', 'Momo', 'Yuki', 'Mugi', 'Chibi', 'Maru'],
  id: ['Bubu', 'Oyen', 'Boni', 'Kiko', 'Belang', 'Milo'],
};

export function suggestedPetName(life: Life, listing: PetListing, city = life.character.city) {
  const names = regionalNames[countryOf(city)] ?? generalNames;
  return npcRandom(life, `pet-name:${listing.id}`, life.year).pick(names);
}
