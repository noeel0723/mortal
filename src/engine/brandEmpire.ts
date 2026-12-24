import {
  brandDealSpecs,
  personalBrandSpecs,
  publicistSpecs,
} from '../data/brandEmpire.ts';
import { money } from '../i18n/en.ts';
import { ceoIncomeTax } from './business.ts';
import { activeCombatCareer } from './combat.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { ensurePublicFame, isOfficiallyFamous } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { currentSportsContract } from './sportsTypes.ts';
import type {
  BrandDeal,
  BrandDealCategory,
  BrandEmpireAction,
  BrandEmpireState,
  PersonalBrand,
  PersonalBrandCategory,
  PublicistTier,
} from './brandEmpireTypes.ts';
import type { Life } from './types.ts';

export const maxActiveBrandDeals = 2;
export const maxActivePersonalBrands = 2;

export function cloneBrandEmpire(state: BrandEmpireState): BrandEmpireState {
  return {
    ...state,
    deals: state.deals.map((d) => ({ ...d })),
    brands: state.brands.map((b) => ({ ...b })),
  };
}

function ensureBrandEmpire(life: Life): BrandEmpireState {
  return (life.brandEmpire ??= { deals: [], brands: [], publicist: 'none' });
}

export function activeBrandDeals(life: Life): BrandDeal[] {
  return (life.brandEmpire?.deals ?? []).filter((d) => d.active);
}

export function activePersonalBrands(life: Life): PersonalBrand[] {
  return (life.brandEmpire?.brands ?? []).filter((b) => b.active);
}

export function publicistAnnualCost(life: Life, tier: PublicistTier): number {
  const base = publicistSpecs[tier].annualFee;
  return base === 0 ? 0 : wholeDollarCents(localExpense(life.world, life.character.city, base));
}

export function brandDealAnnualQuote(life: Life, category: BrandDealCategory): number {
  const spec = brandDealSpecs[category];
  const fame = life.fame?.fame ?? 0;
  const image = life.fame?.publicImage ?? 55;
  const fameScale = 0.65 + (fame / 100) * 1.15;
  const imageScale = 0.75 + (image / 100) * 0.45;
  const athleteBonus = category === 'athletic-wear' && (currentSportsContract(life) || activeCombatCareer(life)) ? 1.30 : 1.0;
  const raw = Math.round(spec.baseAnnualPay * fameScale * imageScale * athleteBonus);
  return wholeDollarCents(localExpense(life.world, life.character.city, raw));
}

export function personalBrandLaunchCost(life: Life, category: PersonalBrandCategory): number {
  return wholeDollarCents(localExpense(life.world, life.character.city, personalBrandSpecs[category].launchCost));
}

export function personalBrandCampaignCost(life: Life, category: PersonalBrandCategory): number {
  return wholeDollarCents(localExpense(life.world, life.character.city, personalBrandSpecs[category].campaignCost));
}

export function personalBrandAnnualRevenue(life: Life, brand: Pick<PersonalBrand, 'category' | 'lastCampaignYear'>): number {
  const spec = personalBrandSpecs[brand.category];
  const fame = life.fame?.fame ?? 0;
  const image = life.fame?.publicImage ?? 55;
  const hype = life.fame?.hype ?? 40;
  const scandalPenalty = Math.max(0.35, 1 - (life.fame?.scandalHeat ?? 0) * 0.006);
  const fameFactor = Math.max(0.25, Math.pow(Math.max(15, fame) / 50, 1.45));
  const imageFactor = 0.65 + (image / 100) * 0.55;
  const hypeFactor = 0.85 + (hype / 100) * 0.35;
  const campaignBoost = brand.lastCampaignYear === life.year ? 1.35 : 1.0;
  const raw = Math.round(spec.baseAnnualRevenue * fameFactor * imageFactor * hypeFactor * scandalPenalty * campaignBoost);
  return wholeDollarCents(localExpense(life.world, life.character.city, raw));
}

