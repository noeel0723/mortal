import {
  platformTopicLabels,
  socialBuyFollowersCost,
  socialFameBridgeFollowers,
  socialMaxPostsPerYear,
  socialMaxPromosPerYear,
  socialMediaMinimumAge,
  socialPlatformSpecs,
  socialPromoMinFollowers,
  socialVerifyMinFollowers,
} from '../data/socialMedia.ts';
import { hasTalent } from '../data/talents.ts';
import { money } from '../i18n/en.ts';
import { ceoIncomeTax } from './business.ts';
import { recordNotice } from './eventNotices.ts';
import { ensurePublicFame, formatFollowers } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { incidentalPractice, skillAt, skillRandom } from './skills.ts';
import type { SocialAccount, SocialMediaAction, SocialMediaState, SocialPlatform } from './socialMediaTypes.ts';
import type { Life } from './types.ts';

export function cloneSocialMedia(state: SocialMediaState): SocialMediaState {
  const accounts: SocialMediaState['accounts'] = {};
  for (const [key, account] of Object.entries(state.accounts) as [SocialPlatform, SocialAccount | undefined][]) {
    if (account) accounts[key] = { ...account };
  }
  return { accounts };
}

export function totalSocialFollowers(life: Life): number {
  const accounts = life.socialMedia?.accounts;
  if (!accounts) return 0;
  return Object.values(accounts).reduce((sum, acc) => sum + (acc ? acc.followers : 0), 0);
}

export function socialPromoQuote(life: Life, platform: SocialPlatform): number {
  const account = life.socialMedia?.accounts[platform];
  if (!account || account.followers < socialPromoMinFollowers) return 0;
  const spec = socialPlatformSpecs[platform];
  const base = Math.round(Math.pow(account.followers, 0.62) * 38 * spec.promoRate * (account.verified ? 1.25 : 1));
  const capped = Math.min(380_000, Math.max(12_000, base));
  return localExpense(life.world, life.character.city, capped);
}

export function socialBuyFollowersQuote(life: Life): number {
  return localExpense(life.world, life.character.city, socialBuyFollowersCost);
}

export function socialAnnualAdEstimate(life: Life): number {
  const accounts = life.socialMedia?.accounts;
  if (!accounts || life.character.causeOfDeath || activePrison(life)) return 0;
  let total = 0;
  for (const acc of Object.values(accounts)) {
    if (!acc || acc.followers < 5_000 || (acc.suspendedUntil && acc.suspendedUntil > life.year)) continue;
    const spec = socialPlatformSpecs[acc.platform];
    const raw = Math.round(Math.pow(acc.followers, 0.60) * 24 * spec.adRate * (acc.verified ? 1.15 : 1));
    total += Math.min(400_000, Math.max(4_000, raw));
  }
  return total > 0 ? localExpense(life.world, life.character.city, total) : 0;
}

function ensureAnnual(account: SocialAccount, year: number) {
  if (account.annualYear !== year) {
    account.annualYear = year;
    account.annualPosts = 0;
    account.annualPromos = 0;
  }
}

function bridgeToPublicFame(life: Life, extraBoost = 0) {
  const total = totalSocialFollowers(life);
  if (total < socialFameBridgeFollowers && extraBoost <= 0) return;
  const fame = ensurePublicFame(life);
  if (!fame) return;
  const milestoneBoost = total >= 500_000 ? 14 : total >= 150_000 ? 10 : total >= socialFameBridgeFollowers ? 8 : 0;
  const targetMin = total >= 500_000 ? 55 : total >= 150_000 ? 38 : total >= socialFameBridgeFollowers ? 26 : 0;
  const gained = Math.max(extraBoost, Math.min(18, milestoneBoost));
  fame.fame = clamp(Math.max(targetMin, fame.fame + gained));
  fame.hype = clamp(fame.hype + Math.max(4, gained));
  fame.followers = Math.max(fame.followers, total);
  fame.lastActiveYear = life.year;
}

