import { recordNotice } from './eventNotices.ts';
import { employerById } from '../data/employers.ts';
import { countryOf } from '../data/geography.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import { petBreedFor } from '../data/petBreeds.ts';
import { isTuitionDue, termCost } from './academics.ts';
import { annualChildcare } from './familyLife.ts';
import { incomeTax, livingBudget, nationalIncomeDeductions, outstanding } from './finance.ts';
import { childSupportDue, dependentChildren, householdContribution } from './household.ts';
import { worldForCity } from './internationalWorld.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { legalObligations } from './justice.ts';
import { activeNpcCustody, caregiverAvailable, childPlacement, civilRemaining } from './legalStatus.ts';
import { employeePensionContribution } from './pension.ts';
import { petAnnualCare } from './petMarket.ts';
import { petCity, petOwner, petRecords } from './petOwnership.ts';
import { indexedCents, localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { findContact } from './school.ts';
import { national } from './world.ts';
import { loanTerms } from './wealthTypes.ts';
import type { LoanQuote, LoanTerm, PersonalLoan, WealthAction } from './wealthTypes.ts';
import type { Life } from './types.ts';

export const savingsCap = 1_000_000_000;
export const principalLimit = 60000;
export const minimumPrincipal = 5000;
export const savingsRate = (life: Life) => Math.max(45, Math.min(520, Math.round(national(life.world).interest * .66 - 35)));

export function bankAvailability(life: Life) {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  return life.character.age < 18 ? 'Banking opens at age 18.' : null;
}

export function savingsIssue(life: Life, direction: 'deposit' | 'withdraw', amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 1 || (direction !== 'deposit' && direction !== 'withdraw')) return 'Enter a positive amount.';
  if (direction === 'withdraw') return amount > life.wealth.savings ? 'Your savings do not cover this withdrawal.' : null;
  if (amount > life.character.bank) return 'Your cash does not cover this deposit.';
  return amount + life.wealth.savings > savingsCap ? 'This deposit exceeds the account limit.' : null;
}

export function transferSavings(life: Life, action: Extract<WealthAction, { type: 'savings-transfer' }>) {
  const issue = savingsIssue(life, action.direction, action.amount);
  if (issue) return issue;
  const deposit = action.direction === 'deposit';
  const delta = action.amount * (deposit ? 1 : -1);
  life.wealth.savings += delta;
  postTransaction(life, deposit ? 'Cash deposited into savings' : 'Savings transferred to cash', -delta, 'savings-transfer', { kind: 'savings', delta });
  recordNotice(life, 'finance', deposit ? 'Savings Deposit' : 'Savings Withdrawal', deposit ? 'I moved cash into savings.' : 'I moved savings into my cash balance.');
  return null;
}

export function savingsInterest(life: Life) {
  return Math.min(savingsCap - life.wealth.savings, indexedCents(life.wealth.savings, savingsRate(life)));
}

export function settleSavings(life: Life) {
  const increment = savingsInterest(life);
  if (!increment) return;
  life.wealth.savings += increment;
  postTransaction(life, 'Annual savings interest', 0, 'savings-interest', { kind: 'savings', delta: increment });
}

function unpaidLegalAmount(life: Life) {
  const criminal = legalObligations(life).reduce((sum, entry) => sum + Math.max(0, entry.remaining), 0);
  const civil = (life.livingLaw?.civil ?? []).reduce((sum, entry) => {
    if (entry.direction !== 'respondent' || entry.stage !== 'closed' || entry.terminal || !entry.result ||
      entry.result.outcome === 'dismissed' || entry.result.outcome === 'terminated') return sum;
    return sum + Math.max(0, civilRemaining(entry));
  }, 0);
  return criminal + civil;
}

