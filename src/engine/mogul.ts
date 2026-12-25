import {
  mogulProjectSpecs,
  mogulStudioSpecs,
  talentFirstNames,
  talentLastNames,
} from '../data/mogul.ts';
import { money } from '../i18n/en.ts';
import { ceoIncomeTax } from './business.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { ensurePublicFame, maybeAnnounceOfficialFame } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { currentWorldEra } from './worldEras.ts';
import type {
  MogulAction,
  MogulProduction,
  MogulProjectTier,
  MogulState,
  MogulStudio,
  MogulStudioKind,
  SignedTalent,
} from './mogulTypes.ts';
import type { Life } from './types.ts';

export const maxMogulRoster = 4;

export function cloneMogul(state: MogulState): MogulState {
  const cloneStudio = (s: MogulStudio): MogulStudio => ({
    ...s,
    roster: s.roster.map((t) => ({ ...t })),
    productions: s.productions.map((p) => ({ ...p })),
  });
  return {
    studio: state.studio ? cloneStudio(state.studio) : null,
    history: state.history.map(cloneStudio),
  };
}

function ensureMogul(life: Life): MogulState {
  return (life.mogul ??= { studio: null, history: [] });
}

export function activeMogulStudio(life: Life): MogulStudio | null {
  return life.mogul?.studio?.active ? life.mogul.studio : null;
}

export function mogulEquityValue(life: Life): number {
  const studio = activeMogulStudio(life);
  return studio ? studio.valuation : 0;
}

export function mogulStartupCost(life: Life, kind: MogulStudioKind): number {
  return wholeDollarCents(localExpense(life.world, life.character.city, mogulStudioSpecs[kind].startupCost));
}

export function mogulProjectBudget(life: Life, tier: MogulProjectTier): number {
  return wholeDollarCents(localExpense(life.world, life.character.city, mogulProjectSpecs[tier].budget));
}

function recalcValuation(life: Life, studio: MogulStudio): number {
  const startup = mogulStartupCost(life, studio.kind);
  const recentProds = studio.productions.slice(-3);
  const avgProfit = recentProds.length
    ? recentProds.reduce((sum, p) => sum + Math.max(0, p.netProfit), 0) / recentProds.length
    : 0;
  const rosterPower = studio.roster.reduce((sum, t) => sum + t.starPower * 25_000, 0);
  const eraScale = currentWorldEra(life).entertainmentFactor;
  const raw = Math.round((startup * 0.8 + avgProfit * 4.5 + rosterPower + studio.awards * 15_000_000) * (0.7 + studio.reputation / 100) * eraScale);
  return wholeDollarCents(Math.max(startup * 0.5, raw));
}

export function mogulActionIssue(life: Life, action: MogulAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.character.age < 21) return 'Founding a Media Studio requires age 21+.';

  const studio = activeMogulStudio(life);

  switch (action.type) {
    case 'mogul-found': {
      if (studio) return `You already own ${studio.name}.`;
      const clean = action.name.trim();
      if (clean.length < 2 || clean.length > 40) return 'Enter a studio name (2–40 characters).';
      const cost = mogulStartupCost(life, action.kind);
      if (life.character.bank < cost) return `Requires ${money(cost)} to found this studio.`;
      return null;
    }
    case 'mogul-sign-talent': {
      if (!studio) return 'Found a media studio first.';
      if (studio.roster.length >= maxMogulRoster) return `Roster full (max ${maxMogulRoster} stars).`;
      if (studio.lastRecruitYear === life.year) return 'You already scouted talent this year.';
      const signingFee = wholeDollarCents(localExpense(life.world, life.character.city, 4_500_000));
      if (life.character.bank < signingFee) return `Requires ${money(signingFee)} to scout & sign new talent.`;
      return null;
    }
    case 'mogul-drop-talent': {
      if (!studio) return 'Found a media studio first.';
      if (!studio.roster.some((t) => t.id === action.talentId)) return 'Talent not found on your roster.';
      return null;
    }
    case 'mogul-greenlight': {
      if (!studio) return 'Found a media studio first.';
      if (studio.lastProjectYear === life.year) return 'You already released a major production this year.';
      const spec = mogulProjectSpecs[action.tier];
      if (studio.reputation < spec.minReputation) {
        return `Requires at least ${spec.minReputation}% Studio Reputation for ${spec.label}.`;
      }
      if (!studio.roster.some((t) => t.id === action.talentId)) return 'Sign & select a lead star from your roster first.';
      const clean = action.title.trim();
      if (clean.length < 2 || clean.length > 48) return 'Enter a production title (2–48 characters).';
      const budget = mogulProjectBudget(life, action.tier);
      if (life.character.bank < budget) return `Requires ${money(budget)} production budget.`;
      return null;
    }
    case 'mogul-sell': {
      if (!studio) return 'No active studio to sell.';
      return null;
    }
  }
}

