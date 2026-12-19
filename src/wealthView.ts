import { findContact } from './engine/school.ts';
import { isTuitionDue, termCost } from './engine/academics.ts';
import { annualCarePayment } from './engine/advancedMedical.ts';
import { coverageCatalog } from './engine/advancedMedicalTypes.ts';
import { bankAvailability, creditScore, lendingIssue, loanApplicationIssue, loanBalance, loanFirstDue, loanName, quoteLoan, repaymentIssue, savingsInterest, savingsIssue, savingsRate } from './engine/banking.ts';
import { bondIncome, investmentName, investmentIssue, investmentPrice, saleInvestmentQuote } from './engine/investments.ts';
import { employeePensionContribution, multiCountryPensionRates, pensionClaimAge, pensionEntitlement, pensionMinimumYears } from './engine/pension.ts';
import type { PensionEarningsSlice } from './engine/pension.ts';
import { ownedAssets, rentalQuote, rentalTurnover } from './engine/property.ts';
import { annualChildcare } from './engine/familyLife.ts';
import { carriedIncome, estimateIncomeTaxes, livingBudget, outstandingLiving, projectedSalary } from './engine/finance.ts';
import { currentSportsContract } from './engine/sportsTypes.ts';
import { sportsOrganization } from './data/professionalSports.ts';
import type { Transaction } from './engine/financeTypes.ts';
import { playerPatient } from './engine/healthTypes.ts';
import { worldForCity } from './engine/internationalWorld.ts';
import { activeNpcCustody, caregiverAvailable, childPlacement } from './engine/legalStatus.ts';
import { gymAnnualPrice, gymAutoRenewEligible } from './engine/lifestyleProgress.ts';
import { coverageCountry } from './engine/medicalFinance.ts';
import { npcProfile } from './engine/npcs.ts';
import { petAnnualCare } from './engine/petMarket.ts';
import { petCity, petOwner, petRecords } from './engine/petOwnership.ts';
import { activePrison } from './engine/prisonState.ts';
import { employerById } from './data/employers.ts';
import { countryOf } from './data/geography.ts';
import { policyForCity } from './data/nationalPolicies.ts';
import { petBreedFor } from './data/petBreeds.ts';
import { childSupportDue, dependentChildren, householdContribution } from './engine/household.ts';
import { healthExpense, indexedCents, localExpense } from './engine/pricing.ts';
import { estate, unpaidLegalDebt } from './engine/wealth.ts';
import { activeCompany, ceoIncomeTax, ceoSalaryCap } from './engine/business.ts';
import { projectedFameRoyalties } from './engine/fame.ts';
import { projectedAdultIncome } from './engine/adultLife.ts';
import { instruments } from './engine/wealthTypes.ts';
import type { InstrumentId, LoanTerm, WealthAction } from './engine/wealthTypes.ts';
import type { Life } from './engine/types.ts';
import { skills } from './data/skills.ts';
import { assetById } from './data/shops.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

export type FinanceControl = { label: string; icon: Emoji; detail?: string; issue: string | null; action: WealthAction };
const rate = (value: number) => `${(value / 100).toFixed(2)}%`;
const encodedControl = (life: Life, control: Omit<FinanceControl, 'issue'>, issue: string | null = null): FinanceControl =>
  ({ ...control, issue: bankAvailability(life) ?? issue });

export function estateRows(life: Life) {
  const value = estate(life);
  return [
    { label: 'Net worth', value: money(value.total) }, { label: 'Available cash', value: money(value.cash) },
    { label: 'Savings deposits', value: money(value.savings) }, { label: 'Investment value', value: money(value.portfolio) },
    { label: 'Total liquid wealth', value: money(value.liquid) }, { label: 'Property value', value: money(value.property) },
    { label: 'Vehicle value', value: money(value.vehicles) },
    ...(value.business ? [{ label: 'Business equity', value: money(value.business) }] : []),
    { label: 'Loan balances and interest', value: money(value.loans) },
    { label: 'Unpaid bills & arrears', value: money(value.arrears) },
    ...(value.legal ? [{ label: 'Unpaid legal obligations', value: money(value.legal) }] : []),
    { label: 'Total liabilities', value: money(value.liabilities) },
  ];
}

