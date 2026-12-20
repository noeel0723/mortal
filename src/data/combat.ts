import type {
  CombatDiscipline,
  CombatInjuryKind,
  FightGameplan,
  FightStance,
  PromotionTier,
  WeightClass,
} from '../engine/combatTypes.ts';
import type { IllnessId } from '../engine/healthTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const combatMinimumAge = 18;
export const combatMinimumSkill = 35;
export const combatMinimumHealth = 55;
export const combatMaxCampsPerYear = 2;
export const combatMaxFightsPerYear = 2;

export const disciplineSpecs: Record<CombatDiscipline, {
  id: CombatDiscipline;
  name: string;
  shortName: string;
  icon: Emoji;
  secondaryLabel: string;
  grappleLabel: string;
  maxRounds: number;
  titleRounds: number;
  description: string;
}> = {
  mma: {
    id: 'mma',
    name: 'Mixed Martial Arts (MMA)',
    shortName: 'MMA',
    icon: 'martialArts',
    secondaryLabel: 'Grappling',
    grappleLabel: 'Grapple & Submit',
    maxRounds: 3,
    titleRounds: 5,
    description: 'Cage fighting with striking, takedowns, and submissions.',
  },
  boxing: {
    id: 'boxing',
    name: 'Professional Boxing',
    shortName: 'Boxing',
    icon: 'martialArts',
    secondaryLabel: 'Footwork',
    grappleLabel: 'Clinch & Counter',
    maxRounds: 8,
    titleRounds: 12,
    description: 'Championship ring boxing built on power, speed, and footwork.',
  },
};

export const weightClassSpecs: Record<WeightClass, {
  id: WeightClass;
  label: string;
  limit: string;
  koFactor: number;
}> = {
  lightweight: { id: 'lightweight', label: 'Lightweight', limit: '155 lb / 70 kg', koFactor: 0.92 },
  welterweight: { id: 'welterweight', label: 'Welterweight', limit: '170 lb / 77 kg', koFactor: 1.0 },
  middleweight: { id: 'middleweight', label: 'Middleweight', limit: '185 lb / 84 kg', koFactor: 1.08 },
  heavyweight: { id: 'heavyweight', label: 'Heavyweight', limit: '205+ lb / 93+ kg', koFactor: 1.24 },
};

export const promotionSpecs: Record<PromotionTier, {
  id: PromotionTier;
  name: string;
  minWins: number;
  minOvr: number;
  purseMin: number;
  purseMax: number;
  ppvCap: number;
  opponentRange: readonly [number, number];
  detail: string;
}> = {
  regional: {
    id: 'regional',
    name: 'Regional Fight Circuit',
    minWins: 0,
    minOvr: 0,
    purseMin: 45_000, // $450
    purseMax: 110_000, // $1,100
    ppvCap: 0,
    opponentRange: [38, 60],
    detail: 'Build your pro record on local cards.',
  },
  national: {
    id: 'national',
    name: 'National Pro Promotion',
    minWins: 3,
    minOvr: 55,
    purseMin: 150_000, // $1,500
    purseMax: 380_000, // $3,800
    ppvCap: 80_000, // $800
    opponentRange: [56, 76],
    detail: 'Televised bouts with national rankings.',
  },
  global: {
    id: 'global',
    name: 'Global Championship',
    minWins: 6,
    minOvr: 72,
    purseMin: 450_000, // $4,500
    purseMax: 1_050_000, // $10,500
    ppvCap: 600_000, // $6,000 PPV bonus for champions/stars
    opponentRange: [72, 93],
    detail: 'World title belts, PPV bonuses & global Fame.',
  },
};

export const fightStanceSpecs: Record<FightStance, {
  id: FightStance;
  label: string;
  detail: string;
}> = {
  respectful: { id: 'respectful', label: 'Respectful', detail: 'Steady focus · Low drama.' },
  'trash-talk': { id: 'trash-talk', label: 'Trash Talk', detail: '+Hype & PPV · Scandal risk.' },
  'weight-cut': { id: 'weight-cut', label: 'Hard Weight Cut', detail: '+KO power · −Cardio & Health.' },
};

export const fightGameplanSpecs: Record<FightGameplan, {
  id: FightGameplan;
  label: string;
  detail: string;
}> = {
  ko: { id: 'ko', label: 'Go for KO', detail: 'High KO upside · Counter risk.' },
  points: { id: 'points', label: 'Technical Points', detail: 'Steady control · Lower damage.' },
  grapple: { id: 'grapple', label: 'Grapple / Clinch', detail: 'Control pace · Safer chin.' },
};

export const combatInjuries: Record<CombatInjuryKind, {
  name: string;
  severity: 'minor' | 'moderate' | 'major';
  illness: IllnessId;
}> = {
  'rib-strain': { name: 'Bruised ribs', severity: 'minor', illness: 'muscle-strain' },
  'ankle-sprain': { name: 'Sprained ankle', severity: 'minor', illness: 'ankle-sprain' },
  concussion: { name: 'Post-fight concussion', severity: 'moderate', illness: 'migraine' },
  'knee-ligament': { name: 'Knee ligament tear', severity: 'major', illness: 'ligament-injury' },
  'hand-fracture': { name: 'Hand fracture', severity: 'major', illness: 'fracture' },
};

export const opponentFirstNames = [
  'Dante', 'Viktor', 'Mateo', 'Kenji', 'Carlos', 'Bram', 'Rico', 'Soren',
  'Tariq', 'Liam', 'Hector', 'Ivan', 'Jae', 'Noah', 'Caleb', 'Milo',
  'Elena', 'Sora', 'Nadia', 'Valeria', 'Tessa', 'Maya', 'Freya', 'Kira',
] as const;

export const opponentLastNames = [
  'Mendez', 'Volkov', 'Silva', 'Tanaka', 'Kovacs', 'Vega', 'Reyes', 'Novak',
  'Sterling', 'Okafor', 'Cruz', 'Lindholm', 'Santos', 'Moreau', 'Park', 'Hayes',
  'Ramos', 'Petrov', 'Bauer', 'Costa', 'Nakamura', 'Diaz', 'Cole', 'Sato',
] as const;

export const nicknameSuggestions = [
  'The Viper',
  'Iron Fist',
  'Nightmare',
  'The Phantom',
  'Lightning',
  'Red Dragon',
] as const;
