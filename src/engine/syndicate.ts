import { countryOf } from '../data/geography.ts';
import {
  syndicateFamilyForCountry,
  syndicateMaxOperationsPerYear,
  syndicateMinimumAge,
  syndicateOperationSpecs,
  syndicateRankSpecs,
} from '../data/syndicate.ts';
import { hasTalent } from '../data/talents.ts';
import { money } from '../i18n/en.ts';
import { endEmployment } from './career.ts';
import { activeCombatCareer } from './combat.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { isHospitalized } from './medicalFunction.ts';
import { activePoliticalOffice } from './politics.ts';
import { localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { seededRandom } from './random.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import { currentSportsContract } from './sportsTypes.ts';
import { syndicateOperations, syndicateRanks } from './syndicateTypes.ts';
import type {
  SyndicateAction,
  SyndicateDilemmaChoice,
  SyndicateDilemmaKind,
  SyndicateMembership,
  SyndicateOperation,
  SyndicateRank,
  SyndicateState,
} from './syndicateTypes.ts';
import type { Life } from './types.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export function cloneSyndicate(state: SyndicateState): SyndicateState {
  return {
    membership: state.membership ? { ...state.membership } : null,
    ...(state.lastWorkYear !== undefined ? { lastWorkYear: state.lastWorkYear } : {}),
    ...(state.annual ? { annual: { ...state.annual } } : {}),
  };
}

export function activeSyndicate(life: Life): SyndicateMembership | null {
  const m = life.syndicate?.membership;
  return m && m.active ? m : null;
}

export function syndicateWeeklyHours(life: Life): number {
  const active = activeSyndicate(life);
  return active ? syndicateRankSpecs[active.rank].weeklyHours : 0;
}

export function nextSyndicateRank(rank: SyndicateRank): SyndicateRank | null {
  const idx = syndicateRanks.indexOf(rank);
  return idx >= 0 && idx < syndicateRanks.length - 1 ? syndicateRanks[idx + 1]! : null;
}

export function syndicateOperationHaul(life: Life, operation: SyndicateOperation): { gross: number; playerCut: number } {
  const member = activeSyndicate(life);
  const spec = syndicateOperationSpecs[operation];
  const gross = localExpense(life.world, life.character.city, spec.baseHaul);
  const cutRate = member ? syndicateRankSpecs[member.rank].cutPercent : 35;
  const playerCut = wholeDollarCents(Math.round((gross * cutRate) / 100));
  return { gross, playerCut };
}

export function syndicateOperationSuccessChance(life: Life, operation: SyndicateOperation): number {
  const spec = syndicateOperationSpecs[operation];
  const member = activeSyndicate(life);
  const combatTalent = hasTalent(life, 'combat');
  const martial = skillAt(life, 'martial-arts').proficiency;
  const smarts = life.character.attributes.smarts;
  const charisma = life.character.attributes.charisma;
  const ath = life.character.attributes.athleticism;

  const statBoost = spec.combatScaled
    ? Math.round(ath * 0.14 + martial * 0.22 + (combatTalent ? 14 : 0))
    : Math.round(smarts * 0.18 + charisma * 0.12 + (combatTalent ? 5 : 0));
  const rankBoost = member ? (syndicateRankSpecs[member.rank].tier - 1) * 4 : 0;
  return clampRange(spec.baseSuccess + statBoost + rankBoost - 12, 18, 94);
}