export function annualFinanceProjection(life: Life) {
  if (life.character.causeOfDeath) {
    return {
      salary: 0, departurePay: 0, currentPay: 0, ceoSalary: 0, fameRoyalties: 0, adultCreatorIncome: 0, sugarAllowanceIncome: 0, sugarAllowancePaid: 0, prisonWork: 0, pension: 0, rent: 0,
      savingsInterest: 0, bondIncome: 0, childSupportReceived: 0, annualIncome: 0,
      housing: 0, foodUtilities: 0, transport: 0, personal: 0, netChildcare: 0, sharedBillsOffset: 0,
      childSupportPaid: 0, petCare: 0, gym: 0, healthCoverage: 0, ongoingMedical: 0, loanPayments: 0,
      rentalTurnover: 0, tuition: 0, tax: 0, employeeSocial: 0, employeePension: 0,
      annualExpenses: 0, annualSurplus: 0,
    };
  }

  const adult = life.character.age >= 18;
  const policy = policyForCity(life.character.city);
  const salaryPlan = projectedSalary(life, life.year + 1, life.character.age);
  const salary = salaryPlan.total;
  const sportsContract = currentSportsContract(life);
  const sportsClub = sportsContract && sportsOrganization(sportsContract.organization);
  const sportsPay = salaryPlan.sports?.earnings ?? 0;
  const sportsIncome = sportsClub && sportsPay > 0 ? { country: sportsClub.country, amount: sportsPay } : undefined;
  const prison = activePrison(life);
  const prisonWork = prison?.job && prison.job.since <= life.year ? prison.job.pay : 0;
  const company = activeCompany(life);
  const ceoSalary = !prison && company ? Math.min(company.ceoSalary, ceoSalaryCap(company)) : 0;
  const ceoTax = ceoSalary > 0 ? ceoIncomeTax(life.character.city, ceoSalary) : 0;
  const fameRoyalties = projectedFameRoyalties(life);
  const fameTax = fameRoyalties > 0 ? ceoIncomeTax(life.character.city, fameRoyalties) : 0;
  const adultProj = projectedAdultIncome(life);
  const adultCreatorIncome = adultProj.gross;
  const adultTax = adultProj.tax;
  const sugarAllowanceIncome = Math.max(0, adultProj.sugarNet);
  const sugarAllowancePaid = Math.max(0, -adultProj.sugarNet);

  let pension = 0;
  let rent = 0;
  let rentalTurnoverAmount = 0;
  let savingsInterestAmount = 0;
  let bondIncomeAmount = 0;
  let childSupportReceived = 0;
  let housing = 0;
  let foodUtilities = 0;
  let transport = 0;
  let personal = 0;
  let netChildcare = 0;
  let sharedBillsOffset = 0;
  let childSupportPaid = 0;
  let loanPayments = 0;
  let employeePension = 0;

  const rentalReceipts: Transaction[] = [];

  if (adult) {
    pension = !salary && life.career.retiredYear !== null && life.character.age >= pensionClaimAge(life) ?
      pensionEntitlement(life, life.character.age) : 0;
    for (const asset of ownedAssets(life)) {
      if (!asset.rental?.offered) continue;
      const quote = rentalQuote(life, asset);
      const occProb = Math.max(.18, Math.min(.92, (quote.demand + (asset.rental.occupied ? 10 : 0)) / 100));
      const expectedRent = Math.round(quote.rent * occProb);
      if (expectedRent > 0) {
        rent += expectedRent;
        rentalReceipts.push({
          year: life.year + 1,
          label: 'Estimated rental income',
          amount: expectedRent,
          category: 'rental-income',
          incomeSources: [{ country: countryOf(asset.city), amount: expectedRent }],
        });
      }
      rentalTurnoverAmount += Math.min(Math.round(rentalTurnover(asset, quote.rent) * occProb), expectedRent);
    }
    savingsInterestAmount = savingsInterest(life);
    bondIncomeAmount = bondIncome(life);

    const budget = livingBudget(life);
    housing = budget.housing;
    foodUtilities = budget['food-utilities'];
    transport = budget.transport;
    personal = budget.personal;

    const childcareGross = localExpense(life.world, life.character.city, annualChildcare(life));
    const childcareSupport = childcareGross && policy.family.childcareSupport ?
      Math.round(childcareGross * policy.family.childcareSupport / 100) : 0;
    netChildcare = childcareGross - childcareSupport;
    sharedBillsOffset = householdContribution(life, housing, foodUtilities, netChildcare, salary || pension)?.amount ?? 0;

    for (const child of dependentChildren(life)) {
      const placement = childPlacement(life, child.id);
      if (placement) {
        const caregiver = findContact(life, placement);
        if (placement === 'family-services' || caregiverAvailable(life, caregiver)) {
          const baseIncome = sportsContract ? sportsPay + prisonWork : life.career.current?.salary ?? (pension + prisonWork);
          childSupportPaid += Math.max(0, Math.min(3600, Math.round(baseIncome * .09)));
        }
        continue;
      }
      const custody = life.social.custody?.[child.id];
      const other = findContact(life, custody?.other);
      if (!custody || !other?.alive || activeNpcCustody(life, other.id)) continue;
      if (custody.residence === 'other') {
        const baseIncome = sportsContract ? sportsPay : life.career.current?.salary ?? pension;
        childSupportPaid += childSupportDue(life, baseIncome, child.id);
      } else {
        const profile = npcProfile(life, other);
        const factor = custody.residence === 'shared' ? .045 : .09;
        const spare = Math.max(0, profile.savings - Math.floor(profile.commitments * .5));
        childSupportReceived += Math.min(spare, 3600, Math.round(profile.income * factor));
      }
    }

    const nextYear = life.year + 1;
    for (const loan of life.wealth.loans) {
      const firstDue = loanFirstDue(loan);
      if (loan.status === 'paid' || firstDue === null || firstDue > nextYear) continue;
      const interest = indexedCents(loan.balance, loan.rate);
      const nextInterestDue = loan.interestDue + interest;
      const matured = nextYear >= firstDue + loan.term - 1;
      const nextPrincipalDue = matured ? loan.balance :
        Math.min(loan.balance, loan.overduePrincipal + Math.max(0, loan.installment - interest));
      loanPayments += nextPrincipalDue + nextInterestDue;
    }

    if (salary > 0) {
      const slices: PensionEarningsSlice[] = [];
      if (salaryPlan.departure && salaryPlan.departurePay > 0) {
        slices.push({ country: countryOf(employerById.get(salaryPlan.departure.employerId)!.city), amount: salaryPlan.departurePay });
      }
      if (salaryPlan.paidWork && salaryPlan.currentPay > 0) {
        slices.push({ country: countryOf(employerById.get(salaryPlan.paidWork.employerId)!.city), amount: salaryPlan.currentPay });
      }
      if (sportsIncome) slices.push(sportsIncome);
      if (slices.length > 0) {
        const resolved = multiCountryPensionRates(slices, countryOf(life.character.city));
        employeePension = indexedCents(resolved.gross, resolved.employeeRate);
      } else {
        employeePension = employeePensionContribution(salary, policy.pension);
      }
    }
  }

  let petCare = 0;
  for (const pet of petRecords(life)) {
    if (pet.status !== 'owned' || pet.care.startedYear > life.year || pet.care.lastYear >= life.year) continue;
    if (petOwner(pet, life.year) !== 'self') continue;
    const city = petCity(pet, life.year);
    const breed = petBreedFor(pet.breedId);
    if (breed) petCare += petAnnualCare(life, breed, city, worldForCity(life, city));
  }

  const gymState = life.lifestyle?.gym;
  const gym = gymState && gymAutoRenewEligible(life) ?
    gymAnnualPrice(life, gymState.id) : 0;

  const coverage = life.medical?.advanced?.coverage;
  const healthCoverage = coverage?.status === 'active' && coverage.auto &&
    coverageCountry(life, coverage) === countryOf(life.character.city) ?
    healthExpense(worldForCity(life, life.character.city), life.character.city, coverageCatalog[coverage.id].premium) : 0;

  let ongoingMedical = 0;
  for (const condition of life.illnesses) {
    if (condition.patient !== playerPatient || condition.started > life.year) continue;
    const plan = condition.clinical?.plan;
    if (plan?.status === 'active' && plan.followUp <= life.year + 1 && plan.last < life.year + 1) {
      ongoingMedical += annualCarePayment(life, plan.kind, plan.annualBase).patient;
    }
  }

  const enrollment = life.academic.enrollment;
  const tuition = !prison && enrollment && enrollment.tuition > 0 && !isTuitionDue(enrollment) &&
    enrollment.yearsCompleted + 1 < enrollment.duration &&
    enrollment.funding !== 'parents' && enrollment.funding !== 'student-loan' ?
    Math.max(0, termCost(life, enrollment)) : 0;

  const projectedReceipts: Transaction[] = [
    ...life.transactions.filter((item) => item.year === life.year && carriedIncome(item.category)),
    ...rentalReceipts,
  ];
  if (salaryPlan.departure && salaryPlan.departurePay > 0) {
    projectedReceipts.push({
      year: life.year + 1,
      label: 'Estimated final salary',
      amount: salaryPlan.departurePay,
      category: 'salary',
      incomeSources: [{ country: countryOf(employerById.get(salaryPlan.departure.employerId)!.city), amount: salaryPlan.departurePay }],
    });
  }
  if (salaryPlan.paidWork && salaryPlan.currentPay > 0) {
    projectedReceipts.push({
      year: life.year + 1,
      label: 'Estimated salary',
      amount: salaryPlan.currentPay,
      category: 'salary',
      incomeSources: [{ country: countryOf(employerById.get(salaryPlan.paidWork.employerId)!.city), amount: salaryPlan.currentPay }],
    });
  }
  if (sportsIncome) projectedReceipts.push({ year: life.year + 1, label: 'Estimated sports salary',
    amount: sportsIncome.amount, category: 'salary', incomeSources: [sportsIncome] });
  if (bondIncomeAmount > 0) {
    projectedReceipts.push({ year: life.year + 1, label: 'Estimated bond income', amount: bondIncomeAmount, category: 'investment-income' });
  }
  if (savingsInterestAmount > 0) {
    projectedReceipts.push({
      year: life.year + 1,
      label: 'Estimated savings interest',
      amount: 0,
      category: 'savings-interest',
      detail: { kind: 'savings', delta: savingsInterestAmount },
    });
  }
  if (pension > 0) {
    projectedReceipts.push({ year: life.year + 1, label: 'Estimated pension', amount: pension, category: 'pension-income' });
  }
  const taxBreakdown = salary > 0 || adult || projectedReceipts.length > 0 ? estimateIncomeTaxes(life, projectedReceipts) : null;
  const deductions = { tax: (taxBreakdown?.totalTax ?? 0) + ceoTax + fameTax + adultTax, employee: taxBreakdown?.totalEmployeeSocial ?? 0 };

  // Bank Balance cash income excludes savings interest, which is credited directly to Savings.
  const annualIncome = salary + ceoSalary + fameRoyalties + adultCreatorIncome + sugarAllowanceIncome + prisonWork + pension + rent + bondIncomeAmount + childSupportReceived;
  const householdNet = Math.max(0, housing + foodUtilities + transport + personal + netChildcare - sharedBillsOffset);
  const annualExpenses = householdNet + childSupportPaid + sugarAllowancePaid + petCare + gym + healthCoverage + ongoingMedical +
    loanPayments + rentalTurnoverAmount + tuition + deductions.tax + deductions.employee + employeePension;
  const annualSurplus = annualIncome - annualExpenses;

  return {
    salary, departurePay: salaryPlan.departurePay, currentPay: salaryPlan.currentPay, ...(sportsPay > 0 && { sportsPay }),
    ceoSalary, fameRoyalties, adultCreatorIncome, sugarAllowanceIncome, sugarAllowancePaid, prisonWork, pension, rent, savingsInterest: savingsInterestAmount, bondIncome: bondIncomeAmount, childSupportReceived,
    annualIncome,
    housing, foodUtilities, transport, personal, netChildcare, sharedBillsOffset,
    childSupportPaid, petCare, gym, healthCoverage, ongoingMedical, loanPayments,
    rentalTurnover: rentalTurnoverAmount, tuition, tax: deductions.tax, employeeSocial: deductions.employee, employeePension,
    annualExpenses, annualSurplus,
  };
}

