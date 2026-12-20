import { businessById, marketingLabels, pricingLabels } from '../data/businesses.ts';
import { countryOf } from '../data/geography.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { recordNotice } from './eventNotices.ts';
import { ensurePublicFame } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { seededRandom } from './random.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import { worldForCity } from './internationalWorld.ts';
import { national } from './world.ts';
import { money } from '../i18n/en.ts';
import type {
  BusinessAction,
  BusinessAnnualReport,
  BusinessInvestmentKind,
  BusinessStage,
  BusinessState,
  BusinessTypeId,
  Company,
  MarketingTier,
} from './businessTypes.ts';
import type { Life } from './types.ts';
import type { EconomicRegime, WorldState } from './worldTypes.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export const ipoRequirements = {
  minYears: 3,
  minEnterpriseValue: 4_500_000, // $45,000 operating enterprise value (excludes injected cash)
  minEmployees: 15,
  minReputation: 60,
  publicFloatPercent: 25,
} as const;

const regimeMultipliers: Record<EconomicRegime, number> = {
  boom: 1.22,
  expansion: 1.09,
  recovery: 1.03,
  stagnation: 0.93,
  recession: 0.81,
  crisis: 0.68,
};

export function initialBusiness(): BusinessState {
  return { companies: [] };
}

export function cloneBusiness(state: BusinessState): BusinessState {
  return {
    companies: state.companies.map((company) => ({
      ...company,
      history: company.history.map((entry) => ({ ...entry })),
      ...(company.actionsThisYear ? { actionsThisYear: [...company.actionsThisYear] } : {}),
      ...(company.closed ? { closed: { ...company.closed } } : {}),
    })),
  };
}

export function activeCompany(life: Life): Company | undefined {
  return life.business?.companies.find((company) => !company.closed);
}

export function closedCompanies(life: Life): Company[] {
  return (life.business?.companies ?? []).filter((company) => !!company.closed);
}

export function playerBusinessEquity(life: Life): number {
  const company = activeCompany(life);
  if (!company) return 0;
  return Math.max(0, Math.round((company.valuation * company.ownershipPercent) / 100));
}

export type BusinessMarketMetrics = {
  demand: number;
  competition: number;
  margin: number;
  risk: number;
  opportunity: 'Hot Market' | 'Strong Opportunity' | 'Balanced' | 'Competitive' | 'Tough Market';
  regime: EconomicRegime;
};

export function businessMarketMetrics(life: Life, type: BusinessTypeId, city = life.character.city): BusinessMarketMetrics {
  const template = businessById.get(type)!;
  const world = worldForCity(life, city);
  const macro = national(world);
  const sector = world.industries[template.industry];
  const cityState = world.cities[city];
  const rng = seededRandom((life.seed ^ Math.imul(life.year, 0x2c1b3c6d) ^ type.length * 997 ^ city.length * 131) >>> 0);

  const sectorDemand = cityState?.industryDemand?.[template.industry] ?? sector?.demand ?? 55;
  const regimeShift =
    macro.regime === 'boom' ? 14 :
      macro.regime === 'expansion' ? 6 :
        macro.regime === 'recovery' ? 2 :
          macro.regime === 'stagnation' ? -6 :
            macro.regime === 'recession' ? -13 : -21;
  const demandJitter = rng.integer(-6, 6);
  const demand = clampRange(
    sectorDemand + Math.round(regimeShift * template.cyclicality) + demandJitter,
    12,
    98,
  );

  // Larger cities and higher-employment sectors have fiercer competition
  const pop = cityState?.population ?? 1_500_000;
  const popPressure = Math.min(24, Math.round(Math.log10(Math.max(100_000, pop)) * 4.5 - 15));
  const sectorCrowding = Math.round(((sector?.employment ?? 55) - 50) * 0.45);
  const compJitter = rng.integer(-8, 8);
  const competition = clampRange(
    44 + popPressure + sectorCrowding + Math.round((template.cyclicality - 0.9) * 14) + compJitter,
    14,
    95,
  );

  const margin = clampRange(Math.round((template.marginRatio - 0.14) / 0.30 * 100), 22, 95);
  const macroRisk = macro.regime === 'crisis' ? 18 : macro.regime === 'recession' ? 10 : macro.regime === 'boom' ? -4 : 0;
  const risk = clampRange(Math.round(template.cyclicality * 48) + macroRisk, 15, 95);

  const score = demand - competition * 0.55;
  const opportunity =
    score >= 46 ? 'Hot Market' :
      score >= 34 ? 'Strong Opportunity' :
        score >= 22 ? 'Balanced' :
          score >= 10 ? 'Competitive' : 'Tough Market';

  return { demand, competition, margin, risk, opportunity, regime: macro.regime };
}

