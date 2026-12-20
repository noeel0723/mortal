import {
  actingRoleSpecs,
  agentTierSpecs,
  certificationLabels,
  contentTierSpecs,
  crisisPrBaseCost,
  fameTierLabel,
  fameTrackCatalog,
  labelTiers,
  merchBaseCost,
  releaseFormatSpecs,
  tourSpecs,
} from '../data/fame.ts';
import { hasTalent } from '../data/talents.ts';
import { activeCompany, ceoIncomeTax, ceoWeeklyHours } from './business.ts';
import { activeCombatCareer, combatWeeklyHours } from './combat.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { characterName } from './personNames.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { seededRandom } from './random.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import { currentSportsContract, sportsWorkHours } from './sportsTypes.ts';
import { money } from '../i18n/en.ts';
import type {
  ActingCredit,
  ActingRoleTier,
  AgentTier,
  ContentTier,
  FameAction,
  FameCrisisChoice,
  FameState,
  FameTrack,
  MusicRelease,
  ReleaseCertification,
  ReleaseFormat,
  TourTier,
} from './fameTypes.ts';
import type { Life } from './types.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export const fameMinimumAge = 16;
export const officialFameThreshold = 25;
export const officialFameSeenKey = 'officially-famous';

export function isOfficiallyFamous(life: Life): boolean {
  return (life.fame?.fame ?? 0) >= officialFameThreshold;
}

export function ensurePublicFame(life: Life): FameState | undefined {
  if (life.character.causeOfDeath || life.character.age < 13) return undefined;
  if (!life.fame) {
    life.fame = {
      activeTrack: null,
      stageName: characterName(life.character).slice(0, 48) || 'Star',
      startedYear: life.year,
      fame: 0,
      publicImage: clampRange(55 + Math.round(life.character.attributes.charisma * 0.2), 35, 85),
      scandalHeat: 0,
      hype: 22,
      followers: 0,
      careerEarnings: 0,
      lastActiveYear: life.year,
      awards: [],
    };
  }
  return life.fame;
}

export function famousRoleLabel(life: Life): string {
  if (currentSportsContract(life)) return 'Famous Athlete';
  if (activeCombatCareer(life)) return 'Famous Fighter';
  const track = activeFameTrack(life);
  if (track === 'musician') return 'Famous Musician';
  if (track === 'actor') return 'Famous Actor';
  if (track === 'creator') return 'Famous Creator';
  if (life.politics?.active) return 'Famous Politician';
  if (activeCompany(life)) return 'Famous CEO';
  const totalSocial = Object.values(life.socialMedia?.accounts ?? {}).reduce((sum, acc) => sum + (acc ? acc.followers : 0), 0);
  if (totalSocial >= 50_000) return 'Famous Influencer';
  return 'Famous';
}

export function famousAnnouncementText(life: Life): string {
  const role = famousRoleLabel(life);
  switch (role) {
    case 'Famous Athlete': return 'You are officially a famous athlete!';
    case 'Famous Fighter': return 'You are officially a famous fighter!';
    case 'Famous Musician': return 'You are officially a famous musician!';
    case 'Famous Actor': return 'You are officially a famous actor!';
    case 'Famous Creator': return 'You are officially a famous creator!';
    case 'Famous Politician': return 'You are officially a famous politician!';
    case 'Famous CEO': return 'You are officially a famous CEO!';
    case 'Famous Influencer': return 'You are officially a famous influencer!';
    default: return 'You are officially famous!';
  }
}

export function maybeAnnounceOfficialFame(life: Life): void {
  if (life.character.causeOfDeath) return;
  const fame = life.fame?.fame ?? 0;
  if (fame < 10) {
    const idx = life.seen.indexOf(officialFameSeenKey);
    if (idx >= 0) life.seen.splice(idx, 1);
    return;
  }
  if (fame >= officialFameThreshold && !life.seen.includes(officialFameSeenKey)) {
    life.seen.push(officialFameSeenKey);
    const notice = recordNotice(
      life,
      'career',
      'Famous',
      famousAnnouncementText(life),
    );
    notice.meter = resultMeter('Fame', 0, fame);
  }
}

export function cloneFame(state: FameState): FameState {
  return {
    ...state,
    ...(state.actionsThisYear ? { actionsThisYear: [...state.actionsThisYear] } : {}),
    ...(state.music ? {
      music: {
        ...state.music,
        label: state.music.label ? { ...state.music.label } : null,
        releases: state.music.releases.map((item) => ({ ...item })),
      },
    } : {}),
    ...(state.acting ? {
      acting: {
        ...state.acting,
        credits: state.acting.credits.map((item) => ({ ...item })),
      },
    } : {}),
    ...(state.creator ? { creator: { ...state.creator } } : {}),
    awards: state.awards.map((item) => ({ ...item })),
  };
}

export function activeFameTrack(life: Life): FameTrack | null {
  return life.fame?.activeTrack ?? null;
}

export function activeAgentTier(life: Life): AgentTier | null {
  const acting = life.fame?.acting;
  if (!acting?.hasAgent) return null;
  return acting.agentTier ?? 'powerhouse';
}

export function totalCareerWeeklyHours(life: Life): number {
  const company = activeCompany(life);
  return (life.career.current?.hours ?? 0) + sportsWorkHours(life) + combatWeeklyHours(life) + (company ? ceoWeeklyHours(company) : 0) + fameWeeklyHours(life);
}

export function musicSkillScore(life: Life): number {
  const bestInstrument = Math.max(
    skillAt(life, 'singing').proficiency,
    skillAt(life, 'guitar').proficiency,
    skillAt(life, 'piano').proficiency,
    skillAt(life, 'drums').proficiency,
    skillAt(life, 'violin').proficiency,
  );
  const talentBoost = hasTalent(life, 'singing') ? 14 : 0;
  return clampRange(bestInstrument * 0.65 + life.character.attributes.creativity * 0.25 + life.character.attributes.charisma * 0.1 + talentBoost, 0, 100);
}