export function unpaidObligations(life: Life) {
  const livingBills = outstandingLiving(life);
  const taxArrears = life.finance.taxArrears ?? 0;
  const supportArrears = life.finance.supportArrears ?? 0;
  const enrollment = life.academic.enrollment;
  const tuitionDue = enrollment && isTuitionDue(enrollment) ? Math.max(0, termCost(life, enrollment)) : 0;
  const defaultedLoans = life.wealth.loans.filter((loan) => loan.status === 'defaulted').reduce((sum, loan) => sum + loanBalance(loan), 0);
  const overdueLoans = life.wealth.loans.filter((loan) => loan.status === 'active' && (loan.overduePrincipal > 0 || loan.interestDue > 0))
    .reduce((sum, loan) => sum + loan.overduePrincipal + loan.interestDue, 0);
  const legal = unpaidLegalDebt(life);
  const rows: { label: string; value: string }[] = [];
  if (livingBills > 0) rows.push({ label: 'Unpaid living bills', value: money(livingBills) });
  if (taxArrears > 0) rows.push({ label: 'Unpaid taxes & contributions', value: money(taxArrears) });
  if (supportArrears > 0) rows.push({ label: 'Child support arrears', value: money(supportArrears) });
  if (tuitionDue > 0) rows.push({ label: 'Current tuition due', value: money(tuitionDue) });
  if (defaultedLoans > 0) rows.push({ label: 'Loans in default', value: money(defaultedLoans) });
  if (overdueLoans > 0) rows.push({ label: 'Overdue loan balance', value: money(overdueLoans) });
  if (legal > 0) rows.push({ label: 'Outstanding legal obligations', value: money(legal) });
  return {
    livingBills, taxArrears, supportArrears, tuitionDue, defaultedLoans, overdueLoans, legal,
    total: livingBills + taxArrears + supportArrears + tuitionDue + legal + defaultedLoans + overdueLoans,
    rows,
  };
}

