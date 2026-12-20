export const combatDisciplines = ['mma', 'boxing'] as const;
export type CombatDiscipline = typeof combatDisciplines[number];

export const weightClasses = ['lightweight', 'welterweight', 'middleweight', 'heavyweight'] as const;
export type WeightClass = typeof weightClasses[number];

export const promotionTiers = ['regional', 'national', 'global'] as const;
export type PromotionTier = typeof promotionTiers[number];

export const combatTrainingFocuses = ['striking', 'secondary', 'cardio', 'iq'] as const;
export type CombatTrainingFocus = typeof combatTrainingFocuses[number];

export const fightStances = ['respectful', 'trash-talk', 'weight-cut'] as const;
export type FightStance = typeof fightStances[number];

export const fightGameplans = ['ko', 'points', 'grapple'] as const;
export type FightGameplan = typeof fightGameplans[number];

export const boutSlots = ['tune-up', 'contender', 'title'] as const;
export type BoutSlot = typeof boutSlots[number];

export const fightResults = ['win', 'loss', 'draw'] as const;
export type FightResult = typeof fightResults[number];

export const fightMethods = ['KO/TKO', 'Submission', 'Decision'] as const;
export type FightMethod = typeof fightMethods[number];

export const combatInjuryKinds = ['rib-strain', 'hand-fracture', 'knee-ligament', 'ankle-sprain', 'concussion'] as const;
export type CombatInjuryKind = typeof combatInjuryKinds[number];

export type CombatAttributes = {
  striking: number;  // 0–100
  secondary: number; // Grappling (MMA) or Footwork (Boxing), 0–100
  cardio: number;    // 0–100
  iq: number;        // Fight IQ, 0–100
};

export type FightRecordEntry = {
  id: string;
  year: number;
  opponent: string;
  opponentOvr: number;
  promotion: PromotionTier;
  weightClass: WeightClass;
  slot: BoutSlot;
  result: FightResult;
  method: FightMethod;
  round: number;
  purse: number; // net cents earned
  titleBout?: boolean;
};

export type CombatInjuryRef = {
  kind: CombatInjuryKind;
  caseId: string;
  year: number;
};

export type CombatState = {
  discipline: CombatDiscipline;
  nickname: string;
  weightClass: WeightClass;
  promotion: PromotionTier;
  startedYear: number;
  retiredYear?: number;
  hallOfFame?: boolean;
  attributes: CombatAttributes;
  sharpness: number; // 0–100 fight camp readiness
  hype: number;      // 0–100 star power / PPV appeal
  wear: number;      // 0–100 accumulated damage
  ranking: number | null; // 1–15 when ranked, null when unranked, 0 when champion
  championships: Partial<Record<WeightClass, number>>; // title defenses per weight class (0 = won belt, 1+ = defenses)
  beltHeld: WeightClass | null;
  wins: number;
  losses: number;
  draws: number;
  koWins: number;
  subWins: number;
  careerEarnings: number;
  history: FightRecordEntry[];
  injury?: CombatInjuryRef;
  annual?: {
    year: number;
    camps: number;
    fights: number;
  };
};

export type CombatAction =
  | { type: 'combat-debut'; discipline: CombatDiscipline; weightClass: WeightClass; nickname?: string }
  | { type: 'combat-camp'; focus: CombatTrainingFocus }
  | { type: 'combat-fight'; slot: BoutSlot; stance: FightStance; gameplan: FightGameplan }
  | { type: 'combat-promote'; tier: PromotionTier }
  | { type: 'combat-weight-class'; weightClass: WeightClass }
  | { type: 'combat-retire' };