export function socialMediaActionIssue(life: Life, action: SocialMediaAction): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending event first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (life.character.age < socialMediaMinimumAge) return `Social Media unlocks at age ${socialMediaMinimumAge}.`;

  const account = life.socialMedia?.accounts[action.platform];
  if (action.type === 'social-media-join') {
    if (account) return `You already have a ${socialPlatformSpecs[action.platform].name} account.`;
    return null;
  }
  if (!account) return `Create a ${socialPlatformSpecs[action.platform].name} account first.`;
  if (action.type === 'social-media-delete') return null;
  if (account.suspendedUntil && account.suspendedUntil > life.year) {
    return `Account suspended until ${account.suspendedUntil}.`;
  }

  const postsThisYear = account.annualYear === life.year ? (account.annualPosts ?? 0) : 0;
  const promosThisYear = account.annualYear === life.year ? (account.annualPromos ?? 0) : 0;

  switch (action.type) {
    case 'social-media-post':
      if (postsThisYear >= socialMaxPostsPerYear) return `Reached ${socialMaxPostsPerYear} posts on ${socialPlatformSpecs[action.platform].name} this year.`;
      return null;
    case 'social-media-promote':
      if (account.followers < socialPromoMinFollowers) return `Reach ${formatFollowers(socialPromoMinFollowers)} followers to promote brands.`;
      if (promosThisYear >= socialMaxPromosPerYear) return `Completed ${socialMaxPromosPerYear} brand promos on this platform this year.`;
      return null;
    case 'social-media-verify':
      if (account.verified) return 'Account is already verified.';
      if (account.followers < socialVerifyMinFollowers && (life.fame?.fame ?? 0) < 25) {
        return `Need ${formatFollowers(socialVerifyMinFollowers)} followers or Official Fame to verify.`;
      }
      return null;
    case 'social-media-troll':
      if (postsThisYear >= socialMaxPostsPerYear) return 'Wait until next year to stir more drama here.';
      return null;
    case 'social-media-buy-followers': {
      const cost = socialBuyFollowersQuote(life);
      if (life.character.bank < cost) return `Need ${money(cost)} to buy followers.`;
      return null;
    }
  }
}

