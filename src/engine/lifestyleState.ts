import { isSchoolClubId, schoolClub } from '../data/schoolClubs.ts';
import { physicalSkill } from '../data/skills.ts';
import type { SkillId } from '../data/skills.ts';
import { talentSpecFor } from '../data/talents.ts';
import type { City, Life } from './types.ts';

export const routines = {
  physical: { gentle: 'Gentle movement', regular: 'Regular exercise', intensive: 'Intensive training' },
  nutrition: { balanced: 'Balanced diet', vegetarian: 'Vegetarian diet', vegan: 'Vegan diet', protein: 'High-protein diet',
    'home-cooked': 'Home-cooked meals', convenience: 'Convenience food', unrestricted: 'Unrestricted diet' },
  sleep: { consistent: 'Consistent routine', irregular: 'Irregular pattern', insufficient: 'Frequently insufficient', variable: 'Variable schedule' },
  coping: { reflective: 'Regular reflection', mindfulness: 'Mindfulness routine', breaks: 'Regular breaks' },
  recreation: { indoors: 'Indoor hobbies', outdoors: 'Time outdoors', mixed: 'Varied recreation' },
} as const;
export type Habit = keyof typeof routines;
export type GymId = 'community' | 'standard' | 'premium';
export const gyms = {
  community: { label: 'Community Gym', fee: 1400, facilities: 'Weights and exercise room' },
  standard: { label: 'Standard Fitness Center', fee: 3200, facilities: 'Weights, exercise room and pool' },
  premium: { label: 'Premium Fitness Center', fee: 5400, facilities: 'Weights, pool and coaching facilities' },
} as const;
export const trainingActivities = {
  strength: { label: 'Strength Training', age: 13, exertion: 16, fee: 180, gains: [3, 1, 0] },
  cardio: { label: 'Cardio Training', age: 10, exertion: 15, fee: 0, gains: [0, 3, 1] },
  yoga: { label: 'Yoga and Stretching', age: 8, exertion: 6, fee: 0, gains: [0, 0, 3] },
  cycling: { label: 'Cycling', age: 8, exertion: 13, fee: 140, gains: [0, 3, 1] },
  swimming: { label: 'Swimming', age: 6, exertion: 14, fee: 220, gains: [1, 3, 1] },
  home: { label: 'Home Workout', age: 8, exertion: 9, fee: 0, gains: [2, 1, 1] },
} as const;
export type TrainingActivity = keyof typeof trainingActivities;
export const leisure = {
  music: { label: 'Listen to Music', age: 4, fee: 0, outdoors: false, interests: ['singing', 'piano', 'guitar'] },
  games: { label: 'Play Video Games', age: 6, fee: 0, outdoors: false, interests: ['chess', 'programming'] },
  museum: { label: 'Visit an Art Museum', age: 6, fee: 450, outdoors: false, interests: ['painting', 'drawing', 'photography'] },
  nature: { label: 'Enjoy Nature', age: 5, fee: 0, outdoors: true, interests: ['photography', 'running'] },
  gardening: { label: 'Garden', age: 6, fee: 0, outdoors: true, interests: ['cooking', 'drawing'] },
  'personal-day': { label: 'Take a Personal Day', age: 13, fee: 0, outdoors: false, interests: [] },
  spa: { label: 'Visit a Spa', age: 16, fee: 1100, outdoors: false, interests: [] },
  journal: { label: 'Personal Journaling', age: 8, fee: 0, outdoors: false, interests: ['writing'] },
  mindfulness: { label: 'Practice Mindfulness', age: 8, fee: 0, outdoors: false, interests: [] },
  hobby: { label: 'Enjoy a Hobby', age: 6, fee: 0, outdoors: false, interests: [] },
} as const;
export type LeisureId = keyof typeof leisure;
export const habitKeys = Object.keys(routines) as Habit[];
export const foodExpenseFactors: Readonly<Record<string, number>> = { 'home-cooked': .95, convenience: 1.08, protein: 1.04 };
export const historyLimit = 32;
export const leisureLimit = 6;
export const recreationLimit = 24;
export const lifestyleContactLimit = 16;
export type HabitState = { choice: string; since: number; last?: number; consistency: number; streak: number; best: number; interruptions: number };
export type LifestyleYear = { year: number; health: number; conditioning: number; stress: number; happiness: number; sleep: number; nutrition: number;
  consistency: number; activity: number; costs: number; milestone?: string };
