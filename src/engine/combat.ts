import {
  combatInjuries,
  combatMaxCampsPerYear,
  combatMaxFightsPerYear,
  combatMinimumAge,
  combatMinimumHealth,
  combatMinimumSkill,
  disciplineSpecs,
  fightStanceSpecs,
  opponentFirstNames,
  opponentLastNames,
  promotionSpecs,
  weightClassSpecs,
} from '../data/combat.ts';
import { hasTalent } from '../data/talents.ts';
import { money } from '../i18n/en.ts';
import { ceoIncomeTax } from './business.ts';
import { ensurePublicFame } from './fame.ts';
import { enqueueSportsAwardNotice } from './sportsAwards.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { canStartIllness, startIllness } from './health.ts';
import { caseId, playerPatient } from './healthTypes.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { medicalMobilityIssue, onMedicalLeave } from './medicalFunction.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { incidentalPractice, skillAt, skillRandom } from './skills.ts';
import { currentSportsContract } from './sportsTypes.ts';
import type {
  BoutSlot,
  CombatAction,
  CombatAttributes,
  CombatInjuryKind,
  CombatState,
  FightMethod,
  FightRecordEntry,
  FightResult,
  PromotionTier,
} from './combatTypes.ts';
import type { Life } from './types.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export function cloneCombat(state: CombatState): CombatState {
  return {
    ...state,
    attributes: { ...state.attributes },
    championships: { ...state.championships },
    history: state.history.map((item) => ({ ...item })),
    ...(state.injury && { injury: { ...state.injury } }),
    ...(state.annual && { annual: { ...state.annual } }),
  };
}

export function activeCombatCareer(life: Life): CombatState | undefined {
  const combat = life.combat;
  return combat && combat.retiredYear === undefined && !life.character.causeOfDeath ? combat : undefined;
}

export function combatOverall(life: Life, attrs?: CombatAttributes): number {
  const a = attrs ?? life.combat?.attributes;
  if (!a) {
    const skill = skillAt(life, 'martial-arts').proficiency;
    const { athleticism, health, discipline } = life.character.attributes;
    return clampRange(skill * 0.5 + athleticism * 0.25 + discipline * 0.15 + health * 0.1, 0, 100);
  }
  const wearPenalty = Math.max(0, (life.combat?.wear ?? 0) - 55) * 0.16;
  const agePenalty = Math.max(0, life.character.age - 34) * 1.1;
  return clampRange(
    a.striking * 0.30 + a.secondary * 0.28 + a.cardio * 0.22 + a.iq * 0.20 - wearPenalty - agePenalty,
    10,
    99,
  );
}

export function combatRecordText(combat: Pick<CombatState, 'wins' | 'losses' | 'draws' | 'koWins'>): string {
  const base = combat.draws > 0 ? `${combat.wins}-${combat.losses}-${combat.draws}` : `${combat.wins}-${combat.losses}`;
  return combat.koWins > 0 ? `${base} (${combat.koWins} KO)` : base;
}

export function combatWeeklyHours(life: Life): number {
  const combat = activeCombatCareer(life);
  if (!combat) return 0;
  return combat.promotion === 'global' ? 38 : 32;
}

export function activeCombatInjury(life: Life) {
  const injury = life.combat?.injury;
  if (!injury) return undefined;
  const condition = life.illnesses.find(
    (item) => item.patient === playerPatient && caseId(item) === injury.caseId && item.status !== 'remission',
  );
  return condition ? { injury, condition, definition: combatInjuries[injury.kind] } : undefined;
}

export function combatInjuryBlock(life: Life): string | null {
  const current = activeCombatInjury(life);
  if (!current) return null;
  const threshold = current.definition.severity === 'minor' ? 45 : 70;
  return (current.condition.clinical?.progress ?? 0) < threshold
    ? `Recover from your ${current.definition.name.toLowerCase()} (visit Doctor) first.`
    : null;
}

function ensureAnnual(combat: CombatState, year: number) {
  if (combat.annual?.year !== year) {
    combat.annual = { year, camps: 0, fights: 0 };
  }
  return combat.annual;
}