export function performSocialMediaAction(life: Life, action: SocialMediaAction): string | null {
  const issue = socialMediaActionIssue(life, action);
  if (issue) return issue;

  life.socialMedia ??= { accounts: {} };
  const spec = socialPlatformSpecs[action.platform];

  if (action.type === 'social-media-join') {
    const cleanBase = (action.handle?.trim() || `${life.character.firstName}${life.character.lastName}`)
      .toLowerCase().replace(/[^a-z0-9._]+/g, '').slice(0, 24) || 'user';
    const handle = `@${cleanBase}`;
    const existingFame = life.fame?.fame ?? 0;
    const starterFollowers = existingFame >= 25
      ? Math.round(existingFame * 420 * spec.baseReach)
      : Math.round((30 + life.character.attributes.charisma * 2.5) * spec.baseReach);
    life.socialMedia.accounts[action.platform] = {
      platform: action.platform,
      handle,
      joinedYear: life.year,
      followers: starterFollowers,
      posts: 0,
      viralHits: 0,
      verified: existingFame >= 45,
      lifetimeEarnings: 0,
      annualYear: life.year,
      annualPosts: 0,
      annualPromos: 0,
    };
    recordNotice(
      life,
      'life',
      `Joined ${spec.name}`,
      `I launched ${handle} on ${spec.name} and started with ${formatFollowers(starterFollowers)} followers.`,
      { happiness: 2 },
    );
    return null;
  }

  const account = life.socialMedia.accounts[action.platform]!;
  ensureAnnual(account, life.year);

  switch (action.type) {
    case 'social-media-post': {
      account.annualPosts = (account.annualPosts ?? 0) + 1;
      account.posts += 1;
      const rng = skillRandom(life.seed, `sm-post:${action.platform}:${life.year}:${account.posts}:${action.topic}`);
      const { charisma, looks, athleticism, creativity } = life.character.attributes;
      const spotlight = hasTalent(life, 'creator');

      let topicScore = 50;
      if (action.topic === 'lifestyle') topicScore = charisma * 0.55 + looks * 0.45;
      else if (action.topic === 'comedy') topicScore = charisma * 0.5 + creativity * 0.5;
      else if (action.topic === 'fitness') topicScore = athleticism * 0.6 + looks * 0.4 + (hasTalent(life, 'sports') || hasTalent(life, 'combat') ? 16 : 0);
      else if (action.topic === 'talent') {
        const bestArt = Math.max(skillAt(life, 'singing').proficiency, skillAt(life, 'acting').proficiency, skillAt(life, 'guitar').proficiency);
        topicScore = bestArt * 0.55 + creativity * 0.45 + (hasTalent(life, 'singing') || hasTalent(life, 'acting') ? 16 : 0);
      } else if (action.topic === 'hot-take') topicScore = charisma * 0.6 + life.character.attributes.smarts * 0.4;
      else if (action.topic === 'thirst-trap') topicScore = looks * 0.72 + charisma * 0.28;

      const viralChance = Math.min(
        0.58,
        spec.viralChance * (0.7 + topicScore / 130) + (spotlight ? 0.12 : 0) + (account.verified ? 0.05 : 0),
      );
      const wentViral = rng.next() < viralChance;
      const backlash = action.topic === 'hot-take' && !wentViral && rng.next() < (action.platform === 'chirp' ? 0.18 : 0.28);
      const topicLabel = platformTopicLabels[action.platform][action.topic].toLowerCase();

      const baseScale = Math.max(120, Math.round(account.followers * 0.12) + Math.round(topicScore * 14));
      const talentMult = spotlight ? 1.45 : 1;
      const fameMult = 1 + (life.fame?.fame ?? 0) / 85;
      const verifiedMult = account.verified ? 1.2 : 1;
      const delta = backlash
        ? -Math.min(account.followers, Math.round(account.followers * 0.08 + 80))
        : Math.round(baseScale * spec.baseReach * talentMult * fameMult * verifiedMult * (wentViral ? rng.integer(4, 11) : (0.65 + rng.next() * 0.75)));

      account.followers = Math.max(0, account.followers + delta);
      if (wentViral) {
        account.viralHits += 1;
        incidentalPractice(life, 'communication', 2, 95);
        bridgeToPublicFame(life, totalSocialFollowers(life) >= 25_000 ? 7 : 0);
      } else if (totalSocialFollowers(life) >= socialFameBridgeFollowers) {
        bridgeToPublicFame(life, 4);
      }

      if (backlash) {
        if (life.fame) life.fame.scandalHeat = clamp(life.fame.scandalHeat + 6);
        recordNotice(
          life,
          'life',
          `${spec.name} Backlash`,
          `My ${topicLabel} on ${spec.name} sparked criticism (−${formatFollowers(Math.abs(delta))} ${spec.followerLabel}).`,
          { happiness: -3, stress: 3 },
        );
      } else {
        const communityRep = action.platform === 'chirp' && action.topic === 'lifestyle' ? 1 : 0;
        recordNotice(
          life,
          'life',
          wentViral ? `Went Viral on ${spec.name}!` : `Posted on ${spec.name}`,
          wentViral
            ? `My ${topicLabel} exploded on ${spec.name} (+${formatFollowers(delta)} ${spec.followerLabel} · now ${formatFollowers(account.followers)})!`
            : `Shared a ${topicLabel} on ${spec.name} (+${formatFollowers(delta)} ${spec.followerLabel} · ${formatFollowers(account.followers)} total).`,
          { happiness: wentViral ? 6 : 2, ...(wentViral ? { charisma: 1, reputation: 2 } : communityRep ? { reputation: 1 } : {}) },
        );
      }
      return null;
    }

    case 'social-media-promote': {
      account.annualPromos = (account.annualPromos ?? 0) + 1;
      const gross = socialPromoQuote(life, action.platform);
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = Math.max(0, gross - tax);
      postTransaction(life, `${spec.name} sponsored promo`, gross, 'fame-income');
      if (tax > 0) postTransaction(life, `Income tax on ${spec.name} promo`, -tax, 'tax');
      account.lifetimeEarnings += net;
      const unfollows = Math.round(account.followers * 0.015);
      account.followers = Math.max(0, account.followers - unfollows);
      recordNotice(
        life,
        'finance',
        `${spec.name} Brand Deal`,
        `Promoted a sponsor on ${spec.name} and netted ${money(net)} after taxes (${formatFollowers(unfollows)} unfollowed).`,
        { happiness: 3 },
      );
      return null;
    }

    case 'social-media-verify': {
      account.verified = true;
      const bonus = Math.round(Math.max(1_200, account.followers * 0.08));
      account.followers += bonus;
      bridgeToPublicFame(life, 3);
      recordNotice(
        life,
        'life',
        `Verified on ${spec.name}!`,
        `${account.handle} earned the official verified badge on ${spec.name} (+${formatFollowers(bonus)} followers).`,
        { happiness: 5, reputation: 3 },
      );
      return null;
    }

    case 'social-media-troll': {
      account.annualPosts = (account.annualPosts ?? 0) + 1;
      account.posts += 1;
      const rng = skillRandom(life.seed, `sm-troll:${action.platform}:${life.year}:${account.posts}`);
      const roll = rng.next();
      if (roll < 0.28) {
        account.suspendedUntil = life.year + 1;
        const drop = Math.round(account.followers * 0.12);
        account.followers = Math.max(0, account.followers - drop);
        if (life.fame) life.fame.scandalHeat = clamp(life.fame.scandalHeat + 10);
        recordNotice(
          life,
          'life',
          `${spec.name} Suspension`,
          `My celebrity roast crossed the line — ${spec.name} suspended ${account.handle} until ${account.suspendedUntil}.`,
          { happiness: -4, reputation: -4, stress: 4 },
        );
      } else if (roll < 0.65) {
        const gain = Math.round(Math.max(1_500, account.followers * 0.25) * spec.baseReach);
        account.followers += gain;
        account.viralHits += 1;
        bridgeToPublicFame(life, 5);
        recordNotice(
          life,
          'life',
          'Celebrity Feud Went Viral',
          `A celebrity clapped back at my post on ${spec.name}, sending ${formatFollowers(gain)} new followers my way!`,
          { happiness: 4, reputation: -1 },
        );
      } else {
        recordNotice(
          life,
          'life',
          'Ignored Online',
          `I trolled a celebrity on ${spec.name}, but nobody took the bait.`,
          { happiness: -1 },
        );
      }
      return null;
    }

    case 'social-media-buy-followers': {
      const cost = socialBuyFollowersQuote(life);
      postTransaction(life, `Bought ${spec.name} followers`, -cost, 'other');
      const rng = skillRandom(life.seed, `sm-buy:${action.platform}:${life.year}:${account.followers}`);
      if (rng.next() < 0.22) {
        account.suspendedUntil = life.year + 1;
        if (life.fame) life.fame.publicImage = clamp(life.fame.publicImage - 10);
        recordNotice(
          life,
          'life',
          'Bot Audit Caught!',
          `${spec.name} flagged the fake followers and suspended ${account.handle} until ${account.suspendedUntil}.`,
          { happiness: -4, reputation: -5 },
        );
      } else {
        account.followers += 5_000;
        recordNotice(
          life,
          'life',
          'Followers Purchased',
          `Added 5.0K followers to ${account.handle} on ${spec.name} (${formatFollowers(account.followers)} total).`,
        );
      }
      return null;
    }

    case 'social-media-delete': {
      delete life.socialMedia.accounts[action.platform];
      recordNotice(
        life,
        'life',
        `Deleted ${spec.name} Account`,
        `I deactivated ${account.handle} and stepped away from ${spec.name}.`,
        { stress: -4 },
      );
      return null;
    }
  }
}

