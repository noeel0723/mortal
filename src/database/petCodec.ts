import { cityIdFor, countryOf, isCity } from '../data/geography.ts';
import { isExoticSpecies, petBreedFor } from '../data/petBreeds.ts';
import type { PetSpecies } from '../data/petBreeds.ts';
import { petConditionHistoryLimit, petConditionIds, petConditions } from '../data/petConditions.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { initialPetCare, petConditionSeverity, preventiveDuration } from '../engine/petCare.ts';
import { generatedPetId } from '../engine/petHousehold.ts';
import { initialPetOwnership, petCity, petOwner } from '../engine/petOwnership.ts';
import { veterinaryProviders } from '../engine/petVeterinary.ts';
import { canLearn, exoticAcquisitionAge, exoticOwnershipLimit, normalizePetName, petAcquisitionAge, petAttributes, petDeathCauses,
  petInteractionAllowed, petInteractionLimits, petListingId, petMarketSlots, petNeeds, petOrigins, petOwnershipLimit, petSources,
  petTraits, petTransferReasons, veterinaryResults, veterinaryServices } from '../engine/petTypes.ts';
import type { Pet, PetIdentity, PetInteraction } from '../engine/petTypes.ts';
import type { Contact, Life } from '../engine/types.ts';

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
  if (value.variant !== undefined && (value.species !== 'tiger' || (value.variant !== 'classic' && value.variant !== 'white'))) return false;
  const { year, city, price } = acquisition;
  if (!(petSources.some((source) => source === acquisition.source) || acquisition.source === 'existing') ||
    !isCity(city) || !integer(year, life.character.birthYear, life.year) ||
    !integer(price, acquisition.source === 'existing' ? 0 : 1, acquisition.source === 'existing' ? 0 : Number.MAX_SAFE_INTEGER) ||
    !integer(value.birthYear, year - 25, year)) return false;
  const { personality } = value;
  return Array.isArray(personality) && personality.length >= 1 && personality.length <= 2 &&
    personality.every((trait) => petTraits.some((option) => option === trait)) &&
    new Set(personality).size === personality.length;
}

function validCare(value: PetIdentity & Record<string, unknown>, life: Life) {
  const { status, ending, care } = value;
  let finalYear = life.year;
  if (status === 'owned') {
    if (ending !== undefined) return false;
  } else {
    if (!record(ending) || !integer(ending.year, value.acquisition.year, life.year) ||
      ending.age !== ending.year - value.birthYear) return false;
    if (status === 'deceased' ? !petDeathCauses.some((cause) => cause === ending.cause) :
      status !== 'rehomed' || (ending.reason !== 'New home' && ending.reason !== 'No eligible caregiver' &&
        !(ending.reason === 'Care ended' && isExoticSpecies(value.species)))) return false;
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
      petInteractionAllowed(value.species, key as PetInteraction)) ||
    !record(training) || !Object.entries(training).every(([key, progress]) => canLearn(value.species, key) && integer(progress, 1, 100)) ||
    !Array.isArray(conditions) || conditions.length > petConditionHistoryLimit) return false;
  let lastResolved = startedYear;
  for (const [index, condition] of conditions.entries()) {
    if (!record(condition) || !petConditionIds.some((id) => id === condition.id &&
      (petConditions[id].species as readonly PetSpecies[]).includes(value.species)) ||
      !integer(condition.severity, 1, 3) ||
      !integer(condition.onsetYear, lastResolved + 1, finalYear)) return false;
    if (condition.status === 'active') {
      if (index !== conditions.length - 1 || condition.resolvedYear !== undefined || !integer(condition.recovery, 0, 99)) return false;
    } else {
      if (condition.status !== 'recovered' || condition.recovery !== 100 ||
        !integer(condition.resolvedYear, condition.onsetYear, finalYear)) return false;
      lastResolved = condition.resolvedYear;
    }
  }
  return true;
}

function marketId(value: PetIdentity) {
  const { source, year, city } = value.acquisition;
  return source !== 'existing' && Array.from({ length: petMarketSlots[source] }, (_, slot) =>
    petListingId(source, year, cityIdFor(city), value.species, slot)).includes(value.id);
}

