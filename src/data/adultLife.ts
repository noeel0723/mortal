import type {
  AllureStyleId,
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
    description: 'Casual and open with no exclusivity.',
    discretionBase: 65,
  },
  'exclusive-physical': {
    id: 'exclusive-physical',
    label: 'Physically Exclusive',
    description: 'Not dating, but physically exclusive.',
    discretionBase: 72,
  },
  secret: {
    id: 'secret',
    label: 'Keep It Secret',
    description: 'Private meetings only; leaks hurt reputation.',
    discretionBase: 82,
  },
};

export const fwbGetawayBaseCost = 2400; // $24 base (Mortal currency scale)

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
    description: 'Velvet-rope rooftop lounge with affluent singles.',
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
    tagline: 'Discreet salon & high rollers',
    description: 'Invite-only club with wealthy clientele.',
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
    tagline: 'Midnight luxury & gossip risk',
    description: 'Champagne cruise with bold encounters and gossip.',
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
    label: 'Accessible Tier',
    monthlyDisplay: 'Low price · Fast growth',
    centsPerSubYear: 14,
    growthFactor: 1.35,
    description: 'Lower price draws wider audiences quickly.',
  },
  premium: {
    id: 'premium',
    label: 'Premium VIP',
    monthlyDisplay: 'Balanced price & tips',
    centsPerSubYear: 28,
    growthFactor: 1.0,
    description: 'Balanced rate for loyal tipping fans.',
  },
  exclusive: {
    id: 'exclusive',
    label: 'Velvet Circle',
    monthlyDisplay: 'High price · Superfans',
    centsPerSubYear: 46,
    growthFactor: 0.68,
    description: 'High-ticket tier for top-spending patrons.',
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
    name: 'Glamour Set',
    icon: 'sparkle',
    baseCost: 550,
    tipFactor: 0.55,
    subGainBase: 95,
    allureGain: 3,
    stigmaGain: 2,
    description: 'Editorial boudoir set. Low drama, steady growth.',
  },
  'cosplay-drop': {
    id: 'cosplay-drop',
    name: 'Cosplay Fan Drop',
    icon: 'star',
    baseCost: 1100,
    tipFactor: 0.95,
    subGainBase: 165,
    allureGain: 4,
    stigmaGain: 4,
    description: 'Custom fanservice outfits voted by subscribers.',
  },
  'vip-custom': {
    id: 'vip-custom',
    name: 'VIP Exclusive',
    icon: 'fire',
    baseCost: 1650,
    tipFactor: 1.55,
    subGainBase: 220,
    allureGain: 5,
    stigmaGain: 7,
    description: 'Bold late-night drop. Big tips, higher stigma.',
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
    tagline: 'Annual allowance & luxury dates',
    description: 'Match with a wealthy benefactor for an annual allowance.',
    minAllowance: 70_000,
    maxAllowance: 210_000,
    minBankToStart: 0,
  },
  benefactor: {
    id: 'benefactor',
    label: 'Sugar Benefactor',
    icon: 'crown',
    tagline: 'Sponsor a charming companion',
    description: 'Support an alluring partner for discreet dates.',
    minAllowance: 80_000,
    maxAllowance: 200_000,
    minBankToStart: 120_000,
  },
};

export type AllureStyleSpec = {
  id: AllureStyleId;
  name: string;
  icon: Emoji;
  baseCost: number;
  bonus: number;
  tagline: string;
  description: string;
};

export const allureStyleSpecs: Record<AllureStyleId, AllureStyleSpec> = {
  'evening-glam': {
    id: 'evening-glam',
    name: 'Evening Glam',
    icon: 'sparkle',
    baseCost: 1400,
    bonus: 10,
    tagline: 'Red-carpet allure · +10 Allure',
    description: 'Turn heads at lounges and late-night dates.',
  },
  'resort-luxe': {
    id: 'resort-luxe',
    name: 'Resort Luxe',
    icon: 'sun',
    baseCost: 1800,
    bonus: 12,
    tagline: 'Poolside glamour · +12 Allure',
    description: 'Sun-kissed resort styling that boosts fan appeal.',
  },
  'late-night-chic': {
    id: 'late-night-chic',
    name: 'Late-Night Chic',
    icon: 'fire',
    baseCost: 2200,
    bonus: 15,
    tagline: 'Bold after-hours look · +15 Allure',
    description: 'Maximum allure for chemistry, tips, and VIP rooms.',
  },
};

export const sugarDateBaseCost = 1800;
export const sugarUpscaleDateBaseCost = 4200;
export const sugarGiftBaseCost = 3600;
