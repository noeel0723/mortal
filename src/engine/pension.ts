import { postTransaction } from './journal.ts';
import { indexedCents } from './pricing.ts';
import { national } from './world.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import type { Policy } from '../data/nationalPolicies.ts';
import { countryOf } from '../data/geography.ts';
import type { Life } from './types.ts';
import type { Contact } from './types.ts';
import type { NpcProfile } from './socialTypes.ts';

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

export function npcPensionIncome(person: Contact, profile: NpcProfile, priceIndex: number) {
  const policy = policyForCity(person.city).pension;
  const credit = profile.pension;
  return credit && person.age >= policy.eligibilityAge ? pensionBenefit(policy, credit.years, credit.earnings / credit.years, priceIndex) : 0;
}

export function pensionEntitlement(life: Life, claimAge = Infinity) {
  const credits = life.wealth.pension.credits;
  if (!credits.length) return 0;
  const last = credits.slice(-15);
  const average = last.reduce((sum, credit) => sum + credit.salary, 0) / last.length;
  const policy = policyForCity(life.character.city).pension;
  const price = national(life.world).priceIndex;
  const legacy = credits.filter(({ country }) => country === undefined).slice(-15);
  const legacyCount = credits.filter(({ country }) => country === undefined).length;
  const legacyAverage = legacy.length ? legacy.reduce((sum, credit) => sum + credit.salary, 0) / legacy.length : 0;
  return Math.max(claimAge >= policy.eligibilityAge ? pensionBenefit(policy, credits.length, average, price) : 0,
    claimAge >= pensionAge ? pensionBenefit(policyForCountry('veyra').pension, legacyCount, legacyAverage, price) : 0);
}

export function pensionClaimAge(life: Life) {
  const age = policyForCity(life.character.city).pension.eligibilityAge;
  const legacy = life.wealth.pension.credits.filter(({ country }) => country === undefined).length >= pensionMinimumYears;
  return legacy ? Math.min(age, pensionAge) : age;
}

export function settlePension(life: Life, gross: number, elapsedAge: number) {
  const pension = life.wealth.pension;
  const country = countryOf(life.character.city);
  const policy = policyForCountry(country).pension;
  pension.lastBenefit = 0;
  if (gross > 0) {
    const rates = { employee: Math.round(policy.employee * 100), employer: Math.round(policy.employer * 100) };
    const employer = indexedCents(gross, rates.employer);
    const employee = -postTransaction(life, 'Employee pension contribution', -employeePensionContribution(gross, policy), 'pension-contribution', { kind: 'pension', employer });
    pension.credits.push({ year: life.year, salary: gross, employee, employer, country, rates });
  } else if (elapsedAge >= pensionClaimAge(life) && life.career.retiredYear !== null && life.career.retiredYear < life.year) {
    const payment = pensionEntitlement(life, elapsedAge);
    pension.lastBenefit = postTransaction(life, 'Annual retirement pension', payment, 'pension-income');
    pension.benefitsPaid += pension.lastBenefit;
  }
}