export function currentFinanceSummary(life: Life) {
  const value = estate(life);
  const assets = value.liquid + value.property + value.vehicles + (value.business ?? 0);
  const projection = annualFinanceProjection(life);
  return {
    ...value, assets, annualIncome: projection.annualIncome, annualExpenses: projection.annualExpenses,
    annualSurplus: projection.annualSurplus, savingsInterest: projection.savingsInterest,
  };
}

export function financeSummaryRows(life: Life) {
  const { cash, savings, annualIncome, annualExpenses, annualSurplus, savingsInterest: interestToSavings, assets, liabilities, total } = currentFinanceSummary(life);
  return [
    { label: 'Bank Balance', value: money(cash) },
    { label: 'Estimated Annual Income', value: money(annualIncome) },
    { label: 'Estimated Annual Expenses', value: money(annualExpenses) },
    { label: annualSurplus >= 0 ? 'Estimated Annual Surplus' : 'Estimated Annual Deficit', value: money(annualSurplus) },
    { label: 'Savings', value: money(savings) },
    ...(interestToSavings > 0 ? [{ label: 'Estimated Savings Interest', value: `${money(interestToSavings)} (to Savings)` }] : []),
    { label: 'Total Assets', value: money(assets) },
    { label: 'Total Debt', value: money(liabilities) },
    { label: 'Net Worth', value: money(total) },
  ];
}

