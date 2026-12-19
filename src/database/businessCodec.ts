import { businessById } from '../data/businesses.ts';
import { isCity, isCountryId, countryOf } from '../data/geography.ts';
import { industries } from '../engine/careerTypes.ts';
import {
  businessCloseReasons,
  businessStages,
  marketingTiers,
  pricingStrategies,
} from '../engine/businessTypes.ts';
import { economicRegimes } from '../engine/worldTypes.ts';
import type { Life } from '../engine/types.ts';

const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const cents = (value: unknown) => integer(value, 0, Number.MAX_SAFE_INTEGER);
const signed = (value: unknown) => integer(value, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
const score = (value: unknown) => integer(value, 0, 100);
const nonEmpty = (value: unknown, maxLen = 120): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;

export function validateBusiness(life: Life): boolean {
  const state = life.business;
  if (state === undefined) return true;
  if (!obj(state) || !Array.isArray(state.companies) || state.companies.length > 30) return false;

  const seenIds = new Set<string>();
  let activeCount = 0;

  for (const company of state.companies) {
    if (!obj(company) || !nonEmpty(company.id, 120) || seenIds.has(company.id) ||
      !nonEmpty(company.name, 60) || typeof company.type !== 'string' || !businessById.has(company.type as never) ||
      typeof company.industry !== 'string' || !industries.some((ind) => ind === company.industry) ||
      !isCity(company.city) || !isCountryId(company.country) || countryOf(company.city) !== company.country ||
      !integer(company.foundedYear, 1950, life.year) ||
      (company.inheritedFrom !== undefined && !nonEmpty(company.inheritedFrom, 80)) ||
      !businessStages.some((stage) => stage === company.stage) ||
      typeof company.public !== 'boolean' ||
      (company.ipoYear !== undefined && (!company.public || !integer(company.ipoYear, company.foundedYear, life.year))) ||
      !integer(company.ownershipPercent, 1, 100) ||
      !signed(company.cash) ||
      !integer(company.employees, 1, 500) ||
      !cents(company.salaryPerEmployee) ||
      !score(company.quality) || !score(company.morale) || !score(company.reputation) ||
      !pricingStrategies.some((p) => p === company.pricing) ||
      !marketingTiers.some((m) => m === company.marketing) ||
      !cents(company.ceoSalary) ||
      !cents(company.totalDividendsPaid) ||
      !cents(company.totalRevenue) ||
      !signed(company.totalProfit) ||
      !cents(company.valuation) ||
      !integer(company.insolventYears, 0, 50) ||
      !Array.isArray(company.history) || company.history.length > 20 ||
      (company.lastActionYear !== undefined && !integer(company.lastActionYear, company.foundedYear, life.year)) ||
      (company.actionsThisYear !== undefined && (!Array.isArray(company.actionsThisYear) || !company.actionsThisYear.every((item) => typeof item === 'string')))) {
      return false;
    }

    seenIds.add(company.id);

    let prevReportYear = company.foundedYear - 1;
    for (const report of company.history) {
      if (!obj(report) ||
        !integer(report.year, prevReportYear + 1, life.year) ||
        !cents(report.revenue) || !cents(report.payroll) || !cents(report.operatingCost) ||
        !cents(report.marketingCost) || !cents(report.tax) || !signed(report.netProfit) ||
        !signed(report.cashAfter) || !cents(report.valuation) ||
        !integer(report.employees, 1, 500) ||
        !score(report.morale) || !score(report.reputation) || !score(report.demand) ||
        !economicRegimes.some((r) => r === report.regime)) {
        return false;
      }
      prevReportYear = report.year;
    }

    if (company.closed !== undefined) {
      const closed = company.closed;
      if (!obj(closed) ||
        !integer(closed.year, company.foundedYear, life.year) ||
        !businessCloseReasons.some((reason) => reason === closed.reason) ||
        !cents(closed.proceeds)) {
        return false;
      }
    } else {
      activeCount += 1;
    }
  }

  return activeCount <= 1;
}
