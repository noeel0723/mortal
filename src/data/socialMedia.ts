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
  actionVerb: string;
  followerLabel: string;
  icon: Emoji;
  baseReach: number;
  viralChance: number;
  adRate: number;    // annual passive ad/monetization multiplier
  promoRate: number; // sponsored brand deal multiplier
}> = {
  tok: {
    id: 'tok',
    name: 'TikTok',
    tagline: 'Short viral clips & fastest follower growth.',
    actionVerb: 'Upload TikTok',
    followerLabel: 'followers',
    icon: 'fire',
    baseReach: 1.45,
    viralChance: 0.26,
    adRate: 0.85,
    promoRate: 1.05,
  },
  gram: {
    id: 'gram',
    name: 'Instagram',
    tagline: 'Photos, Reels & top brand sponsorships.',
    actionVerb: 'Post on Instagram',
    followerLabel: 'followers',
    icon: 'photography',
    baseReach: 1.05,
    viralChance: 0.15,
    adRate: 0.80,
    promoRate: 1.38,
  },
  tube: {
    id: 'tube',
    name: 'YouTube',
    tagline: 'Long videos, vlogs & highest ad payouts.',
    actionVerb: 'Upload Video',
    followerLabel: 'subscribers',
    icon: 'cinema',
    baseReach: 0.90,
    viralChance: 0.13,
    adRate: 1.65,
    promoRate: 1.25,
  },
  chirp: {
    id: 'chirp',
    name: 'Facebook',
    tagline: 'Community updates, memes & local pages.',
    actionVerb: 'Share Post',
    followerLabel: 'followers',
    icon: 'talk',
    baseReach: 0.95,
    viralChance: 0.11,
    adRate: 0.70,
    promoRate: 0.90,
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
  'hot-take': { id: 'hot-take', label: 'Opinion / Debate', detail: 'Viral buzz · Backlash risk.' },
  'thirst-trap': { id: 'thirst-trap', label: 'Glamour / Aesthetic', detail: 'Driven by Looks · High engagement.' },
};

export const platformTopicLabels: Record<SocialPlatform, Record<SocialPostTopic, string>> = {
  tok: {
    lifestyle: 'Day-in-the-Life Clip',
    comedy: 'Viral Comedy Skit',
    fitness: 'Fitness / Sports Challenge',
    talent: 'Singing / Acting Short',
    'hot-take': 'Storytime & Hot Take',
    'thirst-trap': 'Transition / Thirst Trap',
  },
  gram: {
    lifestyle: 'Photo Dump & OOTD',
    comedy: 'Funny Reels',
    fitness: 'Gym & Physique Post',
    talent: 'Art & Stage Highlights',
    'hot-take': 'Story Poll & Opinion',
    'thirst-trap': 'Glamour / Aesthetic Shoot',
  },
  tube: {
    lifestyle: 'Daily Vlog',
    comedy: 'Comedy Sketch / Reaction',
    fitness: 'Workout & Sports Breakdown',
    talent: 'Music Cover / Short Film',
    'hot-take': 'Video Essay & Commentary',
    'thirst-trap': 'Lookbook & Try-On Haul',
  },
  chirp: {
    lifestyle: 'Life & Family Update',
    comedy: 'Memes & Viral Humor',
    fitness: 'Local Sports & Health Post',
    talent: 'Community Showcase Clip',
    'hot-take': 'Public Opinion Thread',
    'thirst-trap': 'Event Photo Album',
  },
};