export function personalBrandValuation(life: Life, brand: PersonalBrand): number {
  const annual = personalBrandAnnualRevenue(life, brand);
  const multiple = 4.2 + ((life.fame?.fame ?? 30) / 100) * 1.8;
  return wholeDollarCents(Math.round(annual * multiple));
}

export function totalBrandEmpireAnnualEstimate(life: Life): number {
  const deals = activeBrandDeals(life).reduce((sum, d) => sum + d.annualPay, 0);
  const brands = activePersonalBrands(life).reduce((sum, b) => sum + personalBrandAnnualRevenue(life, b), 0);
  return deals + brands;
}

export function brandEmpireIssue(life: Life, action: BrandEmpireAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';

  if (action.type === 'brand-paparazzi') {
    const hasNotice = life.notices.some((n) => n.details?.kind === 'paparazzi-encounter');
    return hasNotice ? null : 'This paparazzi encounter is no longer active.';
  }

  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.travel?.active) return 'Return home to manage brand contracts.';
  if (!isOfficiallyFamous(life)) return 'Reach 25%+ Fame to unlock Brand Deals & Personal Lines.';

  const fame = life.fame?.fame ?? 0;
  const image = life.fame?.publicImage ?? 55;
  const state = life.brandEmpire;

  switch (action.type) {
    case 'brand-sign-deal': {
      const spec = brandDealSpecs[action.category];
      if (!spec) return 'Choose a valid sponsor category.';
      if (state?.lastDealYear === life.year) return 'You already negotiated a sponsor deal this year.';
      const active = activeBrandDeals(life);
      if (active.length >= maxActiveBrandDeals) {
        return `You can hold at most ${maxActiveBrandDeals} active brand deals at once.`;
      }
      if (active.some((d) => d.category === action.category)) {
        return `You already hold a ${spec.title} ambassador deal.`;
      }
      if (fame < spec.minFame) return `Requires at least ${spec.minFame}% Fame.`;
      if (image < spec.minImage) return `Requires at least ${spec.minImage}% Public Image.`;
      if (life.character.attributes.looks < spec.minLooks) return `Requires at least ${spec.minLooks}% Looks.`;
      if ((life.fame?.scandalHeat ?? 0) >= 70) return 'Cool down your Scandal Heat below 70% before signing sponsors.';
      return null;
    }
    case 'brand-launch': {
      const spec = personalBrandSpecs[action.category];
      if (!spec) return 'Choose a valid personal brand category.';
      const active = activePersonalBrands(life);
      if (active.length >= maxActivePersonalBrands) {
        return `You can run at most ${maxActivePersonalBrands} personal brand lines at once.`;
      }
      if (active.some((b) => b.category === action.category)) {
        return `You already own an active ${spec.title} line.`;
      }
      if (fame < spec.minFame) return `Requires at least ${spec.minFame}% Fame.`;
      const cleanName = action.name.trim();
      if (cleanName.length < 2 || cleanName.length > 36) return 'Enter a brand name (2–36 characters).';
      const cost = personalBrandLaunchCost(life, action.category);
      if (life.character.bank < cost) return `Requires ${money(cost)} to launch this line.`;
      return null;
    }
    case 'brand-campaign': {
      const brand = activePersonalBrands(life).find((b) => b.id === action.id);
      if (!brand) return 'Select an active personal brand.';
      if (brand.lastCampaignYear === life.year) return 'Already ran a promo campaign for this brand this year.';
      const cost = personalBrandCampaignCost(life, brand.category);
      if (life.character.bank < cost) return `Requires ${money(cost)} for this campaign.`;
      return null;
    }
    case 'brand-sell': {
      const brand = activePersonalBrands(life).find((b) => b.id === action.id);
      if (!brand) return 'Select an active personal brand.';
      return null;
    }
    case 'brand-publicist': {
      if ((state?.publicist ?? 'none') === action.tier) return 'This publicist tier is already active.';
      const fee = publicistAnnualCost(life, action.tier);
      if (fee > 0 && life.character.bank < fee) return `Requires ${money(fee)} for annual PR retainer.`;
      return null;
    }
  }
}

