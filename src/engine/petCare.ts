import { petBreedFor, petSpecies } from '../data/petBreeds.ts';
import { petConditions } from '../data/petConditions.ts';
import type { PetCondition } from '../data/petConditions.ts';
import { clamp } from './journal.ts';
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
  const spec = petSpecies[pet.species];
  const factor = breed.size === 'Large' ? spec.largeSeniorFactor : spec.seniorFactor;
  const seniorAge = Math.max(spec.minSeniorAge, Math.round(breed.lifespan[0] * factor));
  if (age >= seniorAge) return 'Senior';
  if (age === 0) return spec.babyStage;
  const youngUntil = breed.size === 'Large' ? spec.largeYoungUntil : spec.youngUntil;
  if (age < youngUntil) return 'Young';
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

export function prioritizedPetConditions(pet: Pet) {
  return [...activePetConditions(pet)].sort((a, b) =>
    petConditionSeverity(b) - petConditionSeverity(a) ||
    petConditions[b.id].damage - petConditions[a.id].damage ||
    a.recovery - b.recovery ||
    a.onsetYear - b.onsetYear);
}

export const primaryPetCondition = (pet: Pet) => prioritizedPetConditions(pet)[0];
export const petHealthLimits = { critical: 18, serious: 38, travel: 48, monitored: 60 } as const;
export const petSeverityLabels = { 1: 'Mild', 2: 'Moderate', 3: 'Severe' } as const;
export const petCareBalance = {
  shortfallThreshold: .75,
  persistentShortfall: 2,
  fundedFloor: { nutrition: 78, cleanliness: 74, stimulation: 68, attention: 68 },
} as const;

export type PetCareSummary = 'Well Cared For' | 'Needs Attention' | 'Neglected';

export function petCareStatus(pet: Pet): PetCareSummary {
  const { nutrition, cleanliness, stimulation, attention } = pet.care.needs;
  const average = (nutrition + cleanliness + stimulation + attention) / 4;
  const lowest = Math.min(nutrition, cleanliness, stimulation, attention);
  if (pet.care.shortfallYears >= petCareBalance.persistentShortfall || average < 45 || nutrition < 42 || lowest < 30) {
    return 'Neglected';
  }
  if (pet.care.shortfallYears > 0 || average < 65 || lowest < 52) {
    return 'Needs Attention';
  }
  return 'Well Cared For';
}

export function petConditionChronic(life: Life, pet: Pet, condition: Pick<PetCondition, 'id'>) {
  return condition.id === 'age-related-decline' || condition.id === 'joint-problems' && petLifeStage(life, pet) === 'Senior';
}

export function petConditionSeverity(condition: Pick<PetCondition, 'severity' | 'recovery'>): PetCondition['severity'] {
  return condition.recovery >= 74 ? 1 : condition.recovery >= 44 && condition.severity === 3 ? 2 : condition.severity;
}

export function petHealthStatus(pet: Pet) {
  if (pet.status === 'deceased' || pet.health === 0) return 'Deceased';
  if (pet.health <= petHealthLimits.critical) return 'Critical';
  const condition = primaryPetCondition(pet);
  if (pet.health < petHealthLimits.serious || condition && petConditionSeverity(condition) === 3) return 'Serious';
  if (condition && condition.recovery >= 25) return 'Recovering';
  if (condition) return petConditionSeverity(condition) === 1 ? 'Minor condition' : 'Unwell';
  return pet.health < petHealthLimits.monitored ? 'Unwell' : 'Healthy';
}

export function petConditionProgress(life: Life, pet: Pet, condition: PetCondition, gain: number): PetCondition {
  const chronic = petConditionChronic(life, pet, condition);
  const recovery = Math.max(condition.recovery, Math.min(chronic ? 94 : 100, clamp(condition.recovery + gain)));
  const severity = petConditionSeverity({ ...condition, recovery });
  return recovery === 100 ? { ...condition, recovery, severity, status: 'recovered', resolvedYear: life.year } :
    { ...condition, recovery, severity };
}

export const preventiveDuration = 3;
export function preventiveUntil(pet: Pet, year = Infinity) {
  const last = pet.ownership.medical.findLast((visit) => visit.service === 'preventive' && visit.year <= year);
  return last && last.year + preventiveDuration;
}
