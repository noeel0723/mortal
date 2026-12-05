import { cityIdFor, countryOf, isCity } from '../data/geography.ts';
import { petBreedFor } from '../data/petBreeds.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { normalizePetName, petAcquisitionAge, petAttributes, petListingId, petMarketSlots, petOwnershipLimit, petSources, petTraits } from '../engine/petTypes.ts';
import type { Pet } from '../engine/petTypes.ts';
import type { Life } from '../engine/types.ts';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function validPet(value: unknown, life: Life): value is Pet {
  if (!record(value) || typeof value.id !== 'string' || typeof value.name !== 'string' ||
    normalizePetName(value.name) !== value.name || value.status !== 'owned' || (value.sex !== 'Female' && value.sex !== 'Male') ||
    !integer(value.relationship, 0, 100) || !petAttributes.every((key) => integer(value[key], 0, 100))) return false;
  const breed = petBreedFor(value.breedId);
  const acquisition = value.acquisition;
  if (!breed || breed.species !== value.species || !record(acquisition)) return false;
  const source = petSources.find((item) => item === acquisition.source);
  const { year, city, price } = acquisition;
  if (!source || !isCity(city) || !integer(year, life.character.birthYear + petAcquisitionAge, life.year) ||
    !integer(price, 1, Number.MAX_SAFE_INTEGER) || !integer(value.birthYear, year - 25, year)) return false;
  if (!Array.from({ length: petMarketSlots[source] }, (_, slot) => petListingId(source, year, cityIdFor(city), breed.species, slot))
    .includes(value.id)) return false;
  const { personality } = value;
  return Array.isArray(personality) && personality.length >= 1 && personality.length <= 2 &&
    personality.every((trait) => petTraits.some((option) => option === trait)) &&
    new Set(personality).size === personality.length;
}

export function validatePets(life: Life) {
  const state: unknown = life.pets;
  const records: unknown = state === undefined ? [] : record(state) ? state.records : null;
  if (!Array.isArray(records) || records.length > petOwnershipLimit) return false;
  const unpaid = new Map<string, Pet>();
  for (const pet of records) {
    if (!validPet(pet, life) || unpaid.has(pet.id)) return false;
    unpaid.set(pet.id, pet);
  }
  for (const [index, entry] of life.transactions.entries()) {
    if (entry.category !== 'pets' && entry.detail?.kind !== 'pet') continue;
    if (entry.category !== 'pets' || entry.detail?.kind !== 'pet' || entry.incomeSources !== undefined) return false;
    const pet = unpaid.get(entry.detail.ref);
    if (!pet || entry.year !== pet.acquisition.year || entry.amount !== -pet.acquisition.price ||
      countryOf(pet.acquisition.city) !== historicalCountry(life, entry.year, index)) return false;
    unpaid.delete(pet.id);
  }
  return unpaid.size === 0;
}
