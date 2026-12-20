import { countries, countryOf } from '../data/geography.ts';
import {
  budgetSpecs,
  localizedOfficeTitle,
  officeSpecs,
  platformSpecs,
  policySpecs,
  strategySpecs,
} from '../data/politics.ts';
import { hasTalent } from '../data/talents.ts';
import { money } from '../i18n/en.ts';
import { activeCompany, ceoIncomeTax } from './business.ts';
import { endEmployment } from './career.ts';
import { activeCombatCareer } from './combat.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { ensurePublicFame, maybeAnnounceOfficialFame } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { activeCase } from './justice.ts';
import { isHospitalized } from './medicalFunction.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { seededRandom } from './random.ts';
import { isCitizen } from './residency.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import { totalSocialFollowers } from './socialMedia.ts';
import { currentSportsContract } from './sportsTypes.ts';
import { national } from './world.ts';
import {
  campaignBudgets,
  campaignStrategies,
  officeTiers,
  policyFocuses,
  politicalPlatforms,
} from './politicsTypes.ts';
import type {
  CampaignBudget,
  CampaignStrategy,
  OfficeTier,
  PoliticalDilemmaChoice,
  PoliticalDilemmaKind,
  PoliticalOfficeTerm,
  PoliticalPlatform,
  PoliticsAction,
  PoliticsState,
} from './politicsTypes.ts';
import type { Life } from './types.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export function emptyPolitics(): PoliticsState {
  return {
    active: null,
    history: [],
    scandalCount: 0,
    electionsWon: 0,
    electionsLost: 0,
  };
}

export function clonePolitics(state: PoliticsState): PoliticsState {
  return {
    ...state,
    active: state.active ? { ...state.active } : null,
    history: state.history.map((term) => ({ ...term })),
  };
}

export function activePoliticalOffice(life: Life): PoliticalOfficeTerm | null {
  return life.politics?.active ?? null;
}

export function politicsWeeklyHours(life: Life): number {
  const office = activePoliticalOffice(life);
  return office ? officeSpecs[office.tier].weeklyHours : 0;
}

export function politicsHeadlineRole(life: Life): string | null {
  const office = activePoliticalOffice(life);
  return office ? office.title : null;
}

export function termsServedInTier(life: Life, tier: OfficeTier): number {
  const state = life.politics;
  if (!state) return 0;
  const past = state.history.filter((entry) => entry.tier === tier && entry.yearsServed >= 2).length;
  const current = state.active?.tier === tier ? 1 : 0;
  return past + current;
}

export function hasPriorPoliticalTier(life: Life, minRank: number): boolean {
  const state = life.politics;
  if (!state) return false;
  return state.history.some((entry) => officeSpecs[entry.tier].rank >= minRank && entry.yearsServed >= 1) ||
    (state.active !== null && officeSpecs[state.active.tier].rank >= minRank);
}

export function adultConvictionCount(life: Life): number {
  return (life.justice?.cases ?? []).filter((entry) => entry.track === 'adult' && entry.result?.verdict === 'convicted').length;
}

export function campaignBudgetCost(life: Life, tier: OfficeTier, budget: CampaignBudget): number {
  return Math.max(10_000, localExpense(life.world, life.character.city, officeSpecs[tier].budgets[budget]));
}

export function officeAnnualSalary(life: Life, tier: OfficeTier): number {
  return Math.max(25_000, localExpense(life.world, life.character.city, officeSpecs[tier].baseSalary));
}

