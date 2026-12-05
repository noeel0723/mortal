import { petBreedFor } from '../data/petBreeds.ts';
import { record } from './journal.ts';
import { allContacts, isFamily, npcProfile, npcRandom } from './npcs.ts';
import { initialPetCare, petAge, petKind } from './petCare.ts';
import { askParentForPet } from './petHousehold.ts';
import { runPetInteraction } from './petInteractions.ts';
import { petAnnualCare, petMarket } from './petMarket.ts';
import { initialPetOwnership, petCanMeet, petForId, petLocal, petOwner, petOwnerName, petPlacementIssue, petRecords, replacePet, transferPet } from './petOwnership.ts';
import { normalizePetName, petAcquisitionAge, petSources } from './petTypes.ts';
import type { Pet, PetAction, PetListing } from './petTypes.ts';
import { performPetVeterinary } from './petVeterinary.ts';
import { findContact } from './school.ts';
import type { Life } from './types.ts';

export { ownedPets, petHistory, petForId } from './petOwnership.ts';

export function petAcquisitionIssue(life: Life, listing: PetListing) {
  if (life.character.causeOfDeath || life.pending || life.travel?.active) return 'Pet acquisition is unavailable right now.';
  if (life.character.age < petAcquisitionAge) return `You can adopt or buy a pet from age ${petAcquisitionAge}.`;
  const placement = petPlacementIssue(life, listing, 'self');
  if (placement) return placement;
  if (life.character.bank < listing.price) return 'You don’t have enough money for this pet.';
  return null;
}

function acquisitionNarrative(life: Life, pet: Pet) {
  const breed = petBreedFor(pet.breedId)!;
  const pronoun = pet.sex === 'Female' ? 'her' : 'him';
  const species = pet.species === 'dog' ? 'dog' : 'cat';
  const variants: [string, string, string] = pet.acquisition.source === 'shelter' ? [
    `I adopted ${pet.name}, a ${breed.name} ${species}, from the animal shelter and brought ${pronoun} home.`,
    `At the animal shelter I met ${pet.name}, a ${breed.name} ${species}. I decided to adopt ${pronoun}.`,
    `I brought ${pet.name} home from the animal shelter after adopting ${pronoun}. My new ${species} is a ${breed.name}.`,
  ] : [
    `I bought ${pet.name}, a ${breed.name} ${species}, at the pet store and took ${pronoun} home.`,
    `I chose a ${breed.name} ${species} at the pet store, named ${pronoun} ${pet.name}, and brought ${pronoun} home.`,
    `I came home from the pet store with a new ${species}. I named ${pronoun} ${pet.name}, and the breed is ${breed.name}.`,
  ];
  return npcRandom(life, `pet-journey:${pet.id}`, life.year).pick(variants);
}

export function petTransferIssue(life: Life, pet: Pet, recipient = 'self') {
  if (pet.status !== 'owned' || !pet.ownership.known || !petLocal(life, pet) || life.character.age < 18 || life.character.causeOfDeath ||
    life.pending || petOwner(pet) === recipient || petOwner(pet) !== 'self' && recipient !== 'self') return 'This transfer is unavailable.';
  if (pet.ownership.transfers.some(({ year, reason }) => year === life.year && reason === 'family-transfer')) {
    return 'This pet already changed households by agreement this year.';
  }
  const reserve = petAnnualCare(life, petBreedFor(pet.breedId)!);
  if (recipient !== 'self') {
    const person = findContact(life, recipient);
    if (!person?.alive || !isFamily(life, recipient) || person.age < 18 || person.health < 32 ||
      person.city !== life.character.city) return 'Choose a suitable adult family member in your city.';
    const profile = npcProfile(life, person);
    if (person.bond.trust < 56 && profile.traits.empathy < 65) return `${person.name} is not ready to assume care.`;
    if (profile.savings < reserve) return `${person.name} cannot afford a year of care.`;
    return petPlacementIssue(life, pet, recipient, pet.id);
  }
  const owner = findContact(life, petOwner(pet));
  if (!owner?.alive || !isFamily(life, owner.id)) return 'Only a family caregiver can authorize this transfer.';
  const skill = npcProfile(life, owner);
  if (owner.bond.trust < 56 && skill.traits.empathy < 65) return `${owner.name} would prefer to keep responsibility for ${pet.name}.`;
  if (life.character.bank < reserve) return 'Set aside enough for the first year of care.';
  return petPlacementIssue(life, pet, 'self', pet.id);
}

