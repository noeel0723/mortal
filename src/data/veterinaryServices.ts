import type { PetConditionId } from './petConditions.ts';

export const veterinaryCatalog = {
  checkup: { label: 'Health Checkup', price: 1400, detail: 'Assess your pet’s health and review any active condition.' },
  treatment: { label: 'Treat Condition', price: 2700, detail: 'Help your pet recover or manage an ongoing condition.' },
  preventive: { label: 'Vaccination', price: 2200, detail: 'Offer three game years of protection against some digestive illness.' },
  procedure: { label: 'Medical Procedure', price: 6700, detail: 'Review a procedure for the current condition.' },
} as const;

export const petProcedures: Partial<Record<PetConditionId, { label: string; benefit: string; price: number }>> = {
  'minor-injury': { label: 'Injury Repair', benefit: 'May improve recovery from a moderate or severe injury.', price: 5900 },
  'dental-problems': { label: 'Dental Procedure', benefit: 'May relieve a moderate or severe dental condition.', price: 6400 },
  'joint-problems': { label: 'Orthopedic Treatment', benefit: 'May ease joint symptoms and improve mobility.', price: 8300 },
};

export const petTreatmentAdjustment: Record<PetConditionId, number> = {
  'minor-injury': 6, 'digestive-upset': 9, 'skin-irritation': 9, 'ear-problems': 6,
  'dental-problems': -3, 'joint-problems': -6, 'age-related-decline': -10,
};