export function creditScore(life: Life) {
  const job = life.career.current;
  const activeLate = life.wealth.loans.reduce((sum, loan) => sum + (loan.status === 'paid' ? 0 : loan.missedLifetime), 0);
  const resolvedLate = life.wealth.loans.reduce((sum, loan) => sum + (loan.status === 'paid' ? loan.missedLifetime : 0), 0);
  const defaultedCount = life.wealth.loans.filter((loan) => loan.status === 'defaulted').length;
  const onTimeYears = life.wealth.loans.reduce((sum, loan) => sum + loan.history.filter((entry) => entry.kind === 'annual' && entry.shortfall === 0).length, 0);
  const cleared = life.wealth.loans.filter((loan) => loan.status === 'paid').length;
  const liabilities = life.wealth.loans.reduce((sum, loan) => sum + loan.balance + loan.interestDue, 0);
  const unpaid = outstanding(life) + unpaidLegalAmount(life);
  const jobYears = job ? life.year - job.startedYear : 0;
  const recent = life.wealth.lastApplication !== null && life.year - life.wealth.lastApplication <= 1;
  const latePenalty = Math.min(26, Math.round(activeLate * 3 + resolvedLate * 1.2));
  return clamp(Math.round(38 + (job ? 12 + job.security * .13 + Math.min(14, (job.salary - incomeTax(job.salary, policyForCity(life.character.city).tax)) / 5200) : 0) +
    Math.min(10, jobYears * 2) + Math.min(9, (life.character.bank + life.wealth.savings) / 12000) + Math.min(10, cleared * 3) + Math.min(6, onTimeYears) -
    Math.min(34, unpaid / 1200) - Math.min(24, liabilities / 3500) - latePenalty - Math.min(18, defaultedCount * 12) - Number(recent) * 5));
}

export function loanBalance(loan: PersonalLoan) {
  return loan.balance + loan.interestDue;
}

export function loanInstallment(principal: number, rate: number, term: LoanTerm) {
  const fraction = rate / 10000;
  return Math.ceil(principal * fraction / (1 - (1 + fraction) ** -term));
}

export function quoteLoan(life: Life, principal: number, term: LoanTerm): LoanQuote {
  const rate = Math.max(425, Math.min(1750, national(life.world).interest + 470 + (72 - creditScore(life)) * 13));
  return { year: life.year, principal, term, rate, installment: loanInstallment(principal, rate, term) };
}

export function loanApplicationIssue(life: Life, principal: number, term: LoanTerm) {
  if (!Number.isSafeInteger(principal) || principal < minimumPrincipal || principal > principalLimit || !loanTerms.includes(term)) {
    return 'Choose a loan between $50 and $600 for 3, 5, or 7 years.';
  }
  if (life.wealth.loanOffer) return 'Decide on the existing offer first.';
  if (life.wealth.lastApplication === life.year) return 'You already applied this year.';
  if (life.wealth.loans.some((loan) => !loan.student && loan.status !== 'paid')) return 'Repay your current personal loan before applying again.';
  return null;
}

