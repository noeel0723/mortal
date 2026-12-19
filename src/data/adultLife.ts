import type {
  CreatorPostKind,
  CreatorSubscriptionTier,
  FwbRule,
  SugarRole,
  VipVenueId,
} from '../engine/adultTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const adultMinimumAge = 21;

export type FwbRuleSpec = {
  id: FwbRule;
  label: string;
  description: string;
  discretionBase: number;
};

export const fwbRuleSpecs: Record<FwbRule, FwbRuleSpec> = {
  'no-strings': {
    id: 'no-strings',
    label: 'No Strings Attached',
    description: 'Casual, honest, and open. Neither side expects exclusivity or romance.',
    discretionBase: 65,
  },
  'exclusive-physical': {
    id: 'exclusive-physical',
    label: 'Physically Exclusive',
    description: 'Not dating, but you agree not to hook up with other people while the arrangement lasts.',
    discretionBase: 72,
  },
  secret: {
    id: 'secret',
    label: 'Keep It Secret',
    description: 'Private meetings only. Protects reputations, though leaks can trigger serious drama.',
    discretionBase: 82,
  },
};

export const fwbGetawayBaseCost = 2400; // $24 base (calibrated to Mortal currency scale)

export type VipVenueSpec = {
  id: VipVenueId;
  name: string;
  icon: Emoji;
  tagline: string;
  description: string;
  baseFee: number;
  happiness: number;
  stress: number;
  charismaGain: number;
  meetingChance: number;
  scandalRisk: number;
  energyCost: number;
};

export const vipVenueSpecs: Record<VipVenueId, VipVenueSpec> = {
  'vip-lounge': {
    id: 'vip-lounge',
    name: 'VIP Rooftop Lounge',
    icon: 'cocktail',
    tagline: 'Skyline cocktails & upscale singles',
    description: 'Upscale rooftop lounge for cocktails and affluent singles.',
    baseFee: 2400,
    happiness: 7,
    stress: -5,
    charismaGain: 2,
    meetingChance: 0.72,
    scandalRisk: 0.08,
    energyCost: 10,
  },
  'private-club': {
    id: 'private-club',
    name: 'Private Members Club',
    icon: 'crown',
    tagline: 'Discreet high-roller salon',
    description: 'Invite-only club with strict privacy and wealthy guests.',
    baseFee: 4500,
    happiness: 8,
    stress: -4,
    charismaGain: 3,
    meetingChance: 0.80,
    scandalRisk: 0.05,
    energyCost: 12,
  },
  'yacht-party': {
    id: 'yacht-party',
    name: 'Masquerade Yacht Party',
    icon: 'yacht',
    tagline: 'Midnight luxury cruise',
    description: 'Exclusive yacht party with champagne and paparazzi risk.',
    baseFee: 7200,
    happiness: 12,
    stress: -6,
    charismaGain: 3,
    meetingChance: 0.88,
    scandalRisk: 0.22,
    energyCost: 18,
  },
};

export type CreatorTierSpec = {
  id: CreatorSubscriptionTier;
  label: string;
  monthlyDisplay: string;
  centsPerSubYear: number;
  growthFactor: number;
  description: string;
};

export const creatorTierSpecs: Record<CreatorSubscriptionTier, CreatorTierSpec> = {
  accessible: {
    id: 'accessible',
    label: 'Accessible Fan Tier',
    monthlyDisplay: 'Low price · Fast growth',
    centsPerSubYear: 14,
    growthFactor: 1.35,
    description: 'Lower membership price attracts a wider audience quickly with steady volume.',
  },
  premium: {
    id: 'premium',
    label: 'Premium VIP Tier',
    monthlyDisplay: 'Balanced price & retention',
    centsPerSubYear: 28,
    growthFactor: 1.0,
    description: 'Balanced pricing tailored for loyal fans who tip generously on special drops.',
  },
  exclusive: {
    id: 'exclusive',
    label: 'Velvet Inner Circle',
    monthlyDisplay: 'High price · Elite fans',
    centsPerSubYear: 46,
    growthFactor: 0.68,
    description: 'High-ticket private membership aimed at high-spending superfans.',
  },
};

export type CreatorPostSpec = {
  id: CreatorPostKind;
  name: string;
  icon: Emoji;
  baseCost: number;
  tipFactor: number;
  subGainBase: number;
  allureGain: number;
  stigmaGain: number;
  description: string;
};

export const creatorPostSpecs: Record<CreatorPostKind, CreatorPostSpec> = {
  'glamour-set': {
    id: 'glamour-set',
    name: 'Editorial Glamour Set',
    icon: 'sparkle',
    baseCost: 550,
    tipFactor: 0.55,
    subGainBase: 95,
    allureGain: 3,
    stigmaGain: 2,
    description: 'High-fashion boudoir and evening-wear photo set. Low drama, reliable growth.',
  },
  'cosplay-drop': {
    id: 'cosplay-drop',
    name: 'Cosplay & Fan Request Drop',
    icon: 'star',
    baseCost: 1100,
    tipFactor: 0.95,
    subGainBase: 165,
    allureGain: 4,
    stigmaGain: 4,
    description: 'Custom themed outfits and fanservice sets voted on by top subscribers.',
  },
  'vip-custom': {
    id: 'vip-custom',
    name: 'Private VIP Exclusive',
    icon: 'fire',
    baseCost: 1650,
    tipFactor: 1.55,
    subGainBase: 220,
    allureGain: 5,
    stigmaGain: 7,
    description: 'Bold late-night exclusive for top-tier patrons. Huge tips, higher career & rumor risk.',
  },
};

export type SugarRoleSpec = {
  id: SugarRole;
  label: string;
  icon: Emoji;
  tagline: string;
  description: string;
  minAllowance: number;
  maxAllowance: number;
  minBankToStart: number;
};

export const sugarRoleSpecs: Record<SugarRole, SugarRoleSpec> = {
  'sugar-baby': {
    id: 'sugar-baby',
    label: 'Sugar Baby',
    icon: 'gem',
    tagline: 'Receive an annual allowance & luxury pampering',
    description: 'Match with a wealthy benefactor who covers your allowance and luxury nights out in exchange for charm and company.',
    minAllowance: 70_000,
    maxAllowance: 210_000,
    minBankToStart: 0,
  },
  benefactor: {
    id: 'benefactor',
    label: 'Sugar Benefactor',
    icon: 'crown',
    tagline: 'Sponsor an alluring companion with a generous allowance',
    description: 'Enjoy effortless company, private dinners, and exclusive dates with a companion you financially support.',
    minAllowance: 80_000,
    maxAllowance: 200_000,
    minBankToStart: 120_000,
  },
};

export const sugarDateBaseCost = 1800;
export const sugarUpscaleDateBaseCost = 4200;
export const sugarGiftBaseCost = 3600;
