import type { SkillId } from './skills.ts';
import type { Effect } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

export const houseAmenityIds = [
  'pool',
  'gym',
  'gaming-room',
  'home-cinema',
  'private-spa',
  'music-studio',
  'library-study',
  'chef-kitchen',
  'art-studio',
  'rooftop-lounge',
  'basketball-court',
] as const;
export type HouseAmenityId = typeof houseAmenityIds[number];

export type HouseAmenitySpec = {
  id: HouseAmenityId;
  name: string;
  icon: Emoji;
  costRate: number;      // fraction of local house price
  minCost: number;       // floor in cents (100 = $1)
  valueBoostBps: number; // basis points added to house valuation (1000 = +10%)
  tagline: string;
  activityLabel: string;
  activityOutcome: string;
  effects: Effect;
  skill?: { id: SkillId; amount: number };
};

export const houseAmenitySpecs: Record<HouseAmenityId, HouseAmenitySpec> = {
  pool: {
    id: 'pool',
    name: 'Swimming Pool',
    icon: 'swimming',
    costRate: 0.14,
    minCost: 12_000,
    valueBoostBps: 1200, // +12% house value
    tagline: '+12% value · Swim & unwind',
    activityLabel: 'Swim in Pool',
    activityOutcome: 'I swam laps in my private pool and lounged in the sun afterward.',
    effects: { happiness: 6, health: 5, athleticism: 3, stress: -6 },
    skill: { id: 'swimming', amount: 3 },
  },
  gym: {
    id: 'gym',
    name: 'Home Gym',
    icon: 'fitness',
    costRate: 0.10,
    minCost: 9_000,
    valueBoostBps: 900, // +9% house value
    tagline: '+9% value · Strength & cardio',
    activityLabel: 'Work Out in Home Gym',
    activityOutcome: 'I hit a focused strength and conditioning session in my private home gym.',
    effects: { health: 5, athleticism: 4, discipline: 2, stress: -4 },
    skill: { id: 'fitness', amount: 3 },
  },
  'gaming-room': {
    id: 'gaming-room',
    name: 'Gaming Room',
    icon: 'laptop',
    costRate: 0.08,
    minCost: 7_500,
    valueBoostBps: 700, // +7% house value
    tagline: '+7% value · Custom rigs & screens',
    activityLabel: 'Play in Gaming Room',
    activityOutcome: 'I lost track of time in my gaming room and completely unwound.',
    effects: { happiness: 8, creativity: 2, stress: -8 },
    skill: { id: 'programming', amount: 1 },
  },
  'home-cinema': {
    id: 'home-cinema',
    name: 'Home Cinema',
    icon: 'cinema',
    costRate: 0.11,
    minCost: 11_000,
    valueBoostBps: 1000, // +10% house value
    tagline: '+10% value · Private theater',
    activityLabel: 'Host Private Screening',
    activityOutcome: 'I dimmed the lights in my home cinema for a double feature with surround sound.',
    effects: { happiness: 7, creativity: 2, stress: -7 },
  },
  'private-spa': {
    id: 'private-spa',
    name: 'Private Spa & Sauna',
    icon: 'massage',
    costRate: 0.13,
    minCost: 14_000,
    valueBoostBps: 1100, // +11% house value
    tagline: '+11% value · Sauna & wellness',
    activityLabel: 'Relax in Private Spa',
    activityOutcome: 'I spent a quiet evening in my home sauna and spa, feeling completely refreshed.',
    effects: { health: 6, happiness: 6, looks: 2, stress: -10 },
  },
  'music-studio': {
    id: 'music-studio',
    name: 'Music Studio',
    icon: 'music',
    costRate: 0.09,
    minCost: 9_500,
    valueBoostBps: 900, // +9% house value
    tagline: '+9% value · Soundproof recording room',
    activityLabel: 'Record in Music Studio',
    activityOutcome: 'I laid down vocals and mixed fresh tracks in my soundproof home studio.',
    effects: { happiness: 6, creativity: 4, stress: -5 },
    skill: { id: 'singing', amount: 3 },
  },
  'library-study': {
    id: 'library-study',
    name: 'Private Library',
    icon: 'library',
    costRate: 0.07,
    minCost: 6_500,
    valueBoostBps: 700, // +7% house value
    tagline: '+7% value · Quiet reading & study',
    activityLabel: 'Read in Private Library',
    activityOutcome: 'I spent a calm afternoon reading and taking notes in my private library.',
    effects: { smarts: 5, discipline: 3, stress: -5 },
    skill: { id: 'writing', amount: 2 },
  },
  'chef-kitchen': {
    id: 'chef-kitchen',
    name: 'Chef’s Kitchen',
    icon: 'cooking',
    costRate: 0.09,
    minCost: 8_500,
    valueBoostBps: 800, // +8% house value
    tagline: '+8% value · Gourmet kitchen island',
    activityLabel: 'Cook in Chef’s Kitchen',
    activityOutcome: 'I prepared a restaurant-grade meal from scratch in my chef’s kitchen.',
    effects: { health: 4, happiness: 6, creativity: 2, stress: -4 },
    skill: { id: 'cooking', amount: 3 },
  },
  'art-studio': {
    id: 'art-studio',
    name: 'Art & Photo Studio',
    icon: 'art',
    costRate: 0.08,
    minCost: 7_000,
    valueBoostBps: 700, // +7% house value
    tagline: '+7% value · Daylight creative loft',
    activityLabel: 'Create in Home Studio',
    activityOutcome: 'I spent hours painting and shooting portraits in my sunlit home studio.',
    effects: { creativity: 5, happiness: 6, stress: -6 },
    skill: { id: 'painting', amount: 3 },
  },
  'rooftop-lounge': {
    id: 'rooftop-lounge',
    name: 'Rooftop Lounge & Bar',
    icon: 'cocktail',
    costRate: 0.12,
    minCost: 13_000,
    valueBoostBps: 1100, // +11% house value
    tagline: '+11% value · Skyline terrace & bar',
    activityLabel: 'Unwind at Rooftop Lounge',
    activityOutcome: 'I poured a drink and took in the city skyline from my private rooftop lounge.',
    effects: { happiness: 8, charisma: 3, stress: -8 },
  },
  'basketball-court': {
    id: 'basketball-court',
    name: 'Private Basketball Court',
    icon: 'basketball',
    costRate: 0.11,
    minCost: 11_500,
    valueBoostBps: 1000, // +10% house value
    tagline: '+10% value · Backyard half-court',
    activityLabel: 'Shoot Hoops at Home',
    activityOutcome: 'I ran drills and sank jump shots on my private backyard court.',
    effects: { health: 5, athleticism: 5, happiness: 5, stress: -5 },
    skill: { id: 'basketball', amount: 3 },
  },
};

export function isHouseAmenityId(value: unknown): value is HouseAmenityId {
  return typeof value === 'string' && Object.hasOwn(houseAmenitySpecs, value);
}
