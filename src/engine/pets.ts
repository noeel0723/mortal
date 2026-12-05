import { petBreedFor } from '../data/petBreeds.ts';
import { record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { initialPetCare, petAge, petKind } from './petCare.ts';
import { runPetInteraction } from './petInteractions.ts';
import { petMarket } from './petMarket.ts';
import { normalizePetName, petAcquisitionAge, petOwnershipLimit, petSources } from './petTypes.ts';
import type { HistoricalPet, Pet, PetAction, PetListing } from './petTypes.ts';
import type { Life } from './types.ts';

const petRecords = (life: Life) => life.pets?.records ?? [];
export const ownedPets = (life: Life) => petRecords(life).filter(({ status }) => status === 'owned');
export const petHistory = (life: Life) => petRecords(life).filter((pet): pet is HistoricalPet => pet.status !== 'owned');
export const petForId = (life: Life, id: string | undefined) => petRecords(life).find((pet) => pet.id === id);

function replacePet(life: Life, pet: Pet) {
  life.pets = { records: petRecords(life).map((item) => item.id === pet.id ? pet : item) };
}

export function petAcquisitionIssue(life: Life, listing: PetListing) {
  if (life.character.causeOfDeath || life.pending) return 'Pet acquisition is unavailable right now.';
  if (life.character.age < petAcquisitionAge) return `You can adopt or buy a pet from age ${petAcquisitionAge}.`;
  if (ownedPets(life).length >= petOwnershipLimit) return `You can own up to ${petOwnershipLimit} pets.`;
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

export function performPetAction(life: Life, action: PetAction) {
  if (life.character.causeOfDeath || life.pending) return 'Pet care is unavailable right now.';
  if (action.type !== 'acquire-pet') {
    const pet = petForId(life, action.pet);
    if (!pet || pet.status !== 'owned') return 'This pet is no longer in your care.';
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
    acquisition: { source: action.source, year: life.year, city: life.character.city, price }, care: initialPetCare(life, animal) };
  life.pets = { records: [...petRecords(life), pet] };
  record(life, 'family', acquisitionNarrative(life, pet), { bank: -price }, 'pets', undefined, { kind: 'pet', ref: pet.id, purpose: 'acquisition' });
  return null;
}