export function financeProjectionRows(life: Life) {
  const p = annualFinanceProjection(life);
  const income: { label: string; value: string }[] = [];
  if ('sportsPay' in p && p.sportsPay) {
    if (p.departurePay > 0) income.push({ label: 'Prorated final salary (previous job)', value: money(p.departurePay) });
    income.push({ label: 'Estimated sports salary', value: money(p.sportsPay) });
  } else if (p.departurePay > 0 && p.currentPay > 0) {
    income.push(
      { label: 'Prorated final salary (previous job)', value: money(p.departurePay) },
      { label: 'Prorated salary (current job)', value: money(p.currentPay) },
    );
  } else if (p.departurePay > 0) {
    income.push({ label: 'Prorated final salary', value: money(p.departurePay) });
  } else if (p.salary > 0) {
    income.push({ label: 'Estimated gross salary', value: money(p.salary) });
  }
  if (p.ceoSalary > 0) income.push({ label: 'Estimated CEO salary', value: money(p.ceoSalary) });
  if (p.fameRoyalties > 0) income.push({ label: 'Estimated entertainment royalties', value: money(p.fameRoyalties) });
  if (p.adultCreatorIncome > 0) income.push({ label: 'Estimated 21+ subscription income', value: money(p.adultCreatorIncome) });
  if (p.sugarAllowanceIncome > 0) income.push({ label: 'Estimated sugar allowance received', value: money(p.sugarAllowanceIncome) });
  if (p.pension > 0) income.push({ label: 'Estimated retirement pension', value: money(p.pension) });
  if (p.rent > 0) income.push({ label: 'Estimated rental income', value: money(p.rent) });
  if (p.bondIncome > 0) income.push({ label: 'Estimated investment distributions', value: money(p.bondIncome) });
  if (p.prisonWork > 0) income.push({ label: 'Estimated prison work income', value: money(p.prisonWork) });
  if (p.childSupportReceived > 0) income.push({ label: 'Estimated child support received', value: money(p.childSupportReceived) });
  income.push({ label: 'Estimated Annual Income (Bank)', value: money(p.annualIncome) });
  if (p.savingsInterest > 0) income.push({ label: 'Estimated savings interest (to Savings)', value: money(p.savingsInterest) });

  const expenses: { label: string; value: string }[] = [];
  if (p.housing > 0) expenses.push({ label: 'Housing', value: money(p.housing) });
  if (p.foodUtilities > 0) expenses.push({ label: 'Food & Utilities', value: money(p.foodUtilities) });
  if (p.transport > 0) expenses.push({ label: 'Transportation', value: money(p.transport) });
  if (p.personal > 0) expenses.push({ label: 'Personal Expenses', value: money(p.personal) });
  if (p.netChildcare > 0) expenses.push({ label: 'Childcare (net of support)', value: money(p.netChildcare) });
  if (p.sharedBillsOffset > 0) expenses.push({ label: 'Spouse shared bills offset', value: money(-p.sharedBillsOffset) });
  if (p.childSupportPaid > 0) expenses.push({ label: 'Child support', value: money(p.childSupportPaid) });
  if (p.sugarAllowancePaid > 0) expenses.push({ label: 'Sugar allowance paid', value: money(p.sugarAllowancePaid) });
  if (p.petCare > 0) expenses.push({ label: 'Annual pet care', value: money(p.petCare) });
  if (p.gym > 0) expenses.push({ label: 'Gym membership renewal', value: money(p.gym) });
  if (p.healthCoverage > 0) expenses.push({ label: 'Health coverage renewal', value: money(p.healthCoverage) });
  if (p.ongoingMedical > 0) expenses.push({ label: 'Ongoing medical care', value: money(p.ongoingMedical) });
  if (p.loanPayments > 0) expenses.push({ label: 'Scheduled loan payments', value: money(p.loanPayments) });
  if (p.rentalTurnover > 0) expenses.push({ label: 'Rental property turnover', value: money(p.rentalTurnover) });
  if (p.tuition > 0) expenses.push({ label: 'Next-year tuition (cash)', value: money(p.tuition) });
  if (p.tax > 0) expenses.push({ label: 'Estimated income tax', value: money(p.tax) });
  if (p.employeeSocial > 0) expenses.push({ label: 'Estimated employee social contribution', value: money(p.employeeSocial) });
  if (p.employeePension > 0) expenses.push({ label: 'Estimated employee pension contribution', value: money(p.employeePension) });
  expenses.push(
    { label: 'Estimated Annual Expenses', value: money(p.annualExpenses) },
    { label: p.annualSurplus >= 0 ? 'Estimated Annual Surplus' : 'Estimated Annual Deficit', value: money(p.annualSurplus) },
  );

  return { income, expenses, obligations: unpaidObligations(life).rows };
}

export function investmentHoldingsRows(life: Life) {
  return instruments.flatMap((id) => {
    const holding = life.wealth.portfolio[id];
    if (!holding?.units) return [];
    const current = holding.units * investmentPrice(life, id);
    const gain = current - holding.basis;
    return [{ label: `${investmentName(life, id)} (${holding.units})`, value: `${money(current)} (${gain >= 0 ? '+' : ''}${money(gain)})` }];
  });
}
export function estateHistory(life: Life) {
  return [...life.wealth.snapshots.slice(-8)].reverse().map(({ year, total }) => ({ label: String(year), value: money(total) }));
}

export type FinancialBreakdownRow = {
  key: 'properties' | 'vehicles' | 'investments' | 'savings' | 'debts';
  icon: Emoji;
  label: string;
  detail?: string;
  value: string;
  tone?: 'negative' | 'neutral';
  action?: 'loans';
};

export type FinancialHoldingRow = {
  key: InstrumentId;
  name: string;
  units: number;
  value: string;
  gain: string;
  tone: 'positive' | 'negative' | 'neutral';
};

export type FinancialValuationRow = {
  year: number;
  value: string;
  delta?: string;
  tone: 'positive' | 'negative' | 'neutral';
};

