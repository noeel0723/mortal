import type { City, CountryId } from '../data/geography.ts';
import type { Industry } from './careerTypes.ts';
import type { EconomicRegime } from './worldTypes.ts';

export const businessTypeIds = [
  'cafe',
  'retail-boutique',
  'creative-studio',
  'tutoring-academy',
  'consulting-agency',
  'tech-startup',
  'engineering-workshop',
  'health-clinic',
  'fintech-firm',
  'law-practice',
] as const;
export type BusinessTypeId = typeof businessTypeIds[number];

export const businessStages = ['micro', 'small', 'midsize', 'enterprise', 'public'] as const;
export type BusinessStage = typeof businessStages[number];

export const pricingStrategies = ['budget', 'balanced', 'premium'] as const;
export type PricingStrategy = typeof pricingStrategies[number];

export const marketingTiers = ['none', 'local', 'regional', 'national'] as const;
export type MarketingTier = typeof marketingTiers[number];

export const businessInvestmentKinds = ['r-and-d', 'culture', 'pr'] as const;
export type BusinessInvestmentKind = typeof businessInvestmentKinds[number];

export const businessCloseReasons = ['sold', 'bankrupt', 'liquidated', 'inherited', 'died'] as const;
export type BusinessCloseReason = typeof businessCloseReasons[number];

export type BusinessAnnualReport = {
  year: number;
  revenue: number;
  payroll: number;
  operatingCost: number;
  marketingCost: number;
  tax: number;
  netProfit: number;
  cashAfter: number;
  valuation: number;
  employees: number;
  morale: number;
  reputation: number;
  demand: number;
  regime: EconomicRegime;
};

export type Company = {
  id: string;
  name: string;
  type: BusinessTypeId;
  industry: Industry;
  city: City;
  country: CountryId;
  foundedYear: number;
  inheritedFrom?: string;
  stage: BusinessStage;
  public: boolean;
  ipoYear?: number;
  ownershipPercent: number;
  cash: number;
  employees: number;
  salaryPerEmployee: number;
  quality: number;
  morale: number;
  reputation: number;
  pricing: PricingStrategy;
  marketing: MarketingTier;
  ceoSalary: number;
  totalDividendsPaid: number;
  totalRevenue: number;
  totalProfit: number;
  valuation: number;
  insolventYears: number;
  history: BusinessAnnualReport[];
  lastActionYear?: number;
  actionsThisYear?: string[];
  closed?: {
    year: number;
    reason: BusinessCloseReason;
    proceeds: number;
  };
};

export type BusinessState = {
  companies: Company[];
};

export type BusinessAction =
  | { type: 'found-business'; businessType: BusinessTypeId; name: string; capital: number }
  | { type: 'business-staff'; mode: 'hire' | 'layoff'; count: number }
  | { type: 'business-pay'; direction: 'raise' | 'cut' }
  | { type: 'business-strategy'; pricing?: PricingStrategy; marketing?: MarketingTier }
  | { type: 'business-invest'; kind: BusinessInvestmentKind }
  | { type: 'business-finance'; mode: 'inject' | 'dividend'; amount: number }
  | { type: 'business-ceo-salary'; amount: number }
  | { type: 'business-relocate' }
  | { type: 'business-ipo' }
  | { type: 'business-exit'; mode: 'sell' | 'close' };