function validOwnership(value: PetIdentity & Record<string, unknown>, life: Life, people: Map<string, Contact>): value is Pet & Record<string, unknown> {
  const { ownership, acquisition } = value;
  if (!record(ownership) || !petOrigins.some((origin) => origin === ownership.origin) || typeof ownership.firstOwner !== 'string' ||
    typeof ownership.known !== 'boolean' || !Array.isArray(ownership.transfers) || !Array.isArray(ownership.moves) ||
    !Array.isArray(ownership.npcCare) || !Array.isArray(ownership.medical)) return false;
  const finalYear = record(value.ending) && typeof value.ending.year === 'number' ? value.ending.year : life.year;
  if (ownership.knownSince !== undefined && (!ownership.known || !integer(ownership.knownSince, acquisition.year, finalYear))) return false;
  const adult = (id: string, year: number, exotic = false) => id === 'self' ?
    year - life.character.birthYear >= (exotic ? exoticAcquisitionAge : petAcquisitionAge) :
    people.has(id) && year - (life.social.profiles[id]?.born ?? life.year - people.get(id)!.age) >= 18;
  const exoticOrigin = ownership.origin === 'exotic-sanctuary';
  const playerOrigin = ownership.origin === 'player-market' || exoticOrigin;
  if (isExoticSpecies(value.species) !== exoticOrigin) return false;
  if ((ownership.firstOwner === 'self') !== playerOrigin || !adult(ownership.firstOwner, acquisition.year, exoticOrigin)) return false;
  if (exoticOrigin && (acquisition.source !== 'sanctuary' || ownership.transfers.length > 0 || ownership.moves.length > 0 ||
    ownership.medical.length > 0 || ownership.legacyResidenceYear !== undefined)) return false;
  if (!exoticOrigin && acquisition.source === 'sanctuary') return false;
  if (playerOrigin || ownership.origin === 'parent-market') {
    if (!marketId(value) || !ownership.known) return false;
  } else if (![0, 1].some((slot) => generatedPetId(String(ownership.firstOwner), acquisition.year, slot) === value.id)) {
    return false;
  }
  if (ownership.origin === 'childhood') {
    if (acquisition.source !== 'existing' || acquisition.year !== life.character.birthYear || !ownership.known ||
      !(life.social.parents.self ?? []).includes(ownership.firstOwner)) return false;
  } else if (acquisition.source === 'existing' || ownership.origin === 'parent-market' &&
    (acquisition.year - life.character.birthYear < 6 || acquisition.year - life.character.birthYear >= 18 ||
      !(life.social.parents.self ?? []).includes(ownership.firstOwner)) ||
    ownership.origin === 'npc' && (acquisition.source !== 'shelter' ||
      generatedPetId(ownership.firstOwner, acquisition.year, 0) !== value.id)) return false;
  if (!playerOrigin && acquisition.price > 0 ? !integer(ownership.purchaseFunds, acquisition.price, Number.MAX_SAFE_INTEGER) :
    ownership.purchaseFunds !== undefined) return false;
  if (ownership.legacyResidenceYear !== undefined &&
    (!playerOrigin || !integer(ownership.legacyResidenceYear, acquisition.year, finalYear))) return false;
  let owner = ownership.firstOwner;
  let year = acquisition.year;
  const agreements = new Set<number>();
  for (const change of ownership.transfers) {
    if (!record(change) || !integer(change.year, year, finalYear) || typeof change.to !== 'string' || change.to === owner ||
      !adult(change.to, change.year) || !petTransferReasons.some((reason) => reason === change.reason)) return false;
    if (change.reason === 'player-died' ? owner !== 'self' || !life.character.causeOfDeath || change.year !== life.year :
      change.reason === 'family-transfer' ? (owner === 'self') === (change.to === 'self') :
        owner === 'self' || people.get(owner)?.alive !== false) return false;
    if (change.reason === 'family-transfer') {
      if (agreements.has(change.year)) return false;
      agreements.add(change.year);
    }
    if (change.to === 'self' && typeof ownership.knownSince === 'number' && ownership.knownSince > change.year) return false;
    owner = change.to;
    year = change.year;
  }
  if (owner === 'self' && !ownership.known || value.status === 'owned' && owner !== 'self' && people.get(owner)?.alive !== true) return false;
  year = acquisition.year;
  let city = acquisition.city;
  const referenced = new Set<string>();
  for (const move of ownership.moves) {
    if (!record(move) || !integer(move.year, year, finalYear) || !isCity(move.city) || city === move.city) return false;
    if (move.migration !== undefined) {
      if (typeof move.migration !== 'string' || referenced.has(move.migration)) return false;
      const migration = life.international?.moves.find((entry) => entry.application === move.migration);
      if (!migration || migration.year !== move.year || migration.origin !== city || migration.destination !== move.city ||
        !migration.petCosts?.items.some(({ id }) => id === value.id)) return false;
      referenced.add(move.migration);
    } else if (countryOf(move.city) !== countryOf(city) && playerOrigin && ownership.transfers.length === 0 &&
      move.year !== ownership.legacyResidenceYear) {
      return false;
    }
    city = move.city;
    year = move.year;
  }
  return value.status !== 'owned' || city === (owner === 'self' ? life.character.city : people.get(owner)?.city);
}

