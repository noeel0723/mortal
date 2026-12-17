import { isDomesticSpecies, isExoticSpecies, petBreedFor } from '../data/petBreeds.ts';
import { assetById } from '../data/shops.ts';
import type { City } from '../data/geography.ts';
import { householdMembers, spouseJoinsHouseholdMove } from './household.ts';
import { hasMetPlayer } from './introductions.ts';
import { record } from './journal.ts';
import { activeNpcCustody, legalCaregivers } from './legalStatus.ts';
import { isFamily, npcProfile } from './npcs.ts';
import { findContact } from './school.ts';
import { petOwnershipLimit } from './petTypes.ts';
import type { Pet, PetListing, PetOwnership } from './petTypes.ts';
import type { Contact, Life } from './types.ts';

export const petRecords = (life: Life) => life.pets?.records ?? [];
export const petOwner = (pet: Pet, year = Infinity) =>
  pet.ownership.transfers.findLast((move) => move.year <= year)?.to ?? pet.ownership.firstOwner;
export const petCity = (pet: Pet, year = Infinity) =>
  pet.ownership.moves.findLast((move) => move.year <= year)?.city ?? pet.acquisition.city;
export const ownedPets = (life: Life) => petRecords(life).filter((pet) => pet.status === 'owned' && petOwner(pet) === 'self');
export const ownedExoticPets = (life: Life) => ownedPets(life).filter((pet) => isExoticSpecies(pet.species));
export const ownedDomesticPets = (life: Life) => ownedPets(life).filter((pet) => isDomesticSpecies(pet.species));
export const petHistory = (life: Life) => petRecords(life).filter((pet) => pet.ownership.known &&
  (pet.status !== 'owned' || petOwner(pet) !== 'self' &&
    (pet.ownership.firstOwner === 'self' || pet.ownership.transfers.some(({ to }) => to === 'self'))));
export const petForId = (life: Life, id: string | undefined) => petRecords(life).find((pet) => pet.id === id);

export function initialPetOwnership(origin: PetOwnership['origin'], owner: string, known: boolean, year?: number): PetOwnership {
  return { origin, firstOwner: owner, known, ...(known && year !== undefined ? { knownSince: year } : {}),
    transfers: [], moves: [], npcCare: [], medical: [] };
}

export function introducePet(life: Life, pet: Pet, relationship: number): Pet {
  return { ...pet, relationship: Math.max(pet.relationship, relationship), ownership: { ...pet.ownership, known: true,
    ...(pet.ownership.known ? {} : { knownSince: life.year }) } };
}

export function petOwnershipPeriods(pet: Pet) {
  let owner = pet.ownership.firstOwner;
  let from = pet.acquisition.year;
  const periods = pet.ownership.transfers.map(({ year, to }) => {
    const period: { owner: string; from: number; until?: number } = { owner, from, until: year };
    owner = to;
    from = year;
    return period;
  });
  periods.push({ owner, from, ...(pet.ending ? { until: pet.ending.year } : {}) });
  return periods;
}

export function replacePet(life: Life, pet: Pet) {
  life.pets = { records: petRecords(life).map((item) => item.id === pet.id ? pet : item) };
}

export const petOwnerName = (life: Life, pet: Pet) => petOwner(pet) === 'self' ? 'You' : findContact(life, petOwner(pet))?.name ?? 'Previous caregiver';

export function petCaregivers(life: Life) {
  if (life.property.residence !== 'family') return [];
  const parents = legalCaregivers(life);
  const located = parents.flatMap((id) => {
    const person = findContact(life, id);
    return person?.alive && !activeNpcCustody(life, id) && person.age >= 18 && person.city === life.character.city ? [person] : [];
  });
  const pair = life.social.unions?.findLast(({ people }) => people.every((id) => parents.includes(id)));
  const separate = pair && (pair.ended || pair.separation && pair.separation.resumed === undefined);
  // The family residence has no player custody split. Keep the first available legal caregiver there
  // when an established parental union records that the two homes are separate.
  return separate ? located.slice(0, 1) : located;
}

export function householdOwnerIds(life: Life) {
  return new Set(['self', ...petCaregivers(life).map(({ id }) => id), ...householdMembers(life).map(({ person }) => person.id)]);
}

export function householdPets(life: Life) {
  const members = householdOwnerIds(life);
  return petRecords(life).filter((pet) => pet.status === 'owned' && members.has(petOwner(pet)) && petCity(pet) === life.character.city);
}

export const familyPets = (life: Life) => householdPets(life).filter((pet) => petOwner(pet) !== 'self' && pet.ownership.known);
export const knownNpcPets = (life: Life, owner: string) =>
  petRecords(life).filter((pet) => pet.status === 'owned' && petOwner(pet) === owner && pet.ownership.known);