export function actingSkillScore(life: Life): number {
  const acting = skillAt(life, 'acting').proficiency;
  const talentBoost = hasTalent(life, 'acting') ? 14 : 0;
  return clampRange(acting * 0.62 + life.character.attributes.charisma * 0.22 + life.character.attributes.looks * 0.16 + talentBoost, 0, 100);
}

export function creatorSkillScore(life: Life): number {
  const craft = Math.max(
    skillAt(life, 'photography').proficiency,
    skillAt(life, 'communication').proficiency,
    skillAt(life, 'public-speaking').proficiency,
    skillAt(life, 'acting').proficiency * 0.8,
  );
  const talentBoost = hasTalent(life, 'creator') ? 14 : 0;
  return clampRange(craft * 0.42 + life.character.attributes.charisma * 0.34 + life.character.attributes.creativity * 0.24 + talentBoost, 0, 100);
}

export type FameTrackReadiness = {
  talent: number;
  appeal: number;
  trend: number;
  breakout: number;
};

export function fameReadiness(life: Life, track: FameTrack): FameTrackReadiness {
  const rng = seededRandom((life.seed ^ Math.imul(life.year, 0x9e3779b1) ^ track.length * 509) >>> 0);
  const mediaDemand = life.world.industries['Creative & Media']?.demand ?? 56;
  const talent = track === 'musician' ? musicSkillScore(life) : track === 'actor' ? actingSkillScore(life) : creatorSkillScore(life);
  const appeal = clampRange(life.character.attributes.looks * 0.48 + life.character.attributes.charisma * 0.52, 0, 100);
  const trend = clampRange(mediaDemand + rng.integer(-10, 14), 25, 98);
  const matchBonus =
    (track === 'musician' && hasTalent(life, 'singing')) ||
    (track === 'actor' && hasTalent(life, 'acting')) ||
    (track === 'creator' && hasTalent(life, 'creator'))
      ? 10
      : 0;
  const breakout = clampRange(Math.round(talent * 0.45 + appeal * 0.30 + trend * 0.25 + matchBonus), 10, 98);
  return { talent, appeal, trend, breakout };
}

export function fameWeeklyHours(life: Life): number {
  const track = activeFameTrack(life);
  if (!track || life.character.causeOfDeath) return 0;
  const fame = life.fame?.fame ?? 0;
  if (track === 'creator') return fame >= 60 ? 34 : 26;
  return fame >= 60 ? 40 : 32;
}

