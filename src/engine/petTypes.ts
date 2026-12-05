import type { City } from '../data/geography.ts';
import type { PetBreedId, PetSpecies } from '../data/petBreeds.ts';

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

export type Pet = Omit<PetListing, 'price'> & {
  name: string;
  relationship: number;
  status: 'owned';
  acquisition: Readonly<{ source: PetSource; year: number; city: City; price: number }>;
};

export type PetsState = { records: Pet[] };
export type PetAction =
  | { type: 'acquire-pet'; source: PetSource; listing: string; name: string; price: number }
  | { type: 'rename-pet'; pet: string; name: string };

export const petListingId = (source: PetSource, year: number, city: string, species: PetSpecies, slot: number) =>
  `pet-${source}-${year}-${city}-${species}-${slot}`;

export function normalizePetName(input: unknown) {
  if (typeof input !== 'string' || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(input)) return null;
  const name = input.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' ');
  return /[\p{L}\p{N}]/u.test(name) && [...name].length <= petNameLimit ? name : null;
}