function validMedical(pet: Pet, life: Life) {
  const terminal = pet.ending?.year ?? life.year;
  const visits: unknown[] = pet.ownership.medical;
  const seen = new Map<string, number>();
  let lastYear = pet.acquisition.year;
  let lastPreventive = -Infinity;
  for (const [index, item] of visits.entries()) {
    if (!record(item) || item.id !== `vet-visit-${index + 1}` || !integer(item.year, lastYear, terminal) ||
      !isCity(item.city) || !veterinaryProviders(life, item.city).some(({ id }) => id === item.provider) ||
      !integer(item.price, 1, Number.MAX_SAFE_INTEGER) || !veterinaryResults.some((result) => result === item.result) ||
      !integer(item.healthChange, -5, 12) || !integer(item.recoveryChange, 0, 100)) return false;
    const service = veterinaryServices.find((candidate) => candidate === item.service);
    if (!service) return false;
    const visitYear = item.year;
    const owners = [petOwner(pet, visitYear - 1), ...pet.ownership.transfers.filter(({ year }) => year === visitYear).map(({ to }) => to)];
    const cities = [petCity(pet, visitYear - 1), ...pet.ownership.moves.filter(({ year }) => year === visitYear).map(({ city }) => city)];
    if (typeof item.payer !== 'string' || !owners.includes(item.payer) || !cities.includes(item.city)) return false;
    if (item.initiatedBy !== undefined && (item.initiatedBy !== 'npc' || item.payer === 'self' || service !== 'treatment' ||
      visitYear <= lastYear)) return false;
    const condition = item.condition;
    if (condition !== undefined && (!record(condition) || !petConditionIds.some((id) => id === condition.id) ||
      !integer(condition.onsetYear, pet.care.startedYear + 1, visitYear))) return false;
    const treats = service === 'treatment' || service === 'procedure';
    if (treats && !condition || service === 'preventive' && (condition !== undefined || visitYear - lastPreventive < preventiveDuration || item.result !== 'Vaccinated') ||
      !treats && (item.healthChange !== 0 || item.recoveryChange !== 0) ||
      service === 'checkup' && item.result !== 'Healthy' && item.result !== 'Care recommended') return false;
    if (service === 'preventive') lastPreventive = visitYear;
    if (treats && !['Recovered', 'Improving', 'Limited progress', 'Complication'].includes(String(item.result))) return false;
    // Phase 3 also recorded zero change when a procedure was attempted at zero health.
    if (item.result === 'Complication' && (service !== 'procedure' || item.recoveryChange !== 0 || item.healthChange > 0)) return false;
    const c = record(condition) ? condition : undefined;
    if (c && pet.care.conditions.some((entry) => entry.onsetYear === c.onsetYear &&
      (entry.id !== c.id || entry.status === 'recovered' && visitYear > entry.resolvedYear))) return false;
    const key = service === 'procedure' ? `${service}:${c?.onsetYear}` : service === 'treatment' ?
      `${service}:${visitYear}:${c?.onsetYear}` : `${service}:${visitYear}`;
    const count = (seen.get(key) ?? 0) + 1;
    if (count > (service === 'treatment' ? 2 : 1)) return false;
    seen.set(key, count);
    lastYear = visitYear;
  }
  return pet.care.conditions.every((condition) => condition.status !== 'recovered' || condition.resolvedYear !== condition.onsetYear ||
    pet.ownership.medical.some((item) => item.result === 'Recovered' && item.year === condition.onsetYear &&
      item.condition?.id === condition.id && item.condition.onsetYear === condition.onsetYear));
}