export type FinancialDetailsView = {
  netWorth: string;
  netWorthTone: 'positive' | 'negative' | 'neutral';
  netWorthChange?: { label: string; tone: 'positive' | 'negative' | 'neutral' };
  bankBalance: string;
  bankTone: 'negative' | 'neutral';
  totalAssets: string;
  annual: {
    income: string;
    expenses: string;
    net: string;
    netLabel: string;
    netTone: 'positive' | 'negative' | 'neutral';
    incomeShare: number;
    expenseShare: number;
    savingsInterestNote?: string;
    incomeBreakdown: { label: string; value: string }[];
    expenseBreakdown: { label: string; value: string }[];
  };
  obligations: { label: string; value: string }[];
  breakdown: FinancialBreakdownRow[];
  holdings: FinancialHoldingRow[];
  valuations: FinancialValuationRow[];
};

function signedMoney(amount: number) {
  return amount > 0 ? `+${money(amount)}` : money(amount);
}

function amountTone(amount: number): 'positive' | 'negative' | 'neutral' {
  return amount > 0 ? 'positive' : amount < 0 ? 'negative' : 'neutral';
}

export function financialDetailsView(life: Life): FinancialDetailsView {
  const summary = currentFinanceSummary(life);
  const projection = financeProjectionRows(life);
  const snapshots = life.wealth.snapshots ?? [];
  const prior = snapshots.findLast((item) => item.year < life.year);
  const delta = prior ? summary.total - prior.total : null;
  const deltaTone = delta === null ? null : amountTone(delta);
  const netWorthChange = delta === null || deltaTone === null ? undefined : {
    label: deltaTone === 'neutral' ? `No change since ${prior!.year}` : `${signedMoney(delta)} since ${prior!.year}`,
    tone: deltaTone,
  };

  const peakAnnual = Math.max(summary.annualIncome, summary.annualExpenses);
  const incomeShare = peakAnnual > 0 ? Math.round((summary.annualIncome / peakAnnual) * 100) : 0;
  const expenseShare = peakAnnual > 0 ? Math.round((summary.annualExpenses / peakAnnual) * 100) : 0;

  const incomeBreakdown = projection.income.filter(({ label }) =>
    label !== 'Estimated Annual Income (Bank)' && label !== 'Estimated savings interest (to Savings)');
  const expenseBreakdown = projection.expenses.filter(({ label }) =>
    label !== 'Estimated Annual Expenses' && label !== 'Estimated Annual Surplus' && label !== 'Estimated Annual Deficit');

  const owned = ownedAssets(life);
  const propertyCount = owned.filter((item) => assetById.get(item.id)?.kind === 'houses').length;
  const vehicleCount = owned.length - propertyCount;

  const holdings: FinancialHoldingRow[] = instruments.flatMap((id) => {
    const holding = life.wealth.portfolio[id];
    if (!holding?.units) return [];
    const current = holding.units * investmentPrice(life, id);
    const gain = current - holding.basis;
    return [{
      key: id,
      name: investmentName(life, id),
      units: holding.units,
      value: money(current),
      gain: signedMoney(gain),
      tone: amountTone(gain),
    }];
  });

  const breakdown: FinancialBreakdownRow[] = [];
  if (summary.property > 0 || propertyCount > 0) {
    breakdown.push({
      key: 'properties', icon: 'home', label: 'Properties',
      detail: propertyCount > 0 ? `${propertyCount} ${propertyCount === 1 ? 'property' : 'properties'}` : undefined,
      value: money(summary.property),
    });
  }
  if (summary.vehicles > 0 || vehicleCount > 0) {
    breakdown.push({
      key: 'vehicles', icon: 'car', label: 'Vehicles',
      detail: vehicleCount > 0 ? `${vehicleCount} ${vehicleCount === 1 ? 'vehicle' : 'vehicles'}` : undefined,
      value: money(summary.vehicles),
    });
  }
  if (summary.portfolio > 0 || holdings.length > 0) {
    breakdown.push({
      key: 'investments', icon: 'harder', label: 'Investments',
      detail: holdings.length > 0 ? `${holdings.length} ${holdings.length === 1 ? 'holding' : 'holdings'}` : undefined,
      value: money(summary.portfolio),
    });
  }
  if (summary.savings > 0 || summary.savingsInterest > 0 || life.character.age >= 18) {
    breakdown.push({
      key: 'savings', icon: 'savings', label: 'Savings',
      detail: summary.savingsInterest > 0 ? `+${money(summary.savingsInterest)}/yr est. interest` : undefined,
      value: money(summary.savings),
    });
  }
  const activeLoans = life.wealth.loans.filter((loan) => loan.status !== 'paid').length;
  if (summary.liabilities > 0 || life.wealth.loans.length > 0 || life.character.age >= 18) {
    const debtParts: string[] = [];
    if (activeLoans > 0) debtParts.push(`${activeLoans} active ${activeLoans === 1 ? 'loan' : 'loans'}`);
    if (summary.arrears > 0) debtParts.push(`arrears ${money(summary.arrears)}`);
    if (summary.legal) debtParts.push(`legal ${money(summary.legal)}`);
    breakdown.push({
      key: 'debts', icon: 'bank', label: 'Loans & Debts',
      detail: debtParts.length ? debtParts.join(' · ') : 'Manage loans and credit',
      value: money(summary.liabilities),
      tone: amountTone(summary.liabilities) === 'positive' ? 'negative' : 'neutral',
      action: 'loans',
    });
  }

  const recentSnapshots = snapshots.slice(-8);
  const valuations: FinancialValuationRow[] = [...recentSnapshots].reverse().map((snap, revIndex) => {
    const origIndex = recentSnapshots.length - 1 - revIndex;
    const prev = origIndex > 0 ? recentSnapshots[origIndex - 1] : undefined;
    const diff = prev ? snap.total - prev.total : null;
    const tone = diff === null ? 'neutral' : amountTone(diff);
    return {
      year: snap.year,
      value: money(snap.total),
      delta: diff === null || tone === 'neutral' ? undefined : signedMoney(diff),
      tone,
    };
  });

  const netTone = amountTone(summary.annualSurplus);
  return {
    netWorth: money(summary.total),
    netWorthTone: amountTone(summary.total),
    netWorthChange,
    bankBalance: money(summary.cash),
    bankTone: amountTone(summary.cash) === 'negative' ? 'negative' : 'neutral',
    totalAssets: money(summary.assets),
    annual: {
      income: money(summary.annualIncome),
      expenses: money(summary.annualExpenses),
      net: signedMoney(summary.annualSurplus),
      netLabel: netTone === 'negative' ? 'Net Annual Deficit' : 'Net Annual Income',
      netTone,
      incomeShare,
      expenseShare,
      savingsInterestNote: summary.savingsInterest > 0 ? `Plus ${money(summary.savingsInterest)}/yr estimated savings interest (to Savings).` : undefined,
      incomeBreakdown,
      expenseBreakdown,
    },
    obligations: projection.obligations,
    breakdown,
    holdings,
    valuations,
  };
}