export type BoutOffer = {
  slot: BoutSlot;
  opponent: string;
  opponentOvr: number;
  opponentRecord: string;
  titleBout: boolean;
  isDefense: boolean;
  estimatedPurse: number;
  estimatedPpv: number;
};

export function combatPurseEstimate(life: Life, slot: BoutSlot): { basePurse: number; ppvBonus: number } {
  const combat = life.combat;
  if (!combat) return { basePurse: 0, ppvBonus: 0 };
  const promo = promotionSpecs[combat.promotion];
  const ovr = combatOverall(life);
  const share = Math.max(0, Math.min(1, (ovr - 40) / 55 + combat.hype / 260));
  const slotMult = slot === 'title' ? 1.45 : slot === 'contender' ? 1.08 : 0.82;
  const rawBase = Math.round((promo.purseMin + (promo.purseMax - promo.purseMin) * share) * slotMult);
  const basePurse = localExpense(life.world, life.character.city, rawBase);
  const eligiblePpv = promo.ppvCap > 0 && (slot === 'title' || combat.hype >= 55);
  const ppvShare = Math.max(0, Math.min(1, combat.hype / 100 + (slot === 'title' ? 0.25 : 0)));
  const ppvBonus = eligiblePpv ? localExpense(life.world, life.character.city, Math.round(promo.ppvCap * ppvShare * 0.7)) : 0;
  return { basePurse, ppvBonus };
}

export function availableCombatBouts(life: Life): BoutOffer[] {
  const combat = activeCombatCareer(life);
  if (!combat) return [];
  const promo = promotionSpecs[combat.promotion];
  const annualFights = combat.annual?.year === life.year ? combat.annual.fights : 0;
  const [minOvr, maxOvr] = promo.opponentRange;
  const playerOvr = combatOverall(life);
  const canTitle = combat.promotion !== 'regional' && (combat.beltHeld === combat.weightClass || (combat.ranking !== null && combat.ranking <= 3));
  const slots: BoutSlot[] = canTitle ? ['tune-up', 'contender', 'title'] : ['tune-up', 'contender'];

  return slots.map((slot) => {
    const rng = skillRandom(life.seed, `combat-opp:${life.year}:${annualFights}:${combat.promotion}:${combat.weightClass}:${slot}`);
    const first = opponentFirstNames[rng.integer(0, opponentFirstNames.length - 1)]!;
    const last = opponentLastNames[rng.integer(0, opponentLastNames.length - 1)]!;
    const targetOvr = slot === 'tune-up'
      ? clampRange(Math.min(playerOvr - 4, minOvr + rng.integer(0, 10)), minOvr, maxOvr - 4)
      : slot === 'title'
        ? clampRange(maxOvr - rng.integer(0, 6), Math.max(minOvr + 6, playerOvr - 2), 95)
        : clampRange(Math.round((playerOvr + (minOvr + maxOvr) / 2) / 2) + rng.integer(-4, 5), minOvr, maxOvr);
    const oppWins = rng.integer(slot === 'title' ? 12 : 3, slot === 'title' ? 24 : 16);
    const oppLosses = rng.integer(slot === 'title' ? 0 : 1, slot === 'title' ? 4 : 7);
    const { basePurse, ppvBonus } = combatPurseEstimate(life, slot);
    return {
      slot,
      opponent: `${first} ${last}`,
      opponentOvr: targetOvr,
      opponentRecord: `${oppWins}-${oppLosses}`,
      titleBout: slot === 'title',
      isDefense: slot === 'title' && combat.beltHeld === combat.weightClass,
      estimatedPurse: basePurse,
      estimatedPpv: ppvBonus,
    };
  });
}

export function combatRequiredSkill(life: Life): number {
  return hasTalent(life, 'combat') ? 25 : combatMinimumSkill;
}

