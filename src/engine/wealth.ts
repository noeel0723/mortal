import { assetById } from '../data/shops.ts';
import { outstanding } from './finance.ts';
import { legalObligations } from './justice.ts';
import { civilRemaining } from './legalStatus.ts';
import { currentAssetValue, ownedAssets } from './property.ts';
import { partnerAssetShare, playerJointSavings } from './household.ts';
import { investmentPrice, tradeInvestment } from './investments.ts';
import { applyForLoan, bankAvailability, repayLoan, respondToLoan, transferSavings } from './banking.ts';
import { playerBusinessEquity } from './business.ts';
import { luxuryFleetValue } from './luxury.ts';
import { mogulEquityValue } from './mogul.ts';
import type { Life } from './types.ts';
import type { InstrumentId, WealthAction, WealthState, WealthValue } from './wealthTypes.ts';

export function initialWealth(): WealthState {
  return { savings: 0, loanOffer: null, lastApplication: null, loans: [], pension: { credits: [], benefitsPaid: 0, lastBenefit: 0 },
    portfolio: {}, snapshots: [] };
}

export function cloneWealth(state: WealthState): WealthState {
  return { ...state, loans: state.loans.map((loan) => ({ ...loan, history: [...loan.history] })),
    pension: { ...state.pension, credits: [...state.pension.credits] }, portfolio: { ...state.portfolio }, snapshots: [...state.snapshots] };
}

export function unpaidLegalDebt(life: Life) {
  const criminal = legalObligations(life).reduce((sum, entry) => sum + Math.max(0, entry.remaining), 0);
  const civil = (life.livingLaw?.civil ?? []).reduce((sum, entry) => {
    if (entry.direction !== 'respondent' || entry.stage !== 'closed' || entry.terminal || !entry.result ||
      entry.result.outcome === 'dismissed' || entry.result.outcome === 'terminated') return sum;
    return sum + Math.max(0, civilRemaining(entry));
  }, 0);
  return criminal + civil;
}

export function estate(life: Life): WealthValue {
  let property = 0;
  let vehicles = 0;
  for (const asset of ownedAssets(life)) {
    const gross = currentAssetValue(life, asset);
    const value = gross - partnerAssetShare(life, asset.ownershipId, gross);
    if (assetById.get(asset.id)?.kind === 'houses') property += value;
    else vehicles += value;
  }
  vehicles += luxuryFleetValue(life);
  const cash = life.character.bank;
  const savings = life.wealth.savings + playerJointSavings(life);
  const portfolio = Object.entries(life.wealth.portfolio).reduce((sum, [id, holding]) =>
    sum + holding.units * investmentPrice(life, id as InstrumentId), 0);
  const loans = life.wealth.loans.reduce((sum, loan) => sum + loan.balance + loan.interestDue, 0);
  const arrears = outstanding(life);
  const legal = unpaidLegalDebt(life);
  const business = playerBusinessEquity(life) + mogulEquityValue(life);
  const liquid = cash + savings + portfolio;
  const liabilities = loans + arrears + legal;
  return { cash, savings, liquid, property, vehicles, portfolio, ...(business ? { business } : {}), loans, arrears, ...(legal ? { legal } : {}), liabilities,
    total: liquid + property + vehicles + business - liabilities };
}

export function recordValuation(life: Life) {
  if (life.wealth.snapshots.at(-1)?.year === life.year) return;
  life.wealth.snapshots.push({ year: life.year, ...estate(life) });
}

export function performWealth(life: Life, action: WealthAction) {
  const blocked = bankAvailability(life);
  if (blocked) return blocked;
  switch (action.type) {
    case 'savings-transfer': return transferSavings(life, action);
    case 'request-loan': return applyForLoan(life, action.principal, action.term);
    case 'respond-loan': return respondToLoan(life, action.accept);
    case 'repay-loan': return repayLoan(life, action.id, action.amount);
    case 'trade-fund': return tradeInvestment(life, action);
  }
}