export function officeEligibilityIssue(life: Life, tier: OfficeTier): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending event first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Return home to run for public office.';
  if (activeCase(life)) return 'Resolve your active legal case first.';
  if (life.syndicate?.membership?.active) return 'Leave your criminal syndicate before running for public office.';
  if (life.service?.active) return 'Leave military or intelligence service before running for public office.';
  if (life.royalty?.active) return 'Abdicate your royal title before running for elected office.';

  const spec = officeSpecs[tier];
  if (life.character.age < spec.minAge) return `Minimum age is ${spec.minAge}.`;

  const country = countryOf(life.character.city);
  if (spec.requiresCitizenship && !isCitizen(life, country)) {
    return `Must be a citizen of ${countries[country].name}.`;
  }

  const active = activePoliticalOffice(life);
  if (active && officeSpecs[active.tier].rank >= spec.rank) {
    if (active.tier === tier) return 'Already holding this office.';
    return 'Resign your higher office before running for a lower tier.';
  }

  if (termsServedInTier(life, tier) >= spec.maxTerms) {
    return `Reached the ${spec.maxTerms}-term limit for this office.`;
  }

  const convictions = adultConvictionCount(life);
  if (tier === 'head-of-state' && convictions > 0) {
    return 'Adult criminal convictions disqualify national leadership runs.';
  }

  const hasDegree = life.academic.qualifications.some((entry) => entry.level === 'undergraduate' || entry.level === 'postgraduate' || entry.level === 'vocational');
  const hasHighSchool = life.character.education === 'completed' || life.academic.qualifications.length > 0;
  const fame = life.fame?.fame ?? 0;
  const ceo = !!activeCompany(life);

  if (tier === 'council' && !hasHighSchool && !hasDegree) {
    return 'Complete high school or higher education first.';
  }
  if (tier === 'mayor' && !hasPriorPoliticalTier(life, 1) && !hasDegree && !ceo && fame < spec.minFameBypass) {
    return `Serve as Councilor, earn a degree, lead a company, or reach ${spec.minFameBypass}% Fame.`;
  }
  if (tier === 'governor' && !hasPriorPoliticalTier(life, 2) && !(hasDegree && (ceo || fame >= spec.minFameBypass))) {
    return `Serve as Mayor, or hold a degree with CEO status or ${spec.minFameBypass}% Fame.`;
  }
  if (tier === 'head-of-state' && !hasPriorPoliticalTier(life, 3) && !(fame >= spec.minFameBypass && (ceo || life.character.bank >= 1_000_000))) {
    return `Serve as Governor, or reach ${spec.minFameBypass}% Fame with strong financial backing.`;
  }
  return null;
}

export function electionWinChance(
  life: Life,
  tier: OfficeTier,
  platform: PoliticalPlatform,
  budget: CampaignBudget,
  strategy: CampaignStrategy,
): number {
  const spec = officeSpecs[tier];
  const charisma = life.character.attributes.charisma;
  const smarts = life.character.attributes.smarts;
  const comm = Math.max(
    skillAt(life, 'public-speaking').proficiency,
    skillAt(life, 'communication').proficiency,
    skillAt(life, 'leadership').proficiency,
  );
  const fame = life.fame?.fame ?? 0;
  const socialBoost = Math.min(10, Math.floor(Math.log10(Math.max(10, totalSocialFollowers(life))) * 2));
  const priorExp = hasPriorPoliticalTier(life, Math.max(1, spec.rank - 1)) ? 14 : 0;
  const talentBonus = (hasTalent(life, 'acting') || hasTalent(life, 'creator')) ? 5 : 0;
  const ceoBonus = activeCompany(life) && platform === 'economy' ? 5 : 0;
  const convictionPenalty = adultConvictionCount(life) * 18;
  const scandalPenalty = Math.round((life.fame?.scandalHeat ?? 0) * 0.35) + (life.politics?.scandalCount ?? 0) * 8;

  const baseDifficulty = tier === 'council' ? 28 : tier === 'mayor' ? 18 : tier === 'governor' ? 10 : 2;
  const raw =
    baseDifficulty +
    budgetSpecs[budget].chanceBonus +
    strategySpecs[strategy].chanceBonus +
    Math.round(charisma * 0.22 + smarts * 0.14 + comm * 0.18 + fame * 0.24) +
    socialBoost +
    priorExp +
    talentBonus +
    ceoBonus -
    convictionPenalty -
    scandalPenalty;

  return clampRange(raw, 5, 92);
}