export function performBrandEmpireAction(life: Life, action: BrandEmpireAction): string | null {
  const issue = brandEmpireIssue(life, action);
  if (issue) return issue;
  const state = ensureBrandEmpire(life);
  const fameState = ensurePublicFame(life)!;

  switch (action.type) {
    case 'brand-sign-deal': {
      const spec = brandDealSpecs[action.category];
      const rng = npcRandom(life, `brand-deal:${action.category}:${life.year}`, life.year);
      const brandName = spec.brands[rng.integer(0, spec.brands.length - 1)]!;
      const annualPay = brandDealAnnualQuote(life, action.category);
      const signingBonus = wholeDollarCents(Math.round(annualPay * 0.25));
      state.lastDealYear = life.year;

      const deal: BrandDeal = {
        id: `deal-${life.year}-${state.deals.length + 1}`,
        category: action.category,
        brandName,
        annualPay,
        signedYear: life.year,
        endsYear: life.year + spec.years,
        active: true,
      };
      state.deals.push(deal);
      postTransaction(life, `${brandName} signing bonus`, signingBonus, 'employment-bonus');
      const beforeFame = fameState.fame;
      fameState.fame = clamp(fameState.fame + 3);
      fameState.publicImage = clamp(fameState.publicImage + 3);
      fameState.lastActiveYear = life.year;

      const notice = recordNotice(
        life,
        'career',
        `Signed with ${brandName}!`,
        `I became a global ambassador for ${brandName} (${spec.title}) at ${money(annualPay)}/yr for ${spec.years} years, plus a ${money(signingBonus)} signing bonus.`,
        { happiness: 8 },
      );
      notice.meter = resultMeter('Fame', beforeFame, fameState.fame);
      notice.context = { money: { amount: signingBonus, label: 'Signing bonus' } };
      return null;
    }

    case 'brand-launch': {
      const spec = personalBrandSpecs[action.category];
      const cost = personalBrandLaunchCost(life, action.category);
      const cleanName = action.name.trim();
      postTransaction(life, `Launched ${cleanName} (${spec.title})`, -cost, 'other');

      const brand: PersonalBrand = {
        id: `pbrand-${life.year}-${state.brands.length + 1}`,
        category: action.category,
        name: cleanName,
        launchedYear: life.year,
        active: true,
        lifetimeProfit: 0,
      };
      state.brands.push(brand);
      const beforeFame = fameState.fame;
      fameState.fame = clamp(fameState.fame + 4);
      fameState.hype = clamp(fameState.hype + 10);
      fameState.lastActiveYear = life.year;

      const estAnnual = personalBrandAnnualRevenue(life, brand);
      const notice = recordNotice(
        life,
        'career',
        `${cleanName} Launched!`,
        `I launched my ${spec.title.toLowerCase()} line "${cleanName}" for ${money(cost)}. Projected annual sales: ~${money(estAnnual)}/yr.`,
        { happiness: 10 },
      );
      notice.meter = resultMeter('Fame', beforeFame, fameState.fame);
      notice.context = { money: { amount: -cost, label: 'Launch cost' } };
      return null;
    }

    case 'brand-campaign': {
      const brand = activePersonalBrands(life).find((b) => b.id === action.id)!;
      const cost = personalBrandCampaignCost(life, brand.category);
      postTransaction(life, `Promo campaign · ${brand.name}`, -cost, 'other');
      brand.lastCampaignYear = life.year;
      const beforeHype = fameState.hype;
      fameState.hype = clamp(fameState.hype + 14);
      fameState.fame = clamp(fameState.fame + 2);
      fameState.lastActiveYear = life.year;

      const notice = recordNotice(
        life,
        'career',
        `${brand.name} Campaign Live`,
        `Billboards and viral ads for "${brand.name}" boosted this year’s projected sales by +35%.`,
        { happiness: 5 },
      );
      notice.meter = resultMeter('Hype', beforeHype, fameState.hype);
      notice.context = { money: { amount: -cost, label: 'Campaign budget' } };
      return null;
    }

    case 'brand-sell': {
      const brand = activePersonalBrands(life).find((b) => b.id === action.id)!;
      const gross = personalBrandValuation(life, brand);
      const tax = ceoIncomeTax(life.character.city, gross);
      const net = wholeDollarCents(Math.max(100, gross - tax));
      brand.active = false;
      brand.soldYear = life.year;
      brand.saleProceeds = net;
      brand.lifetimeProfit += net;
      postTransaction(life, `Sold brand equity · ${brand.name}`, net, 'asset-sale');

      const notice = recordNotice(
        life,
        'finance',
        `${brand.name} Acquired!`,
        `A global conglomerate acquired "${brand.name}" for ${money(gross)}. I netted ${money(net)} after ${money(tax)} tax.`,
        { happiness: 14, stress: -6 },
      );
      notice.context = { money: { amount: net, label: 'Net acquisition payout' } };
      return null;
    }

    case 'brand-publicist': {
      const fee = publicistAnnualCost(life, action.tier);
      if (fee > 0) postTransaction(life, `${publicistSpecs[action.tier].title} retainer`, -fee, 'other');
      state.publicist = action.tier;
      const spec = publicistSpecs[action.tier];
      if (action.tier !== 'none') {
        fameState.scandalHeat = clamp(fameState.scandalHeat - Math.round(spec.scandalDrop * 0.5));
        fameState.publicImage = clamp(fameState.publicImage + 3);
      }
      recordNotice(
        life,
        'career',
        action.tier === 'none' ? 'Publicist Dismissed' : `${spec.title} Hired`,
        action.tier === 'none'
          ? 'I ended my PR retainer and decided to handle press on my own.'
          : `I hired an ${spec.title} (${money(fee)}/yr) to polish my public image and shield my brand deals.`,
        { stress: action.tier === 'none' ? 1 : -4 },
      );
      return null;
    }

    case 'brand-paparazzi': {
      const idx = life.notices.findIndex((n) => n.details?.kind === 'paparazzi-encounter');
      if (idx >= 0) life.notices.splice(idx, 1);
      const beforeImage = fameState.publicImage;
      if (action.choice === 'smile') {
        fameState.publicImage = clamp(fameState.publicImage + 6);
        fameState.fame = clamp(fameState.fame + 2);
        const notice = recordNotice(
          life,
          'community',
          'Classy Photo Op',
          'I flashed a warm smile and waved for the cameras. Fans praised my effortless grace.',
          { happiness: 3 },
        );
        notice.meter = resultMeter('Public Image', beforeImage, fameState.publicImage);
      } else if (action.choice === 'spicy-quote') {
        fameState.hype = clamp(fameState.hype + 14);
        fameState.fame = clamp(fameState.fame + 4);
        fameState.scandalHeat = clamp(fameState.scandalHeat + 5);
        fameState.followers += Math.round(8_000 + fameState.fame * 600);
        const notice = recordNotice(
          life,
          'community',
          'Viral Soundbite!',
          'My cheeky one-liner trended worldwide within an hour — hype and followers surged!',
          { happiness: 4 },
        );
        notice.meter = resultMeter('Hype', Math.max(0, fameState.hype - 14), fameState.hype);
      } else {
        fameState.scandalHeat = clamp(fameState.scandalHeat + 16);
        fameState.publicImage = clamp(fameState.publicImage - 11);
        fameState.hype = clamp(fameState.hype + 10);
        const notice = recordNotice(
          life,
          'community',
          'Paparazzi Clash',
          'I snapped at the photographers on camera. The clip went viral, heating up tabloid scrutiny.',
          { stress: 6 },
        );
        notice.meter = resultMeter('Public Image', beforeImage, fameState.publicImage);
      }
      return null;
    }
  }
}

