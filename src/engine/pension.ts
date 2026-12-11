import { postTransaction } from './journal.ts';
import { indexedCents } from './pricing.ts';
import { national } from './world.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import type { Policy } from '../data/nationalPolicies.ts';
import { countryCities, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { worldForCity } from './internationalWorld.ts';
import type { Life } from './types.ts';
import type { Contact } from './types.ts';
import type { NpcPensionCredit, NpcProfile } from './socialTypes.ts';
import type { PensionCredit } from './wealthTypes.ts';

export const pensionAge = policyForCountry('veyra').pension.eligibilityAge;
export const pensionMinimumYears = policyForCountry('veyra').pension.minimumYears;
export const employeePensionContribution = (gross: number, policy = policyForCountry('veyra').pension) =>
  indexedCents(gross, Math.round(policy.employee * 100));

export function pensionBenefit(policy: Policy['pension'], years: number, average: number, priceIndex: number) {
  if (years < policy.minimumYears) return 0;
  const rate = Math.min(policy.replacementLimit * 100, Math.round(years * policy.accrual * 100));
  const cap = indexedCents(policy.cap, Math.min(16800, priceIndex));
  return Math.min(cap, indexedCents(average, rate));
}

export function npcRetirementReady(person: Contact, profile: NpcProfile, physicallyDemanding: boolean, roll: () => number) {
  const policy = policyForCity(person.city).pension;
  const early = person.age >= policy.voluntaryAge && (person.health < (physicallyDemanding ? 56 : 42) || profile.savings >= 160000);
  return early || (person.age >= policy.normalAge &&
    (person.age >= policy.normalAge + 5 || roll() < .36 + Math.max(0, 65 - person.health) / 180));
}

export function creditNpcPension(profile: NpcProfile, country: CountryId, wages: number, contribution: number, elapsed: number) {
  if (!wages) return;
  const accumulate = (credit?: NpcPensionCredit) => ({ years: (credit?.years ?? 0) + elapsed,
    earnings: (credit?.earnings ?? 0) + wages * elapsed, contributed: (credit?.contributed ?? 0) + contribution * elapsed });
  profile.pension = accumulate(profile.pension);
  if (profile.pensionRegions) profile.pensionRegions = { ...profile.pensionRegions, [country]: accumulate(profile.pensionRegions[country]) };
}

export function npcPensionIncome(person: Contact, profile: NpcProfile, priceIndex: number, life?: Life,
  marketForCity = (city: Contact['city']) => life && worldForCity(life, city)) {
  if (profile.pensionRegions) return (Object.entries(profile.pensionRegions) as [CountryId, NpcPensionCredit][]).reduce((total, [country, credit]) => {
    const policy = policyForCountry(country).pension;
    const world = marketForCity(countryCities(country)[0]!);
    return total + (person.age >= policy.eligibilityAge ?
      pensionBenefit(policy, credit.years, credit.earnings / credit.years, world ? national(world).priceIndex : priceIndex) : 0);
  }, 0);
  const policy = policyForCity(person.city).pension;
  const credit = profile.pension;
  return credit && person.age >= policy.eligibilityAge ? pensionBenefit(policy, credit.years, credit.earnings / credit.years, priceIndex) : 0;
}

function pensionCredits(life: Life) {
  const credits = new Map<CountryId, PensionCredit[]>();
  for (const credit of life.wealth.pension.credits) {
    const country = credit.country ?? 'veyra';
    const entries = credits.get(country);
    if (entries) entries.push(credit);
    else credits.set(country, [credit]);
  }
  return credits;
}

function regionalPensionBenefits(life: Life, claimAge: number) {
  return [...pensionCredits(life)].flatMap(([country, entries]) => {
    const rules = policyForCountry(country).pension;
    if (claimAge < rules.eligibilityAge) return [];
    const recent = entries.slice(-15);
    const average = recent.reduce((sum, credit) => sum + credit.salary, 0) / recent.length;
    const world = worldForCity(life, countryCities(country)[0]!);
    const amount = pensionBenefit(rules, entries.length, average, national(world).priceIndex);
    return amount ? [{ country, amount }] : [];
  });
}

export function pensionEntitlement(life: Life, claimAge = Infinity) {
  return regionalPensionBenefits(life, claimAge).reduce((sum, { amount }) => sum + amount, 0);
}

export function pensionClaimAge(life: Life) {
  const eligible = [...pensionCredits(life)].flatMap(([country, entries]) => {
    const rules = policyForCountry(country).pension;
    return entries.length >= rules.minimumYears ? [rules.eligibilityAge] : [];
  });
  return eligible.length ? Math.min(...eligible) : policyForCity(life.character.city).pension.eligibilityAge;
}

export type PensionEarningsSlice = { country: CountryId; amount: number };

export function multiCountryPensionRates(slices: readonly PensionEarningsSlice[], fallbackCountry: CountryId) {
  const valid = slices.filter(({ amount }) => amount > 0);
  const gross = valid.reduce((sum, { amount }) => sum + amount, 0);
  if (gross <= 0) {
    const policy = policyForCountry(fallbackCountry).pension;
    return { gross: 0, country: fallbackCountry, employeeRate: Math.round(policy.employee * 100), employerRate: Math.round(policy.employer * 100) };
  }
  const byCountry = new Map<CountryId, number>();
  for (const { country, amount } of valid) byCountry.set(country, (byCountry.get(country) ?? 0) + amount);
  let primaryCountry = fallbackCountry;
  let largest = -1;
  let weightedEmployee = 0;
  let weightedEmployer = 0;
  for (const [country, amount] of byCountry) {
    if (amount > largest) {
      largest = amount;
      primaryCountry = country;
    }
    const policy = policyForCountry(country).pension;
    weightedEmployee += amount * Math.round(policy.employee * 100);
    weightedEmployer += amount * Math.round(policy.employer * 100);
  }
  return {
    gross,
    country: primaryCountry,
    employeeRate: Math.round(weightedEmployee / gross),
    employerRate: Math.round(weightedEmployer / gross),
  };
}

export function settlePensionIncome(life: Life, hasWorkEarnings: boolean, elapsedAge: number) {
  const pension = life.wealth.pension;
  pension.lastBenefit = 0;
  if (hasWorkEarnings || life.character.causeOfDeath) return 0;
  if (elapsedAge >= pensionClaimAge(life) && life.career.retiredYear !== null && life.career.retiredYear < life.year) {
    const sources = regionalPensionBenefits(life, elapsedAge);
    const payment = sources.reduce((sum, { amount }) => sum + amount, 0);
    if (payment > 0) {
      pension.lastBenefit = postTransaction(life, 'Annual retirement pension', payment, 'pension-income', undefined, sources);
      pension.benefitsPaid += pension.lastBenefit;
    }
  }
  return pension.lastBenefit;
}

export function settlePensionContribution(
  life: Life, gross: number, country = countryOf(life.character.city), slices?: readonly PensionEarningsSlice[],
) {
  const pension = life.wealth.pension;
  if (gross <= 0 || pension.credits.some((entry) => entry.year === life.year)) return { due: 0, paid: 0 };
  const resolved = slices?.length
    ? multiCountryPensionRates(slices, country)
    : (() => {
      const policy = policyForCountry(country).pension;
      return { gross, country, employeeRate: Math.round(policy.employee * 100), employerRate: Math.round(policy.employer * 100) };
    })();
  if (resolved.gross <= 0) return { due: 0, paid: 0 };
  const rates = { employee: resolved.employeeRate, employer: resolved.employerRate };
  const employer = indexedCents(resolved.gross, rates.employer);
  const employeeDue = indexedCents(resolved.gross, rates.employee);
  if (life.character.bank < employeeDue) return { due: employeeDue, paid: 0 };
  const paid = -postTransaction(life, 'Employee pension contribution', -employeeDue, 'pension-contribution', { kind: 'pension', employer });
  pension.credits.push({ year: life.year, salary: resolved.gross, employee: paid, employer, country: resolved.country, rates });
  return { due: employeeDue, paid };
}

export function settlePension(life: Life, gross: number, elapsedAge: number, country = countryOf(life.character.city), slices?: readonly PensionEarningsSlice[]) {
  if (gross > 0) {
    life.wealth.pension.lastBenefit = 0;
    settlePensionContribution(life, gross, country, slices);
  } else {
    settlePensionIncome(life, false, elapsedAge);
  }
}