export type LifestyleState = {
  strength: number; endurance: number; mobility: number; recovery: number; sleep: number; nutrition: number; strain: number;
  habits: Partial<Record<Habit, HabitState>>; history: LifestyleYear[];
  achievements?: { id: string; year: number }[];
  gym?: { id: GymId; city: City; since: number; paid: number; paidFee: number; auto: boolean; status: 'active' | 'suspended' | 'cancelled' };
  current: { training: number; leisure: number; recreation?: number; costs: number; participation: Partial<Record<Habit, number>> };
  contacts: Record<string, { activity: number; readiness: number; year: number }>;
};

export type LifestyleAction =
  | { type: 'lifestyle-routine'; habit: Habit; choice?: string }
  | { type: 'fitness-session'; session: TrainingActivity }
  | { type: 'gym'; change: 'join'; provider: GymId }
  | { type: 'gym'; change: 'renew' | 'cancel' | 'toggle' }
  | { type: 'personal-leisure'; activity: LeisureId }
  | { type: 'lifestyle-together'; person: string; activity: 'walk' | 'exercise' | 'meal' | 'outing' | 'support' };

export function initialLifestyle(life: Pick<Life, 'character'>): LifestyleState {
  const { athleticism, health } = life.character.attributes;
  const baseline = Math.round(26 + athleticism * .29);
  const boost = talentSpecFor(life.character.talent)?.lifestyleBoost;
  return {
    strength: Math.min(95, baseline + (boost?.strength ?? 0)),
    endurance: Math.min(95, baseline + (boost?.endurance ?? 0)),
    mobility: Math.min(95, baseline + 4 + (boost?.mobility ?? 0)),
    recovery: Math.round(45 + health * .18),
    sleep: 60, nutrition: 57, strain: 0, habits: {}, history: [], contacts: {}, current: { training: 0, leisure: 0, costs: 0, participation: {} },
  };
}

export const conditioning = (state: LifestyleState) => Math.round((state.strength + state.endurance + state.mobility) / 3);
export const lifestyleReadiness = (life: Life) => life.lifestyle ? Math.round((life.lifestyle.sleep + life.lifestyle.recovery - 125) / 24) : 0;

export const physicalHealthMarkers = ['wellbeing:physical-health', 'wellbeing:walk-health'] as const;

export function physicalTrainingLoad(life: Life) {
  const sessions = life.skills.annual.sessions;
  const skills = (Object.keys(sessions) as SkillId[]).reduce((sum, skill) => sum + (physicalSkill(skill) ? sessions[skill] ?? 0 : 0), 0);
  const clubs = life.usedActions.filter((key) => {
    if (!key.startsWith('school-practice:')) return false;
    const club = key.slice(key.lastIndexOf(':') + 1);
    return isSchoolClubId(club) && (schoolClub(club).category === 'Sports' || club === 'dance');
  }).length;
  return skills + clubs + (life.lifestyle?.current.training ?? 0) + (life.skills.annual.lifestyle.exercise ?? 0);
}

export function trainingFatigueIssue(life: Life) {
  if (physicalTrainingLoad(life) >= 10) return 'You have reached this year’s physical training limit.';
  if (life.character.attributes.energy < 15) return 'You need more energy before training again.';
  return null;
}

export function cloneLifestyle(state: LifestyleState): LifestyleState {
  return { ...state, habits: Object.fromEntries(Object.entries(state.habits).map(([key, value]) => [key, { ...value }])), history: [...state.history],
    ...(state.achievements ? { achievements: [...state.achievements] } : {}),
    ...(state.gym ? { gym: { ...state.gym } } : {}), contacts: { ...state.contacts }, current: { ...state.current, participation: { ...state.current.participation } } };
}
