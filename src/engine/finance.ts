import { projectedSportsSeason, settleSportsSeason } from './sportsCareer.ts';
import { currentSportsContract } from './sportsTypes.ts';
import { carById } from '../data/cars.ts';
import { employerById } from '../data/employers.ts';
import { jobById } from '../data/jobs.ts';
import { motorcycleById } from '../data/motorcycles.ts';
import { countries, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import type { IncomeKind, Policy } from '../data/nationalPolicies.ts';
import { postTransaction, record } from './journal.ts';
import { foodLifestyleFactor } from './lifestyleProgress.ts';
import { specialtyAllowance } from './professionalDevelopment.ts';
import { employmentPeriod, overtimePay } from './career.ts';
import { annualChildcare } from './familyLife.ts';
import { activePrison } from './prisonState.ts';
import { householdCosts, householdFinancialContext, householdMembers, settleIncomingChildSupport, settleOutgoingChildSupport } from './household.ts';
import type { NpcPeriodIncome } from './household.ts';
import { caregiverAvailable } from './legalStatus.ts';
import { ensureNpc, isParent, npcProfile } from './npcs.ts';
import { settleAssets, ownedAssets } from './property.ts';
import { settleLoans, settleSavings } from './banking.ts';
import { settlePensionContribution, settlePensionIncome } from './pension.ts';
import type { PensionEarningsSlice } from './pension.ts';
import { settleBondIncome } from './investments.ts';
import { assetById } from '../data/shops.ts';
import { localExpense, residentialRent } from './pricing.ts';
import { livingCategories } from './financeTypes.ts';
import type { FinanceState, LivingCategory, Transaction, TransactionCategory } from './financeTypes.ts';
import type { Life } from './types.ts';

export const financeLabels: Record<TransactionCategory, string> = {
  travel: 'Travel',
  salary: 'Salary', 'employment-bonus': 'Employment bonus', 'freelance-income': 'Freelance income', tax: 'Income Tax',
  'family-support': 'Public family support', housing: 'Housing', 'food-utilities': 'Food & Utilities',
  transport: 'Transportation', personal: 'Personal Expenses', tuition: 'Tuition', scholarship: 'Scholarships', medical: 'Doctor Visits', shopping: 'Asset Purchases',
  relationships: 'Relationships', training: 'Skill Training', leisure: 'Leisure', pets: 'Pets', legal: 'Legal Expenses',
  'prison-work': 'Prison Work', other: 'Other',
  'victim-loss': 'Victim Loss', 'victim-compensation': 'Victim Compensation', 'civil-legal': 'Civil Justice',
  inheritance: 'Inheritance', 'business-capital': 'Business Capital', 'business-income': 'Business Income', 'business-exit': 'Business Exit / IPO',
  'fame-income': 'Entertainment Income', 'fame-expense': 'Entertainment Production',
  'adult-income': '21+ Creator & Sugar Income', 'adult-expense': '21+ Nightlife & Arrangements',
  'savings-transfer': 'Savings transfers', 'savings-interest': 'Savings interest', 'loan-disbursement': 'Loan proceeds',
  'loan-principal': 'Loan principal', 'loan-interest': 'Loan interest', 'asset-sale': 'Asset sales', maintenance: 'Maintenance',
  renovation: 'Renovations', 'rental-income': 'Rental income', 'pension-contribution': 'Pension contributions', 'pension-income': 'Pension income',
  'investment-trade': 'Investment trades', 'investment-income': 'Investment income',
};

export function initialFinance(): FinanceState {
  return { lastSettledYear: null, arrears: { housing: 0, 'food-utilities': 0, transport: 0, personal: 0 } };
}

export function incomeTax(gross: number, policy = policyForCountry('veyra').tax) {
  return Math.round(policy.brackets.reduce((total, [from, rate], index) =>
    total + Math.max(0, Math.min(gross, policy.brackets[index + 1]?.[0] ?? gross) - from) * rate / 100, 0));
}

export function nationalIncomeDeductions(policy: Policy, income: Record<IncomeKind, number>) {
  const taxable = policy.tax.taxable.reduce((total, category) => total + income[category], 0);
  return { tax: incomeTax(taxable, policy.tax), employee: Math.round(income.earnings * policy.tax.employee / 100) };
}

export function periodIncome(transactions: readonly Transaction[]): Record<IncomeKind, number> {
  const income = { earnings: 0, rent: 0, investment: 0, pension: 0 };
  for (const item of transactions) {
    if (item.category === 'salary' || item.category === 'employment-bonus' || item.category === 'freelance-income') income.earnings += Math.max(0, item.amount);
    else if (item.category === 'rental-income') income.rent += Math.max(0, item.amount);
    else if (item.category === 'investment-income') income.investment += Math.max(0, item.amount);
    else if (item.category === 'investment-trade' && item.detail?.kind === 'fund' && item.detail.units < 0) {
      income.investment += item.amount + item.detail.basis;
    }
    else if (item.category === 'savings-interest' && item.detail?.kind === 'savings') income.investment += Math.max(0, item.detail.delta);
    else if (item.category === 'pension-income') income.pension += Math.max(0, item.amount);
  }
  income.investment = Math.max(0, income.investment);
  return income;
}

export const carriedIncome = (category: TransactionCategory | undefined) =>
  category === 'employment-bonus' || category === 'freelance-income' || category === 'investment-trade';

export type IncomeTaxBreakdown = {
  residence: CountryId;
  income: Record<IncomeKind, number>;
  foreign: { country: CountryId; rent: number; earnings: number; payroll: number; taxDue: number; employeeDue: number; rate: number }[];
  residentTaxBeforeCredit: number;
  maxForeignCredit: number;
  residentTaxDue: number;
  residentEmployeeDue: number;
  totalTax: number;
  totalEmployeeSocial: number;
};

export function estimateIncomeTaxes(life: Life, receipts: readonly Transaction[]): IncomeTaxBreakdown {
  const residence = countryOf(life.character.city);
  const policy = policyForCountry(residence);
  const income = periodIncome(receipts);
  const foreignMap = new Map<CountryId, { rent: number; earnings: number; payroll: number }>();
  let residentPayroll = income.earnings;
  for (const item of receipts) {
    const category = item.category;
    const freelance = category === 'freelance-income';
    const kind = category === 'rental-income' ? 'rent' : category === 'salary' || category === 'employment-bonus' || freelance ? 'earnings' : undefined;
    if (!kind) continue;
    if (freelance) residentPayroll -= item.amount;
    for (const source of item.incomeSources ?? []) {
      if (source.country === residence) continue;
      const total = foreignMap.get(source.country) ?? { rent: 0, earnings: 0, payroll: 0 };
      total[kind] += source.amount;
      if (kind === 'earnings' && !freelance) total.payroll += source.amount;
      foreignMap.set(source.country, total);
    }
  }
  const residentTaxBeforeCredit = nationalIncomeDeductions(policy, income).tax;
  let potentialCredit = 0;
  const withoutCreditableIncome = { ...income };
  const foreign: IncomeTaxBreakdown['foreign'] = [];
  for (const [country, amounts] of foreignMap) {
    const rules = policyForCountry(country).tax;
    const rent = rules.taxable.includes('rent') ? amounts.rent : 0;
    const earnings = rules.taxable.includes('earnings') ? amounts.earnings : 0;
    const rate = rules.brackets.find(([, value]) => value > 0)?.[1] ?? 0;
    const taxDue = Math.round((rent + earnings) * rate / 100);
    const employeeDue = Math.round(amounts.payroll * rules.employee / 100);
    residentPayroll -= amounts.payroll;
    if (taxDue > 0) {
      const taxableInBoth = (policy.tax.taxable.includes('rent') ? rent : 0) + (policy.tax.taxable.includes('earnings') ? earnings : 0);
      potentialCredit += Math.min(taxDue, Math.round(taxableInBoth * rate / 100));
      withoutCreditableIncome.rent -= rent;
      withoutCreditableIncome.earnings -= earnings;
    }
    foreign.push({ country, rent, earnings, payroll: amounts.payroll, taxDue, employeeDue, rate });
  }
  residentPayroll = Math.max(0, residentPayroll);
  const maxForeignCredit = Math.max(0, Math.min(potentialCredit, residentTaxBeforeCredit - nationalIncomeDeductions(policy, withoutCreditableIncome).tax));
  const residentTaxDue = Math.max(0, residentTaxBeforeCredit - maxForeignCredit);
  const residentEmployeeDue = Math.round(residentPayroll * policy.tax.employee / 100);
  const foreignTaxTotal = foreign.reduce((sum, entry) => sum + entry.taxDue, 0);
  const foreignEmployeeTotal = foreign.reduce((sum, entry) => sum + entry.employeeDue, 0);
  return {
    residence, income, foreign, residentTaxBeforeCredit, maxForeignCredit, residentTaxDue, residentEmployeeDue,
    totalTax: foreignTaxTotal + residentTaxDue,
    totalEmployeeSocial: foreignEmployeeTotal + residentEmployeeDue,
  };
}

function addTaxArrears(life: Life, unpaid: number) {
  if (unpaid > 0) life.finance.taxArrears = (life.finance.taxArrears ?? 0) + unpaid;
}

function settleIncomeTax(life: Life, receipts: readonly Transaction[]) {
  const breakdown = estimateIncomeTaxes(life, receipts);
  const policy = policyForCountry(breakdown.residence);
  const withoutCreditableIncome = { ...breakdown.income };
  let paidForeignCredit = 0;

  for (const entry of breakdown.foreign) {
    const paidTax = entry.taxDue ? -postTransaction(life, `Source income tax · ${countries[entry.country].name}`, -entry.taxDue, 'tax') : 0;
    if (entry.taxDue > paidTax) addTaxArrears(life, entry.taxDue - paidTax);
    if (paidTax > 0) {
      const taxableInBoth = (policy.tax.taxable.includes('rent') ? entry.rent : 0) + (policy.tax.taxable.includes('earnings') ? entry.earnings : 0);
      paidForeignCredit += Math.min(paidTax, Math.round(taxableInBoth * entry.rate / 100));
      withoutCreditableIncome.rent -= entry.rent;
      withoutCreditableIncome.earnings -= entry.earnings;
      const scope = entry.rent && entry.earnings ? 'rent and employment income' : entry.rent ? 'overseas rent' : 'employment income';
      record(life, 'finance', paidTax < entry.taxDue
        ? `I paid part of my tax in ${countries[entry.country].name} on ${scope}; the unpaid balance carried forward.`
        : `I paid tax in ${countries[entry.country].name} on ${scope} earned there.`);
    } else if (entry.taxDue > 0) {
      record(life, 'finance', `I could not pay source income tax owed to ${countries[entry.country].name}; it carried forward as unpaid tax.`);
    }
    if (entry.employeeDue > 0) {
      const paidSocial = -postTransaction(life, `Employee social contribution · ${countries[entry.country].name}`, -entry.employeeDue, 'tax');
      if (entry.employeeDue > paidSocial) addTaxArrears(life, entry.employeeDue - paidSocial);
    }
  }

  const credit = Math.max(0, Math.min(paidForeignCredit, breakdown.residentTaxBeforeCredit - nationalIncomeDeductions(policy, withoutCreditableIncome).tax));
  const remainingTax = Math.max(0, breakdown.residentTaxBeforeCredit - credit);
  if (remainingTax > 0) {
    const paid = -postTransaction(life, 'Income tax', -remainingTax, 'tax');
    const unpaid = remainingTax - paid;
    if (unpaid > 0) {
      addTaxArrears(life, unpaid);
      record(life, 'finance', paid > 0
        ? 'I could only pay part of my income tax for the year. The unpaid balance carried forward.'
        : 'I could not cover my income tax for the year. The unpaid balance carried forward.');
    } else {
      record(life, 'finance', `I paid income tax for the year.${credit ? ' Foreign tax credits reduced my resident bill.' : ''}`);
    }
  } else if (credit > 0) {
    record(life, 'finance', 'Foreign tax credits covered my remaining resident income tax.');
  }

  if (breakdown.residentEmployeeDue > 0) {
    const paidSocial = -postTransaction(life, 'Employee social contribution', -breakdown.residentEmployeeDue, 'tax');
    if (breakdown.residentEmployeeDue > paidSocial) addTaxArrears(life, breakdown.residentEmployeeDue - paidSocial);
  }
}

export function outstandingLiving(life: Life) {
  return livingCategories.reduce((sum, key) => sum + life.finance.arrears[key], 0);
}

export function outstanding(life: Life) {
  return outstandingLiving(life) + (life.finance.taxArrears ?? 0) + (life.finance.supportArrears ?? 0);
}

export function transactionCategory(item: Transaction): TransactionCategory {
  if (item.category) return item.category;
  if (item.amount < 0 && / tuition for year /.test(item.label)) return 'tuition';
  if (item.amount > 0 && / scholarship for year /.test(item.label)) return 'scholarship';
  return 'other';
}

function localSupportiveParents(life: Life) {
  const city = life.character.city;
  return life.family.filter((person) => person.alive && isParent(life, person.id) &&
    person.city === city && caregiverAvailable(life, person));
}

function familyHousingContributionRate(life: Life, rent: number, incarcerated: boolean) {
  if (incarcerated) return 0;
  const job = life.career.current;
  const jobType = job ? jobById.get(job.jobId)?.type : undefined;
  const hasDependentsOrPartner = householdMembers(life).length > 0;
  const parents = localSupportiveParents(life);
  const familyStrained = !parents.length || parents.every((person) => {
    const profile = npcProfile(life, person);
    return Math.max(0, profile.savings - profile.commitments) < rent;
  });
  if (jobType === 'full-time' || currentSportsContract(life)) return hasDependentsOrPartner ? .36 : familyStrained ? .32 : .26;
  if (jobType === 'part-time') return hasDependentsOrPartner ? .22 : familyStrained ? .20 : .15;
  if (life.career.retiredYear !== null) return life.wealth.pension.lastBenefit > 0 || life.wealth.savings > rent * 2 ? .15 : .10;
  // Adult student or unemployed living with family
  if (hasDependentsOrPartner) return .15;
  return familyStrained ? .10 : 0;
}

function vehicleTransportAdjustment(life: Life, commute: boolean) {
  const city = life.character.city;
  const roadworthy = ownedAssets(life).filter((asset) =>
    asset.city === city && assetById.get(asset.id)?.kind !== 'houses' && !asset.needsRepair && asset.condition >= 30);
  if (!roadworthy.length) return 0;
  const primary = roadworthy.reduce((best, current) =>
    (current.condition + (current.reliability ?? 0)) > (best.condition + (best.reliability ?? 0)) ? current : best);
  const carClass = carById.get(primary.id)?.category;
  const motoClass = motorcycleById.get(primary.id)?.category;
  const operating = carClass
    ? { economy: 500, utility: 650, luxury: 1150, sports: 1500 }[carClass]
    : motoClass
      ? { economy: 250, lifestyle: 350, sports: 550 }[motoClass]
      : 600;
  const wearPenalty = primary.condition < 60 || (primary.reliability ?? 100) < 60 ? 450 : 0;
  const commuteEfficiency = commute && primary.condition >= 60 && (primary.reliability ?? 0) >= 60 ? -450 : 0;
  return operating + wearPenalty + commuteEfficiency;
}

export function annualFoodUtilities(life: Life, factor = foodLifestyleFactor(life), incarcerated = !!activePrison(life)) {
  if (life.character.age < 18) return 0;
  if (incarcerated) return localExpense(life.world, life.character.city, 1800);
  const base = localExpense(life.world, life.character.city, Math.round(9600 * factor));
  const livingWithFamilyDependent = life.property.residence === 'family' && !life.career.current && !currentSportsContract(life) &&
    householdMembers(life).length === 0 && localSupportiveParents(life).length > 0;
  return livingWithFamilyDependent ? Math.round(base * .72) : base;
}

export function livingBudget(life: Life, incarcerated = !!activePrison(life)): Record<LivingCategory, number> {
  const { world, property, career, character } = life;
  if (character.age < 18) return { housing: 0, 'food-utilities': 0, transport: 0, personal: 0 };
  const city = character.city;
  const job = career.current;
  const athlete = currentSportsContract(life);
  const rent = residentialRent(world, city);
  const ownsResidence = property.residence !== 'family' && property.residence !== 'rent' &&
    ownedAssets(life).some((asset) => asset.ownershipId === property.residence);
  const housing = property.residence === 'family'
    ? Math.round(rent * familyHousingContributionRate(life, rent, incarcerated))
    : ownsResidence
      ? Math.round(rent * .22)
      : property.residence === 'rent'
        ? rent
        : Math.round(rent * familyHousingContributionRate(life, rent, incarcerated));
  const food = annualFoodUtilities(life, undefined, incarcerated);
  if (incarcerated) {
    return { housing, 'food-utilities': food, transport: 0, personal: localExpense(world, city, 600) };
  }
  const commute = !!job && employerById.get(job.employerId)?.city !== city;
  const baseTransport = job || athlete ? (commute ? 4200 : 3400) : 1800;
  const transport = localExpense(world, city, Math.max(900, baseTransport + vehicleTransportAdjustment(life, commute)));
  const dependentAtHome = property.residence === 'family' && !job && !athlete && householdMembers(life).length === 0;
  const personal = localExpense(world, city, dependentAtHome ? 1600 : 2800);
  return { housing, 'food-utilities': food, transport, personal };
}

export function projectedSalary(life: Life, settlementYear = life.year + 1, age = life.character.age) {
  const { departure, active: paidWork, activeHalves } = employmentPeriod(life, settlementYear);
  const departurePay = departure?.finalPay ?? 0;
  const allowance = paidWork ? specialtyAllowance(paidWork) : 0;
  const overtime = paidWork ? overtimePay(life, paidWork, age) : 0;
  const currentPay = paidWork ? Math.round((paidWork.salary + allowance + overtime) * (activeHalves / 2)) : 0;
  const sports = paidWork ? undefined : projectedSportsSeason(life, settlementYear, !!departure);
  return { departure, departurePay, paidWork, currentPay, allowance, overtime, sports,
    total: departurePay + currentPay + (sports?.earnings ?? 0) };
}

export function captureAnnualFinances(life: Life, incarcerated = !!activePrison(life), settlementYear = life.year + 1,
  elapsedAge = life.character.age) {
  const city = life.character.city;
  const household = householdFinancialContext(life);
  const bills = livingBudget(life, incarcerated);
  const childcare = localExpense(life.world, city, annualChildcare(life, household));
  const parents = !incarcerated && life.property.residence === 'family' && !life.career.current && !currentSportsContract(life) && !householdMembers(life).length ?
    localSupportiveParents(life) : [];
  const parentHousingShare = parents.length ?
    Math.round(Math.max(0, Math.round(residentialRent(life.world, city) * .15) - bills.housing) / parents.length) : 0;
  return { city, bills, childcare, household, parents, parentHousingShare, salary: projectedSalary(life, settlementYear, elapsedAge) };
}

function settleParentHomeSupport(life: Life, { parents, parentHousingShare }: ReturnType<typeof captureAnnualFinances>,
  npcIncome?: ReadonlyMap<string, NpcPeriodIncome>) {
  if (!parentHousingShare) return;
  for (const parent of parents) {
    const profile = ensureNpc(life, parent);
    const period = npcIncome?.get(parent.id);
    const spare = Math.max(0, Math.min(profile.savings, period?.availableSavings ?? profile.savings) -
      (period?.commitments ?? profile.commitments));
    const paid = Math.min(spare, parentHousingShare);
    profile.savings -= paid;
    if (period) period.availableSavings -= paid;
  }
}

export type AnnualSettlementContext = {
  settled: boolean;
  adult: boolean;
  actualIncome: number;
  household?: ReturnType<typeof householdFinancialContext>;
  npcIncome?: ReadonlyMap<string, NpcPeriodIncome>;
};

/**
 * Tiers 1–3 of Annual Financial Settlement:
 * 1. Income Settlement (salary, rental, pension, savings interest, bond income, public & family support)
 * 2. Mandatory Deductions (employee pension contribution, foreign & resident income tax, employee social)
 * 3. Essential Expenses (elapsed housing, food & utilities, transport, personal, childcare)
 */
export function settleAnnualCore(life: Life, elapsedAge: number, incarcerated = !!activePrison(life),
  npcIncome?: ReadonlyMap<string, NpcPeriodIncome>, elapsed = captureAnnualFinances(life, incarcerated, life.year, elapsedAge)): AnnualSettlementContext {
  if ((life.finance.lastSettledYear ?? -Infinity) >= life.year) {
    return { settled: false, adult: elapsedAge >= 18, actualIncome: 0 };
  }
  const { departure, departurePay, paidWork, currentPay, allowance, overtime, sports } = elapsed.salary;
  const priorReceipts = life.transactions.filter(({ year, category }) => year === life.year - 1 && carriedIncome(category));
  if (elapsedAge < 18 && !paidWork && !departure && !priorReceipts.some(({ category }) => category === 'freelance-income')) {
    return { settled: false, adult: false, actualIncome: 0 };
  }
  life.finance.lastSettledYear = life.year;
  const firstReceipt = life.transactions.length;
  const policy = policyForCity(elapsed.city);

  // Tier 1 — Income Settlement
  if (departure && departurePay) {
    const employer = employerById.get(departure.employerId)!;
    record(life, 'finance', `I received my prorated final salary from ${employer.name}.`,
      { bank: departurePay }, 'salary', countryOf(employer.city));
  }
  if (paidWork) {
    const employer = employerById.get(paidWork.employerId)!;
    record(life, 'finance', `I received my ${departure ? 'prorated' : 'annual'} ${jobById.get(paidWork.jobId)!.type} salary from ${employer.name}.` +
      (allowance ? ' It included my specialty allowance.' : '') + (overtime ? ' I was paid for overtime.' : ''),
    { bank: currentPay }, 'salary', countryOf(employer.city));
  }
  if (sports) settleSportsSeason(life, sports);

  let pensionBenefit = 0;
  let salaryGross = 0;
  let primaryCountry = countryOf(elapsed.city);
  const salarySlices: PensionEarningsSlice[] = [];

  if (elapsedAge >= 18) {
    const pay = life.transactions.slice(firstReceipt).filter(({ category }) => category === 'salary');
    const primaryPay = pay.reduce<Transaction | undefined>((largest, receipt) => !largest || receipt.amount > largest.amount ? receipt : largest, undefined);
    salaryGross = periodIncome(pay).earnings;
    primaryCountry = primaryPay?.incomeSources?.[0]?.country ?? countryOf(elapsed.city);
    for (const receipt of pay) {
      for (const source of receipt.incomeSources ?? [{ country: countryOf(elapsed.city), amount: receipt.amount }]) {
        salarySlices.push({ country: source.country, amount: source.amount });
      }
    }
    const rentalSummary = settleAssets(life, life.year - 1);
    if (rentalSummary.rentedCount > 0 && rentalSummary.vacantCount > 0) {
      record(life, 'finance', `My rental properties brought in income this year, though ${rentalSummary.vacantCount === 1 ? 'one property sat' : `${rentalSummary.vacantCount} properties sat`} vacant.`);
    } else if (rentalSummary.vacantCount > 0) {
      record(life, 'finance', rentalSummary.vacantCount === 1
        ? 'My rental property stayed vacant this year and brought in no rent.'
        : 'My rental properties stayed vacant this year and brought in no rent.');
    }
    pensionBenefit = settlePensionIncome(life, salaryGross > 0, elapsedAge);
    settleSavings(life);
    settleBondIncome(life);
  }

  const prisonWork = life.transactions
    .filter((item) => item.year === life.year && item.category === 'prison-work')
    .reduce((sum, item) => sum + item.amount, 0);
  const actualIncome = salaryGross + pensionBenefit + prisonWork;

  // Tier 2 — Mandatory Deductions (pension contribution + foreign/resident income tax + employee social)
  if (elapsedAge >= 18 && salaryGross > 0) {
    const pensionDeduction = settlePensionContribution(life, salaryGross, primaryCountry, salarySlices);
    if (pensionDeduction.due > pensionDeduction.paid) {
      addTaxArrears(life, pensionDeduction.due - pensionDeduction.paid);
    }
  }
  const taxableReceipts = [...priorReceipts, ...life.transactions.slice(firstReceipt)];
  settleIncomeTax(life, taxableReceipts);

  if (elapsedAge < 18) return { settled: true, adult: false, actualIncome };

  // Public support & household contributions before charging essential living costs
  const { bills, childcare, household } = elapsed;
  const childcareSupport = childcare && policy.family.childcareSupport
    ? postTransaction(life, 'Public childcare support', Math.round(childcare * policy.family.childcareSupport / 100), 'family-support')
    : 0;
  const netChildcare = Math.max(0, childcare - childcareSupport);
  householdCosts(life, bills.housing, bills['food-utilities'], netChildcare, actualIncome, npcIncome, household);
  settleIncomingChildSupport(life, npcIncome, household);
  settleParentHomeSupport(life, elapsed, npcIncome);

  // Tier 3 — Essential expenses for the elapsed period
  for (const category of livingCategories) {
    if (!bills[category]) continue;
    const paid = -postTransaction(life, financeLabels[category], -bills[category], category);
    life.finance.arrears[category] += bills[category] - paid;
  }
  if (childcare) {
    const paidChildcare = -postTransaction(life, 'Childcare', -childcare, 'personal');
    life.finance.arrears.personal += childcare - paidChildcare;
  }

  return { settled: true, adult: true, actualIncome, household, npcIncome };
}

/**
 * Tier 5 of Annual Financial Settlement (runs AFTER Tier 4 Essential Care: medical & pets):
 * 5. Financial Obligations (unpaid taxes, living arrears, child support arrears, child support, loans)
 */
export function settleAnnualObligations(life: Life, context: AnnualSettlementContext) {
  if (!context.settled || !context.adult) return;

  // Pay down unpaid tax/contribution obligations
  const unpaidTax = life.finance.taxArrears ?? 0;
  if (unpaidTax > 0) {
    const paid = -postTransaction(life, 'Unpaid tax & contribution arrears', -unpaidTax, 'tax');
    const remaining = unpaidTax - paid;
    if (remaining > 0) life.finance.taxArrears = remaining;
    else delete life.finance.taxArrears;
  }

  // Pay down carried living arrears
  for (const category of livingCategories) {
    const debt = life.finance.arrears[category];
    if (debt > 0) life.finance.arrears[category] += postTransaction(life, `${financeLabels[category]} arrears`, -debt, category);
  }

  // Pay down prior child support arrears
  const unpaidSupport = life.finance.supportArrears ?? 0;
  if (unpaidSupport > 0) {
    const paid = -postTransaction(life, 'Child support arrears', -unpaidSupport, 'relationships');
    const remaining = unpaidSupport - paid;
    if (remaining > 0) life.finance.supportArrears = remaining;
    else delete life.finance.supportArrears;
  }

  // Current year outgoing child support
  const support = settleOutgoingChildSupport(life, context.actualIncome, context.household, context.npcIncome);
  if (support.due > support.paid) {
    record(life, 'finance', support.paid > 0
      ? 'I could only cover part of my child support this year; the remaining balance carried forward.'
      : 'I could not cover my child support this year; the unpaid amount carried forward.');
  }

  // Scheduled loan installments
  settleLoans(life);

  if (outstanding(life) > 0) {
    record(life, 'finance', 'I could not cover all my bills and obligations this year. The unpaid balance carried forward.', { stress: 3 });
  } else {
    record(life, 'finance', 'I covered my living costs and annual obligations for the year.');
  }
}

export function annualFinance(life: Life, elapsedAge: number, incarcerated = !!activePrison(life)) {
  const context = settleAnnualCore(life, elapsedAge, incarcerated);
  settleAnnualObligations(life, context);
}