export function syndicateActionIssue(life: Life, action: SyndicateAction): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';

  if (action.type === 'syndicate-dilemma') {
    if (!activeSyndicate(life)) return 'You are no longer in a syndicate.';
    return null;
  }

  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Return home to manage syndicate business.';
  if (life.character.age < syndicateMinimumAge) return `Underworld syndicates unlock at age ${syndicateMinimumAge}.`;

  const member = activeSyndicate(life);
  const state = life.syndicate;

  switch (action.type) {
    case 'syndicate-join': {
      if (member) return `Already a member of ${member.familyName}.`;
      if (activePoliticalOffice(life)) return 'Resign from public office before joining a criminal syndicate.';
      if (life.service?.active) return 'Leave military or intelligence service before joining a criminal syndicate.';
      if (life.royalty?.active) return 'Abdicate your royal title before joining a criminal syndicate.';
      if (state?.membership && !state.membership.active && state.membership.endReason === 'witsec') {
        return 'Witness protection bars you from rejoining the underworld.';
      }
      return null;
    }
    case 'syndicate-operation': {
      if (!member) return 'Join a syndicate first.';
      if (!syndicateOperations.includes(action.operation)) return 'Choose a valid operation.';
      const used = state?.annual?.year === life.year ? state.annual.operations : 0;
      if (used >= syndicateMaxOperationsPerYear) {
        return `Already ran ${syndicateMaxOperationsPerYear} syndicate operations this year.`;
      }
      if (life.character.attributes.health < 25) return 'Recover your health before running operations.';
      return null;
    }
    case 'syndicate-work': {
      if (!member) return 'Join a syndicate first.';
      if (state?.lastWorkYear === life.year) return 'Already put in extra work for the family this year.';
      return null;
    }
    case 'syndicate-promote': {
      if (!member) return 'Join a syndicate first.';
      const next = nextSyndicateRank(member.rank);
      if (!next) return 'You already rule the syndicate as Godfather.';
      const spec = syndicateRankSpecs[next];
      if (member.standing < spec.minStanding || member.missionsDone < spec.minMissions) {
        return `Need ${spec.minStanding}% Standing and ${spec.minMissions} completed operations for ${spec.title}.`;
      }
      return null;
    }
    case 'syndicate-informant': {
      if (!member) return 'Join a syndicate first.';
      if (member.informant) return 'You are already feeding intel to federal investigators.';
      return null;
    }
    case 'syndicate-leave': {
      if (!member) return 'You are not currently in a syndicate.';
      return null;
    }
  }
}