export function combatDebutIssues(life: Life): string[] {
  const issues: string[] = [];
  if (life.character.causeOfDeath) return ['This life has ended.'];
  if (life.combat) return ['You already have a combat sports career.'];
  if (activePrison(life)) return ['Unavailable while incarcerated.'];
  if (life.character.age < combatMinimumAge) issues.push(`Opens at age ${combatMinimumAge}.`);
  const skill = skillAt(life, 'martial-arts').proficiency;
  const required = combatRequiredSkill(life);
  if (skill < required) issues.push(`Reach ${required}% Martial Arts skill.`);
  if (life.character.attributes.health < combatMinimumHealth) issues.push(`Reach ${combatMinimumHealth}% Health.`);
  if (currentSportsContract(life)) issues.push('End your active team sports contract first.');
  return issues;
}

export function combatActionIssue(life: Life, action: CombatAction): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending event first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (life.travel?.active) return 'Return home before managing your fight career.';

  if (action.type === 'combat-debut') {
    const issues = combatDebutIssues(life);
    return issues[0] ?? null;
  }

  const combat = activeCombatCareer(life);
  if (!combat) return 'Start a Combat Sports career first.';
  const annual = combat.annual?.year === life.year ? combat.annual : { year: life.year, camps: 0, fights: 0 };

  switch (action.type) {
    case 'combat-camp': {
      const injuryBlock = combatInjuryBlock(life) ?? medicalMobilityIssue(life, 10);
      if (injuryBlock) return injuryBlock;
      if (onMedicalLeave(life) || life.character.attributes.health < 40) return 'Recover your health before Fight Camp.';
      if (life.character.attributes.energy < 25) return 'Rest before starting a Fight Camp.';
      if (annual.camps >= combatMaxCampsPerYear) return `Completed ${combatMaxCampsPerYear} Fight Camps this year.`;
      return null;
    }
    case 'combat-fight': {
      const injuryBlock = combatInjuryBlock(life) ?? medicalMobilityIssue(life, 12);
      if (injuryBlock) return injuryBlock;
      if (onMedicalLeave(life) || life.character.attributes.health < 45) return 'Recover your health before fighting.';
      if (life.character.attributes.energy < 30) return 'Rest before stepping into a fight.';
      if (annual.fights >= combatMaxFightsPerYear) return `Already fought ${combatMaxFightsPerYear} times this year.`;
      const bouts = availableCombatBouts(life);
      if (!bouts.some((b) => b.slot === action.slot)) return 'That bout is not available right now.';
      return null;
    }
    case 'combat-promote': {
      const order: PromotionTier[] = ['regional', 'national', 'global'];
      if (order.indexOf(action.tier) <= order.indexOf(combat.promotion)) return 'You are already at or above this tier.';
      const spec = promotionSpecs[action.tier];
      if (combat.wins < spec.minWins) return `Need at least ${spec.minWins} pro wins for ${spec.name}.`;
      if (combatOverall(life) < spec.minOvr) return `Need ${spec.minOvr} Fight Rating for ${spec.name}.`;
      return null;
    }
    case 'combat-weight-class': {
      if (combat.weightClass === action.weightClass) return 'Already fighting in that weight class.';
      return null;
    }
    case 'combat-retire':
      return null;
  }
}

function maybeRecordCombatInjury(life: Life, combat: CombatState, lostByKo: boolean, hardBout: boolean): string | undefined {
  if (activeCombatInjury(life)) return undefined;
  const rng = skillRandom(life.seed, `combat-injury:${life.year}:${combat.history.length}`);
  const baseRisk = Math.min(0.45, 0.06 + (lostByKo ? 0.16 : 0) + (hardBout ? 0.08 : 0) + Math.max(0, combat.wear - 40) * 0.004);
  const risk = hasTalent(life, 'combat') ? baseRisk * 0.75 : baseRisk;
  if (rng.next() >= risk) return undefined;

  const pool: CombatInjuryKind[] = lostByKo
    ? ['concussion', 'rib-strain', 'hand-fracture']
    : combat.discipline === 'mma'
      ? ['rib-strain', 'ankle-sprain', 'knee-ligament', 'hand-fracture']
      : ['rib-strain', 'hand-fracture', 'concussion'];
  const kind = pool[rng.integer(0, pool.length - 1)]!;
  const def = combatInjuries[kind];
  if (!canStartIllness(life, def.illness)) return undefined;
  const condition = startIllness(life, def.illness, undefined, undefined, false);
  if (!condition) return undefined;
  condition.level = def.severity === 'major' ? 'severe' : def.severity === 'moderate' ? 'moderate' : 'mild';
  if (def.illness === 'fracture') condition.urgent = true;
  combat.injury = { kind, caseId: caseId(condition), year: life.year };
  return def.name;
}

