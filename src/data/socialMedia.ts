import type { SocialPlatform, SocialPostTopic } from '../engine/socialMediaTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const socialMediaMinimumAge = 13;
export const socialMaxPostsPerYear = 4;
export const socialMaxPromosPerYear = 2;
export const socialPromoMinFollowers = 10_000;
export const socialVerifyMinFollowers = 25_000;
export const socialFameBridgeFollowers = 50_000;
export const socialBuyFollowersCost = 15_000; // $150

export const socialPlatformSpecs: Record<SocialPlatform, {
  id: SocialPlatform;
  name: string;
  tagline: string;
  icon: Emoji;
  baseReach: number;
  viralChance: number;
  adRate: number; // relative ad payout multiplier
}> = {
  gram: {
    id: 'gram',
    name: 'Gram',
    tagline: 'Photos, fashion & brand deals.',
    icon: 'photography',
    baseReach: 1.0,
    viralChance: 0.14,
    adRate: 0.85,
  },
  tube: {
    id: 'tube',
    name: 'Tube',
    tagline: 'Long videos & highest ad payouts.',
    icon: 'cinema',
    baseReach: 0.85,
    viralChance: 0.12,
    adRate: 1.5,
  },
  tok: {
    id: 'tok',
    name: 'Tok',
    tagline: 'Short clips with explosive viral reach.',
    icon: 'fire',
    baseReach: 1.35,
    viralChance: 0.24,
    adRate: 0.95,
  },
  chirp: {
    id: 'chirp',
    name: 'Chirp',
    tagline: 'Quick posts, banter & celebrity drama.',
    icon: 'talk',
    baseReach: 0.9,
    viralChance: 0.16,
    adRate: 0.5,
  },
};

export const socialTopicSpecs: Record<SocialPostTopic, {
  id: SocialPostTopic;
  label: string;
  detail: string;
}> = {
  lifestyle: { id: 'lifestyle', label: 'Lifestyle & Daily', detail: 'Steady growth · Safe image.' },
  comedy: { id: 'comedy', label: 'Comedy & Skits', detail: 'High shareability · Charisma boost.' },
  fitness: { id: 'fitness', label: 'Fitness & Sports', detail: 'Shines with Athletic/Combat stats.' },
  talent: { id: 'talent', label: 'Music, Acting & Art', detail: 'Showcases creative skills & talent.' },
  'hot-take': { id: 'hot-take', label: 'Hot Take / Debate', detail: 'Viral buzz · Backlash risk.' },
  'thirst-trap': { id: 'thirst-trap', label: 'Glamour / Thirst Trap', detail: 'Driven by Looks · High engagement.' },
};
