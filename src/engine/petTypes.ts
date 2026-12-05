import type { City } from '../data/geography.ts';
import type { PetBreedId, PetSpecies } from '../data/petBreeds.ts';
import type { PetCondition } from '../data/petConditions.ts';

export const petTraits = ['Affectionate', 'Easygoing', 'Curious', 'Playful', 'Reserved', 'Independent', 'Alert', 'Gentle'] as const;
export type PetTrait = typeof petTraits[number];
export const petAttributes = ['health', 'happiness', 'intelligence', 'energy', 'friendliness', 'trainability', 'independence'] as const;
export const petSources = ['shelter', 'store'] as const;
export type PetSource = typeof petSources[number];
export const petMarketSlots = { shelter: 3, store: 5 } as const;
export const petSourceNames = { shelter: 'Animal Shelter', store: 'Pet Store' } satisfies Record<PetSource, string>;
export const petOwnershipLimit = 6;
export const petAcquisitionAge = 18;
export const petNameLimit = 28;

export type PetListing = Record<typeof petAttributes[number], number> & {
  id: string;
  species: PetSpecies;
  breedId: PetBreedId;
  sex: 'Female' | 'Male';
  birthYear: number;
  personality: PetTrait[];
  price: number;
};

export const petNeeds = { nutrition: 'Nutrition', cleanliness: 'Cleanliness', stimulation: 'Stimulation', attention: 'Attention' } as const;
export const petInteractionLimits = { feed: 3, play: 3, 'spend-time': 3, walk: 3, enrichment: 3, train: 3, groom: 2 } as const;
export type PetInteraction = keyof typeof petInteractionLimits;
export const petBehaviors = {
  dog: ['Sit', 'Stay', 'Come', 'Lie Down', 'Shake', 'Fetch'],
  cat: ['Respond to Name', 'Come', 'Sit', 'Target Touch', 'Carrier Familiarity'],
} as const;
export type PetBehavior = typeof petBehaviors[PetSpecies][number];
export const canLearn = (species: PetSpecies, value: unknown): value is PetBehavior =>
  petBehaviors[species].some((behavior) => behavior === value);

export type PetCare = {
  needs: Record<keyof typeof petNeeds, number>;
  sessions: Partial<Record<PetInteraction, number>>;
  training: Partial<Record<PetBehavior, number>>;
  conditions: PetCondition[];
  lifespan: number;
  startedYear: number;
  lastYear: number;
  shortfallYears: number;
};

export type PetIdentity = Omit<PetListing, 'price'> & {
  name: string;
  relationship: number;
  acquisition: Readonly<{ source: PetSource; year: number; city: City; price: number }>;
};

export const petDeathCauses = ['Old age', 'Declining health', 'Health complications'] as const;
export type Pet = PetIdentity & { care: PetCare } & (
  | { status: 'owned'; ending?: never }
  | { status: 'deceased'; ending: { year: number; age: number; cause: typeof petDeathCauses[number] } }
  | { status: 'rehomed'; ending: { year: number; age: number; reason: 'New home' } }
);
export type HistoricalPet = Exclude<Pet, { status: 'owned' }>;

export type PetsState = { records: Pet[] };
export type PetAction =
  | { type: 'acquire-pet'; source: PetSource; listing: string; name: string; price: number }
  | { type: 'rename-pet'; pet: string; name: string }
  | { type: 'interact-pet'; pet: string; interaction: PetInteraction; behavior?: PetBehavior }
  | { type: 'rehome-pet'; pet: string; confirmed: true };

export const petListingId = (source: PetSource, year: number, city: string, species: PetSpecies, slot: number) =>
  `pet-${source}-${year}-${city}-${species}-${slot}`;

export function normalizePetName(input: unknown) {
  if (typeof input !== 'string' || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(input)) return null;
  const name = input.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' ');
  return /[\p{L}\p{N}]/u.test(name) && [...name].length <= petNameLimit ? name : null;
}
