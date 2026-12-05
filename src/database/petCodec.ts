import { cityIdFor, countryOf, isCity } from '../data/geography.ts';
import { petBreedFor } from '../data/petBreeds.ts';
import { petConditionHistoryLimit, petConditionIds, petConditions } from '../data/petConditions.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { initialPetCare } from '../engine/petCare.ts';
import { canLearn, normalizePetName, petAcquisitionAge, petAttributes, petDeathCauses, petInteractionLimits,
  petListingId, petMarketSlots, petNeeds, petOwnershipLimit, petSources, petTraits } from '../engine/petTypes.ts';
import type { Pet, PetIdentity, PetInteraction } from '../engine/petTypes.ts';
import type { Life } from '../engine/types.ts';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function validIdentity(value: unknown, life: Life): value is PetIdentity & Record<string, unknown> {
  if (!record(value) || typeof value.id !== 'string' || typeof value.name !== 'string' ||
    normalizePetName(value.name) !== value.name || (value.sex !== 'Female' && value.sex !== 'Male') ||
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

function validCare(value: PetIdentity & Record<string, unknown>, life: Life): value is Pet & Record<string, unknown> {
  const { status, ending, care } = value;
  let finalYear = life.year;
  if (status === 'owned') {
    if (ending !== undefined) return false;
  } else {
    if (!record(ending) || !integer(ending.year, value.acquisition.year, life.year) ||
      ending.age !== ending.year - value.birthYear) return false;
    if (status === 'deceased' ? !petDeathCauses.some((cause) => cause === ending.cause) :
      status !== 'rehomed' || ending.reason !== 'New home') return false;
    finalYear = ending.year;
  }
  const breed = petBreedFor(value.breedId)!;
  if (!record(care) || !integer(care.lifespan, ...breed.lifespan) ||
    !integer(care.startedYear, value.acquisition.year, finalYear - Number(status === 'deceased')) ||
    care.lastYear !== finalYear - 1 || !integer(care.shortfallYears, 0, finalYear - care.startedYear)) return false;
  const { needs, sessions, training, conditions, startedYear } = care;
  if (!record(needs) || !Object.keys(petNeeds).every((key) => integer(needs[key], 0, 100)) ||
    !record(sessions) || !Object.entries(sessions).every(([key, count]) =>
      Object.hasOwn(petInteractionLimits, key) && integer(count, 1, petInteractionLimits[key as PetInteraction]) &&
      (key !== 'walk' || value.species === 'dog') && (key !== 'enrichment' || value.species === 'cat')) ||
    !record(training) || !Object.entries(training).every(([key, progress]) => canLearn(value.species, key) && integer(progress, 1, 100)) ||
    !Array.isArray(conditions) || conditions.length > petConditionHistoryLimit) return false;
  let lastResolved = startedYear;
  for (const [index, condition] of conditions.entries()) {
    if (!record(condition) || !petConditionIds.some((id) => id === condition.id && petConditions[id].species.includes(value.species)) ||
      !integer(condition.severity, 1, 3) ||
      !integer(condition.onsetYear, lastResolved + 1, finalYear)) return false;
    if (condition.status === 'active') {
      if (index !== conditions.length - 1 || condition.resolvedYear !== undefined || !integer(condition.recovery, 0, 99)) return false;
    } else {
      if (condition.status !== 'recovered' || condition.recovery !== 100 ||
        !integer(condition.resolvedYear, condition.onsetYear + 1, finalYear)) return false;
      lastResolved = condition.resolvedYear;
    }
  }
  return true;
}

export function validatePets(life: Life) {
  const state: unknown = life.pets;
  const raw: unknown = state === undefined ? [] : record(state) ? state.records : null;
  if (!Array.isArray(raw)) return false;
  const records = new Map<string, Pet>();
  const legacy = new Set<string>();
  let active = 0;
  for (const value of raw as unknown[]) {
    if (!validIdentity(value, life) || records.has(value.id)) return false;
    let normalized = value;
    if (value.care === undefined) {
      if (value.status !== 'owned' || value.ending !== undefined) return false;
      legacy.add(value.id);
      normalized = { ...value, care: initialPetCare(life, value) };
    }
    if (!validCare(normalized, life)) return false;
    if (normalized.status === 'owned' && ++active > petOwnershipLimit) return false;
    records.set(normalized.id, normalized);
  }
  const acquisitions = new Set<string>();
  const careYears = new Map<string, Set<number>>();
  for (const [index, entry] of life.transactions.entries()) {
    if (entry.category !== 'pets' && entry.detail?.kind !== 'pet') continue;
    if (entry.category !== 'pets' || entry.detail?.kind !== 'pet' || entry.incomeSources !== undefined) return false;
    const detail = entry.detail;
    const pet = records.get(detail.ref);
    if (!pet) return false;
    const country = historicalCountry(life, entry.year, index);
    if (detail.purpose === 'annual-care') {
      const years = careYears.get(pet.id) ?? new Set<number>();
      if (!acquisitions.has(pet.id) || !integer(detail.careYear, pet.care.startedYear, pet.care.lastYear) ||
        entry.year !== detail.careYear + 1 || years.has(detail.careYear) || !integer(detail.due, 1, Number.MAX_SAFE_INTEGER) ||
        !integer(-entry.amount, 0, detail.due) || !isCity(detail.city) || countryOf(detail.city) !== country) return false;
      years.add(detail.careYear);
      careYears.set(pet.id, years);
    } else {
      if ((detail.purpose !== undefined && (detail.purpose !== 'acquisition' || legacy.has(pet.id))) ||
        acquisitions.has(pet.id) || entry.year !== pet.acquisition.year || entry.amount !== -pet.acquisition.price ||
        countryOf(pet.acquisition.city) !== country) return false;
      acquisitions.add(pet.id);
    }
  }
  if (acquisitions.size !== records.size || [...records.values()].some(({ id, care }) =>
    (careYears.get(id)?.size ?? 0) !== care.lastYear - care.startedYear + 1)) return false;
  life.pets = { records: [...records.values()] };
  return true;
}
