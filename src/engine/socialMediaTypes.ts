export const socialPlatforms = ['gram', 'tube', 'tok', 'chirp'] as const;
export type SocialPlatform = typeof socialPlatforms[number];

export const socialPostTopics = ['lifestyle', 'comedy', 'fitness', 'talent', 'hot-take', 'thirst-trap'] as const;
export type SocialPostTopic = typeof socialPostTopics[number];

export type SocialAccount = {
  platform: SocialPlatform;
  handle: string;
  joinedYear: number;
  followers: number;
  posts: number;
  viralHits: number;
  verified: boolean;
  suspendedUntil?: number;
  lifetimeEarnings: number;
  annualYear?: number;
  annualPosts?: number;
  annualPromos?: number;
};

export type SocialMediaState = {
  accounts: Partial<Record<SocialPlatform, SocialAccount>>;
};

export type SocialMediaAction =
  | { type: 'social-media-join'; platform: SocialPlatform; handle?: string }
  | { type: 'social-media-post'; platform: SocialPlatform; topic: SocialPostTopic }
  | { type: 'social-media-promote'; platform: SocialPlatform }
  | { type: 'social-media-verify'; platform: SocialPlatform }
  | { type: 'social-media-troll'; platform: SocialPlatform }
  | { type: 'social-media-buy-followers'; platform: SocialPlatform }
  | { type: 'social-media-delete'; platform: SocialPlatform };
