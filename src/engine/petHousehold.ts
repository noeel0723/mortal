import { countryOf } from '../data/geography.ts';
import { isDomesticSpecies, petBreedFor, petBreeds } from '../data/petBreeds.ts';
import { hasMetPlayer } from './introductions.ts';
import { record } from './journal.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom } from './npcs.ts';
import { initialPetCare } from './petCare.ts';
import { buildPetListing, petAnnualCare, petMarket, suggestedPetName } from './petMarket.ts';
import { householdPets, initialPetOwnership, petCaregivers, petCity, petOwner, petOwnershipPeriods, petPlacementIssue, petRecords } from './petOwnership.ts';
import { normalizePetName, petSources } from './petTypes.ts';
import type { Pet, PetAction, PetListing, PetSource } from './petTypes.ts';
import { worldForCity } from './internationalWorld.ts';
import { localExpense } from './pricing.ts';
import type { Contact, Life } from './types.ts';

const birthPetChance = { 'working-class': .17, 'middle-income': .28, affluent: .38 };
const npcPetPopulationLimit = 14;
const npcPetCooldown = 3;
const askKey = 'pets:ask-parent';

function npcPet(life: Life, owner: Contact, listing: PetListing, source: PetSource | 'existing',
  origin: 'childhood' | 'parent-market' | 'npc', known: boolean, name = suggestedPetName(life, listing, owner.city)): Pet {
  const { price, ...animal } = listing;
  const profile = ensureNpc(life, owner);
  const ownership = initialPetOwnership(origin, owner.id, known, life.year);
  if (price > 0) {
    ownership.purchaseFunds = profile.savings;
    profile.savings -= price;
  }
  const pet: Pet = { ...animal, name, relationship: origin === 'childhood' ? 20 : known ? 30 : 5, status: 'owned',
    acquisition: { source, year: life.year, city: owner.city, price }, care: initialPetCare(life, animal), ownership };
  life.pets = { records: [...petRecords(life), pet] };
  return pet;
}

export const generatedPetId = (owner: string, year: number, slot: number) => `pet-npc-${owner}-${year}-${slot}`;

function generatedListing(life: Life, owner: Contact, slot: number, existing: boolean) {
  const id = generatedPetId(owner.id, life.year, slot);
  const random = npcRandom(life, `pet-npc-breed:${id}`, life.year);
  const pool = petBreeds.filter((breed) => isDomesticSpecies(breed.species) && breed.shelterWeight >= 4);
  const breed = pool[random.integer(0, pool.length - 1)]!;
  const price = existing ? 0 : Math.max(1, localExpense(worldForCity(life, owner.city), owner.city, breed.adoptionFee));
  const listing = buildPetListing(life, breed, 'shelter', id, price);
  const maxExistingAge = Math.max(1, Math.min(6, breed.lifespan[0] - 1));
  return existing ? { ...listing, birthYear: life.year - random.integer(1, maxExistingAge) } : listing;
}

export function childhoodPetsAtBirth(life: Life) {
  const [owner] = petCaregivers(life).sort((a, b) => npcProfile(life, b).savings - npcProfile(life, a).savings);
  if (!owner) return;
  const family = npcProfile(life, owner);
  const region = countryOf(owner.city);
  const random = npcRandom(life, `pets-at-birth:${region}`, life.year);
  const local = worldForCity(life, owner.city).cities[owner.city];
  const cost = local?.cost ?? 10000;
  const chance = birthPetChance[life.character.background] + (cost < 9700 ? .035 : cost > 11500 ? -.035 : 0) +
    (life.family.length === 1 ? -.06 : 0);
  if (family.savings < 9000 || random.next() >= chance) return;
  const count = family.savings >= 40000 && random.next() < .19 ? 2 : 1;
  const pets = Array.from({ length: count }, (_, slot) => npcPet(life, owner, generatedListing(life, owner, slot, true), 'existing', 'childhood', true));
  record(life, 'family', `My home already had ${pets.map((pet) => `${pet.name} the ${petBreedFor(pet.breedId)!.name}`).join(' and ')} when I was born. ${owner.name} took care of ${count === 1 ? 'my first companion' : 'them'}.`);
}

export function askParentPetIssue(life: Life) {
  if (life.character.causeOfDeath || life.pending || life.travel?.active) return 'You cannot ask for a pet right now.';
  if (life.character.age < 6 || life.character.age >= 18 || !petCaregivers(life).length) return 'Available to ages 6–17 with a caregiver at home.';
  if (life.usedActions.includes(askKey)) return 'You already asked for a pet this year.';
  return null;
}

export function askParentApprovalChance(life: Life, parentId: string, listing: PetListing, allowAlternate = false) {
  const parent = petCaregivers(life).find(({ id }) => id === parentId);
  if (!parent) return 0;
  const profile = npcProfile(life, parent);
  const annual = (pet: PetListing) => petAnnualCare(life, petBreedFor(pet.breedId)!);
  const canAfford = (pet: PetListing) => profile.savings >= pet.price + annual(pet) + Math.round(profile.commitments / 2);
  const score = .34 * parent.bond.affection + .25 * parent.bond.trust + .26 * profile.traits.empathy +
    Math.min(18, profile.savings / 2200) - householdPets(life).filter((pet) => isDomesticSpecies(pet.species)).length * 9 - Math.min(15, profile.commitments / 1200);
  const direct = canAfford(listing) ? Math.max(0, Math.min(100, Math.round(score + 1))) : 0;
  if (!allowAlternate) return direct;
  const alternative = petMarket(life, 'shelter', listing.species).find((pet) =>
    pet.price < listing.price && canAfford(pet) && !petPlacementIssue(life, pet, parent.id));
  if (!alternative) return direct;
  return Math.max(direct, Math.max(0, Math.min(100, Math.round(score + 18))));
}

