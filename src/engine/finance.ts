import { employerById } from '../data/employers.ts';
import { jobById } from '../data/jobs.ts';
import { countries, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import type { IncomeKind, Policy } from '../data/nationalPolicies.ts';
import { postTransaction, record } from './journal.ts';
import { foodLifestyleFactor } from './lifestyleProgress.ts';
import { specialtyAllowance } from './professionalDevelopment.ts';
import { overtimePay } from './career.ts';
import { annualChildcare } from './familyLife.ts';
import { activePrison } from './prisonState.ts';
import { householdCosts, settleChildSupport } from './household.ts';
import { settleAssets, ownedAssets } from './property.ts';
import { settleLoans, settleSavings } from './banking.ts';
import { settlePension } from './pension.ts';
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

function settleIncomeTax(life: Life, receipts: Transaction[]) {
  const residence = countryOf(life.character.city);
  const policy = policyForCountry(residence);
  const income = periodIncome(receipts);
  const foreign = new Map<CountryId, { rent: number; earnings: number; payroll: number }>();
  let residentPayroll = income.earnings;
  for (const item of receipts) {
    const category = item.category;
    const freelance = category === 'freelance-income';
    const kind = category === 'rental-income' ? 'rent' : category === 'salary' || category === 'employment-bonus' || freelance ? 'earnings' : undefined;
    if (!kind) continue;
    if (freelance) residentPayroll -= item.amount;
    for (const source of item.incomeSources ?? []) {
      if (source.country === residence) continue;
      const total = foreign.get(source.country) ?? { rent: 0, earnings: 0, payroll: 0 };
      total[kind] += source.amount;
      if (kind === 'earnings' && !freelance) total.payroll += source.amount;
      foreign.set(source.country, total);
    }
  }
  let remainingTax = nationalIncomeDeductions(policy, income).tax;
  let foreignCredit = 0;
  const withoutCreditableIncome = { ...income };
  for (const [source, amounts] of foreign) {
    const rules = policyForCountry(source).tax;
    const rent = rules.taxable.includes('rent') ? amounts.rent : 0;
    const earnings = rules.taxable.includes('earnings') ? amounts.earnings : 0;
    const rate = rules.brackets.find(([, value]) => value > 0)?.[1] ?? 0;
    const due = Math.round((rent + earnings) * rate / 100);
    const paid = due ? -postTransaction(life, `Source income tax · ${countries[source].name}`, -due, 'tax') : 0;
    if (paid) {
      const taxableInBoth = (policy.tax.taxable.includes('rent') ? rent : 0) + (policy.tax.taxable.includes('earnings') ? earnings : 0);
      foreignCredit += Math.min(paid, Math.round(taxableInBoth * rate / 100));
      withoutCreditableIncome.rent -= rent;
      withoutCreditableIncome.earnings -= earnings;
      record(life, 'finance', `I paid tax in ${countries[source].name} on ${rent && earnings ? 'rent and employment income' : rent ? 'overseas rent' : 'employment income'} earned there.`);
    }
    residentPayroll -= amounts.payroll;
    const employee = Math.round(amounts.payroll * rules.employee / 100);
    if (employee) postTransaction(life, `Employee social contribution · ${countries[source].name}`, -employee, 'tax');
  }
  const credit = Math.min(foreignCredit, remainingTax - nationalIncomeDeductions(policy, withoutCreditableIncome).tax);
  remainingTax -= credit;
  if (remainingTax) record(life, 'finance', `I paid income tax for the year.${credit ? ' Foreign tax credits reduced my resident bill.' : ''}`,
    { bank: -remainingTax }, 'tax');
  else if (credit) record(life, 'finance', 'Foreign tax credits covered my remaining resident income tax.');
  const employee = Math.round(residentPayroll * policy.tax.employee / 100);
  if (employee) postTransaction(life, 'Employee social contribution', -employee, 'tax');
}

export function outstanding(life: Life) {
  return livingCategories.reduce((sum, key) => sum + life.finance.arrears[key], 0);
}

export function transactionCategory(item: Transaction): TransactionCategory {
  if (item.category) return item.category;
  if (item.amount < 0 && / tuition for year /.test(item.label)) return 'tuition';
  if (item.amount > 0 && / scholarship for year /.test(item.label)) return 'scholarship';
  return 'other';
}

export function annualFoodUtilities(life: Life, factor = foodLifestyleFactor(life)) {
  return localExpense(life.world, life.character.city, activePrison(life) ? 2100 : Math.round(9600 * factor));
}

export function livingBudget(life: Life): Record<LivingCategory, number> {
  const { world, property, career, character } = life;
  const city = character.city;
  const job = career.current;
  const commute = job && employerById.get(job.employerId)?.city !== city;
  const vehicle = ownedAssets(life).find((asset) => asset.city === city && assetById.get(asset.id)?.kind !== 'houses' && (asset.reliability ?? 0) >= 50);
  const housing = Math.round(residentialRent(world, city) * (property.residence === 'family' ? .65 : property.residence === 'rent' ? 1 : .25));
  const food = annualFoodUtilities(life);
  if (activePrison(life)) return { housing, 'food-utilities': food, transport: 0,
    personal: localExpense(world, city, 900) };
  return { housing, 'food-utilities': food,
    transport: localExpense(world, city, (job ? commute ? 4600 : 4000 : 2800) - (vehicle && !commute ? 450 : 0)),
    personal: localExpense(world, city, 3200) };
}

export function projectedSalary(life: Life, settlementYear = life.year + 1, age = life.character.age) {
  const job = life.career.current;
  const paidWork = job && job.startedYear < settlementYear ? job : undefined;
  const departure = life.career.history.findLast(({ endedYear, finalPay }) =>
    endedYear === settlementYear - 1 && finalPay !== undefined);
  const departurePay = departure?.finalPay ?? 0;
  const allowance = paidWork ? specialtyAllowance(paidWork) : 0;
  const overtime = paidWork ? overtimePay(life, paidWork, age) : 0;
  const currentPay = paidWork ? Math.round((paidWork.salary + allowance + overtime) * (departurePay > 0 ? .5 : 1)) : 0;
  return { departure, departurePay, paidWork, currentPay, allowance, overtime, total: departurePay + currentPay };
}

export function annualFinance(life: Life, elapsedAge: number) {
  if ((life.finance.lastSettledYear ?? -Infinity) >= life.year) return;
  const { departure, departurePay, paidWork, currentPay, allowance, overtime } = projectedSalary(life, life.year, elapsedAge);
  const priorReceipts = life.transactions.filter(({ year, category }) => year === life.year - 1 && carriedIncome(category));
  if (elapsedAge < 18 && !paidWork && !departure && !priorReceipts.some(({ category }) => category === 'freelance-income')) return;
  life.finance.lastSettledYear = life.year;
  const firstReceipt = life.transactions.length;
  const policy = policyForCity(life.character.city);
  if (departure && departurePay) {
    const employer = employerById.get(departure.employerId)!;
    record(life, 'finance', `I received my prorated final salary from ${employer.name}.`,
      { bank: departurePay }, 'salary', countryOf(employer.city));
  }
  if (paidWork) {
    const employer = employerById.get(paidWork.employerId)!;
    record(life, 'finance', `I received my ${departurePay > 0 ? 'prorated' : 'annual'} ${jobById.get(paidWork.jobId)!.type} salary from ${employer.name}.` +
      (allowance ? ' It included my specialty allowance.' : '') + (overtime ? ' I was paid for overtime.' : ''),
    { bank: currentPay }, 'salary', countryOf(employer.city));
  }
  if (elapsedAge >= 18) {
    const pay = life.transactions.slice(firstReceipt).filter(({ category }) => category === 'salary');
    const primaryPay = pay.reduce<Transaction | undefined>((largest, receipt) => !largest || receipt.amount > largest.amount ? receipt : largest, undefined);
    const gross = periodIncome(pay).earnings;
    settleAssets(life, life.year - 1);
    settlePension(life, gross, elapsedAge, primaryPay?.incomeSources?.[0]?.country);
    settleSavings(life);
    settleBondIncome(life);
  }
  settleIncomeTax(life, [...priorReceipts, ...life.transactions.slice(firstReceipt)]);
  if (elapsedAge < 18) return;
  const bills = livingBudget(life);
  const childcare = localExpense(life.world, life.character.city, annualChildcare(life));
  if (childcare && policy.family.childcareSupport) {
    postTransaction(life, 'Public childcare support', Math.round(childcare * policy.family.childcareSupport / 100), 'family-support');
  }
  householdCosts(life, bills.housing, bills['food-utilities'], childcare);
  settleChildSupport(life);
  for (const category of livingCategories) {
    const debt = life.finance.arrears[category];
    if (debt) life.finance.arrears[category] += postTransaction(life, `${financeLabels[category]} arrears`, -debt, category);
  }
  for (const category of livingCategories) {
    const paid = -postTransaction(life, financeLabels[category], -bills[category], category);
    life.finance.arrears[category] += bills[category] - paid;
  }
  if (childcare) life.finance.arrears.personal += childcare + postTransaction(life, 'Childcare', -childcare, 'personal');
  settleLoans(life);
  if (outstanding(life)) record(life, 'finance', 'I could not cover all my living costs. The unpaid bills carried forward.', { stress: 3 });
  else record(life, 'finance', 'I covered my living costs for the year.');
}