export function formatFollowers(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 1 : 2)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 100_000 ? 0 : 1)}K`;
  return String(count);
}

export function releaseCostQuote(life: Life, format: ReleaseFormat): number {
  const label = life.fame?.music?.label;
  const base = releaseFormatSpecs[format].baseCost;
  const discounted = label ? Math.round(base * 0.45) : base;
  return Math.max(2_000, localExpense(life.world, life.character.city, discounted));
}

export function labelAdvanceQuote(life: Life, tier: keyof typeof labelTiers): number {
  return localExpense(life.world, life.character.city, labelTiers[tier].advance);
}

export function tourGrossQuote(life: Life, tier: TourTier): number {
  return localExpense(life.world, life.character.city, tourSpecs[tier].baseGross);
}

export function actingPayQuote(life: Life, tier: ActingRoleTier): number {
  return localExpense(life.world, life.character.city, actingRoleSpecs[tier].basePay);
}

export function merchCostQuote(life: Life): number {
  return Math.max(5_000, localExpense(life.world, life.character.city, merchBaseCost));
}

export function merchRevenueQuote(life: Life): number {
  const state = life.fame;
  if (!state?.creator) return 0;
  const imageFactor = 0.55 + (state.publicImage / 100) * 0.65;
  const hypeFactor = 0.75 + (state.hype / 100) * 0.55;
  const base = Math.round(Math.pow(Math.max(2_000, state.followers), 0.74) * 5.2);
  const raw = Math.min(950_000, Math.max(22_000, base)) * imageFactor * hypeFactor;
  return Math.max(15_000, localExpense(life.world, life.character.city, Math.round(raw)));
}

export function crisisPrCost(life: Life): number {
  const fame = life.fame?.fame ?? 0;
  return Math.max(12_000, localExpense(life.world, life.character.city, crisisPrBaseCost + fame * 450));
}

export function memoirAdvanceQuote(life: Life): number {
  const fame = life.fame?.fame ?? 0;
  return localExpense(life.world, life.character.city, 180_000 + fame * 4_500);
}

export function contentCostQuote(life: Life, tier: ContentTier): number {
  const base = contentTierSpecs[tier].baseCost;
  if (!base) return 0;
  return Math.max(5_000, localExpense(life.world, life.character.city, base));
}

export function charityGalaCost(life: Life): number {
  const fame = life.fame?.fame ?? 0;
  const base = 18_000 + fame * 450;
  return Math.max(10_000, localExpense(life.world, life.character.city, base));
}

export function endorsementQuote(life: Life): number {
  const state = life.fame;
  if (!state || state.fame < 15) return 0;
  const imageFactor = 0.45 + (state.publicImage / 100) * 0.85;
  const scandalPenalty = Math.max(0.4, 1 - (state.scandalHeat / 100) * 0.5);
  const raw = (18_000 + state.fame * state.fame * 120) * imageFactor * scandalPenalty;
  return Math.max(10_000, Math.round(localExpense(life.world, life.character.city, Math.round(raw))));
}

export function sponsorshipQuote(life: Life): number {
  const state = life.fame;
  if (!state?.creator) return 0;
  const imageFactor = 0.5 + (state.publicImage / 100) * 0.75;
  const followerBase = Math.round(Math.pow(Math.max(1000, state.followers), 0.76) * 4.5);
  const raw = Math.min(1_500_000, Math.max(12_000, followerBase)) * imageFactor;
  return Math.max(10_000, Math.round(localExpense(life.world, life.character.city, Math.round(raw))));
}

export function projectedFameRoyalties(life: Life): number {
  const state = life.fame;
  if (!state || life.character.causeOfDeath || activePrison(life)) return 0;
  let total = 0;
  if (state.music?.releases.length) {
    const royaltySplit = (state.music.label?.royaltyPercent ?? 82) / 100;
    for (const rel of state.music.releases) {
      const ageYears = Math.max(0, life.year - rel.year);
      const decay = rel.certification === 'diamond' ? Math.max(0.45, Math.pow(0.92, ageYears))
        : rel.certification === 'multi-platinum' || rel.certification === 'platinum'
          ? Math.max(0.28, Math.pow(0.86, ageYears))
          : Math.max(0.08, Math.pow(0.75, ageYears));
      const baseAnnual = Math.round(rel.sales * 0.045 * decay * royaltySplit);
      total += baseAnnual;
    }
  }
  if (state.creator && state.followers >= 1_000) {
    const hypeFactor = 0.65 + (state.hype / 100) * 0.7;
    const adRevenue = Math.min(1_200_000, Math.round(Math.pow(state.followers, 0.72) * 3.4 * hypeFactor));
    total += adRevenue;
  }
  return Math.min(1_800_000, Math.max(0, total));
}

function actionCountThisYear(state: FameState, year: number, prefix: string): number {
  if (state.actionYear !== year || !state.actionsThisYear) return 0;
  return state.actionsThisYear.filter((key) => key === prefix || key.startsWith(`${prefix}:`)).length;
}

function markAction(state: FameState, year: number, key: string): void {
  if (state.actionYear !== year) {
    state.actionYear = year;
    state.actionsThisYear = [];
  }
  state.actionsThisYear = [...(state.actionsThisYear ?? []), key];
  state.lastActiveYear = year;
}

function certificationForSales(sales: number): ReleaseCertification {
  if (sales >= 5_000_000) return 'diamond';
  if (sales >= 2_000_000) return 'multi-platinum';
  if (sales >= 1_000_000) return 'platinum';
  if (sales >= 500_000) return 'gold';
  return 'none';
}

export function fameActionIssue(life: Life, action: FameAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (activePrison(life)) return 'You cannot manage an entertainment career while incarcerated.';
  if (life.character.age < fameMinimumAge) return `Fame & Entertainment opens at age ${fameMinimumAge}.`;

  if (action.type === 'fame-start') {
    const trimmed = action.stageName.trim();
    if (trimmed.length < 2 || trimmed.length > 36) return 'Enter a stage name or handle between 2 and 36 characters.';
    return null;
  }

  const state = life.fame;
  if (!state) return 'Launch an entertainment career first.';

  switch (action.type) {
    case 'fame-switch':
      return null;
    case 'fame-release': {
      if (state.activeTrack !== 'musician' || !state.music) return 'Switch to Music Artist to release music.';
      const title = action.title.trim();
      if (title.length < 2 || title.length > 44) return 'Enter a release title between 2 and 44 characters.';
      const count = actionCountThisYear(state, life.year, 'release');
      if (action.format === 'album' && actionCountThisYear(state, life.year, 'release:album') >= 1) {
        return 'You can release at most 1 full album per year.';
      }
      if (count >= 2) return 'You already dropped 2 music releases this year.';
      const cost = releaseCostQuote(life, action.format);
      if (cost > life.character.bank) return `Production requires ${money(cost)}.`;
      return null;
    }
    case 'fame-label': {
      if (state.activeTrack !== 'musician' || !state.music) return 'Switch to Music Artist to sign a record label.';
      if (state.music.label && state.music.label.endsYear > life.year) {
        return `Already signed with ${state.music.label.name} until ${state.music.label.endsYear}.`;
      }
      const spec = labelTiers[action.tier];
      if (state.fame < spec.minFame) return `Requires at least ${spec.minFame}% Fame to sign with ${spec.name}.`;
      if (musicSkillScore(life) < spec.minSkill) return `Requires ${spec.minSkill}% music skill to qualify.`;
      return null;
    }
    case 'fame-tour': {
      if (state.activeTrack !== 'musician' || !state.music) return 'Switch to Music Artist to go on tour.';
      if (!state.music.releases.length) return 'Release at least one single or album before touring.';
      if (actionCountThisYear(state, life.year, 'tour') >= 1) return 'You already headlined a tour this year.';
      const spec = tourSpecs[action.tier];
      if (state.fame < spec.minFame) return `Requires at least ${spec.minFame}% Fame for a ${spec.label}.`;
      return null;
    }
    case 'fame-audition': {
      if (state.activeTrack !== 'actor' || !state.acting) return 'Switch to Film & TV Actor to audition for roles.';
      if (actionCountThisYear(state, life.year, 'audition') >= 2) return 'You already auditioned twice this year.';
      const spec = actingRoleSpecs[action.tier];
      const agent = activeAgentTier(life);
      if (action.tier === 'blockbuster' && (!agent || !agentTierSpecs[agent].unlocksBlockbuster)) {
        return 'Sign with a Powerhouse Agency to access Major Blockbuster auditions.';
      }
      if (state.fame < spec.minFame) return `Requires at least ${spec.minFame}% Fame for ${spec.label}.`;
      if (actingSkillScore(life) < spec.minSkill) return `Requires at least ${spec.minSkill}% acting readiness.`;
      return null;
    }
    case 'fame-agent': {
      if (state.activeTrack !== 'actor' || !state.acting) return 'Switch to Film & TV Actor first.';
      const current = activeAgentTier(life);
      if (action.tier === 'drop') {
        return current ? null : 'You do not currently have a talent agent.';
      }
      const target: AgentTier = action.tier ?? (state.fame >= agentTierSpecs.powerhouse.minFame && actingSkillScore(life) >= agentTierSpecs.powerhouse.minSkill ? 'powerhouse' : 'boutique');
      if (current === target) return `Already represented by ${agentTierSpecs[target].name}.`;
      if (current === 'powerhouse' && target === 'boutique') return 'Drop your Powerhouse Agency first to downgrade.';
      const spec = agentTierSpecs[target];
      if (target === 'boutique') {
        if (actingSkillScore(life) < spec.minSkill && state.fame < spec.minFame) {
          return `Reach ${spec.minSkill}% acting readiness or ${spec.minFame}% Fame first.`;
        }
      } else {
        if (state.fame < spec.minFame || actingSkillScore(life) < spec.minSkill) {
          return `Reach ${spec.minFame}% Fame and ${spec.minSkill}% acting readiness for Powerhouse Agency.`;
        }
      }
      return null;
    }
    case 'fame-post': {
      if (state.activeTrack !== 'creator' || !state.creator) return 'Switch to Content Creator to publish content.';
      if (actionCountThisYear(state, life.year, 'post') >= 2) return 'You already published 2 major drops this year.';
      if (action.tier === 'collab' && state.fame < 12 && state.followers < 5_000) {
        return 'Reach 5K followers or 12% Fame before booking major collabs.';
      }
      const cost = contentCostQuote(life, action.tier);
      if (cost > life.character.bank) return `Production requires ${money(cost)}.`;
      return null;
    }
    case 'fame-sponsor': {
      if (state.activeTrack !== 'creator' || !state.creator) return 'Switch to Content Creator first.';
      if (actionCountThisYear(state, life.year, 'sponsor') >= 1) return 'You already closed a brand sponsorship this year.';
      if (state.followers < 5_000 && state.fame < 12) return 'Reach 5K followers or 12% Fame to attract brand sponsors.';
      return null;
    }
    case 'fame-merch': {
      if (state.activeTrack !== 'creator' || !state.creator) return 'Switch to Content Creator first.';
      if (actionCountThisYear(state, life.year, 'merch') >= 1) return 'You already dropped a merch line this year.';
      if (state.followers < 2_500 && state.fame < 10) return 'Reach 2.5K followers or 10% Fame to launch merch.';
      const cost = merchCostQuote(life);
      if (cost > life.character.bank) return `Merch production requires ${money(cost)}.`;
      return null;
    }
    case 'respond-fame-crisis': {
      const notice = life.notices[0];
      if (notice?.entry !== action.entry || notice.details?.kind !== 'fame-crisis') {
        return 'This PR crisis is no longer active.';
      }
      if (action.choice === 'pr-fixer' && life.character.bank < crisisPrCost(life)) {
        return `Hiring a crisis PR fixer requires ${money(crisisPrCost(life))}.`;
      }
      return null;
    }
    case 'fame-pr': {
      if (action.kind === 'book') {
        if (state.bookPublished) return 'You have already published your celebrity memoir.';
        if (state.fame < 50) return 'Reach 50% Fame to land a memoir publishing deal.';
        return null;
      }
      if (actionCountThisYear(state, life.year, `pr:${action.kind}`) >= 1) {
        return 'You already completed this celebrity activity this year.';
      }
      if (action.kind === 'endorsement' && state.fame < 15) return 'Reach 15% Fame for paid celebrity endorsements.';
      if (action.kind !== 'endorsement' && state.fame < 10) return 'Reach 10% Fame to unlock press & charity events.';
      if (action.kind === 'charity' && charityGalaCost(life) > life.character.bank) {
        return `Charity gala contribution requires ${money(charityGalaCost(life))}.`;
      }
      return null;
    }
  }
}

export function performFameAction(life: Life, action: FameAction): string | null {
  const issue = fameActionIssue(life, action);
  if (issue) return issue;

  const rng = seededRandom((life.seed ^ Math.imul(life.year, 0x45d9f3b) ^ (life.fame?.actionsThisYear?.length ?? 0) * 197 ^ life.journal.length * 31) >>> 0);

  if (action.type === 'fame-start') {
    const trimmed = action.stageName.trim();
    const existing = life.fame;
    const baseFame = existing?.fame ?? clampRange(Math.round(life.character.attributes.reputation * 0.35), 4, 28);
    const state: FameState = existing ?? {
      activeTrack: action.track,
      stageName: trimmed,
      startedYear: life.year,
      fame: baseFame,
      publicImage: clampRange(62 + Math.round(life.character.attributes.charisma * 0.2), 45, 88),
      scandalHeat: 4,
      hype: 30,
      followers: Math.max(250, baseFame * 400),
      careerEarnings: 0,
      lastActiveYear: life.year,
      awards: [],
    };
    state.activeTrack = action.track;
    state.stageName = trimmed;
    state.lastActiveYear = life.year;
    if (action.track === 'musician' && !state.music) {
      state.music = { genre: action.genre ?? 'Pop', label: null, releases: [], toursCompleted: 0 };
    }
    if (action.track === 'actor' && !state.acting) {
      state.acting = { hasAgent: false, credits: [] };
    }
    if (action.track === 'creator' && !state.creator) {
      const handle = trimmed.startsWith('@') ? trimmed : `@${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'creator'}`;
      state.creator = { handle, niche: action.niche ?? 'Lifestyle & Vlog', posts: 0, viralHits: 0, sponsorships: 0 };
    }
    life.fame = state;
    const trackMeta = fameTrackCatalog[action.track];
    recordNotice(
      life,
      'career',
      `${trackMeta.name} Debut`,
      `I launched my career as a ${trackMeta.name.toLowerCase()} under the name ${trimmed}.`,
    );
    return null;
  }

  const state = life.fame!;

  switch (action.type) {
    case 'fame-switch': {
      state.activeTrack = action.track;
      if (action.track === 'musician' && !state.music) {
        state.music = { genre: 'Pop', label: null, releases: [], toursCompleted: 0 };
      } else if (action.track === 'actor' && !state.acting) {
        state.acting = { hasAgent: false, credits: [] };
      } else if (action.track === 'creator' && !state.creator) {
        const clean = state.stageName.toLowerCase().replace(/[^a-z0-9]+/g, '') || characterName(life.character).toLowerCase().replace(/[^a-z0-9]+/g, '');
        state.creator = { handle: `@${clean}`, niche: 'Lifestyle & Vlog', posts: 0, viralHits: 0, sponsorships: 0 };
      }
      recordNotice(
        life,
        'career',
        action.track ? `Switched to ${fameTrackCatalog[action.track].name}` : 'Stepped Back from Spotlight',
        action.track
          ? `I shifted my entertainment focus to ${fameTrackCatalog[action.track].name}.`
          : 'I stepped back from active entertainment work for now.',
      );
      return null;
    }
    case 'fame-release': {
      const music = state.music!;
      const spec = releaseFormatSpecs[action.format];
      const cost = releaseCostQuote(life, action.format);
      postTransaction(life, `${spec.label} production · ${action.title.trim()}`, -cost, 'fame-expense');
      markAction(state, life.year, `release:${action.format}`);

      const skill = musicSkillScore(life);
      const labelBoost = music.label ? (music.label.royaltyPercent <= 55 ? 18 : music.label.royaltyPercent <= 62 ? 12 : 6) : 0;
      const quality = clampRange(skill * 0.62 + life.character.attributes.creativity * 0.22 + rng.integer(-8, 16), 25, 100);
      const hypePower = quality * 0.55 + state.fame * 0.30 + state.hype * 0.15 + labelBoost;
      const chartPeak = clampRange(Math.round(104 - hypePower * 0.96 + rng.integer(-6, 6)), 1, 100);
      const baseSales = Math.round(Math.pow(Math.max(12, hypePower), 2.55) * spec.salesMultiplier * (0.85 + rng.next() * 0.35));
      const cert = certificationForSales(baseSales);
      const royaltySplit = (music.label?.royaltyPercent ?? 82) / 100;
      const grossLaunch = Math.round(baseSales * 0.08 * royaltySplit);
      const tax = ceoIncomeTax(life.character.city, grossLaunch);
      const netLaunch = Math.max(0, grossLaunch - tax);

      if (grossLaunch > 0) {
        postTransaction(life, `${spec.label} launch sales · ${action.title.trim()}`, grossLaunch, 'fame-income');
        if (tax > 0) postTransaction(life, `Income tax on music release`, -tax, 'tax');
      }

      const release: MusicRelease = {
        id: `rel-${life.year}-${music.releases.length + 1}`,
        year: life.year,
        title: action.title.trim(),
        genre: action.genre,
        format: action.format,
        quality,
        chartPeak,
        sales: baseSales,
        certification: cert,
        earnings: netLaunch,
      };
      music.genre = action.genre;
      music.releases = [...music.releases.slice(-24), release];

      const chartBonus = chartPeak === 1 ? 10 : chartPeak <= 10 ? 6 : chartPeak <= 40 ? 3 : 1;
      state.fame = clampRange(state.fame + spec.fameGain + chartBonus, 0, 100);
      state.hype = clampRange(state.hype + spec.hypeGain + Math.round(chartBonus * 1.5), 0, 100);
      state.followers += Math.round(baseSales * 0.18);
      state.careerEarnings += netLaunch;
      life.character.attributes.reputation = clamp(life.character.attributes.reputation + (chartPeak <= 10 ? 5 : 2));
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + (quality >= 70 ? 6 : 2));
      incidentalPractice(life, 'singing', 2, 95);

      recordNotice(
        life,
        'career',
        chartPeak === 1 ? `#1 Chart Hit!` : `${spec.label} Released`,
        `My ${spec.label.toLowerCase()} “${release.title}” (${release.genre}) peaked at #${chartPeak} with ${formatFollowers(baseSales)} units (${certificationLabels[cert]}), netting ${money(netLaunch)}.`,
      );
      return null;
    }
    case 'fame-label': {
      const music = state.music!;
      const spec = labelTiers[action.tier];
      const advancePay = localExpense(life.world, life.character.city, spec.advance);
      music.label = {
        name: spec.name,
        royaltyPercent: spec.royaltyPercent,
        signedYear: life.year,
        endsYear: life.year + spec.years,
      };
      const tax = ceoIncomeTax(life.character.city, advancePay);
      postTransaction(life, `Record label signing advance · ${spec.name}`, advancePay, 'fame-income');
      if (tax > 0) postTransaction(life, `Income tax on signing advance`, -tax, 'tax');
      state.fame = clampRange(state.fame + (action.tier === 'global' ? 8 : action.tier === 'major' ? 5 : 3), 0, 100);
      state.hype = clampRange(state.hype + 12, 0, 100);
      state.careerEarnings += Math.max(0, advancePay - tax);
      recordNotice(
        life,
        'career',
        'Record Deal Signed',
        `I signed a ${spec.years}-year contract with ${spec.name} (${spec.royaltyPercent}% royalty split) and received a ${money(advancePay)} advance.`,
      );
      return null;
    }
    case 'fame-tour': {
      const music = state.music!;
      const spec = tourSpecs[action.tier];
      markAction(state, life.year, 'tour');
      const turnout = 0.65 + (state.fame / 100) * 0.45 + (state.hype / 100) * 0.25 + (state.publicImage / 100) * 0.15;
      const gross = Math.round(localExpense(life.world, life.character.city, spec.baseGross) * turnout * (0.9 + rng.next() * 0.2));
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = Math.max(0, gross - tax);
      postTransaction(life, `${spec.label} earnings`, gross, 'fame-income');
      if (tax > 0) postTransaction(life, `Income tax on tour earnings`, -tax, 'tax');
      music.toursCompleted += 1;
      state.fame = clampRange(state.fame + spec.fameGain, 0, 100);
      state.hype = clampRange(state.hype + 16, 0, 100);
      state.followers += Math.round(gross * 0.45);
      state.careerEarnings += net;
      life.character.attributes.stress = clamp(life.character.attributes.stress + spec.stress);
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + 6);
      life.character.attributes.reputation = clamp(life.character.attributes.reputation + 4);
      recordNotice(
        life,
        'career',
        `${spec.label} Complete`,
        `My ${spec.label.toLowerCase()} drew roaring crowds and netted ${money(net)} after taxes.`,
      );
      return null;
    }
    case 'fame-agent': {
      const acting = state.acting!;
      if (action.tier === 'drop') {
        acting.hasAgent = false;
        delete acting.agentTier;
        recordNotice(life, 'career', 'Dropped Talent Agent', 'I parted ways with my talent agency and went independent.');
        return null;
      }
      const target: AgentTier = action.tier ?? (state.fame >= agentTierSpecs.powerhouse.minFame && actingSkillScore(life) >= agentTierSpecs.powerhouse.minSkill ? 'powerhouse' : 'boutique');
      const spec = agentTierSpecs[target];
      acting.hasAgent = true;
      acting.agentTier = target;
      state.hype = clampRange(state.hype + (target === 'powerhouse' ? 12 : 6), 0, 100);
      recordNotice(
        life,
        'career',
        `${spec.name} Signed`,
        `I signed with ${spec.name} (${spec.detail})`,
      );
      return null;
    }
    case 'fame-audition': {
      const acting = state.acting!;
      const spec = actingRoleSpecs[action.tier];
      markAction(state, life.year, `audition:${action.tier}`);
      const skill = actingSkillScore(life);
      const agent = activeAgentTier(life);
      const agentBonus = agent ? agentTierSpecs[agent].auditionBonus : 0;
      const passChance = clampRange(
        38 + (skill - spec.minSkill) * 0.9 + (state.fame - spec.minFame) * 0.45 + agentBonus + (state.publicImage - 50) * 0.2,
        18,
        94,
      );
      if (rng.next() * 100 >= passChance) {
        life.character.attributes.stress = clamp(life.character.attributes.stress + 3);
        incidentalPractice(life, 'acting', 1, 95);
        recordNotice(
          life,
          'career',
          'Audition Unsuccessful',
          `I auditioned for a ${spec.label.toLowerCase()}, but casting went with another actor this time.`,
        );
        return null;
      }

      const title = `${spec.titles[rng.integer(0, spec.titles.length - 1)]!}${acting.credits.length > 4 ? ` II` : ''}`;
      const genre = spec.genres[rng.integer(0, spec.genres.length - 1)]!;
      const performance = clampRange(skill * 0.68 + life.character.attributes.charisma * 0.18 + rng.integer(-6, 18), 35, 100);
      const boxOffice = clampRange(performance * 0.55 + state.fame * 0.25 + state.hype * 0.2 + rng.integer(-10, 14), 20, 100);
      const agentMultiplier = agent ? agentTierSpecs[agent].netPayMultiplier : 1.0;
      const bonusFactor = boxOffice >= 80 ? 1.35 : boxOffice >= 65 ? 1.12 : 0.95;
      const grossPay = Math.round(actingPayQuote(life, action.tier) * agentMultiplier * bonusFactor);
      const tax = ceoIncomeTax(life.character.city, grossPay);
      const netPay = Math.max(0, grossPay - tax);

      postTransaction(life, `Acting role · ${title}`, grossPay, 'fame-income');
      if (tax > 0) postTransaction(life, `Income tax on acting role`, -tax, 'tax');

      const credit: ActingCredit = {
        id: `role-${life.year}-${acting.credits.length + 1}`,
        year: life.year,
        title,
        tier: action.tier,
        genre,
        performance,
        boxOffice,
        pay: netPay,
      };
      acting.credits = [...acting.credits.slice(-24), credit];
      state.fame = clampRange(state.fame + spec.fameGain + (boxOffice >= 80 ? 5 : 0), 0, 100);
      state.hype = clampRange(state.hype + 16, 0, 100);
      state.followers += Math.round(boxOffice * (action.tier === 'blockbuster' ? 8000 : action.tier === 'streaming-lead' ? 3500 : 1200));
      state.careerEarnings += netPay;
      life.character.attributes.reputation = clamp(life.character.attributes.reputation + (boxOffice >= 75 ? 5 : 2));
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + 6);
      incidentalPractice(life, 'acting', 3, 95);

      recordNotice(
        life,
        'career',
        boxOffice >= 82 ? 'Box Office Hit!' : 'Role Landed & Filmed',
        `I starred in “${title}” (${spec.label} · ${genre}), scoring ${performance}% performance and ${boxOffice}% reception, netting ${money(netPay)}.`,
      );
      return null;
    }
    case 'fame-post': {
      const creator = state.creator!;
      const spec = contentTierSpecs[action.tier];
      const cost = contentCostQuote(life, action.tier);
      if (cost > 0) postTransaction(life, `${spec.label} production`, -cost, 'fame-expense');
      markAction(state, life.year, `post:${action.tier}`);

      const skill = creatorSkillScore(life);
      const viralOdds = Math.min(0.85, spec.viralChance + skill * 0.003 + state.hype * 0.002);
      const wentViral = rng.next() < viralOdds;
      const baseGrowth = Math.round((800 + Math.pow(Math.max(10, state.fame + skill * 0.5), 2.15)) * spec.followerFactor);
      const gainedFollowers = wentViral ? Math.round(baseGrowth * (2.6 + rng.next() * 1.4)) : baseGrowth;

      creator.posts += 1;
      if (wentViral) creator.viralHits += 1;
      state.followers += gainedFollowers;
      state.fame = clampRange(state.fame + (wentViral ? 9 : 3), 0, 100);
      state.hype = clampRange(state.hype + spec.hypeGain + (wentViral ? 12 : 0), 0, 100);
      if (wentViral && rng.next() < 0.25) {
        state.scandalHeat = clampRange(state.scandalHeat + 8, 0, 100);
      }
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + (wentViral ? 6 : 2));
      incidentalPractice(life, 'photography', 2, 95);

      recordNotice(
        life,
        'career',
        wentViral ? 'Went Viral!' : 'Content Published',
        wentViral
          ? `My ${spec.label.toLowerCase()} on ${creator.handle} exploded online, bringing in +${formatFollowers(gainedFollowers)} new followers (now ${formatFollowers(state.followers)})!`
          : `I published a ${spec.label.toLowerCase()} on ${creator.handle}, gaining +${formatFollowers(gainedFollowers)} followers (total ${formatFollowers(state.followers)}).`,
      );
      return null;
    }
    case 'fame-sponsor': {
      const creator = state.creator!;
      markAction(state, life.year, 'sponsor');
      const gross = sponsorshipQuote(life);
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = Math.max(0, gross - tax);
      postTransaction(life, `Brand sponsorship · ${creator.handle}`, gross, 'fame-income');
      if (tax > 0) postTransaction(life, `Income tax on brand sponsorship`, -tax, 'tax');
      creator.sponsorships += 1;
      state.careerEarnings += net;
      state.hype = clampRange(state.hype + 6, 0, 100);
      recordNotice(
        life,
        'finance',
        'Sponsorship Closed',
        `I partnered with a brand on ${creator.handle} and earned ${money(net)} after taxes.`,
      );
      return null;
    }
    case 'fame-merch': {
      const creator = state.creator!;
      const cost = merchCostQuote(life);
      postTransaction(life, `Merch line production · ${creator.handle}`, -cost, 'fame-expense');
      markAction(state, life.year, 'merch');
      const gross = Math.round(merchRevenueQuote(life) * (0.85 + rng.next() * 0.35));
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = Math.max(0, gross - tax);
      postTransaction(life, `Merch line sales · ${creator.handle}`, gross, 'fame-income');
      if (tax > 0) postTransaction(life, `Income tax on merch sales`, -tax, 'tax');
      creator.merchDrops = (creator.merchDrops ?? 0) + 1;
      state.careerEarnings += net;
      state.fame = clampRange(state.fame + 3, 0, 100);
      state.hype = clampRange(state.hype + 8, 0, 100);
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + 4);
      recordNotice(
        life,
        'finance',
        'Merch Drop Sold Out',
        `My limited merch collection for ${creator.handle} netted ${money(net)} after taxes.`,
      );
      return null;
    }
    case 'respond-fame-crisis':
      return answerFameCrisis(life, action.entry, action.choice);
    case 'fame-pr': {
      if (action.kind === 'interview') {
        markAction(state, life.year, 'pr:interview');
        const gaffe = life.character.attributes.charisma < 45 && rng.next() < 0.28;
        if (gaffe) {
          state.scandalHeat = clampRange(state.scandalHeat + 14, 0, 100);
          state.publicImage = clampRange(state.publicImage - 8, 0, 100);
          state.hype = clampRange(state.hype + 10, 0, 100);
          recordNotice(life, 'career', 'Awkward Press Clip', 'An offhand remark during my talk-show interview sparked online debate, raising scandal heat.');
        } else {
          state.fame = clampRange(state.fame + 4, 0, 100);
          state.hype = clampRange(state.hype + 12, 0, 100);
          state.publicImage = clampRange(state.publicImage + 4, 0, 100);
          state.followers += Math.round(1500 + state.fame * 400);
          recordNotice(life, 'career', 'Hit Interview', 'My talk-show appearance charmed viewers, boosting both Fame and Public Image.');
        }
      } else if (action.kind === 'charity') {
        const cost = charityGalaCost(life);
        markAction(state, life.year, 'pr:charity');
        postTransaction(life, 'Charity gala contribution', -cost, 'fame-expense');
        state.publicImage = clampRange(state.publicImage + 11, 0, 100);
        state.scandalHeat = clampRange(state.scandalHeat - 16, 0, 100);
        state.fame = clampRange(state.fame + 3, 0, 100);
        life.character.attributes.reputation = clamp(life.character.attributes.reputation + 4);
        life.character.attributes.happiness = clamp(life.character.attributes.happiness + 4);
        recordNotice(
          life,
          'community',
          'Charity Gala',
          `I donated ${money(cost)} at a high-profile charity gala, lifting Public Image to ${state.publicImage}% and cooling Scandal Heat.`,
        );
      } else if (action.kind === 'endorsement') {
        markAction(state, life.year, 'pr:endorsement');
        const gross = endorsementQuote(life);
        const tax = ceoIncomeTax(life.character.city, gross);
        const net = Math.max(0, gross - tax);
        postTransaction(life, 'Celebrity brand endorsement', gross, 'fame-income');
        if (tax > 0) postTransaction(life, 'Income tax on endorsement', -tax, 'tax');
        state.careerEarnings += net;
        state.hype = clampRange(state.hype + 5, 0, 100);
        recordNotice(
          life,
          'finance',
          'Endorsement Deal',
          `I starred in a commercial campaign and netted ${money(net)} after taxes.`,
        );
      } else {
        state.bookPublished = true;
        const gross = memoirAdvanceQuote(life);
        const tax = ceoIncomeTax(life.character.city, gross);
        const net = Math.max(0, gross - tax);
        postTransaction(life, 'Bestselling celebrity memoir advance', gross, 'fame-income');
        if (tax > 0) postTransaction(life, 'Income tax on memoir advance', -tax, 'tax');
        state.careerEarnings += net;
        state.fame = clampRange(state.fame + 7, 0, 100);
        state.publicImage = clampRange(state.publicImage + 6, 0, 100);
        life.character.attributes.reputation = clamp(life.character.attributes.reputation + 6);
        recordNotice(
          life,
          'career',
          'Bestselling Memoir',
          `My memoir became a bestseller, netting ${money(net)} and cementing my status as a ${fameTierLabel(state.fame)}.`,
        );
      }
      return null;
    }
  }
}

