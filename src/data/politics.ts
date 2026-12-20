import type { City, CountryId } from './geography.ts';
import type {
  CampaignBudget,
  CampaignStrategy,
  OfficeTier,
  PolicyFocus,
  PoliticalPlatform,
} from '../engine/politicsTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export type OfficeSpec = {
  id: OfficeTier;
  rank: number;
  minAge: number;
  termLength: number;
  maxTerms: number;
  weeklyHours: number;
  baseSalary: number;        // cents/year before local economy
  budgets: Record<CampaignBudget, number>; // cents before local economy
  winFameBonus: number;
  minFameBypass: number;     // fame shortcut if skipping lower tier
  requiresCitizenship: boolean;
  icon: Emoji;
};

export const officeSpecs: Record<OfficeTier, OfficeSpec> = {
  council: {
    id: 'council',
    rank: 1,
    minAge: 21,
    termLength: 4,
    maxTerms: 2,
    weeklyHours: 32,
    baseSalary: 62_000, // $620/yr
    budgets: { grassroots: 25_000, standard: 65_000, blitz: 150_000 },
    winFameBonus: 6,
    minFameBypass: 0,
    requiresCitizenship: false,
    icon: 'work',
  },
  mayor: {
    id: 'mayor',
    rank: 2,
    minAge: 25,
    termLength: 4,
    maxTerms: 2,
    weeklyHours: 40,
    baseSalary: 145_000, // $1,450/yr
    budgets: { grassroots: 120_000, standard: 320_000, blitz: 750_000 },
    winFameBonus: 14,
    minFameBypass: 25,
    requiresCitizenship: false,
    icon: 'home',
  },
  governor: {
    id: 'governor',
    rank: 3,
    minAge: 30,
    termLength: 4,
    maxTerms: 2,
    weeklyHours: 46,
    baseSalary: 280_000, // $2,800/yr
    budgets: { grassroots: 450_000, standard: 1_200_000, blitz: 2_800_000 },
    winFameBonus: 24,
    minFameBypass: 45,
    requiresCitizenship: true,
    icon: 'leadership',
  },
  'head-of-state': {
    id: 'head-of-state',
    rank: 4,
    minAge: 35,
    termLength: 4,
    maxTerms: 2,
    weeklyHours: 52,
    baseSalary: 550_000, // $5,500/yr
    budgets: { grassroots: 1_800_000, standard: 4_800_000, blitz: 11_000_000 },
    winFameBonus: 40,
    minFameBypass: 65,
    requiresCitizenship: true,
    icon: 'crown',
  },
};

const countryOfficeTitles: Record<CountryId, Record<OfficeTier, string>> = {
  id: { council: 'City Councilor (DPRD)', mayor: 'Mayor (Wali Kota)', governor: 'Governor (Gubernur)', 'head-of-state': 'President' },
  us: { council: 'City Councilor', mayor: 'Mayor', governor: 'Governor', 'head-of-state': 'President' },
  gb: { council: 'Local Councilor', mayor: 'Mayor', governor: 'Regional Mayor', 'head-of-state': 'Prime Minister' },
  jp: { council: 'City Assembly Member', mayor: 'Mayor', governor: 'Prefectural Governor', 'head-of-state': 'Prime Minister' },
  kr: { council: 'City Councilor', mayor: 'Mayor', governor: 'Provincial Governor', 'head-of-state': 'President' },
  fr: { council: 'Municipal Councilor', mayor: 'Mayor', governor: 'Regional President', 'head-of-state': 'President' },
  de: { council: 'City Councilor', mayor: 'Lord Mayor', governor: 'Minister-President', 'head-of-state': 'Chancellor' },
  it: { council: 'Municipal Councilor', mayor: 'Mayor', governor: 'Regional President', 'head-of-state': 'Prime Minister' },
  cn: { council: 'Municipal Representative', mayor: 'Mayor', governor: 'Provincial Governor', 'head-of-state': 'President' },
  au: { council: 'Local Councilor', mayor: 'Lord Mayor', governor: 'State Premier', 'head-of-state': 'Prime Minister' },
  veyra: { council: 'Civic Councilor', mayor: 'Mayor', governor: 'Regional Governor', 'head-of-state': 'President' },
};

export function localizedOfficeTitle(tier: OfficeTier, country: CountryId, city?: City): string {
  const base = countryOfficeTitles[country]?.[tier] ?? countryOfficeTitles.us[tier];
  if (tier === 'mayor' && city) return `${base} of ${city}`;
  return base;
}

export const platformSpecs: Record<PoliticalPlatform, { id: PoliticalPlatform; label: string; tagline: string; preferredPolicy: PolicyFocus }> = {
  economy: {
    id: 'economy',
    label: 'Economy & Growth',
    tagline: 'Pro-business & tax relief',
    preferredPolicy: 'tax-cut',
  },
  welfare: {
    id: 'welfare',
    label: 'Social Welfare',
    tagline: 'Healthcare & education first',
    preferredPolicy: 'healthcare',
  },
  'law-order': {
    id: 'law-order',
    label: 'Law & Order',
    tagline: 'Public safety & strict justice',
    preferredPolicy: 'crime-crackdown',
  },
  'green-youth': {
    id: 'green-youth',
    label: 'Green & Future',
    tagline: 'Clean energy & modern transit',
    preferredPolicy: 'green-infra',
  },
};

export const budgetSpecs: Record<CampaignBudget, { id: CampaignBudget; label: string; chanceBonus: number }> = {
  grassroots: { id: 'grassroots', label: 'Grassroots', chanceBonus: 0 },
  standard: { id: 'standard', label: 'Standard', chanceBonus: 14 },
  blitz: { id: 'blitz', label: 'Media Blitz', chanceBonus: 28 },
};

export const strategySpecs: Record<CampaignStrategy, { id: CampaignStrategy; label: string; tagline: string; chanceBonus: number; scandalRisk: number }> = {
  honest: { id: 'honest', label: 'Policy & Integrity', tagline: 'Steady appeal, low risk', chanceBonus: 4, scandalRisk: 0 },
  populist: { id: 'populist', label: 'Populist Rally', tagline: 'High energy, boosts Fame', chanceBonus: 10, scandalRisk: 8 },
  attack: { id: 'attack', label: 'Attack Opponent', tagline: 'Aggressive edge, scandal risk', chanceBonus: 14, scandalRisk: 22 },
};

export const policySpecs: Record<PolicyFocus, { id: PolicyFocus; label: string; tagline: string; icon: Emoji; approvalBase: number; fameBonus: number }> = {
  'tax-cut': {
    id: 'tax-cut',
    label: 'Business & Tax Relief',
    tagline: 'Boost economy & investors',
    icon: 'bank',
    approvalBase: 6,
    fameBonus: 2,
  },
  healthcare: {
    id: 'healthcare',
    label: 'Healthcare Expansion',
    tagline: 'Fund clinics & public care',
    icon: 'health',
    approvalBase: 8,
    fameBonus: 2,
  },
  education: {
    id: 'education',
    label: 'Education Grants',
    tagline: 'Upgrade schools & scholarships',
    icon: 'university',
    approvalBase: 7,
    fameBonus: 2,
  },
  'crime-crackdown': {
    id: 'crime-crackdown',
    label: 'Public Safety Drive',
    tagline: 'Crack down on street crime',
    icon: 'court',
    approvalBase: 6,
    fameBonus: 3,
  },
  'green-infra': {
    id: 'green-infra',
    label: 'Green Infrastructure',
    tagline: 'Clean transit & city parks',
    icon: 'park',
    approvalBase: 7,
    fameBonus: 3,
  },
};