export function performSyndicateAction(life: Life, action: SyndicateAction): string | null {
  const issue = syndicateActionIssue(life, action);
  if (issue) return issue;

  const state: SyndicateState = (life.syndicate ??= { membership: null });

  switch (action.type) {
    case 'syndicate-join': {
      // Leave regular employment and pro sports contracts (CEO front business is allowed!)
      if (life.career.current) endEmployment(life, 'resigned');
      const activeContract = currentSportsContract(life);
      if (activeContract) activeContract.ended = { year: life.year, reason: 'left' };
      if (activeCombatCareer(life) && life.combat) life.combat.retiredYear = life.year;

      const country = countryOf(life.character.city);
      const familyName = syndicateFamilyForCountry(country);
      const combatBoost = hasTalent(life, 'combat') ? 12 : 0;

      state.membership = {
        familyName,
        country,
        city: life.character.city,
        rank: 'associate',
        joinedYear: life.year,
        standing: clampRange(22 + combatBoost, 15, 45),
        notoriety: clampRange(14 + Math.round(combatBoost * 0.6), 10, 35),
        missionsDone: 0,
        lifetimeTake: 0,
        informant: false,
        active: true,
      };

      const notice = recordNotice(
        life,
        'career',
        `Joined ${familyName}`,
        `I swore loyalty to ${familyName} in ${life.character.city} as an Associate.${combatBoost ? ' My combat reputation earned instant respect.' : ''}`,
        { happiness: 5, stress: 4 },
      );
      notice.meter = resultMeter('Standing', 0, state.membership.standing);
      return null;
    }

    case 'syndicate-operation': {
      const member = state.membership!;
      const spec = syndicateOperationSpecs[action.operation];
      if (state.annual?.year !== life.year) {
        state.annual = { year: life.year, operations: 0 };
      }
      state.annual.operations += 1;

      const chance = syndicateOperationSuccessChance(life, action.operation);
      const { gross, playerCut } = syndicateOperationHaul(life, action.operation);
      const rng = seededRandom(life.seed ^ (life.year * 257 + state.annual.operations * 59 + member.missionsDone * 17));
      const success = rng.integer(1, 100) <= chance;
      const beforeStanding = member.standing;

      if (spec.combatScaled) incidentalPractice(life, 'martial-arts', 2, 95);

      if (success) {
        postTransaction(life, `${member.familyName} ${spec.label} cut`, playerCut, 'other');
        member.missionsDone += 1;
        member.lifetimeTake += playerCut;
        member.standing = clamp(member.standing + spec.standingGain);
        member.notoriety = clamp(member.notoriety + spec.notorietyGain);
        const notice = recordNotice(
          life,
          'career',
          `${spec.label} Succeeded`,
          `The ${spec.label.toLowerCase()} brought in ${money(gross)} for ${member.familyName}. I pocketed my ${syndicateRankSpecs[member.rank].cutPercent}% cut (${money(playerCut)}).`,
          { happiness: 7, stress: 3 },
        );
        notice.meter = resultMeter('Standing', beforeStanding, member.standing);
        notice.context = { money: { amount: playerCut, label: 'Operation cut' } };
      } else {
        const fine = Math.min(life.character.bank, wholeDollarCents(Math.round(gross * spec.bustFineRatio)));
        if (fine > 0) postTransaction(life, `Legal & bail payoff (${spec.label})`, -fine, 'other');
        member.standing = clamp(member.standing - 6);
        member.notoriety = clamp(member.notoriety + Math.round(spec.notorietyGain * 0.7));
        const injuryDmg = spec.combatScaled ? (hasTalent(life, 'combat') ? -4 : -12) : -3;
        const notice = recordNotice(
          life,
          'career',
          `${spec.label} Botched`,
          fine > 0
            ? `The ${spec.label.toLowerCase()} went sideways and cost ${money(fine)} in emergency payoffs to keep police off my trail.`
            : `The ${spec.label.toLowerCase()} fell apart at the last minute and I barely escaped empty-handed.`,
          { happiness: -7, health: injuryDmg, stress: 9 },
        );
        notice.meter = resultMeter('Standing', beforeStanding, member.standing);
        if (fine > 0) notice.context = { money: { amount: -fine, label: 'Payoff cost' } };
      }
      return null;
    }

    case 'syndicate-work': {
      const member = state.membership!;
      state.lastWorkYear = life.year;
      const before = member.standing;
      member.standing = clamp(member.standing + 8);
      const notice = recordNotice(
        life,
        'career',
        'Loyal Service',
        `I handled errands, collections, and lookout shifts for ${member.familyName}, earning quiet respect from the leadership.`,
        { stress: 3 },
      );
      notice.meter = resultMeter('Standing', before, member.standing);
      return null;
    }

    case 'syndicate-promote': {
      const member = state.membership!;
      const next = nextSyndicateRank(member.rank)!;
      const spec = syndicateRankSpecs[next];
      member.rank = next;
      member.standing = clamp(member.standing + 5);
      member.notoriety = clamp(member.notoriety + 8);
      const tributeNote = spec.annualTribute > 0
        ? ` Annual crew tribute: ${money(localExpense(life.world, life.character.city, spec.annualTribute))}/yr.`
        : '';
      const notice = recordNotice(
        life,
        'career',
        `Promoted to ${spec.title}!`,
        `${member.familyName} formally elevated me to ${spec.title} (${spec.cutPercent}% operation cut).${tributeNote}`,
        { happiness: 12 },
      );
      notice.meter = resultMeter('Notoriety', Math.max(0, member.notoriety - 8), member.notoriety);
      return null;
    }

    case 'syndicate-informant': {
      const member = state.membership!;
      member.informant = true;
      recordNotice(
        life,
        'career',
        'Turned Informant',
        `I met federal agents in secret and agreed to wear a wire inside ${member.familyName}. High risk — if the family finds out, there’s no mercy.`,
        { stress: 12 },
      );
      return null;
    }

    case 'syndicate-leave': {
      const member = state.membership!;
      const familyName = member.familyName;
      const highRankRisk = syndicateRankSpecs[member.rank].tier >= 3 && member.standing < 70;
      member.active = false;
      member.endedYear = life.year;
      member.endReason = 'left';
      if (highRankRisk) {
        const penalty = Math.min(life.character.bank, wholeDollarCents(Math.round(member.lifetimeTake * 0.15)));
        if (penalty > 0) postTransaction(life, `Exit tribute to ${familyName}`, -penalty, 'other');
        recordNotice(
          life,
          'career',
          `Left ${familyName}`,
          `Walking away from ${familyName} wasn’t cheap — I paid ${money(penalty)} in exit tribute to leave in one piece.`,
          { health: -8, stress: 6 },
        );
      } else {
        recordNotice(
          life,
          'career',
          `Left ${familyName}`,
          `I stepped away from ${familyName} cleanly and returned to civilian life.`,
          { stress: -8, happiness: 3 },
        );
      }
      return null;
    }

    case 'syndicate-dilemma':
      return resolveSyndicateDilemma(life, action.dilemma, action.choice);
  }
}