export function petCanMeet(life: Life, pet: Pet) {
  if (pet.status !== 'owned' || pet.ownership.known || life.character.age < 3 || life.character.causeOfDeath ||
    life.pending || life.travel?.active || petCity(pet) !== life.character.city) return false;
  const owner = findContact(life, petOwner(pet));
  return !!owner?.alive && !activeNpcCustody(life, owner.id) && hasMetPlayer(life, owner.id) &&
    (isFamily(life, owner.id) || owner.bond.affection >= 54 || life.social.romances.some((item) => item.person === owner.id && item.ended === null));
}

export const petMovePolicies = {
  family: { capacity: 4, large: 2 },
  rent: { capacity: 3, large: 1 },
  compact: { capacity: 3, large: 1 },
  spacious: { capacity: 6, large: 3 },
  npc: { capacity: 2, large: 1 },
} as const;

function housingLimits(life: Life, residence: string, npc = false) {
  if (npc) return petMovePolicies.npc;
  if (residence === 'family' || residence === 'rent') return petMovePolicies[residence];
  const asset = life.property.owned.find((item) => item.ownershipId === residence);
  const listing = asset && assetById.get(asset.id);
  if (listing?.housingSize) return petMovePolicies[listing.housingSize];
  const design = listing?.design;
  return design !== undefined && design >= 3 && design !== 4 ? petMovePolicies.spacious : petMovePolicies.compact;
}

export function petSpaceIssue(life: Life, animals: readonly Pick<PetListing, 'breedId'>[], residence = life.property.residence, npc = false) {
  const domestic = animals.filter(({ breedId }) => {
    const breed = petBreedFor(breedId);
    return !!breed && isDomesticSpecies(breed.species);
  });
  const limits = housingLimits(life, residence, npc);
  if (domestic.length > limits.capacity) return `This home has space for up to ${limits.capacity} pets.`;
  if (domestic.filter(({ breedId }) => petBreedFor(breedId)?.size === 'Large').length > limits.large) {
    return 'This home has no more suitable space for large pets.';
  }
  return null;
}

export function petPlacementIssue(life: Life, animal: Pick<PetListing, 'breedId'>, owner: string, exclude?: string) {
  const companions = petRecords(life).filter((pet) => pet.status === 'owned' && pet.id !== exclude && petOwner(pet) === owner);
  if (owner === 'self' && companions.length >= petOwnershipLimit) return `You can own up to ${petOwnershipLimit} pets.`;
  const breed = petBreedFor(animal.breedId);
  if (breed && isExoticSpecies(breed.species)) return null;
  const members = householdOwnerIds(life);
  if (members.has(owner)) return petSpaceIssue(life, [...householdPets(life).filter(({ id }) => id !== exclude), animal]);
  return petSpaceIssue(life, [...companions, animal], life.property.residence, true);
}

export function petHousingWarning(life: Life, residence: string, acrossCities = false) {
  const keep = new Set(['self', ...householdMembers(life)
    .filter(({ role, person }) => !acrossCities || (role === 'Spouse' && spouseJoinsHouseholdMove(life, person.id)))
    .map(({ person }) => person.id)]);
  const companions = householdPets(life).filter((pet) => keep.has(petOwner(pet)));
  const issue = petSpaceIssue(life, companions, residence);
  return issue ? `${issue} Existing pets can stay. Further acquisitions require suitable space.` : null;
}

export function movePet(life: Life, pet: Pet, city: City, migration?: string): Pet {
  if (petCity(pet) === city) return pet;
  return { ...pet, ownership: { ...pet.ownership, moves: [...pet.ownership.moves, { year: life.year, city, ...(migration ? { migration } : {}) }] } };
}

export function transferPet(life: Life, pet: Pet, to: string, reason: PetOwnership['transfers'][number]['reason']): Pet {
  const ownership = to === 'self' ? introducePet(life, pet, pet.relationship).ownership : pet.ownership;
  return { ...pet, ownership: { ...ownership,
    transfers: [...pet.ownership.transfers, { year: life.year, to, reason }] } };
}