export function parseCashAmount(value: string) {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,8}(?:\.\d{0,2})?$/.test(normalized)) return 0;
  const [whole, decimal = ''] = normalized.split('.');
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
}

export function savingsRows(life: Life) {
  const history = life.transactions.filter((item) => item.detail?.kind === 'savings');
  return [{ label: 'Savings balance', value: money(life.wealth.savings) }, { label: 'Current annual rate', value: rate(savingsRate(life)) },
    { label: 'Cash available', value: money(life.character.bank) },
    { label: 'Lifetime interest', value: money(history.reduce((sum, item) => sum + (item.category === 'savings-interest' && item.detail?.kind === 'savings' ? item.detail.delta : 0), 0)) }];
}

export function savingsHistory(life: Life) {
  return life.transactions.filter((item) => item.detail?.kind === 'savings').slice(-12).reverse().map((item, index) => ({
    label: `${item.year} · ${item.label}`, value: money(item.detail?.kind === 'savings' ? item.detail.delta : 0), key: String(index),
  }));
}

export function savingsControls(life: Life, amount: number): FinanceControl[] {
  return (['deposit', 'withdraw'] as const).map((direction) => encodedControl(life, { label: direction === 'deposit' ? 'Deposit' : 'Withdraw',
    icon: direction === 'deposit' ? 'savings' : 'bank', detail: amount ? money(amount) : 'Enter an amount above.', action: { type: 'savings-transfer', direction, amount } },
  savingsIssue(life, direction, amount)));
}

const lendingOptions: readonly [number, LoanTerm][] = [[5000, 3], [15000, 3], [30000, 5], [60000, 7]];

export function loanView(life: Life) {
  const offer = life.wealth.loanOffer;
  const applications = lendingOptions.map(([principal, term]) => {
    const quote = quoteLoan(life, principal, term);
    const risk = lendingIssue(life, quote);
    return encodedControl(life, { label: `Apply for ${money(principal)}`, icon: 'work', detail: `${term} years · ${rate(quote.rate)} fixed · ${money(quote.installment)}/year${risk ? ` · ${risk}` : ''}`,
      action: { type: 'request-loan', principal, term } }, loanApplicationIssue(life, principal, term));
  });
  const full = (amount: number) => money(amount);
  return {
    credit: [{ label: 'Creditworthiness', value: `${creditScore(life)}/100` }, { label: 'Unpaid bills & arrears', value: money(estate(life).arrears) }],
    offer: offer ? { rows: [{ label: 'Principal', value: money(offer.principal) }, { label: 'Fixed annual interest', value: rate(offer.rate) },
      { label: 'Annual installment', value: money(offer.installment) }, { label: 'Term', value: `${offer.term} years` }, { label: 'Expires', value: 'Next Age Up' }],
    controls: [encodedControl(life, { label: 'Accept Loan Offer', icon: 'accept', detail: `${money(offer.principal)} now · ${money(offer.installment)} per year`,
      action: { type: 'respond-loan', accept: true } }, lendingIssue(life, offer, true)), encodedControl(life, { label: 'Decline Loan Offer', icon: 'decline',
      action: { type: 'respond-loan', accept: false } })] } : null,
    applications,
    loans: [...life.wealth.loans].reverse().map((loan) => {
      const status = loan.status === 'defaulted' ? 'In default' : loan.status === 'paid' ? 'Paid in full' : 'Active';
      const balance = loanBalance(loan);
      return {
        id: loan.id, title: `${loanName(loan)} · ${loan.year}`, status, balance,
        rows: [{ label: 'Status', value: status },
          { label: 'Original principal', value: money(loan.principal) }, { label: 'Outstanding principal', value: money(loan.balance) },
          { label: 'Unpaid interest', value: money(loan.interestDue) }, { label: 'Overdue principal', value: money(loan.overduePrincipal) },
          { label: 'Fixed annual interest', value: rate(loan.rate) }, { label: 'Scheduled installment', value: money(loan.installment) },
          { label: 'Missed installments', value: loan.missedLifetime },
          { label: 'Due by year', value: loanFirstDue(loan) === null ? 'Deferred until studies end' : loanFirstDue(loan)! + loan.term - 1 }],
        history: [...loan.history.slice(-6)].reverse().map(({ year, kind, principal, interest, shortfall }, index) => ({
          key: String(index), label: `${year} · ${kind === 'early' ? 'Early payment' : 'Annual installment'}`,
          value: `${money(principal)} principal · ${money(interest)} interest${shortfall ? ` · ${money(shortfall)} missed` : ''}`,
        })),
        controls: loan.status === 'paid' ? [] : [...new Set([Math.min(5000, balance), balance])].map((amount) =>
          encodedControl(life, { label: amount === balance ? 'Repay in Full' : 'Make Early Payment', detail: full(amount), icon: 'bank',
            action: { type: 'repay-loan', id: loan.id, amount } }, repaymentIssue(life, loan.id, amount))),
      };
    }),
  };
}

