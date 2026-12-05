import { petBreedFor } from '../data/petBreeds.ts';
import { record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { petMarket } from './petMarket.ts';
import { normalizePetName, petAcquisitionAge, petOwnershipLimit, petSources } from './petTypes.ts';
import type { Pet, PetAction, PetListing } from './petTypes.ts';
import type { Life } from './types.ts';

export const ownedPets = (life: Life) => life.pets?.records ?? [];
export const petForId = (life: Life, id: string | undefined) => ownedPets(life).find((pet) => pet.id === id);
export const petAge = (life: Life, pet: Pick<PetListing, 'birthYear'>) => life.year - pet.birthYear;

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
  const name = normalizePetName(action.name);
  if (!name) return 'Enter a valid pet name.';
  const records = ownedPets(life);
  if (action.type === 'rename-pet') {
    const pet = petForId(life, action.pet);
    if (!pet) return 'That pet is no longer available.';
    if (pet.name === name) return 'This pet already has that name.';
    life.pets = { records: records.map((item) => item.id === pet.id ? { ...item, name } : item) };
    record(life, 'family', `I renamed my pet ${pet.name} to ${name}.`);
    return null;
  }
  if (!petSources.includes(action.source)) return 'Choose a valid pet listing.';
  const listing = petMarket(life, action.source).find((item) => item.id === action.listing);
  if (!listing || listing.price !== action.price) return 'This listing or price has changed. Choose a current listing.';
  const issue = petAcquisitionIssue(life, listing);
  if (issue) return issue;
  const { price, ...animal } = listing;
  const pet: Pet = { ...animal, name, status: 'owned', relationship: 35,
    acquisition: { source: action.source, year: life.year, city: life.character.city, price } };
  life.pets = { records: [...records, pet] };
  record(life, 'family', acquisitionNarrative(life, pet), { bank: -price }, 'pets', undefined, { kind: 'pet', ref: pet.id });
  return null;
}
