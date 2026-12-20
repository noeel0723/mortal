export const fwbRules = ['no-strings', 'exclusive-physical', 'secret'] as const;
export type FwbRule = typeof fwbRules[number];

export const fwbEndReasons = ['mutual', 'upgraded', 'feelings', 'jealousy', 'exposed', 'partner-moved', 'died'] as const;
export type FwbEndReason = typeof fwbEndReasons[number];

export const fwbCohabitHosts = ['player', 'partner'] as const;
export type FwbCohabitHost = typeof fwbCohabitHosts[number];

export type FwbRecord = {
  person: string;
  started: number;
  rule: FwbRule;
  chemistry: number;
  attachment: number;
  discretion: number;
  encounters: number;
  lastMeetYear?: number;
  livingTogether?: { sinceYear: number; host: FwbCohabitHost };
  ended?: { year: number; reason: FwbEndReason };
};

export const vipVenues = ['vip-lounge', 'private-club', 'yacht-party'] as const;
export type VipVenueId = typeof vipVenues[number];

export const creatorSubscriptionTiers = ['accessible', 'premium', 'exclusive'] as const;
export type CreatorSubscriptionTier = typeof creatorSubscriptionTiers[number];

export const creatorPostKinds = ['glamour-set', 'cosplay-drop', 'vip-custom'] as const;
export type CreatorPostKind = typeof creatorPostKinds[number];

export type SubscriptionCreatorState = {
  handle: string;
  started: number;
  active: boolean;
  tier: CreatorSubscriptionTier;
  subscribers: number;
  allure: number;
  stigma: number;
  lifetimeEarnings: number;
  posts: number;
  lastPostYear?: number;
  postsThisYear: number;
  closedYear?: number;
};

export const sugarRoles = ['sugar-baby', 'benefactor'] as const;
export type SugarRole = typeof sugarRoles[number];

export const sugarEndReasons = ['mutual', 'neglect', 'drama', 'exposed', 'broke', 'died'] as const;
export type SugarEndReason = typeof sugarEndReasons[number];

export const allureStyles = ['evening-glam', 'resort-luxe', 'late-night-chic'] as const;
export type AllureStyleId = typeof allureStyles[number];

export const adultDramaKinds = ['fwb-feelings', 'creator-stigma', 'fwb-cohabit-invite', 'fwb-cohabit-night'] as const;
export type AdultDramaKind = typeof adultDramaKinds[number];
export type AdultDramaChoice = 'primary' | 'secondary' | 'dismiss';

export type SugarArrangement = {
  person: string;
  role: SugarRole;
  started: number;
  allowance: number;
  satisfaction: number;
  discretion: number;
  attachment: number;
  dates: number;
  lastDateYear?: number;
  ended?: { year: number; reason: SugarEndReason };
};

export type AdultState = {
  fwb: FwbRecord[];
  creator?: SubscriptionCreatorState;
  sugar: SugarArrangement[];
  allure?: { style: AllureStyleId; bonus: number; year: number };
  annual?: {
    year: number;
    fwbSearches: number;
    sugarSearches: number;
    vipOutings: number;
    getaways: number;
    fwbInvites: Record<string, number>;
    sugarDates: Record<string, number>;
  };
};

export type AdultAction =
  | { type: 'fwb-propose'; person: string; rule: FwbRule }
  | { type: 'fwb-search'; rule: FwbRule }
  | { type: 'fwb-invite'; person: string; protection: 'barrier' | 'no-barrier' }
  | { type: 'fwb-getaway'; person: string; protection: 'barrier' | 'no-barrier' }
  | { type: 'fwb-rules'; person: string; rule: FwbRule }
  | { type: 'fwb-dtr'; person: string; intent: 'date' | 'cool-off' }
  | { type: 'fwb-cohabit-start'; person: string }
  | { type: 'fwb-cohabit-end'; person: string }
  | { type: 'fwb-end'; person: string }
  | { type: 'adult-vip-nightlife'; venue: VipVenueId; companion?: string }
  | { type: 'adult-creator-start'; handle: string; tier: CreatorSubscriptionTier }
  | { type: 'adult-creator-post'; kind: CreatorPostKind }
  | { type: 'adult-creator-tier'; tier: CreatorSubscriptionTier }
  | { type: 'adult-creator-close' }
  | { type: 'adult-sugar-start'; role: SugarRole }
  | { type: 'adult-sugar-date'; person: string; upscale?: boolean }
  | { type: 'adult-sugar-gift'; person: string }
  | { type: 'adult-sugar-end'; person: string }
  | { type: 'adult-allure-style'; style: AllureStyleId }
  | { type: 'respond-adult-drama'; entry: number; choice: AdultDramaChoice };