export function performCombatAction(life: Life, action: CombatAction): string | null {
  const issue = combatActionIssue(life, action);
  if (issue) return issue;

  if (action.type === 'combat-debut') {
    const skill = skillAt(life, 'martial-arts').proficiency;
    const { athleticism, discipline, smarts, health } = life.character.attributes;
    const rng = skillRandom(life.seed, `combat-debut:${life.year}:${action.discipline}`);
    const talentBoost = hasTalent(life, 'combat') ? 5 : 0;
    const base = skill * 0.55 + athleticism * 0.2 + discipline * 0.15 + health * 0.1 + talentBoost;
    const attributes: CombatAttributes = {
      striking: clampRange(base + rng.integer(-5, 7), 30, 86),
      secondary: clampRange(base + (action.discipline === 'boxing' ? athleticism * 0.08 : discipline * 0.08) + rng.integer(-6, 6), 28, 86),
      cardio: clampRange(health * 0.45 + athleticism * 0.35 + discipline * 0.2 + talentBoost * 0.6 + rng.integer(-5, 5), 35, 88),
      iq: clampRange(smarts * 0.45 + discipline * 0.35 + skill * 0.2 + talentBoost * 0.6 + rng.integer(-5, 5), 30, 86),
    };
    const nickname = (action.nickname ?? '').trim().slice(0, 28);
    life.combat = {
      discipline: action.discipline,
      nickname,
      weightClass: action.weightClass,
      promotion: 'regional',
      startedYear: life.year,
      attributes,
      sharpness: 55,
      hype: clampRange(14 + Math.round(life.character.attributes.charisma * 0.2), 10, 40),
      wear: 0,
      ranking: null,
      championships: {},
      beltHeld: null,
      wins: 0,
      losses: 0,
      draws: 0,
      koWins: 0,
      subWins: 0,
      careerEarnings: 0,
      history: [],
    };
    const disc = disciplineSpecs[action.discipline];
    recordNotice(
      life,
      'career',
      `${disc.shortName} Pro Debut`,
      `I turned pro in ${disc.shortName} (${weightClassSpecs[action.weightClass].label}) on the ${promotionSpecs.regional.name}.`,
      { happiness: 5 },
    ).meter = resultMeter('Fight Rating', 0, combatOverall(life));
    return null;
  }

  const combat = activeCombatCareer(life)!;
  const annual = ensureAnnual(combat, life.year);

  switch (action.type) {
    case 'combat-camp': {
      annual.camps += 1;
      const rng = skillRandom(life.seed, `combat-camp:${life.year}:${annual.camps}:${action.focus}`);
      const before = combat.attributes[action.focus];
      const ageFactor = life.character.age <= 31 ? 1 : 0.6;
      const combatTalent = hasTalent(life, 'combat');
      const gain = Math.max(1, Math.round((2 + rng.integer(0, 3) + (combatTalent ? 1 : 0)) * ageFactor * (before >= 82 ? 0.65 : 1)));
      combat.attributes[action.focus] = clampRange(before + gain, 0, 99);
      combat.sharpness = clamp(combat.sharpness + (combatTalent ? 22 : 18));
      life.character.attributes.energy = clamp(life.character.attributes.energy - 10);
      incidentalPractice(life, 'martial-arts', 3, 98);
      const disc = disciplineSpecs[combat.discipline];
      const focusLabel = action.focus === 'striking' ? 'Striking' : action.focus === 'secondary' ? disc.secondaryLabel : action.focus === 'cardio' ? 'Cardio' : 'Fight IQ';
      recordNotice(
        life,
        'career',
        `${focusLabel} Camp Complete`,
        `Sharpened my ${focusLabel.toLowerCase()} in Fight Camp (+${combat.attributes[action.focus] - before} ${focusLabel}, Sharpness ${combat.sharpness}%).`,
      ).meter = resultMeter(focusLabel, before, combat.attributes[action.focus]);
      return null;
    }

    case 'combat-fight': {
      const bout = availableCombatBouts(life).find((b) => b.slot === action.slot)!;
      annual.fights += 1;
      const rng = skillRandom(life.seed, `combat-bout:${life.year}:${annual.fights}:${bout.opponent}`);
      const disc = disciplineSpecs[combat.discipline];
      const wc = weightClassSpecs[combat.weightClass];

      // Pre-fight stance effects
      let powerMod = 0;
      let cardioMod = 0;
      if (action.stance === 'trash-talk') {
        combat.hype = clamp(combat.hype + 10);
        if (life.fame) {
          life.fame.hype = clamp(life.fame.hype + 6);
          if (rng.next() < 0.35) life.fame.scandalHeat = clamp(life.fame.scandalHeat + 8);
        }
      } else if (action.stance === 'weight-cut') {
        powerMod = 6;
        cardioMod = -7;
        life.character.attributes.health = clamp(life.character.attributes.health - 4);
      }

      // Gameplan modifiers
      const gameplanEdge = action.gameplan === 'ko'
        ? (combat.attributes.striking - 65) * 0.14 + powerMod
        : action.gameplan === 'grapple'
          ? (combat.attributes.secondary - 65) * 0.16
          : (combat.attributes.iq + combat.attributes.cardio - 130) * 0.09;

      const playerOvr = combatOverall(life);
      const sharpBonus = (combat.sharpness - 55) * 0.16;
      const scoreDiff = playerOvr + sharpBonus + gameplanEdge + cardioMod - bout.opponentOvr + rng.integer(-11, 11);

      let result: FightResult;
      if (scoreDiff >= 2) result = 'win';
      else if (scoreDiff <= -3) result = 'loss';
      else result = rng.next() < 0.25 ? 'draw' : scoreDiff >= 0 ? 'win' : 'loss';

      const maxRounds = bout.titleBout ? disc.titleRounds : disc.maxRounds;
      let method: FightMethod = 'Decision';
      let round = maxRounds;
      const koChance = clampRange(
        Math.round((24 + (action.gameplan === 'ko' ? 18 : action.gameplan === 'grapple' ? -10 : -4) + Math.abs(scoreDiff) * 1.1) * wc.koFactor),
        8,
        75,
      );
      const subChance = combat.discipline === 'mma' ? (action.gameplan === 'grapple' ? 36 : 16) : 0;

      if (result !== 'draw') {
        const finishRoll = rng.next() * 100;
        if (finishRoll < koChance) {
          method = 'KO/TKO';
          round = rng.integer(1, maxRounds);
        } else if (finishRoll < koChance + subChance) {
          method = 'Submission';
          round = rng.integer(1, maxRounds);
        }
      }

      // Purse, win bonus, PPV & taxes
      const { basePurse, ppvBonus } = combatPurseEstimate(life, action.slot);
      const stancePpvBoost = action.stance === 'trash-talk' ? 1.18 : 1;
      const winBonus = result === 'win' ? Math.round(basePurse * 0.30) : 0;
      const finishBonus = result === 'win' && method !== 'Decision' && combat.promotion === 'global'
        ? localExpense(life.world, life.character.city, 120_000)
        : 0;
      const gross = Math.round(basePurse + winBonus + ppvBonus * stancePpvBoost + finishBonus);
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = Math.max(0, gross - tax);
      if (gross > 0) {
        postTransaction(life, `${disc.shortName} purse vs ${bout.opponent}`, gross, 'salary');
        if (tax > 0) postTransaction(life, 'Income tax on fight purse', -tax, 'tax');
      }

      // Record, ranking, belt, hype, wear & health
      combat.careerEarnings += net;
      if (result === 'win') {
        combat.wins += 1;
        if (method === 'KO/TKO') combat.koWins += 1;
        if (method === 'Submission') combat.subWins += 1;
        combat.hype = clamp(combat.hype + (method !== 'Decision' ? 10 : 5) + (bout.titleBout ? 12 : 0));
      } else if (result === 'loss') {
        combat.losses += 1;
        combat.hype = clamp(combat.hype - (method === 'KO/TKO' ? 10 : 6));
      } else {
        combat.draws += 1;
      }

      let beltNote = '';
      if (bout.titleBout) {
        if (result === 'win') {
          const prevDefenses = combat.championships[combat.weightClass];
          combat.championships[combat.weightClass] = prevDefenses === undefined ? 0 : prevDefenses + 1;
          combat.beltHeld = combat.weightClass;
          combat.ranking = 0;
          beltNote = bout.isDefense
            ? ` Defended the ${weightClassSpecs[combat.weightClass].label} title!`
            : ` Won the ${weightClassSpecs[combat.weightClass].label} Championship belt!`;
        } else if (result === 'loss' && combat.beltHeld === combat.weightClass) {
          combat.beltHeld = null;
          combat.ranking = 2;
          beltNote = ' Lost the championship belt.';
        }
      } else if (combat.promotion !== 'regional' && combat.beltHeld !== combat.weightClass) {
        const curRank = combat.ranking ?? 16;
        if (result === 'win') {
          combat.ranking = Math.max(1, curRank - (action.slot === 'contender' ? 4 : 2));
        } else if (result === 'loss') {
          combat.ranking = curRank >= 15 ? null : Math.min(15, curRank + 3);
        }
      }

      const lostByKo = result === 'loss' && method === 'KO/TKO';
      const wearGain = lostByKo ? 11 : result === 'loss' ? 6 : method === 'Decision' ? 5 : 3;
      combat.wear = clamp(combat.wear + wearGain);
      combat.sharpness = clamp(combat.sharpness - 20);
      life.character.attributes.energy = clamp(life.character.attributes.energy - 18);
      life.character.attributes.health = clamp(life.character.attributes.health - (lostByKo ? 10 : result === 'loss' ? 6 : 3));
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + (result === 'win' ? 8 : -6));
      life.character.attributes.reputation = clamp(life.character.attributes.reputation + (result === 'win' ? (bout.titleBout ? 8 : 3) : -2));
      incidentalPractice(life, 'martial-arts', 2, 98);

      // Fame crossover (initializes public fame automatically at Global Championship)
      if (result === 'win' && combat.promotion === 'global') {
        const fame = ensurePublicFame(life);
        if (fame) {
          const boost = bout.titleBout ? 16 : method !== 'Decision' ? 9 : 6;
          fame.fame = clamp(fame.fame + boost);
          fame.hype = clamp(fame.hype + boost + 4);
          fame.followers += bout.titleBout ? 55_000 : 18_000;
          fame.lastActiveYear = life.year;
        }
      }

      // Medical injury roll
      const injuryName = maybeRecordCombatInjury(life, combat, lostByKo, method === 'Decision' || action.slot === 'title');

      const entry: FightRecordEntry = {
        id: `bout-${life.year}-${combat.history.length + 1}`,
        year: life.year,
        opponent: bout.opponent,
        opponentOvr: bout.opponentOvr,
        promotion: combat.promotion,
        weightClass: combat.weightClass,
        slot: action.slot,
        result,
        method,
        round,
        purse: net,
        ...(bout.titleBout && { titleBout: true }),
      };
      combat.history = [...combat.history.slice(-39), entry];

      const outcomeTitle = result === 'win'
        ? (bout.titleBout ? (bout.isDefense ? 'Title Defended!' : 'New World Champion!') : `Victory by ${method}!`)
        : result === 'loss'
          ? `Defeat by ${method}`
          : 'Fight Ends in a Draw';

      const story = `${fightStanceSpecs[action.stance].label} buildup vs ${bout.opponent} (${bout.opponentOvr} OVR). ` +
        `${result === 'win' ? 'Won' : result === 'loss' ? 'Lost' : 'Drew'} via ${method} in Round ${round}, netting ${money(net)}.${beltNote}` +
        (injuryName ? ` Suffered a ${injuryName.toLowerCase()} — check Doctor Care.` : '');

      recordNotice(life, 'career', outcomeTitle, story).meter = resultMeter(
        'Fight Hype',
        clamp(combat.hype - (result === 'win' ? 6 : -6)),
        combat.hype,
      );
      if (bout.titleBout && result === 'win') {
        const beltTitle = `${weightClassSpecs[combat.weightClass].label} Championship Belt`;
        enqueueSportsAwardNotice(
          life,
          'combat',
          beltTitle,
          `You captured the ${beltTitle} in ${promotionSpecs[combat.promotion].name}!`,
          combat.promotion === 'global' ? 140_000 : 65_000,
        );
      }
      return null;
    }

    case 'combat-promote': {
      const spec = promotionSpecs[action.tier];
      combat.promotion = action.tier;
      combat.beltHeld = null;
      combat.ranking = action.tier === 'regional' ? null : 12;
      combat.hype = clamp(combat.hype + 12);
      if (action.tier === 'global') {
        const fame = ensurePublicFame(life);
        if (fame) {
          fame.fame = clamp(fame.fame + 10);
          fame.hype = clamp(fame.hype + 14);
          fame.followers += 15_000;
          fame.lastActiveYear = life.year;
        }
      }
      recordNotice(
        life,
        'career',
        `Signed with ${spec.name}`,
        `I signed a fight contract with ${spec.name} (${weightClassSpecs[combat.weightClass].label}, ranked #12).`,
        { happiness: 6 },
      );
      return null;
    }

    case 'combat-weight-class': {
      const prevBelt = combat.beltHeld === combat.weightClass;
      combat.weightClass = action.weightClass;
      if (prevBelt) combat.beltHeld = null;
      combat.ranking = combat.promotion === 'regional' ? null : Math.min(combat.ranking ?? 10, 6);
      recordNotice(
        life,
        'career',
        `Moved to ${weightClassSpecs[action.weightClass].label}`,
        `I moved to ${weightClassSpecs[action.weightClass].label}${prevBelt ? ' (vacating my previous belt)' : ''}.`,
      );
      return null;
    }

    case 'combat-retire': {
      combat.retiredYear = life.year;
      combat.beltHeld = null;
      const beltsWon = Object.keys(combat.championships).length;
      const hof = (combat.wins >= 10 && beltsWon >= 1) || (combat.wins >= 15 && combat.wins >= combat.losses * 3);
      if (hof) combat.hallOfFame = true;
      const disc = disciplineSpecs[combat.discipline];
      recordNotice(
        life,
        'career',
        hof ? 'Hall of Fame Retirement' : `Retired from ${disc.shortName}`,
        `I retired from pro ${disc.shortName} with a ${combatRecordText(combat)} record and ${money(combat.careerEarnings)} earned.${hof ? ' Inducted into the Combat Hall of Fame!' : ''}`,
        { happiness: 4, stress: -4 },
      );
      return null;
    }
  }
}

export function advanceCombat(life: Life): void {
  const combat = activeCombatCareer(life);
  if (!combat) return;
  const foughtLastYear = combat.annual?.year === life.year - 1 && combat.annual.fights > 0;
  combat.sharpness = clamp(combat.sharpness - (foughtLastYear ? 10 : 18));
  combat.hype = clamp(combat.hype - (foughtLastYear ? 5 : 12));
  if (!foughtLastYear) {
    combat.wear = clamp(combat.wear - 6);
  }
  if (life.character.age > 34) {
    combat.attributes.cardio = clampRange(combat.attributes.cardio - 2, 15, 99);
    combat.attributes.striking = clampRange(combat.attributes.striking - 1, 15, 99);
  }
  // Clear healed injury reference automatically
  if (combat.injury && !activeCombatInjury(life)) {
    const stillExists = life.illnesses.some((c) => caseId(c) === combat.injury!.caseId && c.status !== 'remission');
    if (!stillExists) {
      record(life, 'career', `My ${combatInjuries[combat.injury.kind].name.toLowerCase()} healed — cleared to fight again.`);
      delete combat.injury;
    }
  }
}