export function askParentForPet(life: Life, action: Extract<PetAction, { type: 'ask-parent-pet' }>) {
  const issue = askParentPetIssue(life);
  if (issue) return issue;
  const parent = petCaregivers(life).find(({ id }) => id === action.parent);
  const name = normalizePetName(action.name);
  if (!parent || !name || !petSources.includes(action.source) || action.source === 'sanctuary') return 'Choose a caregiver, an available pet and a valid name.';
  let listing = petMarket(life, action.source).find(({ id }) => id === action.listing);
  if (!listing || listing.price !== action.price) return 'The listing or price has changed.';
  const space = petPlacementIssue(life, listing, parent.id);
  if (space) return space;
  const profile = ensureNpc(life, parent);
  const annual = (pet: PetListing) => petAnnualCare(life, petBreedFor(pet.breedId)!);
  const canAfford = (pet: PetListing) => profile.savings >= pet.price + annual(pet) + Math.round(profile.commitments / 2);
  const score = .34 * parent.bond.affection + .25 * parent.bond.trust + .26 * profile.traits.empathy +
    Math.min(18, profile.savings / 2200) - householdPets(life).filter((pet) => isDomesticSpecies(pet.species)).length * 9 - Math.min(15, profile.commitments / 1200);
  const roll = npcRandom(life, `ask-for-pet:${parent.id}`, life.year).integer(0, 100);
  let source = action.source;
  let alternate = false;
  life.usedActions.push(askKey);
  if (!canAfford(listing) || score < roll) {
    const maximum = listing.price;
    const alternative = petMarket(life, 'shelter', listing.species).filter((pet) =>
      pet.price < maximum && canAfford(pet) && !petPlacementIssue(life, pet, parent.id)).sort((a, b) => a.price - b.price)[0];
    if (alternative && roll < score + 18) {
      if (action.allowAlternate !== true) {
        record(life, 'family', `${parent.name} suggested a more affordable ${petBreedFor(alternative.breedId)!.name} from the shelter. We agreed to wait for now.`);
        return null;
      }
      listing = alternative;
      source = 'shelter';
      alternate = true;
    } else {
      record(life, 'family', canAfford(listing) ?
        `${parent.name} heard me out but decided our household wasn’t ready for another pet.` :
        `${parent.name} asked me to wait until our household could afford the pet and its care.`);
      return null;
    }
  }
  const pet = npcPet(life, parent, listing, source, 'parent-market', true, name);
  record(life, 'family', alternate ?
    `${parent.name} found a more affordable ${petBreedFor(pet.breedId)!.name} at the shelter and paid to adopt ${pet.name}, as we had agreed.` :
    `I asked ${parent.name} for a pet. After looking at the cost, ${parent.name} agreed to ${source === 'shelter' ? 'adopt' : 'buy'} ${pet.name} and paid for it.`,
  { happiness: 2 });
  return null;
}

export function advanceNpcPets(life: Life) {
  if (life.character.age < 3) return;
  const records = petRecords(life);
  // One new NPC adoption per year and a fixed active population bound the simulation.
  // Historical ownership and receipts never compete for an active slot.
  if (records.filter((pet) => pet.status === 'owned' && petOwner(pet) !== 'self').length >= npcPetPopulationLimit ||
    records.some(({ ownership, acquisition }) => ownership.origin === 'npc' && acquisition.year === life.year)) return;
  const partners = new Set(life.social.romances.filter(({ ended, status }) => ended === null &&
    (status === 'dating' || status === 'committed' || status === 'engaged' || status === 'married')).map(({ person }) => person));
  const currentOwners = new Set(records.filter((pet) => pet.status === 'owned').map((pet) => petOwner(pet)));
  const previous = new Map<string, number>();
  for (const pet of records) {
    for (const { owner, until } of petOwnershipPeriods(pet)) {
      if (until !== undefined) previous.set(owner, Math.max(until, previous.get(owner) ?? -Infinity));
    }
  }
  const candidates = allContacts(life).filter((person) =>
    person.alive && person.age >= 20 && !currentOwners.has(person.id) &&
    life.year - (previous.get(person.id) ?? -Infinity) >= npcPetCooldown && hasMetPlayer(life, person.id) &&
    (isFamily(life, person.id) || partners.has(person.id) || 'friend' in person && person.friend && person.bond.affection >= 68));
  for (const owner of candidates) {
    const profile = npcProfile(life, owner);
    const random = npcRandom(life, `npc-adopts-pet:${owner.id}`, life.year);
    const willingness = (.014 + profile.traits.empathy / 4500) * (previous.has(owner.id) ? .7 : 1);
    if (profile.savings < 12500 || owner.health < 45 || random.next() >= willingness) continue;
    const listing = generatedListing(life, owner, 0, false);
    const reserve = petAnnualCare(life, petBreedFor(listing.breedId)!, owner.city) * 2 + profile.commitments;
    if (profile.savings < listing.price + reserve || petPlacementIssue(life, listing, owner.id)) continue;
    const known = isFamily(life, owner.id);
    const pet = npcPet(life, owner, listing, 'shelter', 'npc', known);
    if (known && petCity(pet) === life.character.city) record(life, 'family', `${owner.name} adopted a ${petBreedFor(pet.breedId)!.name} named ${pet.name}.`);
    break;
  }
}
