import type { Industry } from '../engine/careerTypes.ts';
import type { BusinessStage, BusinessTypeId, MarketingTier, PricingStrategy } from '../engine/businessTypes.ts';
import type { SkillId } from './skills.ts';
import type { Emoji } from '../theme/tokens.ts';

export type BusinessTemplate = {
  id: BusinessTypeId;
  name: string;
  industry: Industry;
  icon: Emoji;
  description: string;
  baseStartupCost: number; // integer cents, scaled by local economy
  baseRevenuePerStaff: number; // annual gross revenue potential per employee (cents)
  baseSalary: number; // starting annual employee salary (cents)
  marginRatio: number; // 0.15–0.45 operating efficiency baseline
  cyclicality: number; // 0.5 (resilient) – 1.5 (cyclical)
  valuationMultiple: number; // baseline profit multiple
  maxEmployees: number;
  synergySkill: SkillId;
  defaultNames: readonly string[];
};

export const businessCatalog: readonly BusinessTemplate[] = [
  {
    id: 'cafe',
    name: 'Café & Roastery',
    industry: 'Hospitality',
    icon: 'coffee',
    description: 'An approachable neighborhood café with steady foot traffic and warm local loyalty.',
    baseStartupCost: 1_800_000, // $18,000
    baseRevenuePerStaff: 5_400_000,
    baseSalary: 2_600_000,
    marginRatio: 0.24,
    cyclicality: 0.9,
    valuationMultiple: 3.4,
    maxEmployees: 180,
    synergySkill: 'cooking',
    defaultNames: ['Amber Roast', 'Morning Bean Co.', 'Hearth & Brew', 'Velvet Cup'],
  },
  {
    id: 'retail-boutique',
    name: 'Retail Boutique',
    industry: 'Retail',
    icon: 'cart',
    description: 'Curated lifestyle and apparel retail that scales into multi-location storefronts.',
    baseStartupCost: 2_500_000, // $25,000
    baseRevenuePerStaff: 6_500_000,
    baseSalary: 2_800_000,
    marginRatio: 0.26,
    cyclicality: 1.15,
    valuationMultiple: 3.6,
    maxEmployees: 220,
    synergySkill: 'leadership',
    defaultNames: ['Loom & Line', 'Nordic Thread', 'Solstice Goods', 'Atelier Goods'],
  },
  {
    id: 'tutoring-academy',
    name: 'Learning Academy',
    industry: 'Education',
    icon: 'school',
    description: 'Test prep, tutoring, and professional workshops with resilient year-round demand.',
    baseStartupCost: 2_000_000, // $20,000
    baseRevenuePerStaff: 5_800_000,
    baseSalary: 3_100_000,
    marginRatio: 0.30,
    cyclicality: 0.55,
    valuationMultiple: 4.0,
    maxEmployees: 160,
    synergySkill: 'mathematics',
    defaultNames: ['Summit Prep', 'Brightpath Academy', 'Meridian Scholars', 'Beacon Learning'],
  },
  {
    id: 'creative-studio',
    name: 'Design & Media Studio',
    industry: 'Creative & Media',
    icon: 'art',
    description: 'Branding, film, and digital creative agency powered by talent and reputation.',
    baseStartupCost: 2_200_000, // $22,000
    baseRevenuePerStaff: 7_200_000,
    baseSalary: 3_600_000,
    marginRatio: 0.32,
    cyclicality: 1.1,
    valuationMultiple: 4.2,
    maxEmployees: 150,
    synergySkill: 'drawing',
    defaultNames: ['Kite & Frame', 'Studio Lumina', 'Canvas Works', 'Monolith Media'],
  },
  {
    id: 'consulting-agency',
    name: 'Advisory & Operations Firm',
    industry: 'Administration',
    icon: 'files',
    description: 'Corporate strategy, HR, and operational consulting for growing enterprises.',
    baseStartupCost: 3_500_000, // $35,000
    baseRevenuePerStaff: 8_800_000,
    baseSalary: 4_400_000,
    marginRatio: 0.34,
    cyclicality: 0.85,
    valuationMultiple: 4.6,
    maxEmployees: 200,
    synergySkill: 'leadership',
    defaultNames: ['Vanguard Partners', 'Crestline Advisory', 'Northstar Group', 'Alder Consulting'],
  },
  {
    id: 'tech-startup',
    name: 'Software & Tech Startup',
    industry: 'Technology',
    icon: 'laptop',
    description: 'High-upside software products with strong scaling leverage and major IPO potential.',
    baseStartupCost: 5_500_000, // $55,000
    baseRevenuePerStaff: 12_500_000,
    baseSalary: 5_800_000,
    marginRatio: 0.38,
    cyclicality: 1.35,
    valuationMultiple: 6.5,
    maxEmployees: 350,
    synergySkill: 'mathematics',
    defaultNames: ['Aether Labs', 'Pulseware Systems', 'Stratos Cloud', 'Vector Dynamics'],
  },
  {
    id: 'law-practice',
    name: 'Legal Practice',
    industry: 'Legal',
    icon: 'court',
    description: 'Boutique corporate and civil litigation practice with strong margins and prestige.',
    baseStartupCost: 6_500_000, // $65,000
    baseRevenuePerStaff: 11_800_000,
    baseSalary: 5_600_000,
    marginRatio: 0.36,
    cyclicality: 0.65,
    valuationMultiple: 4.8,
    maxEmployees: 180,
    synergySkill: 'leadership',
    defaultNames: ['Sterling Legal', 'Harbor & Co. Law', 'Veritas Counsel', 'Crown Litigation'],
  },
  {
    id: 'engineering-workshop',
    name: 'Engineering & Robotics',
    industry: 'Engineering',
    icon: 'settings',
    description: 'Industrial design, hardware prototyping, and precision manufacturing contracts.',
    baseStartupCost: 8_500_000, // $85,000
    baseRevenuePerStaff: 13_000_000,
    baseSalary: 5_500_000,
    marginRatio: 0.33,
    cyclicality: 1.15,
    valuationMultiple: 5.2,
    maxEmployees: 300,
    synergySkill: 'mathematics',
    defaultNames: ['Ironleaf Robotics', 'Apex Precision', 'Kestrel Systems', 'ForgeWorks Eng.'],
  },
  {
    id: 'fintech-firm',
    name: 'Fintech & Wealth Firm',
    industry: 'Finance',
    icon: 'harder',
    description: 'Digital payments, analytics, and asset advisory with huge upside in economic booms.',
    baseStartupCost: 9_500_000, // $95,000
    baseRevenuePerStaff: 14_500_000,
    baseSalary: 6_200_000,
    marginRatio: 0.40,
    cyclicality: 1.45,
    valuationMultiple: 6.0,
    maxEmployees: 300,
    synergySkill: 'mathematics',
    defaultNames: ['Clearledger Capital', 'Aurum FinTech', 'Keystone Markets', 'Meridian Pay'],
  },
  {
    id: 'health-clinic',
    name: 'Private Medical Clinic',
    industry: 'Healthcare',
    icon: 'medical',
    description: 'Outpatient diagnostics, wellness, and specialist care with recession-proof demand.',
    baseStartupCost: 11_000_000, // $110,000
    baseRevenuePerStaff: 13_800_000,
    baseSalary: 6_000_000,
    marginRatio: 0.35,
    cyclicality: 0.45,
    valuationMultiple: 5.5,
    maxEmployees: 260,
    synergySkill: 'leadership',
    defaultNames: ['Solace Health', 'Evergreen Clinic', 'VitaCore Medical', 'Harbor Wellness'],
  },
];

