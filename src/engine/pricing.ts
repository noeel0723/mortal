import { countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { cityEconomies } from '../data/cityEconomies.ts';
import { employerById } from '../data/employers.ts';
import { institutionById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { legacyJobSalaryBands } from '../data/jobs.ts';
import type { Job } from '../data/jobs.ts';
import type { City } from './types.ts';
import { national } from './world.ts';
import { indexBase, worldBounds } from './worldTypes.ts';
import type { WorldState } from './worldTypes.ts';
import { destinationEconomy } from './travelEconomy.ts';

export const salaryFactorBounds = [1800, 32000] as const;

export const countryWageMultipliers: Record<CountryId, number> = {
  us: 1.05,
  au: 0.98,
  de: 0.92,
  gb: 0.90,
  fr: 0.85,
  veyra: 0.85,
  jp: 0.76,
  kr: 0.72,
  it: 0.65,
  cn: 0.50,
  id: 0.28,
};

export function indexedCents(base: number, ...factors: number[]) {
  const nominal = factors.reduce((amount, factor) => amount * (factor / indexBase), base);
  return Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.round(nominal)));
}

export function wholeDollarCents(cents: number) {
  if (!Number.isFinite(cents) || cents === 0) return 0;
  const sign = cents < 0 ? -1 : 1;
  const abs = Math.abs(cents);
  const rounded = Math.round(abs / 100) * 100;
  return sign * Math.min(Number.MAX_SAFE_INTEGER, Math.max(100, rounded));
}

export function localExpense(world: WorldState, city: City, base: number, housing = false) {
  const local = world.cities[city];
  if (!local) {
    const market = destinationEconomy(0, city, national(world).year);
    return wholeDollarCents(indexedCents(base, market.priceIndex, housing ? indexBase : market.cost));
  }
  const adjustment = housing ? local.housing / cityEconomies[city].housing * indexBase : local.cost;
  return wholeDollarCents(indexedCents(base, national(world).priceIndex, adjustment));
}

export function residentialRent(world: WorldState, city: City) {
  const rent = world.cities[city]?.rent;
  return rent === undefined
    ? localExpense(world, city, cityEconomies[city].rent, true)
    : wholeDollarCents(indexedCents(rent, national(world).priceIndex));
}

export function healthExpense(world: WorldState, city: City, base: number) {
  if (!world.cities[city]) {
    const market = destinationEconomy(0, city, national(world).year);
    return wholeDollarCents(indexedCents(base, market.priceIndex, market.cost, market.medicalIndex));
  }
  return wholeDollarCents(indexedCents(base, national(world).priceIndex, world.cities[city].cost, national(world).medicalCost ?? indexBase));
}

export function programTuition(world: WorldState, program: Program) {
  return localExpense(world, institutionById.get(program.institutionId)!.city, programTuitionBase(program));
}

export function programTuitionBase(program: Program) {
  if (!program.policyVersion) return program.tuition;
  const school = institutionById.get(program.institutionId)!;
  const policy = policyForCountry(school.countryId).education;
  const subsidy = school.funding === 'private' ? 0 :
    school.type === 'technical' ? policy.vocationalSubsidy : Math.round(policy.publicSubsidy * (program.track === 'professional' ? .65 : 1));
  const rate = school.funding === 'private' ? policy.tuition * 1.2 : policy.tuition;
  return Math.round(program.tuition * rate / 100 * (100 - subsidy) / 100);
}

export function validQuotedCost(value: unknown, base: number) {
  const min = indexedCents(base, worldBounds.priceIndex[0], worldBounds.localIndex[0]);
  const max = indexedCents(base, worldBounds.priceIndex[1], worldBounds.localIndex[1]);
  return typeof value === 'number' && Number.isSafeInteger(value) &&
    value >= Math.max(0, min - 100) &&
    value <= max + 100;
}

export function residentEarningsFactor(world: WorldState | undefined, city: City) {
  if (!world || !Array.isArray(world.history)) return indexBase;
  const wages = world.history.at(-1)?.wages;
  return wages === undefined ? indexBase : wages + (world.cities?.[city]?.salaryIndex ?? indexBase) - indexBase;
}

export function marketSalaryFactor(world: WorldState, job: Job, employerId: string, home?: City) {
  const city = employerById.get(employerId)?.city ?? home;
  const local = city ? world.cities[city] : undefined;
  const sector = world.industries[job.industry];
  const employer = world.employers[employerId];
  const market = national(world);
  const wages = market.wages ?? indexBase + (market.priceIndex - indexBase) * .84;
  const regional = local?.salaryIndex === undefined ? ((local?.jobs ?? 55) - 55) * 8 : local.salaryIndex - indexBase;
  const pressure = (sector.wages - indexBase) * .62 + regional + ((employer?.flexibility ?? 55) - 55) * 7;
  const countryScale = city ? (countryWageMultipliers[countryOf(city)] ?? 1) : 1;
  const raw = Math.round((wages + pressure) * countryScale);
  return Math.max(salaryFactorBounds[0], Math.min(salaryFactorBounds[1], raw));
}

export function salaryBand(job: Job, factor = indexBase): [number, number] {
  return [indexedCents(job.salary[0], factor), indexedCents(job.salary[1], factor)];
}

export function legacySalaryBand(job: Job, factor = indexBase): [number, number] {
  const legacy = legacyJobSalaryBands.get(job.id) ?? job.salary;
  return [indexedCents(legacy[0], factor), indexedCents(legacy[1], factor)];
}
