import type {
  BrandDealCategory,
  PersonalBrandCategory,
  PublicistTier,
} from '../engine/brandEmpireTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export type BrandDealSpec = {
  id: BrandDealCategory;
  title: string;
  icon: Emoji;
  tagline: string;
  minFame: number;
  minImage: number;
  minLooks: number;
  baseAnnualPay: number; // cents (100 = $1)
  years: number;
  brands: readonly string[];
};

export const brandDealSpecs: Record<BrandDealCategory, BrandDealSpec> = {
  'energy-drink': {
    id: 'energy-drink',
    title: 'Energy & Lifestyle',
    icon: 'fire',
    tagline: 'Beverage & everyday lifestyle ads',
    minFame: 25,
    minImage: 30,
    minLooks: 0,
    baseAnnualPay: 6_500_000, // ~$65k/yr base
    years: 2,
    brands: ['VoltPulse', 'Apex Fuel', 'NovaFizz', 'HyperPeak'],
  },
  'athletic-wear': {
    id: 'athletic-wear',
    title: 'Athletic & Sneakers',
    icon: 'trophy',
    tagline: 'Signature shoes & sportswear (+30% for Athletes)',
    minFame: 40,
    minImage: 40,
    minLooks: 0,
    baseAnnualPay: 22_000_000, // ~$220k/yr base
    years: 3,
    brands: ['StrideLab', 'Kinetix Pro', 'AeroPeak', 'Vanguard Athletics'],
  },
  'luxury-watch': {
    id: 'luxury-watch',
    title: 'Luxury Timepieces',
    icon: 'crown',
    tagline: 'Swiss horology global ambassador',
    minFame: 55,
    minImage: 55,
    minLooks: 0,
    baseAnnualPay: 48_000_000, // ~$480k/yr base
    years: 3,
    brands: ['Maison Valmont', 'Chronos Genève', 'Aurelius Horology', 'Breguet-Rive'],
  },
  'haute-couture': {
    id: 'haute-couture',
    title: 'Haute Couture Fashion',
    icon: 'star',
    tagline: 'Runway campaigns & luxury house face',
    minFame: 65,
    minImage: 50,
    minLooks: 65,
    baseAnnualPay: 78_000_000, // ~$780k/yr base
    years: 3,
    brands: ['Maison Solène', 'Atelier Bellini', 'Vérone Paris', 'Casa Marchetti'],
  },
  supercar: {
    id: 'supercar',
    title: 'Exotic Supercar',
    icon: 'car',
    tagline: 'Flagship hypercar global spokesperson',
    minFame: 80,
    minImage: 65,
    minLooks: 0,
    baseAnnualPay: 155_000_000, // ~$1.55M/yr base
    years: 3,
    brands: ['Scuderia Veloce', 'Aurelia Motors', 'Koenig-Strada', 'Valkyrie GT'],
  },
};

export type PersonalBrandSpec = {
  id: PersonalBrandCategory;
  title: string;
  icon: Emoji;
  tagline: string;
  minFame: number;
  launchCost: number; // cents
  baseAnnualRevenue: number; // cents at 50% fame
  campaignCost: number; // cents
};

export const personalBrandSpecs: Record<PersonalBrandCategory, PersonalBrandSpec> = {
  fragrance: {
    id: 'fragrance',
    title: 'Signature Fragrance',
    icon: 'star',
    tagline: 'Luxury perfume line sold worldwide',
    minFame: 35,
    launchCost: 15_000_000, // $150k
    baseAnnualRevenue: 32_000_000, // ~$320k/yr at 50% fame
    campaignCost: 3_500_000, // $35k
  },
  fashion: {
    id: 'fashion',
    title: 'Streetwear & Fashion Label',
    icon: 'shopping',
    tagline: 'Limited seasonal drops & boutiques',
    minFame: 45,
    launchCost: 35_000_000, // $350k
    baseAnnualRevenue: 68_000_000, // ~$680k/yr at 50% fame
    campaignCost: 7_500_000, // $75k
  },
  cosmetics: {
    id: 'cosmetics',
    title: 'Beauty & Skincare Line',
    icon: 'rose',
    tagline: 'High-margin celebrity skincare empire',
    minFame: 50,
    launchCost: 40_000_000, // $400k
    baseAnnualRevenue: 84_000_000, // ~$840k/yr at 50% fame
    campaignCost: 8_500_000, // $85k
  },
  beverage: {
    id: 'beverage',
    title: 'Craft Spirits & Beverage',
    icon: 'cocktail',
    tagline: 'Premium drink brand with huge exit upside',
    minFame: 55,
    launchCost: 50_000_000, // $500k
    baseAnnualRevenue: 105_000_000, // ~$1.05M/yr at 50% fame
    campaignCost: 10_000_000, // $100k
  },
};

export type PublicistSpec = {
  id: PublicistTier;
  title: string;
  tagline: string;
  annualFee: number; // cents
  scandalDrop: number;
  imageGain: number;
  moralsShield: number; // reduction to deal termination probability
};

export const publicistSpecs: Record<PublicistTier, PublicistSpec> = {
  none: {
    id: 'none',
    title: 'No Publicist',
    tagline: 'Handle press and scandals on your own',
    annualFee: 0,
    scandalDrop: 0,
    imageGain: 0,
    moralsShield: 0,
  },
  standard: {
    id: 'standard',
    title: 'Standard PR Publicist',
    tagline: 'Steady image polish & scandal control',
    annualFee: 3_500_000, // $35k/yr
    scandalDrop: 10,
    imageGain: 4,
    moralsShield: 0.25,
  },
  'crisis-fixer': {
    id: 'crisis-fixer',
    title: 'Elite Crisis Fixer',
    tagline: 'Aggressive press shield & sponsor protection',
    annualFee: 12_000_000, // $120k/yr
    scandalDrop: 22,
    imageGain: 7,
    moralsShield: 0.55,
  },
};