export function performMogulAction(life: Life, action: MogulAction): string | null {
  const issue = mogulActionIssue(life, action);
  if (issue) return issue;
  const state = ensureMogul(life);

  switch (action.type) {
    case 'mogul-found': {
      const spec = mogulStudioSpecs[action.kind];
      const cost = mogulStartupCost(life, action.kind);
      const clean = action.name.trim();
      postTransaction(life, `Founded ${clean} (${spec.title})`, -cost, 'other');
      const initialRep = clamp(25 + Math.round((life.fame?.fame ?? 0) * 0.35));
      const created: MogulStudio = {
        id: `studio-${life.year}-${state.history.length + 1}`,
        kind: action.kind,
        name: clean,
        foundedYear: life.year,
        reputation: initialRep,
        valuation: cost,
        roster: [],
        productions: [],
        awards: 0,
        lifetimeProfit: 0,
        active: true,
      };
      state.studio = created;
      const notice = recordNotice(
        life,
        'career',
        `${clean} Founded!`,
        `I launched ${clean}, a ${spec.title.toLowerCase()}, for ${money(cost)}. Sign rising stars and greenlight hits!`,
        { happiness: 10 },
      );
      notice.context = { money: { amount: -cost, label: 'Startup investment' } };
      return null;
    }

    case 'mogul-sign-talent': {
      const studio = state.studio!;
      const signingFee = wholeDollarCents(localExpense(life.world, life.character.city, 4_500_000));
      postTransaction(life, `Talent signing bonus (${studio.name})`, -signingFee, 'other');
      studio.lastRecruitYear = life.year;

      const rng = npcRandom(life, `mogul-talent:${life.year}:${studio.roster.length}`, life.year);
      const first = talentFirstNames[rng.integer(0, talentFirstNames.length - 1)]!;
      const last = talentLastNames[rng.integer(0, talentLastNames.length - 1)]!;
      const repBonus = Math.round(studio.reputation * 0.18);
      const talentRating = clamp(rng.integer(52, 86) + repBonus);
      const starPower = clamp(rng.integer(36, 78) + repBonus);
      const annualFee = wholeDollarCents(localExpense(life.world, life.character.city, Math.round(2_500_000 + starPower * 85_000)));
      const star: SignedTalent = {
        id: `star-${life.year}-${studio.roster.length + 1}-${rng.integer(10, 99)}`,
        name: `${first} ${last}`,
        role: mogulStudioSpecs[studio.kind].talentRole,
        talentRating,
        starPower,
        annualFee,
        signedYear: life.year,
      };
      studio.roster.push(star);
      studio.valuation = recalcValuation(life, studio);

      const notice = recordNotice(
        life,
        'career',
        `Signed ${star.name}!`,
        `${studio.name} signed ${star.role} ${star.name} (Talent ${talentRating}% · Star Power ${starPower}% · ${money(annualFee)}/yr retainer).`,
        { happiness: 6 },
      );
      notice.meter = resultMeter('Star Power', 0, starPower);
      return null;
    }

    case 'mogul-drop-talent': {
      const studio = state.studio!;
      const target = studio.roster.find((t) => t.id === action.talentId)!;
      studio.roster = studio.roster.filter((t) => t.id !== action.talentId);
      studio.valuation = recalcValuation(life, studio);
      recordNotice(life, 'career', 'Contract Terminated', `${studio.name} released ${target.name} from their contract.`);
      return null;
    }

    case 'mogul-greenlight': {
      const studio = state.studio!;
      const spec = mogulProjectSpecs[action.tier];
      const studioSpec = mogulStudioSpecs[studio.kind];
      const lead = studio.roster.find((t) => t.id === action.talentId)!;
      const budget = mogulProjectBudget(life, action.tier);
      postTransaction(life, `${studio.name} budget · ${action.title.trim()}`, -budget, 'other');
      studio.lastProjectYear = life.year;

      const rng = npcRandom(life, `mogul-prod:${life.year}:${studio.productions.length}`, life.year);
      const eraBoost = currentWorldEra(life).entertainmentFactor;
      const qualityScore = clamp(Math.round(
        lead.talentRating * 0.42
        + lead.starPower * 0.28
        + studio.reputation * 0.20
        + life.character.attributes.creativity * 0.10
        + rng.integer(-16, 16),
      ));
      const flop = qualityScore < 42;
      const hitMultiple = flop
        ? 0.35 + rng.next() * 0.45
        : spec.baseReturnMultiple + ((qualityScore - 42) / 58) * (spec.maxReturnMultiple - spec.baseReturnMultiple);
      const gross = wholeDollarCents(Math.round(budget * hitMultiple * eraBoost));
      const preTaxProfit = gross - budget;
      const tax = preTaxProfit > 0 ? ceoIncomeTax(life.character.city, preTaxProfit) : 0;
      const netPayout = wholeDollarCents(Math.max(0, gross - tax));
      const netProfit = netPayout - budget;
      if (netPayout > 0) {
        postTransaction(life, `${studioSpec.projectNoun} revenue · ${action.title.trim()}`, netPayout, 'other');
      }

      const awardWon = qualityScore >= 82 && rng.next() < 0.55;
      if (awardWon) studio.awards += 1;
      const beforeRep = studio.reputation;
      studio.reputation = clamp(studio.reputation + (flop ? -8 : qualityScore >= 80 ? 11 : 5));
      lead.starPower = clamp(lead.starPower + (flop ? -5 : 8));
      studio.lifetimeProfit += netProfit;

      const prod: MogulProduction = {
        id: `prod-${life.year}-${studio.productions.length + 1}`,
        year: life.year,
        title: action.title.trim(),
        tier: action.tier,
        leadTalent: lead.name,
        budget,
        grossRevenue: gross,
        netProfit,
        reception: qualityScore,
        awardWon,
      };
      studio.productions = [...studio.productions, prod].slice(-20);
      studio.valuation = recalcValuation(life, studio);

      if (!flop) {
        const fame = ensurePublicFame(life);
        if (fame) {
          fame.fame = clamp(fame.fame + (action.tier === 'blockbuster' ? 10 : 5));
          fame.lastActiveYear = life.year;
        }
        maybeAnnounceOfficialFame(life);
      }

      const outcomeTitle = flop
        ? `${studioSpec.projectNoun} Flopped`
        : awardWon
          ? `Award-Winning ${studioSpec.projectNoun}!`
          : qualityScore >= 80
            ? `Blockbuster Smash Hit!`
            : `Solid ${studioSpec.projectNoun} Release`;
      const story = `"${prod.title}" starring ${lead.name} scored ${qualityScore}% critics reception and grossed ${money(gross)} (${netProfit >= 0 ? `+${money(netProfit)} net profit` : `-${money(Math.abs(netProfit))} net loss`}).${awardWon ? ' Swept major industry awards!' : ''}`;

      const notice = recordNotice(
        life,
        'career',
        outcomeTitle,
        story,
        { happiness: flop ? -7 : awardWon ? 14 : 8, stress: flop ? 8 : -2 },
      );
      notice.meter = resultMeter('Studio Reputation', beforeRep, studio.reputation);
      notice.context = { money: { amount: netProfit, label: netProfit >= 0 ? 'Net profit' : 'Net loss' } };
      return null;
    }

    case 'mogul-sell': {
      const studio = state.studio!;
      const gross = studio.valuation;
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = wholeDollarCents(Math.max(100, gross - tax));
      studio.active = false;
      studio.soldYear = life.year;
      studio.saleProceeds = net;
      state.history.push(studio);
      state.studio = null;
      postTransaction(life, `Sold ${studio.name}`, net, 'asset-sale');

      const notice = recordNotice(
        life,
        'finance',
        `${studio.name} Acquired!`,
        `A global entertainment conglomerate bought ${studio.name} for ${money(gross)}. I netted ${money(net)} after ${money(tax)} tax!`,
        { happiness: 16, stress: -10 },
      );
      notice.context = { money: { amount: net, label: 'Net acquisition payout' } };
      return null;
    }
  }
}