export const petTransferRecipients = (life: Life, pet: Pet) =>
  petOwner(pet) !== 'self' ? [] : allContacts(life).filter((person) => isFamily(life, person.id) && !petTransferIssue(life, pet, person.id));

export function performPetAction(life: Life, action: PetAction) {
  if (life.character.causeOfDeath || life.pending) return 'Pet care is unavailable right now.';
  if (action.type === 'ask-parent-pet') return askParentForPet(life, action);
  if (action.type === 'pet-vet') return performPetVeterinary(life, action);
  if (action.type !== 'acquire-pet') {
    const pet = petForId(life, action.pet);
    if (!pet || pet.status !== 'owned') return 'This pet is no longer in your care.';
    if (action.type === 'meet-pet') {
      if (!petCanMeet(life, pet)) return 'This pet is not available to meet right now.';
      replacePet(life, { ...pet, relationship: Math.max(20, pet.relationship), ownership: { ...pet.ownership, known: true } });
      record(life, 'family', `${petOwnerName(life, pet)} introduced me to ${pet.name}, their ${petKind(pet)}.`);
      return null;
    }
    if (action.type === 'transfer-pet') {
      if (action.confirmed !== true) return 'Confirm the change of ownership.';
      const recipient = action.recipient ?? 'self';
      const issue = petTransferIssue(life, pet, recipient);
      if (issue) return issue;
      replacePet(life, transferPet(life, pet, recipient, 'family-transfer'));
      record(life, 'family', recipient === 'self' ? `${petOwnerName(life, pet)} agreed to transfer responsibility for ${pet.name} to me.` :
        `${findContact(life, recipient)?.name} agreed to take over ownership and care of ${pet.name}.`);
      return null;
    }
    if (action.type !== 'interact-pet' && (petOwner(pet) !== 'self' || life.character.age < 18 || !petLocal(life, pet))) {
      return 'Only the adult owner can manage this pet.';
    }
    if (action.type === 'rename-pet') {
      const name = normalizePetName(action.name);
      if (!name) return 'Enter a valid pet name.';
      if (pet.name === name) return 'This pet already has that name.';
      replacePet(life, { ...pet, name });
      record(life, 'family', `I renamed my pet ${pet.name} to ${name}.`);
    } else if (action.type === 'rehome-pet') {
      if (action.confirmed !== true) return 'Confirm rehoming before proceeding.';
      replacePet(life, { ...pet, status: 'rehomed', ending: { year: life.year, age: petAge(life, pet), reason: 'New home' } });
      const text = pet.relationship >= 70 ?
        `I arranged a new home for my ${petKind(pet)} ${pet.name}. It was hard to say goodbye.` :
        `I helped my ${petKind(pet)} ${pet.name} settle into a new home.`;
      record(life, 'family', text, { happiness: pet.relationship >= 70 ? -2 : 0 });
    } else {
      const updated: Pet = { ...pet, care: { ...pet.care, needs: { ...pet.care.needs },
        sessions: { ...pet.care.sessions }, training: { ...pet.care.training } } };
      const issue = runPetInteraction(life, updated, action.interaction, action.behavior);
      if (issue) return issue;
      replacePet(life, updated);
    }
    return null;
  }
  const name = normalizePetName(action.name);
  if (!name) return 'Enter a valid pet name.';
  if (!petSources.includes(action.source)) return 'Choose a valid pet listing.';
  const listing = petMarket(life, action.source).find((item) => item.id === action.listing);
  if (!listing || listing.price !== action.price) return 'This listing or price has changed. Choose a current listing.';
  const issue = petAcquisitionIssue(life, listing);
  if (issue) return issue;
  const { price, ...animal } = listing;
  const pet: Pet = { ...animal, name, status: 'owned', relationship: 35,
    acquisition: { source: action.source, year: life.year, city: life.character.city, price }, care: initialPetCare(life, animal),
    ownership: initialPetOwnership('player-market', 'self', true) };
  life.pets = { records: [...petRecords(life), pet] };
  record(life, 'family', acquisitionNarrative(life, pet), { bank: -price }, 'pets', undefined, { kind: 'pet', ref: pet.id, purpose: 'acquisition' });
  return null;
}