export function lendingIssue(life: Life, quote: LoanQuote, reviewingOffer = false) {
  const job = life.career.current;
  if (!job || life.career.experience < 1) return 'You need a current job and at least one paid work year.';
  if (job.security < 40) return 'Your employment needs to be more stable.';
  if (life.wealth.loans.some((loan) => loan.status === 'defaulted')) return 'Resolve your defaulted loan before borrowing again.';
  if (outstanding(life) + unpaidLegalAmount(life) > Math.floor(job.salary * .12)) return 'Your unpaid bills and obligations are too high.';
  if (!reviewingOffer && creditScore(life) < 50) return 'Your creditworthiness is below 50.';

  const policy = policyForCity(life.character.city);
  const employerCity = employerById.get(job.employerId)?.city ?? life.character.city;
  const deductions = nationalIncomeDeductions(policy, { earnings: job.salary, rent: 0, investment: 0, pension: 0 });
  const pensionDue = employeePensionContribution(job.salary, policyForCountry(countryOf(employerCity)).pension);
  const budget = livingBudget(life);
  const childcareGross = localExpense(life.world, life.character.city, annualChildcare(life));
  const childcareSupport = childcareGross && policy.family.childcareSupport ?
    Math.round(childcareGross * policy.family.childcareSupport / 100) : 0;
  const netChildcare = childcareGross - childcareSupport;
  const sharedOffset = householdContribution(life, budget.housing, budget['food-utilities'], netChildcare, job.salary)?.amount ?? 0;
  const livingNet = Math.max(0, budget.housing + budget['food-utilities'] + budget.transport + budget.personal + netChildcare - sharedOffset);

  let childSupportPaid = 0;
  for (const child of dependentChildren(life)) {
    const placement = childPlacement(life, child.id);
    if (placement) {
      const caregiver = findContact(life, placement);
      if (placement === 'family-services' || caregiverAvailable(life, caregiver)) {
        childSupportPaid += Math.max(0, Math.min(3600, Math.round(job.salary * .09)));
      }
      continue;
    }
    const custody = life.social.custody?.[child.id];
    const other = findContact(life, custody?.other);
    if (custody?.residence === 'other' && other?.alive && !activeNpcCustody(life, other.id)) {
      childSupportPaid += childSupportDue(life, job.salary, child.id);
    }
  }

  let existingLoans = 0;
  const nextYear = life.year + 1;
  for (const loan of life.wealth.loans) {
    const firstDue = loanFirstDue(loan);
    if (loan.status === 'paid' || firstDue === null || firstDue > nextYear) continue;
    const interest = indexedCents(loan.balance, loan.rate);
    const matured = nextYear >= firstDue + loan.term - 1;
    const principalDue = matured ? loan.balance : Math.min(loan.balance, loan.overduePrincipal + Math.max(0, loan.installment - interest));
    existingLoans += principalDue + loan.interestDue + interest;
  }

  let petCare = 0;
  for (const pet of petRecords(life)) {
    if (pet.status !== 'owned' || pet.care.startedYear > life.year || pet.care.lastYear >= life.year) continue;
    if (petOwner(pet, life.year) !== 'self') continue;
    const city = petCity(pet, life.year);
    const breed = petBreedFor(pet.breedId);
    if (breed) petCare += petAnnualCare(life, breed, city, worldForCity(life, city));
  }

  const enrollment = life.academic.enrollment;
  const tuition = !activePrison(life) && enrollment && enrollment.tuition > 0 && !isTuitionDue(enrollment) &&
    enrollment.yearsCompleted + 1 < enrollment.duration &&
    enrollment.funding !== 'parents' && enrollment.funding !== 'student-loan' ?
    Math.max(0, termCost(life, enrollment)) : 0;

  const surplus = job.salary - deductions.tax - deductions.employee - pensionDue - livingNet - childSupportPaid - existingLoans - petCare - tuition;
  return quote.principal > Math.round(job.salary * .63) || quote.installment > surplus * .65 ?
    'Your disposable income does not cover this installment after taxes and recurring obligations.' : null;
}

export function applyForLoan(life: Life, principal: number, term: LoanTerm) {
  const issue = loanApplicationIssue(life, principal, term);
  if (issue) return issue;
  const quote = quoteLoan(life, principal, term);
  const reason = lendingIssue(life, quote);
  life.wealth.lastApplication = life.year;
  if (!reason) life.wealth.loanOffer = quote;
  recordNotice(life, 'finance', reason ? 'Loan Application Declined' : 'Personal Loan Offer',
    reason ?? 'The bank sent an offer. I can review it in Assets under Loans & Debts.');
  return null;
}

export function respondToLoan(life: Life, accept: boolean) {
  const offer = life.wealth.loanOffer;
  if (!offer || offer.year !== life.year || typeof accept !== 'boolean') return 'This offer is no longer available.';
  if (accept) {
    const issue = lendingIssue(life, offer, true);
    if (issue) return issue;
    const loan: PersonalLoan = { ...offer, id: `loan-${life.year}`, balance: offer.principal, interestDue: 0, overduePrincipal: 0,
      missed: 0, status: 'active', missedLifetime: 0, interestPaid: 0, principalPaid: 0, history: [] };
    life.wealth.loans.push(loan);
    postTransaction(life, 'Personal loan funds received', loan.principal, 'loan-disbursement', { kind: 'loan', ref: loan.id });
  }
  life.wealth.loanOffer = null;
  recordNotice(life, 'finance', accept ? 'Personal Loan Accepted' : 'Loan Offer Declined',
    accept ? 'I accepted a fixed-rate personal loan.' : 'I declined the personal loan offer.');
  return null;
}