export function advanceFame(life: Life): void {
  const state = life.fame;
  if (!state || life.character.causeOfDeath) return;

  const rng = seededRandom((life.seed ^ Math.imul(life.year, 0x7f4a7c15) ^ state.fame * 17) >>> 0);

  // 1. Annual royalties & creator ad revenue
  const grossRoyalties = projectedFameRoyalties(life);
  if (grossRoyalties > 0) {
    const tax = ceoIncomeTax(life.character.city, grossRoyalties);
    const net = Math.max(0, grossRoyalties - tax);
    postTransaction(life, `Annual entertainment royalties & ad revenue`, grossRoyalties, 'fame-income');
    if (tax > 0) postTransaction(life, `Income tax on entertainment royalties`, -tax, 'tax');
    state.careerEarnings += net;
    if (net >= 100_000) {
      record(life, 'finance', `My entertainment catalog & audience generated ${money(net)} in annual royalties after taxes.`);
    }
  }

  // 2. Check annual awards for standout releases/roles from the elapsed year
  const elapsedYear = life.year - 1;
  const bestRelease = state.music?.releases
    .filter((rel) => rel.year === elapsedYear && rel.quality >= 78)
    .sort((a, b) => b.quality - a.quality)[0];
  if (bestRelease && rng.next() < (bestRelease.quality - 62) / 55) {
    const awardTitle = bestRelease.format === 'album' ? 'Album of the Year' : 'Song of the Year';
    state.awards.push({ year: life.year, track: 'musician', title: awardTitle, workTitle: bestRelease.title });
    state.fame = clampRange(state.fame + 7, 0, 100);
    state.publicImage = clampRange(state.publicImage + 5, 0, 100);
    life.character.attributes.reputation = clamp(life.character.attributes.reputation + 5);
    recordNotice(life, 'career', `Won ${awardTitle}!`, `“${bestRelease.title}” won ${awardTitle} at the annual Music Awards!`);
  }

  const bestRole = state.acting?.credits
    .filter((credit) => credit.year === elapsedYear && credit.performance >= 78)
    .sort((a, b) => b.performance - a.performance)[0];
  if (bestRole && rng.next() < (bestRole.performance - 62) / 55) {
    const awardTitle = bestRole.tier === 'tv-lead' || bestRole.tier === 'streaming-lead' ? 'Best Lead Television Actor' : 'Best Lead Film Actor';
    state.awards.push({ year: life.year, track: 'actor', title: awardTitle, workTitle: bestRole.title });
    state.fame = clampRange(state.fame + 8, 0, 100);
    state.publicImage = clampRange(state.publicImage + 5, 0, 100);
    life.character.attributes.reputation = clamp(life.character.attributes.reputation + 6);
    recordNotice(life, 'career', `Won ${awardTitle}!`, `My performance in “${bestRole.title}” won ${awardTitle}!`);
  }

  if (state.creator && state.lastActiveYear >= elapsedYear && state.creator.viralHits >= 1 &&
      (state.followers >= 25_000 || state.fame >= 35) && rng.next() < 0.34) {
    const awardTitle = state.fame >= 60 ? 'Creator of the Year' : 'Breakout Creator Award';
    state.awards.push({ year: life.year, track: 'creator', title: awardTitle, workTitle: state.creator.handle });
    state.fame = clampRange(state.fame + 7, 0, 100);
    state.publicImage = clampRange(state.publicImage + 5, 0, 100);
    life.character.attributes.reputation = clamp(life.character.attributes.reputation + 5);
    recordNotice(life, 'career', `Won ${awardTitle}!`, `${state.creator.handle} won ${awardTitle} at the Digital Creator Awards!`);
  }

  // 3. Expire finished record label contract
  if (state.music?.label && state.music.label.endsYear <= life.year) {
    record(life, 'career', `My record deal with ${state.music.label.name} concluded; I am now an independent artist again.`);
    state.music.label = null;
  }

  // 4. Multi-career burnout check
  if (totalCareerWeeklyHours(life) >= 72) {
    life.character.attributes.stress = clamp(life.character.attributes.stress + 6);
    life.character.attributes.energy = clamp(life.character.attributes.energy - 4);
    record(life, 'career', `Juggling ${totalCareerWeeklyHours(life)} hours/week across multiple careers left me burnt out.`);
  }

  // 5. Fame/Hype decay when inactive, plus natural scandal cool-down & Crisis PR popup
  const wasActive = state.lastActiveYear >= elapsedYear;
  if (!wasActive) {
    state.fame = clampRange(state.fame - (state.fame >= 60 ? 5 : 3), 0, 100);
    state.hype = clampRange(state.hype - 12, 0, 100);
  } else {
    state.hype = clampRange(state.hype - 5, 0, 100);
  }
  if (state.scandalHeat >= 60 && !life.notices.some((n) => n.details?.kind === 'fame-crisis')) {
    recordNotice(
      life,
      'career',
      'PR Crisis',
      `Trending backlash pushed ${state.stageName}’s scandal heat to ${state.scandalHeat}%. How will you respond?`,
      { stress: 3 },
    ).details = { kind: 'fame-crisis' };
  }
  if (state.scandalHeat > 0) {
    state.scandalHeat = clampRange(state.scandalHeat - 6, 0, 100);
  }
  if (state.scandalHeat >= 65) {
    state.publicImage = clampRange(state.publicImage - 6, 0, 100);
    life.character.attributes.stress = clamp(life.character.attributes.stress + 4);
  }
}

