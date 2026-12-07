import { petSpeciesIds } from './petBreeds.ts';

const mammalSpecies = ['dog', 'cat', 'rabbit', 'hamster', 'guinea-pig', 'lion', 'tiger'] as const;

export const petConditions = {
  'minor-injury': { label: 'Minor injury', species: petSpeciesIds, risk: 'exercise', damage: 3, recovery: 54 },
  'digestive-upset': { label: 'Digestive upset', species: petSpeciesIds, risk: 'nutrition', damage: 4, recovery: 50 },
  'skin-irritation': { label: 'Skin irritation', species: petSpeciesIds, risk: 'hygiene', damage: 3, recovery: 58 },
  'ear-problems': { label: 'Ear problems', species: ['dog', 'cat', 'rabbit', 'guinea-pig'] as const, risk: 'hygiene', damage: 4, recovery: 52 },
  'dental-problems': { label: 'Dental problems', species: mammalSpecies, risk: 'age', damage: 4, recovery: 42 },
  'joint-problems': { label: 'Joint problems', species: ['dog', 'cat', 'rabbit', 'guinea-pig', 'lion', 'tiger'] as const, risk: 'age', damage: 5, recovery: 40 },
  'respiratory-infection': { label: 'Respiratory infection', species: ['rabbit', 'hamster', 'bird', 'guinea-pig'] as const, risk: 'hygiene', damage: 5, recovery: 46 },
  'feather-plucking': { label: 'Feather plucking', species: ['bird'] as const, risk: 'hygiene', damage: 3, recovery: 52 },
  'vitamin-deficiency': { label: 'Vitamin C deficiency', species: ['guinea-pig'] as const, risk: 'nutrition', damage: 4, recovery: 56 },
  'age-related-decline': { label: 'Age-related decline', species: petSpeciesIds, risk: 'senior', damage: 6, recovery: 28 },
} as const;

// Species eligibility ensures conditions stay biologically relevant. Risks also differ by individual, breed and stage.
export type PetConditionId = keyof typeof petConditions;
export const petConditionIds = Object.keys(petConditions) as PetConditionId[];
export const petConditionHistoryLimit = 6;
export type PetCondition = {
  id: PetConditionId;
  onsetYear: number;
  severity: 1 | 2 | 3;
  recovery: number;
} & (
  | { status: 'active'; resolvedYear?: never }
  | { status: 'recovered'; resolvedYear: number }
);