export const businessById = new Map<BusinessTypeId, BusinessTemplate>(
  businessCatalog.map((item) => [item.id, item]),
);

export const businessStageLabels: Record<BusinessStage, string> = {
  micro: 'Micro Venture',
  small: 'Small Business',
  midsize: 'Mid-Size Company',
  enterprise: 'Enterprise',
  public: 'Public Corporation (IPO)',
};

export const pricingLabels: Record<PricingStrategy, { label: string; detail: string; priceFactor: number; demandFactor: number }> = {
  budget: { label: 'Budget', detail: 'Lower prices, higher customer volume, thinner margins.', priceFactor: 0.84, demandFactor: 1.18 },
  balanced: { label: 'Balanced', detail: 'Competitive market pricing with steady volume and margins.', priceFactor: 1.0, demandFactor: 1.0 },
  premium: { label: 'Premium', detail: 'Higher margins when quality & reputation are strong.', priceFactor: 1.24, demandFactor: 0.86 },
};

export const marketingLabels: Record<MarketingTier, { label: string; detail: string; baseCost: number; demandBonus: number; repGain: number }> = {
  none: { label: 'Organic Only', detail: 'Rely on word of mouth ($0/yr).', baseCost: 0, demandBonus: 0, repGain: 0 },
  local: { label: 'Local Campaigns', detail: 'Neighborhood ads and local sponsorships.', baseCost: 450_000, demandBonus: 9, repGain: 2 },
  regional: { label: 'Regional Media', detail: 'City-wide digital, print, and event marketing.', baseCost: 1_800_000, demandBonus: 18, repGain: 4 },
  national: { label: 'National Brand Push', detail: 'Large-scale national advertising campaigns.', baseCost: 6_500_000, demandBonus: 30, repGain: 7 },
};