export function startupCostQuote(life: Life, type: BusinessTypeId): number {
  const template = businessById.get(type);
  if (!template) return 0;
  return Math.max(25_000, localExpense(life.world, life.character.city, template.baseStartupCost));
}

export function marketingAnnualCost(life: Life, company: Company, tier: MarketingTier = company.marketing): number {
  const base = marketingLabels[tier].baseCost;
  if (!base) return 0;
  const world = worldForCity(life, company.city);
  const scale = 1 + Math.min(2.5, company.employees / 50);
  return Math.round(localExpense(world, company.city, base) * scale);
}

export function investmentActionCost(life: Life, company: Company, kind: BusinessInvestmentKind): number {
  const base = kind === 'r-and-d' ? 24_000 : kind === 'pr' ? 18_000 : 14_000;
  const world = worldForCity(life, company.city);
  const scale = 1 + Math.min(3, company.employees / 35);
  return Math.round(localExpense(world, company.city, base) * scale);
}

export function enterpriseValue(company: Pick<Company, 'valuation' | 'cash'>): number {
  return Math.max(0, company.valuation - Math.max(0, company.cash));
}

export function ceoSalaryCap(company: Pick<Company, 'salaryPerEmployee' | 'employees'>): number {
  const multiplier = 3 + Math.min(7, company.employees * 0.12);
  return Math.max(company.salaryPerEmployee * 3, Math.round(company.salaryPerEmployee * multiplier));
}

export function ceoIncomeTax(city: Company['city'], grossSalary: number): number {
  if (grossSalary <= 0) return 0;
  const { brackets } = policyForCity(city).tax;
  let tax = 0;
  for (let index = 0; index < brackets.length; index++) {
    const [from, percent] = brackets[index]!;
    const next = brackets[index + 1]?.[0] ?? Infinity;
    if (grossSalary <= from) break;
    const slice = Math.min(grossSalary, next) - from;
    tax += Math.round((slice * percent) / 100);
  }
  return Math.max(0, Math.min(grossSalary, tax));
}

export function ceoWeeklyHours(company: Pick<Company, 'stage' | 'employees'>): number {
  if (company.stage === 'public' || company.stage === 'enterprise' || company.employees >= 50) return 46;
  if (company.stage === 'midsize' || company.employees >= 15) return 42;
  if (company.stage === 'small' || company.employees >= 5) return 38;
  return 32;
}

export function isRemoteHq(life: Life, company: Pick<Company, 'city' | 'country'>): 'same-city' | 'domestic-remote' | 'international-remote' {
  if (company.city === life.character.city) return 'same-city';
  return company.country === countryOf(life.character.city) ? 'domestic-remote' : 'international-remote';
}

export function relocateHqCost(life: Life, company: Company): number {
  const remote = isRemoteHq(life, company);
  if (remote === 'same-city') return 0;
  const base = remote === 'international-remote' ? 65_000 : 25_000;
  const scale = 1 + Math.min(3, company.employees / 30);
  return Math.round(localExpense(life.world, life.character.city, base) * scale);
}

export function stageForCompany(company: Pick<Company, 'public' | 'employees' | 'valuation' | 'cash'>): BusinessStage {
  if (company.public) return 'public';
  const ev = enterpriseValue(company);
  if (company.employees >= 50 || ev >= 8_000_000) return 'enterprise';
  if (company.employees >= 15 || ev >= 2_200_000) return 'midsize';
  if (company.employees >= 5 || ev >= 600_000) return 'small';
  return 'micro';
}

export function computeValuation(company: Company, latestRevenue: number, latestProfit: number): number {
  const template = businessById.get(company.type)!;
  const profitBase = Math.max(0, latestProfit) * template.valuationMultiple;
  const revenueBase = Math.max(0, latestRevenue) * 0.48;
  const brandMultiplier = 0.72 + (company.reputation / 100) * 0.48 + (company.quality / 100) * 0.25;
  const publicPremium = company.public ? 1.32 : 1.0;
  const operatingValue = Math.round(Math.max(profitBase, revenueBase) * brandMultiplier * publicPremium);
  return Math.max(0, operatingValue + Math.max(0, company.cash));
}

