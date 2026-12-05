import type { City } from '../data/geography.ts';
import type { PetBreedId, PetSpecies } from '../data/petBreeds.ts';
import type { PetCondition, PetConditionId } from '../data/petConditions.ts';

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
export const petOrigins = ['player-market', 'parent-market', 'childhood', 'npc'] as const;
export const petTransferReasons = ['family-transfer', 'owner-died', 'player-died'] as const;
export const veterinaryServices = ['checkup', 'treatment', 'preventive', 'procedure'] as const;
export type VeterinaryService = typeof veterinaryServices[number];
export const veterinaryResults = ['Healthy', 'Care recommended', 'Vaccinated', 'Recovered', 'Improving', 'Limited progress', 'Complication'] as const;
export type VeterinaryRecord = {
  id: string; year: number; city: City; provider: string; service: VeterinaryService; payer: string; price: number;
  condition?: { id: PetConditionId; onsetYear: number }; result: typeof veterinaryResults[number];
  healthChange: number; recoveryChange: number;
  initiatedBy?: 'npc';
};
export type PetOwnership = {
  origin: typeof petOrigins[number];
  firstOwner: string;
  purchaseFunds?: number;
  legacyResidenceYear?: number;
  known: boolean;
  knownSince?: number;
  transfers: { year: number; to: string; reason: typeof petTransferReasons[number] }[];
  moves: { year: number; city: City; migration?: string }[];
  npcCare: { year: number; owner: string; city: City; due: number; paid: number }[];
  medical: VeterinaryRecord[];
};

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
  acquisition: Readonly<{ source: PetSource | 'existing'; year: number; city: City; price: number }>;
};

export const petDeathCauses = ['Old age', 'Declining health', 'Health complications'] as const;
export type Pet = PetIdentity & { care: PetCare; ownership: PetOwnership } & (
  | { status: 'owned'; ending?: never }
  | { status: 'deceased'; ending: { year: number; age: number; cause: typeof petDeathCauses[number] } }
  | { status: 'rehomed'; ending: { year: number; age: number; reason: 'New home' | 'No eligible caregiver' } }
);

export type PetsState = { records: Pet[] };
export type PetAction =
  | { type: 'acquire-pet'; source: PetSource; listing: string; name: string; price: number }
  | { type: 'rename-pet'; pet: string; name: string }
  | { type: 'interact-pet'; pet: string; interaction: PetInteraction; behavior?: PetBehavior }
  | { type: 'rehome-pet'; pet: string; confirmed: true }
  | { type: 'ask-parent-pet'; parent: string; source: PetSource; listing: string; name: string; price: number; allowAlternate?: boolean }
  | { type: 'meet-pet'; pet: string }
  | { type: 'transfer-pet'; pet: string; recipient?: string; confirmed: true }
  | { type: 'pet-vet'; pet: string; provider: string; service: VeterinaryService; price: number; condition?: VeterinaryRecord['condition']; confirmed: true };

export const petListingId = (source: PetSource, year: number, city: string, species: PetSpecies, slot: number) =>
  `pet-${source}-${year}-${city}-${species}-${slot}`;

export function normalizePetName(input: unknown) {
  if (typeof input !== 'string' || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(input)) return null;
  const name = input.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' ');
  return /[\p{L}\p{N}]/u.test(name) && [...name].length <= petNameLimit ? name : null;
}