export function retirementView(life: Life) {
  const { credits, benefitsPaid, lastBenefit } = life.wealth.pension;
  const policy = policyForCity(life.character.city).pension;
  const age = pensionClaimAge(life);
  const eligible = credits.length >= policy.minimumYears || credits.filter(({ country }) => country === undefined).length >= pensionMinimumYears;
  const status = !eligible ? `Requires ${policy.minimumYears} contribution years` : life.career.retiredYear === null ?
    `Available after retirement from pension age ${age}` : life.character.age < age ? `Payments start from age ${age}` : 'Retired and eligible';
  return { status, rows: [{ label: 'Eligibility', value: status }, { label: 'Contribution years', value: credits.length },
    { label: 'Annual benefit estimate', value: money(pensionEntitlement(life)) }, { label: 'Latest payment', value: money(lastBenefit) },
    { label: 'Lifetime pension income', value: money(benefitsPaid) }],
  history: [...credits.slice(-12)].reverse().map(({ year, employee, employer }) => ({ label: String(year), value: `${money(employee)} employee · ${money(employer)} employer` })) };
}

export const findFund = (value?: string) => instruments.find((id) => id === value);
export function funds(life: Life) {
  return instruments.map((id) => ({ id, name: investmentName(life, id), detail: `${money(investmentPrice(life, id))}/unit · ${life.wealth.portfolio[id]?.units ?? 0} owned`,
    icon: (id === 'government-bonds' ? 'bonds' : 'harder') as Emoji }));
}

export function fundView(life: Life, id: InstrumentId) {
  const price = investmentPrice(life, id);
  const holding = life.wealth.portfolio[id] ?? { units: 0, basis: 0, realized: 0 };
  const value = holding.units * price;
  const rows = [{ label: 'Price per unit', value: money(price) }, { label: 'Units held', value: holding.units },
    { label: 'Current value', value: money(value) }, { label: 'Cost basis', value: money(holding.basis) },
    { label: 'Realized gain or loss', value: money(holding.realized) }, { label: 'Unrealized gain or loss', value: money(value - holding.basis) }];
  const trade = (side: 'buy' | 'sell', units: number) => {
    const action = { type: 'trade-fund', instrument: id, side, units } as const;
    const gross = price * units;
    return encodedControl(life, { icon: side === 'buy' ? 'cart' : 'bank', label: `${side === 'buy' ? 'Buy' : 'Sell'} ${units} ${units === 1 ? 'unit' : 'units'}`,
      detail: money(side === 'buy' ? gross : saleInvestmentQuote(gross)), action }, investmentIssue(life, action));
  };
  return { rows, price, units: holding.units, value, buy: [1, 5, 20, 100].map((units) => trade('buy', units)),
    sell: holding.units ? [...new Set([1, Math.min(5, holding.units), Math.min(100, holding.units)])].map((units) => trade('sell', units)) : [] };
}

export function finalAssetRows(life: Life) {
  return ownedAssets(life).map((item) => ({ key: item.ownershipId, label: assetById.get(item.id)!.name, value: item.city }));
}

export function finalSkillRows(life: Life) {
  return Object.entries(life.skills.entries).filter(([, skill]) => skill.best >= 30 || skill.awards > 0)
    .sort(([, first], [, second]) => second.best - first.best).slice(0, 5)
    .map(([id, skill]) => ({ label: skills[id as keyof typeof skills].name, value: `${skill.best}% personal best · ${skill.awards} awards` }));
}

export function familyMilestoneRows(life: Life) {
  return [...life.social.romances.flatMap((entry) => entry.wedding === null ? [] : [{ key: entry.person, label: `${entry.wedding} · Married`,
    value: findContact(life, entry.person)?.name ?? 'Partner' }]),
  ...Object.entries(life.social.children).map(([id, child]) => ({ key: id, label: `${child.year} · ${child.adopted ? 'Adopted' : 'Welcomed'}`,
    value: findContact(life, id)?.name ?? 'Child' }))];
}