export function exitOfferQuote(life: Life, company: Company): number {
  const world = worldForCity(life, company.city);
  const regime = national(world).regime;
  const marketFactor = regime === 'boom' ? 1.12 : regime === 'expansion' ? 1.05 : regime === 'crisis' ? 0.76 : regime === 'recession' ? 0.85 : 0.96;
  const operatingValue = enterpriseValue(company);
  const cashReserve = Math.max(0, company.cash);
  const grossExit = operatingValue * marketFactor + cashReserve;
  return Math.max(0, Math.round((grossExit * company.ownershipPercent) / 100));
}

export function ipoIssue(life: Life, company: Company): string | null {
  if (company.closed) return 'This company is no longer active.';
  if (company.public) return 'This company is already publicly traded.';
  const yearsOperating = life.year - company.foundedYear;
  if (yearsOperating < ipoRequirements.minYears) {
    return `Operate for at least ${ipoRequirements.minYears} years before an IPO (${yearsOperating}/${ipoRequirements.minYears} yrs).`;
  }
  const ev = enterpriseValue(company);
  if (ev < ipoRequirements.minEnterpriseValue) {
    return `Operating valuation (excluding cash reserves) must reach ${money(ipoRequirements.minEnterpriseValue)} for an IPO (currently ${money(ev)}).`;
  }
  if (company.employees < ipoRequirements.minEmployees) {
    return `Hire at least ${ipoRequirements.minEmployees} employees before going public.`;
  }
  if (company.reputation < ipoRequirements.minReputation) {
    return `Brand reputation must be at least ${ipoRequirements.minReputation}% for an IPO.`;
  }
  const latest = company.history.at(-1);
  if (!latest || latest.netProfit <= 0) {
    return 'Record a profitable year before filing for an IPO.';
  }
  return null;
}

function noteUsedThisYear(company: Company, year: number, key: string): boolean {
  if (company.lastActionYear !== year) {
    company.lastActionYear = year;
    company.actionsThisYear = [];
  }
  if (company.actionsThisYear?.includes(key)) return true;
  company.actionsThisYear = [...(company.actionsThisYear ?? []), key];
  return false;
}

export function hasUsedBusinessAction(company: Company, year: number, key: string): boolean {
  return company.lastActionYear === year && !!company.actionsThisYear?.includes(key);
}

export function businessActionIssue(life: Life, action: BusinessAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (activePrison(life)) return 'You cannot manage a business while incarcerated.';
  if (life.character.age < 18) return 'You must be at least 18 to found or run a business.';

  const company = activeCompany(life);

  if (action.type === 'found-business') {
    if (company) return `You already run ${company.name}. Sell or close it before founding another company.`;
    const template = businessById.get(action.businessType);
    if (!template) return 'Choose a valid business sector.';
    const trimmed = action.name.trim();
    if (trimmed.length < 2 || trimmed.length > 48) return 'Enter a company name between 2 and 48 characters.';
    const minCapital = startupCostQuote(life, action.businessType);
    if (!Number.isSafeInteger(action.capital) || action.capital < minCapital) {
      return `Startup capital must be at least ${money(minCapital)}.`;
    }
    if (action.capital > life.character.bank) return 'Your bank balance does not cover this startup capital.';
    return null;
  }

  if (!company) return 'You do not currently own an active company.';

  switch (action.type) {
    case 'business-staff': {
      const template = businessById.get(company.type)!;
      if (!Number.isInteger(action.count) || action.count < 1 || action.count > 25) return 'Choose between 1 and 25 staff.';
      if (action.mode === 'hire') {
        if (company.employees + action.count > template.maxEmployees) {
          return `Maximum headcount for this company is ${template.maxEmployees} employees.`;
        }
        const hiringCost = Math.round(company.salaryPerEmployee * 0.15) * action.count;
        if (hiringCost > company.cash) return `Company cash needs ${money(hiringCost)} for onboarding costs.`;
      } else if (company.employees - action.count < 1) {
        return 'Keep at least 1 employee to operate the company.';
      }
      return null;
    }
    case 'business-pay': {
      if (hasUsedBusinessAction(company, life.year, 'pay')) return 'You already adjusted employee compensation this year.';
      if (action.direction === 'cut' && company.salaryPerEmployee <= 30_000) return 'Employee pay is already at the legal minimum.';
      return null;
    }
    case 'business-strategy':
      return null;
    case 'business-invest': {
      if (hasUsedBusinessAction(company, life.year, `invest:${action.kind}`)) {
        return 'You already completed this investment initiative this year.';
      }
      const cost = investmentActionCost(life, company, action.kind);
      if (cost > company.cash) return `Company treasury needs ${money(cost)} for this initiative.`;
      return null;
    }
    case 'business-finance': {
      if (!Number.isSafeInteger(action.amount) || action.amount < 1_000) return 'Enter at least $10.';
      if (action.mode === 'inject') {
        if (action.amount > life.character.bank) return 'Your personal bank balance does not cover this capital injection.';
      } else {
        if (action.amount > company.cash) return 'Company treasury does not have enough cash for this dividend.';
      }
      return null;
    }
    case 'business-ceo-salary': {
      const cap = ceoSalaryCap(company);
      if (!Number.isSafeInteger(action.amount) || action.amount < 0 || action.amount > cap) {
        return `Annual CEO salary must be between $0 and ${money(cap)} for a company of this size.`;
      }
      return null;
    }
    case 'business-relocate': {
      if (isRemoteHq(life, company) === 'same-city') return `${company.name} is already headquartered in ${life.character.city}.`;
      const cost = relocateHqCost(life, company);
      if (cost > company.cash) return `Company treasury needs ${money(cost)} to relocate headquarters to ${life.character.city}.`;
      return null;
    }
    case 'business-ipo':
      return ipoIssue(life, company);
    case 'business-exit':
      return null;
  }
}

