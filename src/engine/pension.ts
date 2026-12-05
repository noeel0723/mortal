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

export function npcPensionIncome(person: Contact, profile: NpcProfile, priceIndex: number, life?: Life) {
  if (profile.pensionRegions) return (Object.entries(profile.pensionRegions) as [CountryId, NpcPensionCredit][]).reduce((total, [country, credit]) => {
    const policy = policyForCountry(country).pension;
    const world = life && worldForCity(life, countryCities(country)[0]!);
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

export function settlePension(life: Life, gross: number, elapsedAge: number, country = countryOf(life.character.city)) {
  const pension = life.wealth.pension;
  const policy = policyForCountry(country).pension;
  pension.lastBenefit = 0;
  if (gross > 0) {
    const rates = { employee: Math.round(policy.employee * 100), employer: Math.round(policy.employer * 100) };
    const employer = indexedCents(gross, rates.employer);
    const employee = -postTransaction(life, 'Employee pension contribution', -employeePensionContribution(gross, policy), 'pension-contribution', { kind: 'pension', employer });
    pension.credits.push({ year: life.year, salary: gross, employee, employer, country, rates });
  } else if (elapsedAge >= pensionClaimAge(life) && life.career.retiredYear !== null && life.career.retiredYear < life.year) {
    const sources = regionalPensionBenefits(life, elapsedAge);
    const payment = sources.reduce((sum, { amount }) => sum + amount, 0);
    pension.lastBenefit = postTransaction(life, 'Annual retirement pension', payment, 'pension-income', undefined, sources);
    pension.benefitsPaid += pension.lastBenefit;
  }
}