function nextOwner(life: Life, pet: Pet, owner: string) {
  const city = petCity(pet);
  const lateSpouse = life.social.romances.some((entry) => entry.person === owner && entry.status === 'widowed' &&
    entry.wedding !== null && entry.ended === life.year);
  const family = lateSpouse || isFamily(life, owner);
  if (owner !== 'self' && !life.character.causeOfDeath && life.character.age >= 18 && life.character.city === city &&
    pet.ownership.known && family && !petPlacementIssue(life, pet, 'self', pet.id) &&
    life.character.bank >= petBreedFor(pet.breedId)!.annualCare) return 'self';

  const spouse = life.social.romances.find(({ status }) => status === 'married')?.person;
  const union = life.social.unions?.findLast(({ people, ended, separation }) => people.includes(owner) &&
    (!separation || separation.resumed !== undefined) && (!ended || ended.reason === 'widowed' && ended.year === life.year));
  const relatives = owner === 'self' ? [spouse, ...householdOwnerIds(life), ...Object.keys(life.social.children), ...(life.social.parents.self ?? []),
    ...life.social.people.filter(({ role }) => role === 'Sibling' || role === 'Relative').map(({ id }) => id)] :
    [...(union?.people ?? []), ...(life.social.parents[owner] ?? []), ...Object.entries(life.social.parents)
      .filter(([, parents]) => parents.includes(owner)).map(([id]) => id), ...(family ? householdOwnerIds(life) : [])];
  return [...new Set(relatives)].flatMap((id): Contact[] => {
    if (!id || id === owner || id === 'self') return [];
    const person = findContact(life, id);
    return person?.alive && person.age >= 18 && person.city === city && person.health >= 32 &&
      npcProfile(life, person).savings >= petBreedFor(pet.breedId)!.annualCare && !petPlacementIssue(life, pet, id, pet.id) ? [person] : [];
  })[0]?.id;
}

export function syncPetOwners(life: Life) {
  const household = householdOwnerIds(life);
  for (const pet of petRecords(life)) {
    if (pet.status !== 'owned') continue;
    const owner = petOwner(pet);
    const person = owner === 'self' ? undefined : findContact(life, owner);
    const stay = owner === 'self' ? !life.character.causeOfDeath : !!person?.alive;
    if (isExoticSpecies(pet.species)) {
      if (!stay) {
        replacePet(life, { ...pet, status: 'rehomed', ending: { year: life.year, age: life.year - pet.birthYear, reason: 'Care ended' } });
        if (pet.ownership.known) record(life, 'family', `The wildlife sanctuary assumed full responsibility for ${pet.name} after my death.`);
      } else if (life.character.city !== petCity(pet)) {
        replacePet(life, { ...pet, status: 'rehomed', ending: { year: life.year, age: life.year - pet.birthYear, reason: 'Care ended' } });
        if (pet.ownership.known) record(life, 'family', `My wildlife sanctuary sponsorship for ${pet.name} ended when I moved to ${life.character.city}.`);
      }
      continue;
    }
    if (stay) {
      const city = person?.city ?? life.character.city;
      let updated = pet;
      if (city !== petCity(pet)) {
        updated = movePet(life, pet, city);
        if (pet.ownership.known && household.has(owner)) {
          record(life, 'family', `${pet.name} moved with ${owner === 'self' ? 'me' : person?.name} to ${city}.`);
        }
      }
      if (!pet.ownership.known && person && household.has(owner) && city === life.character.city) {
        updated = introducePet(life, updated, 18);
        record(life, 'family', `${person.name} introduced their pet ${pet.name} when we started sharing a home.`);
      }
      if (updated !== pet) replacePet(life, updated);
      continue;
    }
    const successor = nextOwner(life, pet, owner);
    if (successor) {
      replacePet(life, transferPet(life, pet, successor, owner === 'self' ? 'player-died' : 'owner-died'));
      if (pet.ownership.known) record(life, 'family', successor === 'self' ?
        `After ${petOwnerName(life, pet)} died, I took responsibility for ${pet.name}.` :
        `${findContact(life, successor)?.name} took over care of ${pet.name} after ${owner === 'self' ? 'my death' : `${petOwnerName(life, pet)} died`}.`);
    } else {
      replacePet(life, { ...pet, status: 'rehomed', ending: { year: life.year, age: life.year - pet.birthYear, reason: 'No eligible caregiver' } });
      if (pet.ownership.known) record(life, 'family', `${pet.name} went to a new home after ${owner === 'self' ? 'my death' : `${petOwnerName(life, pet)} died`}.`);
    }
  }
}

export const petLocal = (life: Life, pet: Pet) =>
  petCity(pet) === life.character.city && !life.travel?.active;

export function noteHouseholdPetChanges(previous: Life, life: Life) {
  if (previous.character.city !== life.character.city || life.character.causeOfDeath ||
    previous.property.residence === life.property.residence && previous.social.household?.living === life.social.household?.living) return;
  const current = new Set(familyPets(life).map(({ id }) => id));
  const staying = familyPets(previous).filter((pet) => {
    const updated = petForId(life, pet.id);
    return !current.has(pet.id) && updated?.status === 'owned' && petOwner(updated) !== 'self';
  });
  if (staying.length) record(life, 'family', `${staying.map(({ name }) => name).join(', ')} stayed with their owner when our household changed.`);
}