export function validatePets(life: Life, contacts: readonly Contact[]) {
  const state: unknown = life.pets;
  const raw: unknown = state === undefined ? [] : record(state) ? state.records : null;
  if (!Array.isArray(raw)) return false;
  const records = new Map<string, Pet>();
  const people = new Map(contacts.map((person) => [person.id, person]));
  const legacy = new Set<string>();
  let active = 0;
  let activeExotic = 0;
  let childhood = 0;
  for (const value of raw as unknown[]) {
    if (!validIdentity(value, life) || records.has(value.id)) return false;
    let normalized = value;
    if (value.care === undefined) {
      if (value.status !== 'owned' || value.ending !== undefined) return false;
      legacy.add(value.id);
      normalized = { ...value, care: initialPetCare(life, value) };
    }
    if (value.ownership === undefined) {
      if (!marketId(value) || value.acquisition.year - life.character.birthYear < petAcquisitionAge) return false;
      const ownership = initialPetOwnership('player-market', 'self', true, value.acquisition.year);
      const ending = record(value.ending) ? value.ending.year : undefined;
      const current = value.status === 'owned' ? life.character.city : value.acquisition.city;
      ownership.legacyResidenceYear = typeof ending === 'number' ? ending : life.year;
      if (current !== value.acquisition.city) ownership.moves.push({ year: life.year, city: current });
      normalized = { ...normalized, ownership };
    }
    if (!validCare(normalized, life) || !validOwnership(normalized, life, people) || !validMedical(normalized, life)) return false;
    if (normalized.status === 'owned' && petOwner(normalized) === 'self') {
      if (++active > petOwnershipLimit) return false;
      if (isExoticSpecies(normalized.species) && ++activeExotic > exoticOwnershipLimit) return false;
    }
    if (normalized.ownership.origin === 'childhood' && ++childhood > 2) return false;
    let health = normalized.health;
    if (normalized.status === 'owned' && health === 0) {
      // A Phase 3 complication could leave an active pet at zero. Keep the visit and receipt intact.
      const visits = normalized.ownership.medical;
      const index = visits.findLastIndex((visit) => visit.year === life.year && visit.service === 'procedure' &&
        visit.result === 'Complication' && visit.healthChange < 0);
      if (index < 0 || visits.slice(index + 1).some(({ healthChange }) => healthChange > 0)) return false;
      health = 1;
    }
    const ownership = normalized.ownership.known && normalized.ownership.knownSince === undefined && normalized.ownership.origin !== 'npc' ?
      { ...normalized.ownership, knownSince: normalized.acquisition.year } : normalized.ownership;
    const conditions = normalized.care.conditions.map((condition) => condition.status === 'active' ?
      { ...condition, severity: petConditionSeverity(condition) } : condition);
    records.set(normalized.id, { ...normalized, health, ownership, care: { ...normalized.care, conditions } });
  }
  const acquisitions = new Set<string>();
  const careYears = new Map<string, Set<number>>();
  const veterinaryReceipts = new Map<string, Set<string>>();
  for (const pet of records.values()) {
    const years = new Set<number>();
    for (const raw of pet.ownership.npcCare as unknown[]) {
      if (!record(raw) || !integer(raw.year, pet.care.startedYear, pet.care.lastYear) || years.has(raw.year) ||
        raw.owner === 'self' || raw.owner !== petOwner(pet, raw.year) || !isCity(raw.city) || raw.city !== petCity(pet, raw.year) ||
        !integer(raw.due, 1, Number.MAX_SAFE_INTEGER) || !integer(raw.paid, 0, raw.due)) return false;
      years.add(raw.year);
    }
    careYears.set(pet.id, years);
  }
  for (const [index, entry] of life.transactions.entries()) {
    if (entry.category !== 'pets' && entry.detail?.kind !== 'pet') continue;
    if (entry.category !== 'pets' || entry.detail?.kind !== 'pet' || entry.incomeSources !== undefined) return false;
    const detail = entry.detail;
    const pet = records.get(detail.ref);
    if (!pet) return false;
    const country = historicalCountry(life, entry.year, index);
    const playerPurchased = pet.ownership.origin === 'player-market' || pet.ownership.origin === 'exotic-sanctuary';
    if ((detail.purpose === 'annual-care' || detail.purpose === 'veterinary') &&
      playerPurchased && !acquisitions.has(pet.id)) return false;
    if (detail.purpose === 'annual-care') {
      const years = careYears.get(pet.id) ?? new Set<number>();
      if (petOwner(pet, detail.careYear) !== 'self' || !integer(detail.careYear, pet.care.startedYear, pet.care.lastYear) ||
        entry.year !== detail.careYear + 1 || years.has(detail.careYear) || !integer(detail.due, 1, Number.MAX_SAFE_INTEGER) ||
        !integer(-entry.amount, 0, detail.due) || !isCity(detail.city) || countryOf(detail.city) !== country ||
        (pet.ownership.legacyResidenceYear ?? -Infinity) <= detail.careYear && detail.city !== petCity(pet, detail.careYear)) return false;
      years.add(detail.careYear);
      careYears.set(pet.id, years);
    } else if (detail.purpose === 'veterinary') {
      const visit = pet.ownership.medical.find(({ id }) => id === detail.visit);
      const receipts = veterinaryReceipts.get(pet.id) ?? new Set<string>();
      if (!visit || visit.payer !== 'self' || visit.service !== detail.service || visit.price !== -entry.amount ||
        visit.year !== entry.year || countryOf(visit.city) !== country || receipts.has(visit.id)) return false;
      receipts.add(visit.id);
      veterinaryReceipts.set(pet.id, receipts);
    } else {
      if ((detail.purpose !== undefined && (detail.purpose !== 'acquisition' || legacy.has(pet.id))) ||
        !playerPurchased || acquisitions.has(pet.id) || entry.year !== pet.acquisition.year || entry.amount !== -pet.acquisition.price ||
        countryOf(pet.acquisition.city) !== country) return false;
      acquisitions.add(pet.id);
    }
  }
  for (const pet of records.values()) {
    const playerPurchased = pet.ownership.origin === 'player-market' || pet.ownership.origin === 'exotic-sanctuary';
    if (acquisitions.has(pet.id) !== playerPurchased ||
      careYears.get(pet.id)?.size !== pet.care.lastYear - pet.care.startedYear + 1 ||
      pet.ownership.medical.some((visit) => visit.payer === 'self' && !veterinaryReceipts.get(pet.id)?.has(visit.id))) return false;
  }
  for (const migration of life.international?.moves ?? []) {
    for (const item of migration.petCosts?.items ?? []) {
      const pet = records.get(item.id);
      if (!pet || pet.acquisition.year > migration.year || (pet.ending?.year ?? Infinity) < migration.year ||
        !pet.ownership.moves.some((move) => move.migration === migration.application) ||
        ![petOwner(pet, migration.year - 1), ...pet.ownership.transfers.filter(({ year }) => year === migration.year).map(({ to }) => to)].includes(item.owner)) return false;
    }
  }
  life.pets = { records: [...records.values()] };
  return true;
}