export function performBusinessAction(life: Life, action: BusinessAction): string | null {
  const issue = businessActionIssue(life, action);
  if (issue) return issue;
  if (!life.business) life.business = initialBusiness();

  if (action.type === 'found-business') {
    const template = businessById.get(action.businessType)!;
    const minCost = startupCostQuote(life, action.businessType);
    const setupFees = Math.round(minCost * 0.35);
    const startingCash = Math.max(0, action.capital - setupFees);
    const world = life.world;
    const baseSalary = Math.max(35_000, localExpense(world, life.character.city, template.baseSalary));
    const trimmedName = action.name.trim();
    const id = `biz-${life.year}-${life.business.companies.length + 1}-${template.id}`;

    const company: Company = {
      id,
      name: trimmedName,
      type: template.id,
      industry: template.industry,
      city: life.character.city,
      country: countryOf(life.character.city),
      foundedYear: life.year,
      stage: 'micro',
      public: false,
      ownershipPercent: 100,
      cash: startingCash,
      employees: 2,
      salaryPerEmployee: baseSalary,
      quality: clampRange(48 + Math.round(life.character.attributes.smarts * 0.22), 35, 78),
      morale: 74,
      reputation: clampRange(28 + Math.round(life.character.attributes.reputation * 0.35), 20, 68),
      pricing: 'balanced',
      marketing: 'local',
      ceoSalary: Math.round(baseSalary * 0.8),
      totalDividendsPaid: 0,
      totalRevenue: 0,
      totalProfit: 0,
      valuation: Math.max(minCost, action.capital),
      insolventYears: 0,
      history: [],
    };
    company.stage = stageForCompany(company);
    life.business.companies.push(company);

    postTransaction(life, `Founded ${trimmedName} (startup capital)`, -action.capital, 'business-capital');
    life.character.attributes.reputation = clamp(life.character.attributes.reputation + 4);
    life.character.attributes.happiness = clamp(life.character.attributes.happiness + 4);
    incidentalPractice(life, 'leadership', 3, 85);
    recordNotice(
      life,
      'career',
      'Company Founded',
      `I founded ${trimmedName}, a ${template.name.toLowerCase()} in ${life.character.city}, with ${money(action.capital)} in startup capital (${money(startingCash)} working treasury).`,
    );
    return null;
  }

  const company = activeCompany(life)!;

  switch (action.type) {
    case 'business-staff': {
      if (action.mode === 'hire') {
        const hiringCost = Math.round(company.salaryPerEmployee * 0.15) * action.count;
        company.cash -= hiringCost;
        company.employees += action.count;
        company.morale = clampRange(company.morale + 2, 0, 100);
        company.stage = stageForCompany(company);
        recordNotice(
          life,
          'career',
          'Team Expanded',
          `I hired ${action.count} new ${action.count === 1 ? 'employee' : 'employees'} at ${company.name} (now ${company.employees} staff; onboarding cost ${money(hiringCost)}).`,
        );
      } else {
        company.employees -= action.count;
        company.morale = clampRange(company.morale - Math.min(18, 4 + action.count * 2), 0, 100);
        company.reputation = clampRange(company.reputation - Math.min(8, Math.ceil(action.count / 2)), 0, 100);
        company.stage = stageForCompany(company);
        recordNotice(
          life,
          'career',
          'Staff Reduction',
          `I laid off ${action.count} ${action.count === 1 ? 'employee' : 'employees'} at ${company.name} to trim payroll (now ${company.employees} staff).`,
        );
      }
      return null;
    }
    case 'business-pay': {
      noteUsedThisYear(company, life.year, 'pay');
      if (action.direction === 'raise') {
        company.salaryPerEmployee = Math.round(company.salaryPerEmployee * 1.1);
        company.morale = clampRange(company.morale + 10, 0, 100);
        company.quality = clampRange(company.quality + 2, 0, 100);
        recordNotice(life, 'career', 'Raises Approved', `I raised average employee pay at ${company.name} to ${money(company.salaryPerEmployee)}/yr, lifting morale.`);
      } else {
        company.salaryPerEmployee = Math.max(30_000, Math.round(company.salaryPerEmployee * 0.9));
        company.morale = clampRange(company.morale - 12, 0, 100);
        recordNotice(life, 'career', 'Pay Cut Announced', `I cut average employee pay at ${company.name} to ${money(company.salaryPerEmployee)}/yr, hurting morale.`);
      }
      return null;
    }
    case 'business-strategy': {
      if (action.pricing) company.pricing = action.pricing;
      if (action.marketing) company.marketing = action.marketing;
      recordNotice(
        life,
        'career',
        'Strategy Updated',
        `I updated ${company.name}’s strategy: ${pricingLabels[company.pricing].label} pricing and ${marketingLabels[company.marketing].label.toLowerCase()} marketing.`,
      );
      return null;
    }
    case 'business-invest': {
      const cost = investmentActionCost(life, company, action.kind);
      noteUsedThisYear(company, life.year, `invest:${action.kind}`);
      company.cash -= cost;
      if (action.kind === 'r-and-d') {
        company.quality = clampRange(company.quality + 8, 0, 100);
        recordNotice(life, 'career', 'R&D Investment', `I invested ${money(cost)} from ${company.name} into product quality and R&D (Quality now ${company.quality}%).`);
      } else if (action.kind === 'culture') {
        company.morale = clampRange(company.morale + 12, 0, 100);
        recordNotice(life, 'career', 'Team Culture Boost', `I spent ${money(cost)} on team benefits and culture at ${company.name} (Morale now ${company.morale}%).`);
      } else {
        company.reputation = clampRange(company.reputation + 8, 0, 100);
        life.character.attributes.reputation = clamp(life.character.attributes.reputation + 2);
        recordNotice(life, 'career', 'Brand Campaign', `I invested ${money(cost)} in a PR campaign for ${company.name} (Brand reputation now ${company.reputation}%).`);
      }
      return null;
    }
    case 'business-finance': {
      if (action.mode === 'inject') {
        postTransaction(life, `Capital injection into ${company.name}`, -action.amount, 'business-capital');
        company.cash += action.amount;
        company.valuation += action.amount;
        recordNotice(life, 'finance', 'Capital Injected', `I transferred ${money(action.amount)} from personal funds into ${company.name}’s treasury.`);
      } else {
        const grossOwnerShare = Math.round((action.amount * company.ownershipPercent) / 100);
        const dividendTax = Math.round(grossOwnerShare * 0.15);
        const netToOwner = Math.max(0, grossOwnerShare - dividendTax);
        company.cash -= action.amount;
        company.totalDividendsPaid += netToOwner;
        company.valuation = Math.max(0, company.valuation - action.amount);
        if (netToOwner > 0) {
          postTransaction(life, `Dividend payout from ${company.name}`, netToOwner, 'business-income');
        }
        recordNotice(
          life,
          'finance',
          'Dividend Paid',
          `${company.name} distributed ${money(action.amount)} in dividends. I received ${money(netToOwner)} after 15% dividend tax.`,
        );
      }
      return null;
    }
    case 'business-ceo-salary': {
      company.ceoSalary = action.amount;
      recordNotice(
        life,
        'career',
        'CEO Compensation Set',
        `I set my annual CEO salary at ${company.name} to ${money(action.amount)}/yr (subject to personal income tax).`,
      );
      return null;
    }
    case 'business-relocate': {
      const cost = relocateHqCost(life, company);
      const oldCity = company.city;
      company.cash -= cost;
      company.city = life.character.city;
      company.country = countryOf(life.character.city);
      company.valuation = Math.max(0, company.valuation - cost);
      recordNotice(
        life,
        'career',
        'Headquarters Relocated',
        `I relocated ${company.name}’s headquarters from ${oldCity} to ${company.city} for ${money(cost)}.`,
      );
      return null;
    }
    case 'business-ipo': {
      const floatPct = ipoRequirements.publicFloatPercent;
      const ipoGross = Math.round((company.valuation * floatPct) / 100);
      const treasuryProceeds = Math.round(ipoGross * 0.7);
      const founderProceeds = Math.round(ipoGross * 0.3);
      company.public = true;
      company.ipoYear = life.year;
      company.ownershipPercent = Math.max(51, company.ownershipPercent - floatPct);
      company.cash += treasuryProceeds;
      company.reputation = clampRange(company.reputation + 12, 0, 100);
      const latest = company.history.at(-1);
      company.valuation = computeValuation(company, latest?.revenue ?? company.valuation, latest?.netProfit ?? 0);
      company.stage = stageForCompany(company);
      if (founderProceeds > 0) {
        postTransaction(life, `${company.name} IPO founder proceeds`, founderProceeds, 'business-exit');
      }
      life.character.attributes.reputation = clamp(life.character.attributes.reputation + 14);
      life.character.attributes.happiness = clamp(life.character.attributes.happiness + 10);
      const ceoFame = ensurePublicFame(life);
      if (ceoFame) {
        ceoFame.fame = clamp(ceoFame.fame + 28);
        ceoFame.hype = clamp(ceoFame.hype + 22);
        ceoFame.followers += 35_000;
        ceoFame.lastActiveYear = life.year;
      }
      recordNotice(
        life,
        'finance',
        'Company Went Public (IPO)',
        `${company.name} completed its Initial Public Offering! ${money(treasuryProceeds)} entered company reserves and I received ${money(founderProceeds)} personally while keeping ${company.ownershipPercent}% ownership.`,
      );
      return null;
    }
    case 'business-exit': {
      if (action.mode === 'sell') {
        const grossOffer = exitOfferQuote(life, company);
        const capitalGainsTax = Math.round(grossOffer * 0.15);
        const netProceeds = Math.max(0, grossOffer - capitalGainsTax);
        company.closed = { year: life.year, reason: 'sold', proceeds: netProceeds };
        if (netProceeds > 0) {
          postTransaction(life, `Sold ${company.name}`, netProceeds, 'business-exit');
        }
        life.character.attributes.reputation = clamp(life.character.attributes.reputation + 6);
        life.character.attributes.happiness = clamp(life.character.attributes.happiness + 6);
        recordNotice(
          life,
          'finance',
          'Company Sold',
          `I sold my ${company.ownershipPercent}% stake in ${company.name} for ${money(grossOffer)} (${money(netProceeds)} net after capital gains tax).`,
        );
      } else {
        const liquidated = Math.max(0, Math.round((Math.max(0, company.cash) * company.ownershipPercent) / 100));
        company.closed = { year: life.year, reason: 'liquidated', proceeds: liquidated };
        if (liquidated > 0) {
          postTransaction(life, `Liquidated ${company.name}`, liquidated, 'business-exit');
        }
        recordNotice(
          life,
          'career',
          'Company Closed',
          `I wound down ${company.name} and closed operations${liquidated > 0 ? `, recovering ${money(liquidated)} from remaining reserves` : ''}.`,
        );
      }
      return null;
    }
  }
}