function resolveSyndicateDilemma(
  life: Life,
  dilemma: SyndicateDilemmaKind,
  choice: SyndicateDilemmaChoice,
): string | null {
  const member = activeSyndicate(life)!;
  const noticeIndex = life.notices.findIndex((n) => n.details?.kind === 'syndicate-dilemma' && n.details.dilemma === dilemma);
  if (noticeIndex >= 0) life.notices.splice(noticeIndex, 1);

  const rng = seededRandom(life.seed ^ (life.year * 811 + member.missionsDone * 23));
  const beforeStanding = member.standing;

  if (dilemma === 'turf-war') {
    if (choice === 'primary') {
      // Fight back! Combat Talent dominates
      const combatEdge = hasTalent(life, 'combat') || skillAt(life, 'martial-arts').proficiency >= 55;
      const won = combatEdge || rng.integer(1, 100) <= 55;
      if (won) {
        member.standing = clamp(member.standing + 14);
        member.notoriety = clamp(member.notoriety + 12);
        const notice = recordNotice(
          life,
          'career',
          'Ambush Crushed!',
          combatEdge
            ? `My combat instincts took over — I neutralized the rival hit squad and defended ${member.familyName}’s turf.`
            : `I fought off the rival ambush and held the block for ${member.familyName}.`,
          { happiness: 8, health: combatEdge ? -3 : -10, stress: 4 },
        );
        notice.meter = resultMeter('Standing', beforeStanding, member.standing);
      } else {
        member.standing = clamp(member.standing - 5);
        recordNotice(
          life,
          'career',
          'Wounded in Ambush',
          'The rival crew outnumbered me — I survived the clash, but took a brutal beating.',
          { health: -22, happiness: -8, stress: 10 },
        );
      }
      return null;
    }
    if (choice === 'secondary') {
      const payoff = Math.min(life.character.bank, localExpense(life.world, life.character.city, 45_000));
      if (payoff > 0) postTransaction(life, 'Turf truce settlement', -payoff, 'other');
      member.standing = clamp(member.standing + 3);
      const notice = recordNotice(
        life,
        'career',
        'Brokered Truce',
        `I negotiated a tense ceasefire with the rival lieutenants${payoff > 0 ? ` for ${money(payoff)}` : ''}, avoiding bloodshed.`,
        { stress: -2 },
      );
      notice.meter = resultMeter('Standing', beforeStanding, member.standing);
      return null;
    }
    member.standing = clamp(member.standing - 14);
    const notice = recordNotice(
      life,
      'career',
      'Retreated from Turf',
      `I slipped out the back alley when the rivals showed up. Word spread fast inside ${member.familyName}.`,
      { stress: 6 },
    );
    notice.meter = resultMeter('Standing', beforeStanding, member.standing);
    return null;
  }

  if (dilemma === 'suspected-rat') {
    if (choice === 'primary') {
      // Prove loyalty
      if (member.informant && rng.integer(1, 100) <= 50) {
        member.active = false;
        member.endedYear = life.year;
        member.endReason = 'expelled';
        recordNotice(
          life,
          'career',
          'Wire Discovered!',
          `${member.familyName} caught my wiretap during the loyalty check! I barely escaped alive and was marked for expulsion.`,
          { health: -25, happiness: -15, stress: 18 },
        );
        return null;
      }
      member.standing = clamp(member.standing + 10);
      const notice = recordNotice(
        life,
        'career',
        'Loyalty Proven',
        `The leadership cleared me of suspicion and praised my ironclad loyalty to ${member.familyName}.`,
        { happiness: 5, stress: -4 },
      );
      notice.meter = resultMeter('Standing', beforeStanding, member.standing);
      return null;
    }
    if (choice === 'secondary') {
      // Frame a rival lieutenant
      const success = life.character.attributes.charisma >= 55 || rng.integer(1, 100) <= 50;
      member.standing = clamp(member.standing + (success ? 8 : -12));
      const notice = recordNotice(
        life,
        'career',
        success ? 'Rival Framed' : 'Backfired Accusation',
        success
          ? 'I smoothly redirected the Boss’s suspicion onto a loudmouth rival captain.'
          : 'My accusation fell apart under questioning, making the inner circle distrust me.',
        { stress: success ? 2 : 8 },
      );
      notice.meter = resultMeter('Standing', beforeStanding, member.standing);
      return null;
    }
    // Stay silent
    member.standing = clamp(member.standing - 4);
    recordNotice(life, 'career', 'Kept Quiet', 'I kept my mouth shut and waited out the internal investigation.');
    return null;
  }

  // Police Sting / RICO Raid
  if (choice === 'primary') {
    // Pay top defense & bribe leak
    const legalCost = Math.min(life.character.bank, localExpense(life.world, life.character.city, 140_000));
    if (legalCost > 0) postTransaction(life, 'RICO defense & suppression payoff', -legalCost, 'other');
    member.notoriety = clamp(member.notoriety - 14);
    member.standing = clamp(member.standing + 6);
    const notice = recordNotice(
      life,
      'career',
      'Raid Case Dismissed',
      `My high-powered lawyers got the warrant tossed on a technicality (${money(legalCost)}). ${member.familyName} respected my composure.`,
      { stress: -3 },
    );
    notice.meter = resultMeter('Standing', beforeStanding, member.standing);
    return null;
  }
  if (choice === 'secondary') {
    // Flip & enter witness protection
    member.active = false;
    member.endedYear = life.year;
    member.endReason = 'witsec';
    recordNotice(
      life,
      'career',
      'Witness Protection Deal',
      `I handed federal prosecutors the ledgers for ${member.familyName} in exchange for full immunity and a clean exit.`,
      { happiness: 2, stress: -8 },
    );
    return null;
  }
  // Lay low & absorb seizure
  const seized = Math.min(life.character.bank, wholeDollarCents(Math.round(life.character.bank * 0.18)));
  if (seized > 0) postTransaction(life, 'Police asset seizure', -seized, 'other');
  member.notoriety = clamp(member.notoriety - 10);
  recordNotice(
    life,
    'career',
    'Assets Seized in Raid',
    `Police froze ${money(seized)} in suspicious cash during the raid, though I stayed out of cuffs.`,
    { happiness: -10, stress: 10 },
  );
  return null;
}

