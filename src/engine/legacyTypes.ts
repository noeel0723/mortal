import type { City, Country, CountryId } from '../data/geography.ts';

export const willModes = ['equal', 'sole-heir', 'charity'] as const;
export type WillMode = typeof willModes[number];

export type EstateWill = {
  mode: WillMode;
  heirId?: string;
  updatedYear: number;
};

export type GenerationRecord = {
  generation: number;
  name: string;
  birthYear: number;
  deathYear: number;
  age: number;
  causeOfDeath: string;
  city: City;
  country: Country;
  countryId: CountryId;
  education: string;
  career: string;
  netWorth: number;
  estateTransferred: number;
  estateTax: number;
  inheritedAssets: number;
  childrenCount: number;
  heirName?: string;
};

export type InheritanceReceipt = {
  fromName: string;
  fromGeneration: number;
  year: number;
  grossEstate: number;
  liabilitiesSettled: number;
  estateTax: number;
  netCash: number;
  assetsInherited: number;
  sharePercent: number;
};

export type LegacyContinuation = {
  heirId: string;
  heirName: string;
  slotId?: string;
  year: number;
};

export type LegacyState = {
  dynastyId: string;
  familyName: string;
  generation: number;
  will?: EstateWill;
  ancestors: GenerationRecord[];
  received?: InheritanceReceipt;
  continuedTo?: LegacyContinuation;
};

export type LegacyAction = {
  type: 'set-will';
  mode: WillMode;
  heirId?: string;
};

export const maxLegacyYear = 9999;