export function advanceSocialMedia(life: Life): void {
  const accounts = life.socialMedia?.accounts;
  if (!accounts || life.character.causeOfDeath) return;
  const activePrisonNow = !!activePrison(life);
  const fameLevel = life.fame?.fame ?? 0;

  let grossAds = 0;
  for (const acc of Object.values(accounts)) {
    if (!acc) continue;
    if (acc.suspendedUntil && acc.suspendedUntil <= life.year) {
      delete acc.suspendedUntil;
    }
    if (activePrisonNow || acc.suspendedUntil) continue;

    // Organic yearly drift
    const spec = socialPlatformSpecs[acc.platform];
    const organic = Math.round(
      (acc.followers * (acc.verified ? 0.06 : 0.03) + fameLevel * 85) * spec.baseReach * (hasTalent(life, 'creator') ? 1.25 : 1),
    );
    acc.followers = Math.max(0, acc.followers + organic);

    if (acc.followers >= 5_000) {
      const raw = Math.round(Math.pow(acc.followers, 0.60) * 24 * spec.adRate * (acc.verified ? 1.15 : 1));
      const adPay = localExpense(life.world, life.character.city, Math.min(400_000, Math.max(4_000, raw)));
      grossAds += adPay;
      acc.lifetimeEarnings += adPay;
    }
  }

  if (grossAds > 0) {
    const tax = ceoIncomeTax(life.character.city, grossAds);
    const net = Math.max(0, grossAds - tax);
    postTransaction(life, 'Annual Social Media ad payouts', grossAds, 'fame-income');
    if (tax > 0) postTransaction(life, 'Income tax on Social Media ads', -tax, 'tax');
    record(life, 'finance', `Earned ${money(net)} net from annual Social Media ad payouts.`);
  }

  if (totalSocialFollowers(life) >= socialFameBridgeFollowers) {
    bridgeToPublicFame(life, 0);
  }
}