export function advanceBrandEmpire(life: Life): void {
  if (life.character.causeOfDeath) return;
  const incarcerated = Boolean(activePrison(life));
  const state = life.brandEmpire;
  const fameState = life.fame;

  if (state) {
    // 1. Publicist retainer & passive scandal cooling
    if (state.publicist !== 'none') {
      const spec = publicistSpecs[state.publicist];
      const fee = publicistAnnualCost(life, state.publicist);
      if (!incarcerated && life.character.bank >= fee) {
        postTransaction(life, `${spec.title} annual retainer`, -fee, 'other');
        if (fameState) {
          fameState.scandalHeat = clamp(fameState.scandalHeat - spec.scandalDrop);
          fameState.publicImage = clamp(fameState.publicImage + spec.imageGain);
        }
      } else if (!incarcerated) {
        state.publicist = 'none';
        record(life, 'career', `My ${spec.title} ended our contract after I couldn’t cover the ${money(fee)} retainer.`);
      }
    }

    // 2. Active Brand Deals — Morals Clause + Annual Payouts
    const shield = publicistSpecs[state.publicist].moralsShield;
    for (const deal of activeBrandDeals(life)) {
      if (incarcerated) {
        deal.active = false;
        deal.endedYear = life.year;
        deal.endReason = 'incarcerated';
        recordNotice(
          life,
          'career',
          'Brand Deal Terminated!',
          `${deal.brandName} immediately terminated my endorsement contract due to incarceration.`,
          { happiness: -8, stress: 6 },
        );
        continue;
      }
      const scandal = fameState?.scandalHeat ?? 0;
      if (scandal >= 60) {
        const dropChance = Math.max(0.10, (0.35 + (scandal - 60) * 0.012) * (1 - shield));
        const rng = npcRandom(life, `morals-clause:${deal.id}:${life.year}`, life.year);
        if (rng.next() < dropChance) {
          deal.active = false;
          deal.endedYear = life.year;
          deal.endReason = 'scandal';
          recordNotice(
            life,
            'career',
            'Brand Deal Terminated!',
            `${deal.brandName} invoked their morals clause and dropped my ${money(deal.annualPay)}/yr contract over recent scandals.`,
            { happiness: -9, stress: 8 },
          );
          continue;
        }
      }
      const tax = ceoIncomeTax(life.character.city, deal.annualPay);
      const net = wholeDollarCents(Math.max(100, deal.annualPay - tax));
      postTransaction(life, `${deal.brandName} ambassador retainer`, net, 'employment-bonus');
      record(life, 'career', `Received ${money(net)} net from my ${deal.brandName} endorsement deal (${money(tax)} tax withheld).`);
      if (life.year >= deal.endsYear) {
        deal.active = false;
        deal.endedYear = life.year;
        deal.endReason = 'expired';
        record(life, 'career', `My ambassador contract with ${deal.brandName} concluded cleanly.`);
      }
    }

    // 3. Personal Brand Lines — Passive Annual Revenue
    if (!incarcerated) {
      for (const brand of activePersonalBrands(life)) {
        const gross = personalBrandAnnualRevenue(life, brand);
        const tax = ceoIncomeTax(life.character.city, gross);
        const net = wholeDollarCents(Math.max(100, gross - tax));
        brand.lifetimeProfit += net;
        postTransaction(life, `${brand.name} annual profits`, net, 'other');
        record(life, 'career', `My personal line "${brand.name}" earned ${money(net)} net profit this year (${money(tax)} tax).`);
      }
    }
  }

  // 4. Annual Paparazzi Encounter for officially famous characters (age 18+)
  if (!incarcerated && life.character.age >= 18 && isOfficiallyFamous(life)) {
    const lastPap = life.brandEmpire?.lastPaparazziYear ?? 0;
    if (lastPap < life.year - 1) {
      const rng = npcRandom(life, `paparazzi:${life.year}`, life.year);
      if (rng.next() < 0.28) {
        const emp = ensureBrandEmpire(life);
        emp.lastPaparazziYear = life.year;
        recordNotice(
          life,
          'community',
          'Paparazzi Swarm!',
          `A pack of paparazzi ambushed me outside a downtown restaurant in ${life.character.city}, shouting provocative questions.`,
        ).details = { kind: 'paparazzi-encounter' };
      }
    }
  }
}
