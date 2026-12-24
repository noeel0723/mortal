export const brandDealCategories = [
  'energy-drink',
  'athletic-wear',
  'luxury-watch',
  'haute-couture',
  'supercar',
] as const;
export type BrandDealCategory = typeof brandDealCategories[number];

export const personalBrandCategories = [
  'fragrance',
  'fashion',
  'beverage',
  'cosmetics',
] as const;
export type PersonalBrandCategory = typeof personalBrandCategories[number];

export const publicistTiers = ['none', 'standard', 'crisis-fixer'] as const;
export type PublicistTier = typeof publicistTiers[number];

export const paparazziChoices = ['smile', 'spicy-quote', 'snap'] as const;
export type PaparazziChoice = typeof paparazziChoices[number];

export const brandDealEndReasons = ['expired', 'scandal', 'incarcerated'] as const;
export type BrandDealEndReason = typeof brandDealEndReasons[number];

export type BrandDeal = {
  id: string;
  category: BrandDealCategory;
  brandName: string;
  annualPay: number;
  signedYear: number;
  endsYear: number;
  active: boolean;
  endedYear?: number;
  endReason?: BrandDealEndReason;
};

export type PersonalBrand = {
  id: string;
  category: PersonalBrandCategory;
  name: string;
  launchedYear: number;
  active: boolean;
  lifetimeProfit: number;
  lastCampaignYear?: number;
  soldYear?: number;
  saleProceeds?: number;
};

export type BrandEmpireState = {
  deals: BrandDeal[];
  brands: PersonalBrand[];
  publicist: PublicistTier;
  lastDealYear?: number;
  lastPaparazziYear?: number;
};

export type BrandEmpireAction =
  | { type: 'brand-sign-deal'; category: BrandDealCategory }
  | { type: 'brand-launch'; category: PersonalBrandCategory; name: string }
  | { type: 'brand-campaign'; id: string }
  | { type: 'brand-sell'; id: string }
  | { type: 'brand-publicist'; tier: PublicistTier }
  | { type: 'brand-paparazzi'; choice: PaparazziChoice };