export function advanceBusiness(life: Life, elapsedWorld: WorldState): void {
  const company = activeCompany(life);
  if (!company || life.character.causeOfDeath) return;

  const template = businessById.get(company.type)!;
  const world = company.country === countryOf(life.character.city)
    ? elapsedWorld
    : (life.international?.archivedWorlds[company.country] ?? elapsedWorld);
  const macro = national(world);
  const random = seededRandom((life.seed ^ Math.imul(life.year, 0x517cc1b7) ^ company.employees) >>> 0);

  // Market & demand score (0–100) incorporating live demand & competition
  const market = businessMarketMetrics(life, company.type, company.city);
  const pricing = pricingLabels[company.pricing];
  const marketing = marketingLabels[company.marketing];
  const regimeFactor = 1 + (regimeMultipliers[macro.regime] - 1) * template.cyclicality;
  const ceoLeadership = skillAt(life, 'leadership').proficiency;
  const synergySkill = skillAt(life, template.synergySkill).proficiency;
  const ceoSkillFactor = 0.85 + (life.character.attributes.smarts * 0.002) + (life.character.attributes.charisma * 0.0015) +
    (ceoLeadership * 0.0022) + (synergySkill * 0.0018);

  // Juggling a full-time job, remote HQ, or incarceration lowers CEO execution
  const remoteStatus = isRemoteHq(life, company);
  const remoteFactor = remoteStatus === 'international-remote' ? 0.85 : remoteStatus === 'domestic-remote' ? 0.90 : 1.0;
  const distracted = (activePrison(life) ? 0.58 : (life.career.current?.hours ?? 0) >= 35 ? 0.84 : 1.0) * remoteFactor;

  // Premium pricing works great with high quality/reputation, poorly with low quality
  const qualityFit = company.pricing === 'premium'
    ? (company.quality >= 65 ? 1.08 : 0.78)
    : company.pricing === 'budget' ? 1.04 : 1.0;

  // Competition puts pressure on sales unless brand reputation & quality outshine rivals
  const competitionPressure = (market.competition - 50) * 0.24 - ((company.reputation + company.quality) / 2 - 50) * 0.12;
  const demandScore = clampRange(
    market.demand * 0.50 + company.reputation * 0.28 + company.quality * 0.22 + marketing.demandBonus * 0.5 - competitionPressure,
    12,
    100,
  );
  const demandMultiplier = (0.48 + (demandScore / 100) * 0.92) * pricing.demandFactor * qualityFit;
  const moraleProductivity = 0.70 + (company.morale / 100) * 0.45;
  const noise = 0.94 + random.next() * 0.12;

  // Economy-scaled revenue per employee
  const localRevPerStaff = localExpense(world, company.city, template.baseRevenuePerStaff);
  // Diminishing scale factor for very large teams keeps numbers realistic
  const effectiveStaff = company.employees <= 20
    ? company.employees
    : 20 + Math.pow(company.employees - 20, 0.92);

  const revenue = Math.max(
    0,
    Math.round(
      effectiveStaff * localRevPerStaff * pricing.priceFactor * demandMultiplier *
      moraleProductivity * regimeFactor * ceoSkillFactor * distracted * noise,
    ),
  );

  const effectiveCeoSalary = Math.min(company.ceoSalary, ceoSalaryCap(company));
  const payroll = company.employees * company.salaryPerEmployee + effectiveCeoSalary;
  const operatingOverheadRatio = Math.max(0.22, 1 - template.marginRatio - 0.36);
  const operatingCost = Math.round(revenue * operatingOverheadRatio + localExpense(world, company.city, 15_000));
  const marketingCost = marketingAnnualCost(life, company);
  const preTaxProfit = revenue - payroll - operatingCost - marketingCost;
  const policy = policyForCity(company.city);
  const corpTaxRate = Math.min(0.32, Math.max(0.15, (policy.tax.brackets[1]?.[1] ?? 22) / 100));
  const tax = preTaxProfit > 0 ? Math.round(preTaxProfit * corpTaxRate) : 0;
  const netProfit = preTaxProfit - tax;

  // Pay CEO salary to personal bank (with personal income tax withheld) if company can afford it
  let paidCeoSalary = 0;
  if (effectiveCeoSalary > 0 && company.cash + netProfit + effectiveCeoSalary >= 0) {
    paidCeoSalary = effectiveCeoSalary;
    postTransaction(life, `CEO salary from ${company.name}`, paidCeoSalary, 'business-income');
    const personalTax = ceoIncomeTax(life.character.city, paidCeoSalary);
    if (personalTax > 0) {
      postTransaction(life, `Income tax on CEO salary (${company.name})`, -personalTax, 'tax');
    }
  }

  // Update company treasury (if CEO salary couldn't be paid, add it back to cash)
  const cashDelta = netProfit + (effectiveCeoSalary - paidCeoSalary);
  company.cash += cashDelta;
  company.totalRevenue += revenue;
  company.totalProfit += netProfit;

  // Organic drift in morale, reputation, quality
  const repDrift = Math.round((company.quality - 55) / 20) + Math.round(marketing.repGain * 0.5) + (netProfit > 0 ? 1 : -2);
  company.reputation = clampRange(company.reputation + repDrift, 5, 100);
  const moraleDrift = (netProfit > 0 ? 1 : -3) + (company.employees > 40 ? -1 : 0);
  company.morale = clampRange(company.morale + moraleDrift, 10, 100);
  company.quality = clampRange(company.quality + (company.morale >= 70 ? 1 : company.morale < 40 ? -2 : 0), 10, 100);

  company.valuation = computeValuation(company, revenue, netProfit);
  company.stage = stageForCompany(company);

  const report: BusinessAnnualReport = {
    year: life.year,
    revenue,
    payroll,
    operatingCost,
    marketingCost,
    tax,
    netProfit,
    cashAfter: company.cash,
    valuation: company.valuation,
    employees: company.employees,
    morale: company.morale,
    reputation: company.reputation,
    demand: demandScore,
    regime: macro.regime,
  };
  company.history = [...company.history.slice(-14), report];

  // CEO personal growth & workload stress
  incidentalPractice(life, 'leadership', 2, 85);
  incidentalPractice(life, template.synergySkill, 1, 80);
  const scaleStress = company.employees >= 50 ? 3 : company.employees >= 20 ? 2 : 0;
  const jugglingStress = (life.career.current?.hours ?? 0) >= 35 ? 4 : 0;
  const totalStressDelta = scaleStress + jugglingStress + (netProfit < 0 ? 4 : 0);
  if (totalStressDelta > 0) {
    life.character.attributes.stress = clamp(life.character.attributes.stress + totalStressDelta);
  }
  if (netProfit > 0) {
    life.character.attributes.reputation = clamp(life.character.attributes.reputation + (company.public ? 2 : 1));
  }

  // Bankruptcy check
  if (company.cash < 0) {
    company.insolventYears += 1;
    const severeDeficit = company.cash < -Math.max(80_000, Math.round(operatingCost * 0.5));
    if (company.insolventYears >= 2 || severeDeficit) {
      company.closed = { year: life.year, reason: 'bankrupt', proceeds: 0 };
      company.valuation = 0;
      life.character.attributes.happiness = clamp(life.character.attributes.happiness - 10);
      life.character.attributes.stress = clamp(life.character.attributes.stress + 8);
      life.character.attributes.reputation = clamp(life.character.attributes.reputation - 6);
      recordNotice(
        life,
        'finance',
        'Company Bankrupt',
        `${company.name} ran out of reserves (${money(company.cash)}) and declared bankruptcy in ${life.year}.`,
      );
      return;
    }
    record(
      life,
      'finance',
      `${company.name} posted a loss of ${money(Math.abs(netProfit))} and slipped into deficit (${money(company.cash)}). Inject capital or cut costs to avoid bankruptcy.`,
    );
  } else {
    company.insolventYears = 0;
    if (company.history.length === 1 || Math.abs(netProfit) >= 250_000) {
      record(
        life,
        'finance',
        `${company.name} finished ${life.year} with ${money(revenue)} in revenue and ${netProfit >= 0 ? `${money(netProfit)} net profit` : `a ${money(Math.abs(netProfit))} loss`} (valuation ${money(company.valuation)}).`,
      );
    }
  }
}

export function closeBusinessOnDeath(life: Life): void {
  const company = activeCompany(life);
  if (!company) return;
  // Keep company open in snapshot until inherited or archived; record valuation already accounts for equity.
  company.lastActionYear = life.year;
  company.actionsThisYear = [];
}

export function inheritCompanyForHeir(company: Company, fromName: string, year: number): Company {
  return {
    ...company,
    id: `biz-inherited-${year}-${company.type}`,
    inheritedFrom: fromName,
    cash: Math.max(0, company.cash),
    insolventYears: 0,
    history: company.history.slice(-10).map((entry) => ({ ...entry })),
    lastActionYear: year,
    actionsThisYear: [],
    closed: undefined,
  };
}
