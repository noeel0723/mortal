import type { CountryId } from './geography.ts';
import type { ProfessionId } from './professions.ts';

type RecognitionRule = readonly [years: number, assessment: number, feeShare: number];
const clinical = {
  medicine: [0, 52, .65], dentistry: [0, 49, .6], pharmacy: [0, 45, .5],
  veterinary: [0, 47, .55], nursing: [0, 42, .4],
} as const;
const law = [0, 52, .6] as const;
const engineering = [1, 47, .45] as const;
const accounting = [0, 45, .4] as const;
const teaching = [0, 43, .35] as const;
const academia = [0, 47, .45] as const;

// Mortal balancing for foreign credentials. Technology relies on the existing hiring checks.
export const recognitionPolicies: Record<CountryId, Partial<Record<ProfessionId, RecognitionRule>>> = {
  veyra: { ...clinical, law, teaching },
  us: { ...clinical, law: [1, 56, .75], engineering, accounting, teaching },
  jp: { ...clinical, medicine: [1, 55, .65], law, teaching, academia },
  id: { ...clinical, law, engineering, teaching },
  gb: { ...clinical, law, engineering, accounting },
  kr: { ...clinical, law, teaching, academia },
  fr: { ...clinical, law: [1, 55, .65], accounting, teaching },
  de: { ...clinical, law, engineering, teaching, academia },
  it: { ...clinical, law, engineering, accounting },
  cn: { ...clinical, law: [1, 54, .65], engineering, teaching, academia },
  au: { ...clinical, law, engineering, accounting, teaching },
};