export function advanceMogul(life: Life): void {
  const studio = activeMogulStudio(life);
  if (!studio || life.character.causeOfDeath || activePrison(life)) return;

  // Talent Agency earns passive annual commissions from signed roster; Studios pay modest retainers & earn catalog royalties
  const eraScale = currentWorldEra(life).entertainmentFactor;
  if (studio.kind === 'talent-agency' && studio.roster.length > 0) {
    const grossComm = studio.roster.reduce((sum, star) => sum + Math.round(star.starPower * 165_000 * eraScale), 0);
    const tax = ceoIncomeTax(life.character.city, grossComm);
    const net = wholeDollarCents(Math.max(100, grossComm - tax));
    studio.lifetimeProfit += net;
    postTransaction(life, `${studio.name} talent commissions`, net, 'other');
    record(life, 'career', `${studio.name} collected ${money(net)} net in annual star representation commissions.`);
  } else if (studio.productions.length > 0) {
    const catalogGross = Math.round(
      studio.productions.slice(-5).reduce((sum, p) => sum + Math.max(0, p.grossRevenue) * 0.08, 0) * eraScale,
    );
    const rosterCost = studio.roster.reduce((sum, t) => sum + Math.round(t.annualFee * 0.25), 0);
    const netFlow = catalogGross - rosterCost;
    if (netFlow > 0) {
      const tax = ceoIncomeTax(life.character.city, netFlow);
      const net = wholeDollarCents(Math.max(100, netFlow - tax));
      studio.lifetimeProfit += net;
      postTransaction(life, `${studio.name} streaming & catalog royalties`, net, 'other');
      record(life, 'career', `${studio.name} earned ${money(net)} net in annual catalog & streaming royalties.`);
    } else if (netFlow < 0 && life.character.bank > 0) {
      const paid = Math.min(life.character.bank, wholeDollarCents(Math.abs(netFlow)));
      if (paid > 0) postTransaction(life, `${studio.name} talent retainers`, -paid, 'other');
    }
  }

  studio.valuation = recalcValuation(life, studio);
}