export function advanceSyndicate(life: Life): void {
  const member = activeSyndicate(life);
  if (!member || life.character.causeOfDeath) return;

  // Emigrated out of syndicate territory
  if (countryOf(life.character.city) !== member.country) {
    member.active = false;
    member.endedYear = life.year;
    member.endReason = 'left';
    record(life, 'career', `I left ${member.familyName} behind after relocating abroad.`, {});
    return;
  }

  // Annual crew tribute for Capo / Underboss / Godfather
  const rankSpec = syndicateRankSpecs[member.rank];
  if (rankSpec.annualTribute > 0 && !activePrison(life)) {
    const tribute = localExpense(life.world, life.character.city, rankSpec.annualTribute);
    postTransaction(life, `${member.familyName} ${rankSpec.title} tribute`, tribute, 'other');
    member.lifetimeTake += tribute;
    record(life, 'career', `Collected ${money(tribute)} in annual ${rankSpec.title.toLowerCase()} tribute from ${member.familyName}.`, {});
  }

  // Natural Standing decay if completely inactive
  const opsLastYear = life.syndicate?.annual?.year === life.year - 1 ? life.syndicate.annual.operations : 0;
  const workedLastYear = life.syndicate?.lastWorkYear === life.year - 1;
  if (opsLastYear === 0 && !workedLastYear && !activePrison(life)) {
    member.standing = clamp(member.standing - 6);
  }
  member.notoriety = clamp(member.notoriety - 3);

  // Interactive Underworld Dilemma (max 1/year)
  if (activePrison(life)) return;
  const rng = seededRandom(life.seed ^ (life.year * 947 + member.missionsDone * 37));
  const roll = rng.integer(1, 100);
  if (member.notoriety >= 58 && roll <= 38) {
    recordNotice(
      life,
      'career',
      'Federal RICO Raid!',
      `Federal agents raided a ${member.familyName} safehouse with my name on the wiretap warrant!`,
    ).details = { kind: 'syndicate-dilemma', dilemma: 'police-raid' };
  } else if ((member.informant && roll <= 52) || roll <= 26) {
    recordNotice(
      life,
      'career',
      'Suspected Rat in the Family',
      `The inner circle of ${member.familyName} believes someone is leaking secrets to the police and summoned me for a tense sit-down.`,
    ).details = { kind: 'syndicate-dilemma', dilemma: 'suspected-rat' };
  } else if (roll <= 54) {
    recordNotice(
      life,
      'career',
      'Rival Turf Ambush!',
      `Armed rival enforcers cornered me outside a ${member.familyName} lounge in ${life.character.city}.`,
    ).details = { kind: 'syndicate-dilemma', dilemma: 'turf-war' };
  }
}

export function closeSyndicateOnDeath(life: Life): void {
  const member = activeSyndicate(life);
  if (member) {
    member.active = false;
    member.endedYear = life.year;
    member.endReason = 'died';
  }
}