export function politicsActionIssue(life: Life, action: PoliticsAction): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending event first.';

  if (action.type === 'politics-dilemma') {
    if (!activePoliticalOffice(life)) return 'You are no longer holding public office.';
    return null;
  }

  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Return home to manage political duties.';

  const state = life.politics;
  switch (action.type) {
    case 'politics-run': {
      if (!officeTiers.includes(action.tier) || !politicalPlatforms.includes(action.platform) ||
        !campaignBudgets.includes(action.budget) || !campaignStrategies.includes(action.strategy)) {
        return 'Choose valid campaign options.';
      }
      if (state?.lastRunYear === life.year) return 'You already ran an election campaign this year.';
      const elig = officeEligibilityIssue(life, action.tier);
      if (elig) return elig;
      const cost = campaignBudgetCost(life, action.tier, action.budget);
      if (life.character.bank < cost) return `Need ${money(cost)} for this campaign budget.`;
      return null;
    }
    case 'politics-policy': {
      if (!activePoliticalOffice(life)) return 'You are not holding public office.';
      if (!policyFocuses.includes(action.focus)) return 'Choose a valid policy.';
      if (state?.lastPolicyYear === life.year) return 'Already passed a policy directive this year.';
      return null;
    }
    case 'politics-rally': {
      if (!activePoliticalOffice(life)) return 'You are not holding public office.';
      if (state?.lastRallyYear === life.year) return 'Already held a public rally this year.';
      return null;
    }
    case 'politics-media': {
      if (!activePoliticalOffice(life)) return 'You are not holding public office.';
      if (state?.lastMediaYear === life.year) return 'Already gave a media interview this year.';
      return null;
    }
    case 'politics-resign': {
      if (!activePoliticalOffice(life)) return 'You are not holding public office.';
      return null;
    }
  }
}

function archiveActiveOffice(life: Life, reason: PoliticalOfficeTerm['endReason']) {
  const state = life.politics;
  if (!state?.active) return;
  const finished: PoliticalOfficeTerm = {
    ...state.active,
    endYear: life.year,
    endReason: reason,
  };
  state.history = [...state.history, finished].slice(-12);
  state.active = null;
}

function stepDownIncompatibleCareers(life: Life) {
  // Public officials leave regular employment and pro sports contracts (CEO dual-role is allowed!)
  if (life.career.current) {
    endEmployment(life, 'resigned');
  }
  const activeContract = currentSportsContract(life);
  if (activeContract) {
    activeContract.ended = { year: life.year, reason: 'left' };
  }
  if (activeCombatCareer(life) && life.combat) {
    life.combat.retiredYear = life.year;
  }
}