export function answerFameCrisis(life: Life, entry: number, choice: FameCrisisChoice): string | null {
  const notice = life.notices[0];
  if (notice?.entry !== entry || notice.details?.kind !== 'fame-crisis') {
    return 'This PR crisis is no longer active.';
  }
  const state = life.fame;
  if (!state) return 'No active celebrity profile.';
  if (choice === 'pr-fixer') {
    const cost = crisisPrCost(life);
    if (life.character.bank < cost) return `Hiring a crisis PR fixer requires ${money(cost)}.`;
    life.notices.shift();
    postTransaction(life, 'Crisis PR fixer team', -cost, 'fame-expense');
    state.scandalHeat = clampRange(state.scandalHeat - 28, 0, 100);
    state.publicImage = clampRange(state.publicImage + 10, 0, 100);
    recordNotice(life, 'career', 'PR Team Contained Fallout', `A crisis PR firm cooled the backlash for ${money(cost)}.`, { stress: -3 });
    return null;
  }
  life.notices.shift();
  if (choice === 'apology') {
    state.scandalHeat = clampRange(state.scandalHeat - 16, 0, 100);
    state.publicImage = clampRange(state.publicImage + 4, 0, 100);
    state.hype = clampRange(state.hype - 8, 0, 100);
    recordNotice(life, 'career', 'Public Apology Issued', 'My candid apology calmed critics and eased scandal heat.', { stress: -1 });
  } else {
    state.hype = clampRange(state.hype + 14, 0, 100);
    state.scandalHeat = clampRange(state.scandalHeat + 10, 0, 100);
    state.publicImage = clampRange(state.publicImage - 8, 0, 100);
    const gain = Math.round(2_500 + state.fame * 450);
    state.followers += gain;
    recordNotice(life, 'career', 'Clapped Back Online', `My fiery response went viral (+${formatFollowers(gain)} followers), fueling both Hype and Scandal.`, { stress: 2 });
  }
  return null;
}
