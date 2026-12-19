import type { City, CountryId } from '../data/geography.ts';
import type { FreelanceGig } from '../data/freelanceGigs.ts';
import type { VeterinaryService } from './petTypes.ts';
import type { LegalTransaction } from './crimeTypes.ts';
import type { PrisonJobId } from './prisonTypes.ts';
import type { LivingLawReceipt } from './livingLawTypes.ts';
import type { EntertainmentReceipt } from './entertainmentTypes.ts';

export const livingCategories = ['housing', 'food-utilities', 'transport', 'personal'] as const;
export type LivingCategory = typeof livingCategories[number];
export const transactionCategories = ['salary', 'employment-bonus', 'freelance-income', 'tax', 'family-support', ...livingCategories, 'tuition', 'scholarship', 'medical', 'shopping', 'relationships', 'training', 'leisure', 'travel', 'pets',
  'savings-transfer', 'savings-interest', 'loan-disbursement', 'loan-principal', 'loan-interest', 'asset-sale', 'maintenance', 'renovation',
  'rental-income', 'pension-contribution', 'pension-income', 'investment-trade', 'investment-income', 'legal', 'prison-work',
  'victim-loss', 'victim-compensation', 'civil-legal', 'inheritance', 'business-capital', 'business-income', 'business-exit', 'fame-income', 'fame-expense', 'adult-income', 'adult-expense', 'other'] as const;
export type TransactionCategory = typeof transactionCategories[number];
export type TransactionDetail = { kind: 'savings'; delta: number } | { kind: 'loan' | 'asset'; ref: string } |
  { kind: 'pet'; ref: string; purpose?: 'acquisition' } |
  { kind: 'pet'; ref: string; purpose: 'annual-care'; careYear: number; due: number; city: City } |
  { kind: 'pet'; ref: string; purpose: 'veterinary'; service: VeterinaryService; visit: string } |
  { kind: 'pension'; employer: number } | { kind: 'fund'; ref: string; units: number; basis: number } |
  { kind: 'freelance'; gig: FreelanceGig['id']; hours: number; hourlyRate: number } |
  { kind: 'prison-work'; sentence: string; assignment: PrisonJobId; elapsed: number } | LegalTransaction | LivingLawReceipt | EntertainmentReceipt;
export type IncomeSource = { country: CountryId; amount: number };
export type Transaction = { year: number; label: string; amount: number; category?: TransactionCategory; detail?: TransactionDetail;
  incomeSources?: IncomeSource[] };
export type FinanceState = {
  lastSettledYear: number | null;
  arrears: Record<LivingCategory, number>;
  taxArrears?: number;
  supportArrears?: number;
};