export const loanName = (loan: PersonalLoan) => loan.student ? 'Student Loan' : 'Personal Loan';
export const loanFirstDue = (loan: PersonalLoan) => loan.student ? loan.student.repaymentYear : loan.year + 1;

export function studentLoanIssue(life: Life, amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > principalLimit) return 'This tuition amount is outside the student loan limit.';
  return life.wealth.loans.some(({ id }) => id === `student-loan-${life.year}`) ? 'You already took a student loan this year.' : null;
}

export function quoteStudentLoan(life: Life, amount: number): LoanQuote {
  const rate = Math.max(425, Math.min(1100, national(life.world).interest + 180));
  const term = 7;
  return { year: life.year, principal: amount, term, rate, installment: loanInstallment(amount, rate, term) };
}

export function issueStudentLoan(life: Life, amount: number, enrollmentId: string) {
  const quote = quoteStudentLoan(life, amount);
  const loan: PersonalLoan = {
    ...quote, id: `student-loan-${life.year}`, balance: amount,
    interestDue: 0, overduePrincipal: 0, missed: 0, status: 'active', missedLifetime: 0, interestPaid: 0, principalPaid: 0, history: [],
    student: { enrollmentId, repaymentYear: null },
  };
  life.wealth.loans.push(loan);
  postTransaction(life, 'Student loan funds received', amount, 'loan-disbursement', { kind: 'loan', ref: loan.id });
}

export function endStudentLoanDeferral(life: Life, enrollmentId: string) {
  for (const loan of life.wealth.loans) {
    const student = loan.student;
    if (student?.repaymentYear === null && (student.deferredEnrollmentId ?? student.enrollmentId) === enrollmentId) {
      loan.student = { ...student, repaymentYear: life.year + 1 };
    }
  }
}

export function continueStudentLoanDeferral(life: Life, enrollmentId: string, immediatelyCompletedPrograms: readonly string[]) {
  let deferred = false;
  for (const loan of life.wealth.loans) {
    const student = loan.student;
    if (!student || loan.status === 'paid' || student.repaymentYear !== life.year + 1) continue;
    const lastEnrollment = student.deferredEnrollmentId ?? student.enrollmentId;
    const application = life.academic.applications.find(({ id }) => id === lastEnrollment);
    if (application && immediatelyCompletedPrograms.includes(application.programId)) {
      loan.student = { ...student, deferredEnrollmentId: enrollmentId, repaymentYear: null };
      deferred = true;
    }
  }
  if (deferred) record(life, 'finance', 'My existing student loan payments remain deferred while I continue full-time studies.');
}

function payLoan(life: Life, loan: PersonalLoan, amount: number, kind: 'early' | 'annual', due: number) {
  const interest = Math.min(amount, loan.interestDue);
  const principal = Math.min(amount - interest, loan.balance);
  const detail = { kind: 'loan', ref: loan.id } as const;
  const label = loan.student ? 'Student loan' : 'Personal loan';
  const paidInterest = interest ? -postTransaction(life, `${label} interest paid`, -interest, 'loan-interest', detail) : 0;
  const paidPrincipal = principal ? -postTransaction(life, `${label} principal repaid`, -principal, 'loan-principal', detail) : 0;
  loan.interestPaid += paidInterest;
  loan.principalPaid += paidPrincipal;
  loan.interestDue -= paidInterest;
  loan.balance -= paidPrincipal;
  loan.overduePrincipal = Math.max(0, loan.overduePrincipal - paidPrincipal);
  const shortfall = Math.max(0, due - (paidInterest + paidPrincipal));
  loan.history.push({ year: life.year, kind, principal: paidPrincipal, interest: paidInterest, shortfall });
  if (loanBalance(loan) === 0) { loan.status = 'paid'; loan.missed = 0; }
  return shortfall;
}

