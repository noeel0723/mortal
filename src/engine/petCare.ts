import { petBreedFor, petSpecies } from '../data/petBreeds.ts';
import { npcRandom } from './npcs.ts';
import type { Pet, PetCare, PetIdentity, PetListing } from './petTypes.ts';
import type { Life } from './types.ts';

export function initialPetCare(life: Pick<Life, 'year' | 'seed'>, pet: Pick<PetIdentity, 'id' | 'breedId'>): PetCare {
  const [low, high] = petBreedFor(pet.breedId)!.lifespan;
  return {
    needs: { nutrition: 76, cleanliness: 73, stimulation: 67, attention: 70 },
    sessions: {}, training: {}, conditions: [],
    lifespan: npcRandom(life, `pet-lifespan:${pet.id}`).integer(low, high),
    startedYear: life.year, lastYear: life.year - 1, shortfallYears: 0,
  };
}

export function petAge(life: Pick<Life, 'year'>, animal: Pet | Pick<PetListing, 'birthYear'>) {
  return 'status' in animal && animal.status !== 'owned' ? animal.ending.age : life.year - animal.birthYear;
}

export function petLifeStage(life: Life, pet: Pet) {
  const age = petAge(life, pet);
  const breed = petBreedFor(pet.breedId)!;
  const seniorAge = pet.species === 'cat' ? Math.max(9, Math.round(breed.lifespan[0] * .78)) :
    Math.max(6, Math.round(breed.lifespan[0] * (breed.size === 'Large' ? .68 : .74)));
  if (age >= seniorAge) return 'Senior';
  if (age === 0) return pet.species === 'dog' ? 'Puppy' : 'Kitten';
  if (age < (pet.species === 'dog' && breed.size === 'Large' ? 3 : 2)) return 'Young';
  return 'Adult';
}

export function petBond(value: number) {
  if (value >= 86) return 'Deep Bond';
  if (value >= 70) return 'Close';
  if (value >= 50) return 'Comfortable';
  return value >= 27 ? 'Familiar' : 'Distant';
}

export const petPronoun = (pet: Pet) => pet.sex === 'Female' ? 'she' : 'he';
export const petKind = (pet: Pet) => petSpecies[pet.species].name.toLowerCase();
export const activePetConditions = (pet: Pet) => pet.care.conditions.filter(({ status }) => status === 'active');
export const preventiveDuration = 3;
export function preventiveUntil(pet: Pet, year = Infinity) {
  const last = pet.ownership.medical.findLast((visit) => visit.service === 'preventive' && visit.year <= year);
  return last && last.year + preventiveDuration;
}
