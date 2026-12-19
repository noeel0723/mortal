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

// Calibrated to Mortal's compressed currency scale (100 cents = $1.00):
// Full-time job salaries are $480–$2,220/yr, starter homes are $420, luxury estates are $24k–$125k.
export const businessCatalog: readonly BusinessTemplate[] = [
  {
    id: 'cafe',
    name: 'Café & Roastery',
    industry: 'Hospitality',
    icon: 'coffee',
    description: 'An approachable neighborhood café with steady foot traffic and warm local loyalty.',
    baseStartupCost: 65_000, // $650
    baseRevenuePerStaff: 112_000,
    baseSalary: 52_000,
    marginRatio: 0.24,
    cyclicality: 0.9,
    valuationMultiple: 3.5,
    maxEmployees: 180,
    synergySkill: 'cooking',
    defaultNames: ['Amber Roast', 'Morning Bean Co.', 'Hearth & Brew', 'Velvet Cup'],
  },
  {
    id: 'tutoring-academy',
    name: 'Learning Academy',
    industry: 'Education',
    icon: 'school',
    description: 'Test prep, tutoring, and professional workshops with resilient year-round demand.',
    baseStartupCost: 85_000, // $850
    baseRevenuePerStaff: 158_000,
    baseSalary: 74_000,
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
    baseStartupCost: 110_000, // $1,100
    baseRevenuePerStaff: 172_000,
    baseSalary: 78_000,
    marginRatio: 0.32,
    cyclicality: 1.1,
    valuationMultiple: 4.2,
    maxEmployees: 150,
    synergySkill: 'drawing',
    defaultNames: ['Kite & Frame', 'Studio Lumina', 'Canvas Works', 'Monolith Media'],
  },
  {
    id: 'retail-boutique',
    name: 'Retail Boutique',
    industry: 'Retail',
    icon: 'cart',
    description: 'Curated lifestyle and apparel retail that scales into multi-location storefronts.',
    baseStartupCost: 125_000, // $1,250
    baseRevenuePerStaff: 126_000,
    baseSalary: 56_000,
    marginRatio: 0.26,
    cyclicality: 1.15,
    valuationMultiple: 3.6,
    maxEmployees: 220,
    synergySkill: 'leadership',
    defaultNames: ['Loom & Line', 'Nordic Thread', 'Solstice Goods', 'Atelier Goods'],
  },
  {
    id: 'consulting-agency',
    name: 'Advisory & Operations Firm',
    industry: 'Administration',
    icon: 'files',
    description: 'Corporate strategy, HR, and operational consulting for growing enterprises.',
    baseStartupCost: 180_000, // $1,800
    baseRevenuePerStaff: 205_000,
    baseSalary: 92_000,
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
    baseStartupCost: 280_000, // $2,800
    baseRevenuePerStaff: 275_000,
    baseSalary: 112_000,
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
    baseStartupCost: 340_000, // $3,400
    baseRevenuePerStaff: 260_000,
    baseSalary: 118_000,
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
    baseStartupCost: 450_000, // $4,500
    baseRevenuePerStaff: 255_000,
    baseSalary: 108_000,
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
    baseStartupCost: 520_000, // $5,200
    baseRevenuePerStaff: 300_000,
    baseSalary: 122_000,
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
    baseStartupCost: 620_000, // $6,200
    baseRevenuePerStaff: 265_000,
    baseSalary: 116_000,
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
  local: { label: 'Local Campaigns', detail: 'Neighborhood ads and local sponsorships.', baseCost: 18_000, demandBonus: 9, repGain: 2 },
  regional: { label: 'Regional Media', detail: 'City-wide digital, print, and event marketing.', baseCost: 75_000, demandBonus: 18, repGain: 4 },
  national: { label: 'National Brand Push', detail: 'Large-scale national advertising campaigns.', baseCost: 260_000, demandBonus: 30, repGain: 7 },
};