export function repaymentIssue(life: Life, id: string, amount: number) {
  const loan = life.wealth.loans.find((entry) => entry.id === id && entry.status !== 'paid');
  if (!loan) return 'This loan has already been settled.';
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > loanBalance(loan)) return 'Choose a payment up to the outstanding balance.';
  if (amount > life.character.bank) {
    return life.wealth.savings > 0
      ? 'Your cash does not cover this payment. Transfer funds from Savings first.'
      : 'Your cash does not cover this payment.';
  }
  return life.usedActions.includes(`repay:${id}`) ? 'An early payment has already been made this year.' : null;
}

export function repayLoan(life: Life, id: string, amount: number) {
  const issue = repaymentIssue(life, id, amount);
  if (issue) return issue;
  const loan = life.wealth.loans.find((entry) => entry.id === id)!;
  const wasDefaulted = loan.status === 'defaulted';
  payLoan(life, loan, amount, 'early', 0);
  const recovered = wasDefaulted && loan.status === 'defaulted' && loan.overduePrincipal === 0 && loan.interestDue === 0;
  if (recovered) {
    loan.status = 'active';
    loan.missed = 0;
  }
  life.usedActions.push(`repay:${id}`);
  const otherActiveLoans = life.wealth.loans.some((entry) => entry.id !== loan.id && entry.status !== 'paid');
  const paidText = loan.student
    ? otherActiveLoans
      ? 'I finally paid off my student loan in full. Clearing that balance took a real weight off my shoulders.'
      : 'I finally paid off my student loan. It was a relief knowing that the balance was no longer hanging over me.'
    : otherActiveLoans
      ? `I repaid my ${loanName(loan).toLowerCase()} in full, crossing one more balance off my list.`
      : `I paid off my ${loanName(loan).toLowerCase()} in full. It felt good knowing I didn’t owe anything more on it.`;
  recordNotice(
    life,
    'finance',
    loan.status === 'paid' ? `${loanName(loan)} Repaid` : recovered ? 'Loan Returned to Good Standing' : 'Early Loan Payment',
    loan.status === 'paid'
      ? paidText
      : recovered
        ? `I cleared all overdue principal and interest on my ${loanName(loan).toLowerCase()}.`
        : loan.student ? 'I made an early payment on my student loan.' : 'I made an early payment on my personal loan.',
  );
  return null;
}

export function settleLoans(life: Life) {
  if (life.wealth.loanOffer && life.wealth.loanOffer.year < life.year) life.wealth.loanOffer = null;
  for (const loan of life.wealth.loans) {
    const firstDue = loanFirstDue(loan);
    if (loan.status === 'paid' || firstDue === null || firstDue > life.year) continue;
    const interest = indexedCents(loan.balance, loan.rate);
    loan.interestDue += interest;
    const matured = life.year >= firstDue + loan.term - 1;
    loan.overduePrincipal = matured ? loan.balance : Math.min(loan.balance, loan.overduePrincipal + Math.max(0, loan.installment - interest));
    const due = loan.overduePrincipal + loan.interestDue;
    const shortfall = payLoan(life, loan, Math.min(due, life.character.bank), 'annual', due);
    if (shortfall) {
      loan.missed++;
      loan.missedLifetime++;
      if (loan.missed === 2 && loan.status === 'active') {
        loan.status = 'defaulted';
        recordNotice(life, 'finance', 'Loan in Default', 'I missed two installments in a row. The unpaid principal and interest are still due.');
      }
    } else {
      loan.missed = 0;
      if (loan.status === 'defaulted') {
        loan.status = 'active';
        recordNotice(life, 'finance', 'Loan Returned to Good Standing', `I cleared all overdue principal and interest on my ${loanName(loan).toLowerCase()}.`);
      }
    }
  }
}