export function performPoliticsAction(life: Life, action: PoliticsAction): string | null {
  const issue = politicsActionIssue(life, action);
  if (issue) return issue;

  const state = life.politics ??= emptyPolitics();

  switch (action.type) {
    case 'politics-run': {
      const spec = officeSpecs[action.tier];
      const cost = campaignBudgetCost(life, action.tier, action.budget);
      const country = countryOf(life.character.city);
      const title = localizedOfficeTitle(action.tier, country, life.character.city);
      const chance = electionWinChance(life, action.tier, action.platform, action.budget, action.strategy);

      postTransaction(life, `Campaign budget for ${title}`, -cost, 'other');
      state.lastRunYear = life.year;
      incidentalPractice(life, 'public-speaking', 3, 95);

      const rng = seededRandom(life.seed ^ (life.year * 197 + spec.rank * 31));
      const roll = rng.integer(1, 100);
      const won = roll <= chance;

      // Campaign strategy side effects
      const strat = strategySpecs[action.strategy];
      if (strat.scandalRisk > 0 && rng.integer(1, 100) <= strat.scandalRisk) {
        const fame = ensurePublicFame(life);
        if (fame) {
          fame.scandalHeat = clamp(fame.scandalHeat + 14);
          fame.publicImage = clamp(fame.publicImage - 10);
        }
        state.scandalCount += 1;
      }

      if (!won) {
        state.electionsLost += 1;
        const voteShare = clampRange(34 + Math.round((chance - roll) * 0.25) + rng.integer(-4, 4), 18, 49);
        const notice = recordNotice(
          life,
          'career',
          'Election Lost',
          `My campaign for ${title} fell short with ${voteShare}% of the vote.`,
          { happiness: -8, stress: 6 },
        );
        notice.context = { money: { amount: -cost, label: 'Campaign cost' } };
        return null;
      }

      // Election victory!
      if (state.active) {
        archiveActiveOffice(life, 'resigned');
      }
      stepDownIncompatibleCareers(life);

      state.electionsWon += 1;
      const voteShare = clampRange(51 + Math.round((chance - roll) * 0.28) + rng.integer(0, 6), 51, 78);
      const salary = officeAnnualSalary(life, action.tier);
      const initialApproval = clampRange(52 + Math.round((voteShare - 50) * 0.7), 48, 82);

      state.active = {
        id: `office-${life.year}-${action.tier}`,
        tier: action.tier,
        title,
        country,
        city: life.character.city,
        platform: action.platform,
        startYear: life.year,
        termLength: spec.termLength,
        yearsServed: 0,
        approval: initialApproval,
        policiesPassed: 0,
        bribesTaken: 0,
        salary,
        voteShare,
      };

      const fame = ensurePublicFame(life);
      if (fame) {
        fame.fame = clamp(fame.fame + spec.winFameBonus);
        fame.lastActiveYear = life.year;
      }
      maybeAnnounceOfficialFame(life);

      const notice = recordNotice(
        life,
        'career',
        `Elected ${title}!`,
        `Voters elected me as ${title} with ${voteShare}% of the vote on a ${platformSpecs[action.platform].label} platform. Annual salary: ${money(salary)}/yr.`,
        { happiness: 14, stress: 4 },
      );
      notice.meter = resultMeter('Approval', 50, initialApproval);
      notice.context = { money: { amount: -cost, label: 'Campaign cost' } };
      return null;
    }

    case 'politics-policy': {
      const office = state.active!;
      const policy = policySpecs[action.focus];
      const aligned = platformSpecs[office.platform].preferredPolicy === action.focus;
      const rng = seededRandom(life.seed ^ (life.year * 313 + office.policiesPassed * 17));
      const smartBonus = life.character.attributes.smarts >= 65 ? 3 : life.character.attributes.smarts < 40 ? -3 : 0;
      const delta = policy.approvalBase + (aligned ? 4 : 0) + smartBonus + rng.integer(-4, 3);
      const before = office.approval;
      office.approval = clamp(office.approval + delta);
      office.policiesPassed += 1;
      state.lastPolicyYear = life.year;

      const fame = ensurePublicFame(life);
      if (fame) {
        fame.fame = clamp(fame.fame + policy.fameBonus);
        fame.lastActiveYear = life.year;
      }
      maybeAnnounceOfficialFame(life);

      const notice = recordNotice(
        life,
        'career',
        `${policy.label} Enacted`,
        delta >= 4
          ? `My ${policy.label.toLowerCase()} directive passed smoothly and earned strong public support.`
          : `I pushed through ${policy.label.toLowerCase()}, drawing mixed reactions across ${countries[office.country].name}.`,
        { happiness: delta >= 4 ? 5 : 1, stress: 3 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }

    case 'politics-rally': {
      const office = state.active!;
      const rng = seededRandom(life.seed ^ (life.year * 419 + office.yearsServed * 13));
      const speech = skillAt(life, 'public-speaking').proficiency;
      const charisma = life.character.attributes.charisma;
      const talentBoost = (hasTalent(life, 'acting') || hasTalent(life, 'creator')) ? 4 : 0;
      const delta = clampRange(Math.round((charisma + speech) * 0.06) + talentBoost + rng.integer(-2, 4), 1, 14);
      const before = office.approval;
      office.approval = clamp(office.approval + delta);
      state.lastRallyYear = life.year;
      incidentalPractice(life, 'public-speaking', 4, 95);

      const fame = ensurePublicFame(life);
      if (fame) {
        fame.fame = clamp(fame.fame + 3);
        fame.publicImage = clamp(fame.publicImage + 3);
        fame.lastActiveYear = life.year;
      }
      maybeAnnounceOfficialFame(life);

      const notice = recordNotice(
        life,
        'career',
        'Town Hall & Public Rally',
        `I addressed crowds in ${life.character.city} and answered tough questions from voters.`,
        { happiness: 5, stress: 2 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }

    case 'politics-media': {
      const office = state.active!;
      const rng = seededRandom(life.seed ^ (life.year * 509 + office.yearsServed * 29));
      const gaffe = life.character.attributes.smarts < 45 && rng.integer(1, 100) <= 32;
      const before = office.approval;
      const delta = gaffe ? -8 : clampRange(3 + Math.round(life.character.attributes.charisma * 0.06) + rng.integer(-1, 3), 2, 10);
      office.approval = clamp(office.approval + delta);
      state.lastMediaYear = life.year;

      const fame = ensurePublicFame(life);
      if (fame) {
        fame.fame = clamp(fame.fame + (gaffe ? 2 : 4));
        fame.publicImage = clamp(fame.publicImage + (gaffe ? -7 : 4));
        fame.lastActiveYear = life.year;
      }
      // Also boost any active social media account followers!
      if (life.socialMedia?.accounts) {
        const bonusFollowers = (gaffe ? 400 : 1_800) * officeSpecs[office.tier].rank;
        for (const account of Object.values(life.socialMedia.accounts)) {
          if (account) account.followers += bonusFollowers;
        }
      }
      maybeAnnounceOfficialFame(life);

      const notice = recordNotice(
        life,
        'career',
        gaffe ? 'Live Interview Gaffe' : 'Media Interview',
        gaffe
          ? 'I stumbled over a key policy question on live TV, sparking viral clips and criticism.'
          : `My prime-time interview resonated widely and boosted my standing as ${office.title}.`,
        { happiness: gaffe ? -5 : 4, stress: gaffe ? 6 : 2 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }

    case 'politics-resign': {
      const office = state.active!;
      const title = office.title;
      archiveActiveOffice(life, 'resigned');
      recordNotice(
        life,
        'career',
        'Resigned from Office',
        `I formally stepped down from my role as ${title} after ${office.yearsServed} ${office.yearsServed === 1 ? 'year' : 'years'} in office.`,
        { stress: -10, happiness: 3 },
      );
      return null;
    }

    case 'politics-dilemma': {
      return resolvePoliticalDilemma(life, action.dilemma, action.choice);
    }
  }
}

function resolvePoliticalDilemma(
  life: Life,
  dilemma: PoliticalDilemmaKind,
  choice: PoliticalDilemmaChoice,
): string | null {
  const state = life.politics!;
  const office = state.active!;
  const noticeIndex = life.notices.findIndex((n) => n.details?.kind === 'politics-dilemma' && n.details.dilemma === dilemma);
  if (noticeIndex >= 0) life.notices.splice(noticeIndex, 1);
  const before = office.approval;
  const rng = seededRandom(life.seed ^ (life.year * 773 + office.yearsServed * 41));

  if (dilemma === 'bribe') {
    const bribeAmount = Math.round(office.salary * 1.6);
    if (choice === 'primary') {
      // Take the secret bribe!
      postTransaction(life, 'Undisclosed consulting payout', bribeAmount, 'other');
      office.bribesTaken += 1;
      const caught = rng.integer(1, 100) <= (32 + office.bribesTaken * 18);
      if (caught) {
        state.scandalCount += 1;
        office.approval = clamp(office.approval - 32);
        const fame = ensurePublicFame(life);
        if (fame) {
          fame.scandalHeat = clamp(fame.scandalHeat + 38);
          fame.publicImage = clamp(fame.publicImage - 30);
        }
        const fine = Math.min(life.character.bank, Math.round(bribeAmount * 1.4));
        if (fine > 0) postTransaction(life, 'Anti-corruption fine', -fine, 'other');
        const title = office.title;
        archiveActiveOffice(life, 'impeached');
        recordNotice(
          life,
          'career',
          'Bribery Scandal & Removal!',
          `Anti-corruption investigators exposed the ${money(bribeAmount)} bribe. I was removed as ${title} and hit with a ${money(fine)} penalty.`,
          { happiness: -20, stress: 18 },
        );
      } else {
        const notice = recordNotice(
          life,
          'finance',
          'Secret Payout Pocketed',
          `I discreetly accepted ${money(bribeAmount)} from the lobbyist syndicate. Nobody caught on — for now.`,
          { happiness: 6, stress: 5 },
        );
        notice.context = { money: { amount: bribeAmount, label: 'Secret payout' } };
      }
      return null;
    }
    if (choice === 'secondary') {
      // Report to anti-corruption authorities
      office.approval = clamp(office.approval + 12);
      const fame = ensurePublicFame(life);
      if (fame) {
        fame.fame = clamp(fame.fame + 8);
        fame.publicImage = clamp(fame.publicImage + 10);
      }
      maybeAnnounceOfficialFame(life);
      const notice = recordNotice(
        life,
        'career',
        'Bribe Exposed to Authorities',
        'I handed the lobbyist’s recording straight to prosecutors. Voters praised my integrity.',
        { happiness: 8, stress: -2 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }
    // Quietly refuse
    office.approval = clamp(office.approval + 3);
    const notice = recordNotice(
      life,
      'career',
      'Bribe Refused',
      'I firmly turned down the backroom offer and ended the meeting.',
      { happiness: 2 },
    );
    notice.meter = resultMeter('Approval', before, office.approval);
    return null;
  }

  if (dilemma === 'conflict-of-interest') {
    const company = activeCompany(life);
    const companyName = company?.name ?? 'my company';
    if (choice === 'primary') {
      // Place business in blind trust / recuse from contract
      office.approval = clamp(office.approval + 8);
      const notice = recordNotice(
        life,
        'career',
        'Ethics Recusal',
        `I recused myself from all government tenders involving ${companyName}, calming ethics watchdogs.`,
        { happiness: 3, stress: -3 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }
    if (choice === 'secondary') {
      // Quietly steer contract to own company!
      const bonus = Math.round(office.salary * 1.2);
      if (company) company.cash += bonus;
      else postTransaction(life, 'Consulting dividend', bonus, 'other');
      const backlash = rng.integer(1, 100) <= 55;
      office.approval = clamp(office.approval + (backlash ? -16 : -4));
      if (backlash) state.scandalCount += 1;
      const notice = recordNotice(
        life,
        'career',
        backlash ? 'Cronies Backlash' : 'Quiet Contract Awarded',
        backlash
          ? `Investigative journalists linked the public contract to ${companyName}, bruising my approval rating.`
          : `${companyName} quietly secured a lucrative public tender (+${money(bonus)} company cash).`,
        { happiness: backlash ? -8 : 5, stress: backlash ? 8 : 2 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }
    // Defend dual role on TV
    const success = life.character.attributes.charisma >= 60;
    office.approval = clamp(office.approval + (success ? 4 : -7));
    const notice = recordNotice(
      life,
      'career',
      'Dual-Role Press Briefing',
      success
        ? `I argued that my CEO experience at ${companyName} helps me run government more efficiently.`
        : `Critics dismissed my press defense of running ${companyName} while in office.`,
      { stress: 3 },
    );
    notice.meter = resultMeter('Approval', before, office.approval);
    return null;
  }

  if (dilemma === 'crisis') {
    if (choice === 'primary') {
      // Emergency relief spending
      office.approval = clamp(office.approval + 9);
      const notice = recordNotice(
        life,
        'career',
        'Crisis Relief Delivered',
        'I mobilized emergency funds immediately, winning gratitude from families across the region.',
        { happiness: 6, stress: 4 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }
    if (choice === 'secondary') {
      // Measured committee / austerity response
      const delta = life.character.attributes.smarts >= 65 ? 3 : -6;
      office.approval = clamp(office.approval + delta);
      const notice = recordNotice(
        life,
        'career',
        'Measured Crisis Plan',
        delta >= 0
          ? 'Economists backed my disciplined recovery plan.'
          : 'Voters felt my response to the crisis was too slow.',
        { stress: 3 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }
    // Blame opposition
    office.approval = clamp(office.approval - 9);
    const notice = recordNotice(
      life,
      'career',
      'Crisis Blame Game',
      'Shifting blame onto political rivals backfired as the public demanded leadership.',
      { happiness: -4, stress: 5 },
    );
    notice.meter = resultMeter('Approval', before, office.approval);
    return null;
  }

  // Impeachment / Vote of No Confidence
  if (choice === 'primary') {
    // Fight the impeachment vote!
    const surviveChance = clampRange(25 + Math.round(life.character.attributes.charisma * 0.35 + office.approval * 0.8), 10, 75);
    const survived = rng.integer(1, 100) <= surviveChance;
    if (survived) {
      office.approval = clamp(office.approval + 8);
      const notice = recordNotice(
        life,
        'career',
        'Survived Impeachment Vote',
        `I rallied enough lawmakers to defeat the removal motion and stay in office as ${office.title}.`,
        { happiness: 6, stress: 10 },
      );
      notice.meter = resultMeter('Approval', before, office.approval);
      return null;
    }
    const title = office.title;
    archiveActiveOffice(life, 'impeached');
    state.scandalCount += 1;
    recordNotice(
      life,
      'career',
      'Impeached & Removed',
      `Lawmakers voted overwhelmingly to remove me as ${title}.`,
      { happiness: -18, stress: 12 },
    );
    return null;
  }
  // Resign before the vote
  const title = office.title;
  archiveActiveOffice(life, 'resigned');
  recordNotice(
    life,
    'career',
    'Resigned Ahead of Vote',
    `I stepped down as ${title} before the removal vote could take place.`,
    { happiness: -8, stress: -4 },
  );
  return null;
}

export function advancePolitics(life: Life): void {
  const state = life.politics;
  if (!state?.active || life.character.causeOfDeath) return;
  const office = state.active;

  // Auto-end if emigrated to another country
  if (countryOf(life.character.city) !== office.country) {
    const title = office.title;
    archiveActiveOffice(life, 'emigrated');
    record(life, 'career', `I vacated my seat as ${title} after moving abroad.`, {});
    return;
  }

  // Auto-end if incarcerated
  if (activePrison(life)) {
    const title = office.title;
    archiveActiveOffice(life, 'incarcerated');
    state.scandalCount += 1;
    record(life, 'career', `I was stripped of my office as ${title} following my incarceration.`, { happiness: -15 });
    return;
  }

  // Annual salary payout with progressive personal income tax
  const gross = office.salary;
  const tax = ceoIncomeTax(life.character.city, gross);
  const net = Math.max(0, gross - tax);
  postTransaction(life, `Public office salary (${office.title})`, net, 'salary');

  // Workload & natural approval drift
  const rng = seededRandom(life.seed ^ (life.year * 613 + office.yearsServed * 53));
  const regime = national(life.world).regime;
  const drift = rng.integer(-4, 3) + (regime === 'expansion' || regime === 'boom' ? 2 : regime === 'recession' || regime === 'crisis' ? -3 : 0);
  office.approval = clamp(office.approval + drift);
  office.yearsServed += 1;

  // Passive Fame sustain while holding high office
  const fame = ensurePublicFame(life);
  if (fame) {
    const fameFloor = office.tier === 'head-of-state' ? 60 : office.tier === 'governor' ? 35 : office.tier === 'mayor' ? 20 : 8;
    if (fame.fame < fameFloor) fame.fame = clamp(fame.fame + 3);
    fame.lastActiveYear = life.year;
  }

  // Check term completion (4 years)
  if (office.yearsServed >= office.termLength) {
    const title = office.title;
    const finalApproval = office.approval;
    archiveActiveOffice(life, 'completed');
    const canRerun = termsServedInTier(life, office.tier) < officeSpecs[office.tier].maxTerms;
    recordNotice(
      life,
      'career',
      'Term Completed',
      `My ${office.termLength}-year term as ${title} ended with a ${finalApproval}% approval rating. ${canRerun ? 'You can run for re-election or aim for higher office!' : 'Term limit reached — consider running for a higher office!'}`,
      { happiness: finalApproval >= 50 ? 6 : 0 },
    );
    return;
  }

  // Queue interactive political dilemma (max 1/year)
  if (office.approval < 15) {
    recordNotice(
      life,
      'career',
      'Impeachment Vote!',
      `With my approval sinking to ${office.approval}%, opposition lawmakers launched an impeachment vote to remove me as ${office.title}.`,
    ).details = { kind: 'politics-dilemma', dilemma: 'impeachment' };
    return;
  }

  const eventRoll = rng.integer(1, 100);
  if (activeCompany(life) && eventRoll <= 26) {
    const companyName = activeCompany(life)!.name;
    recordNotice(
      life,
      'career',
      'Conflict of Interest',
      `Watchdog groups raised conflict-of-interest concerns over my dual role as ${office.title} and CEO of ${companyName}.`,
    ).details = { kind: 'politics-dilemma', dilemma: 'conflict-of-interest' };
  } else if (eventRoll <= 48) {
    const bribe = Math.round(office.salary * 1.6);
    recordNotice(
      life,
      'career',
      'Secret Bribe Offer',
      `A connected lobbyist quietly slipped me a ${money(bribe)} offer in exchange for fast-tracking a zoning permit.`,
    ).details = { kind: 'politics-dilemma', dilemma: 'bribe' };
  } else if (eventRoll <= 70) {
    recordNotice(
      life,
      'career',
      'Public Crisis',
      `A sudden cost-of-living crunch sparked protests across ${life.character.city}, putting pressure on my administration.`,
    ).details = { kind: 'politics-dilemma', dilemma: 'crisis' };
  }
}

export function closePoliticsOnDeath(life: Life): void {
  if (life.politics?.active) {
    archiveActiveOffice(life, 'died');
  }
}
