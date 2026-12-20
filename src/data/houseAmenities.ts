import type { SkillId } from './skills.ts';
import type { Effect } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

export const houseAmenityIds = ['pool', 'gym', 'gaming-room', 'home-cinema', 'private-spa'] as const;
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
    tagline: '+12% home value · Swim & unwind anytime.',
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
    tagline: '+9% home value · Private strength & cardio.',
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
    tagline: '+7% home value · Custom rigs & big screens.',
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
    tagline: '+10% home value · Recliner theater & surround sound.',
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
    tagline: '+11% home value · Sauna & wellness retreat.',
    activityLabel: 'Relax in Private Spa',
    activityOutcome: 'I spent a quiet evening in my home sauna and spa, feeling completely refreshed.',
    effects: { health: 6, happiness: 6, looks: 2, stress: -10 },
  },
};

export function isHouseAmenityId(value: unknown): value is HouseAmenityId {
  return typeof value === 'string' && Object.hasOwn(houseAmenitySpecs, value);
}
