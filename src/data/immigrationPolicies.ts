import type { CountryId } from './geography.ts';

const rules = (fee: number, funds: number, permitYears: number, permanentYears: number, citizenshipYears: number,
  dual: boolean, renewalFee: number, familyTrust: number, residentHealth: 'full' | 'limited', age = 18) => ({
  fee, funds, permitYears, permanentYears, citizenshipYears, dual, renewalFee, familyTrust, residentHealth, age,
  naturalizationFee: Math.round(fee * 1.6), permanentFee: fee,
});

// Gameplay rules in Mortal's internal currency and annual calendar.
export const immigrationPolicies: Record<CountryId, ReturnType<typeof rules>> = {
  veyra: rules(2600, 14000, 3, 3, 5, true, 850, 42, 'full'),
  us: rules(4900, 24000, 3, 4, 6, true, 1850, 51, 'limited'),
  jp: rules(3400, 21500, 3, 5, 7, false, 1250, 51, 'full'),
  id: rules(2200, 13000, 2, 4, 6, false, 900, 45, 'limited'),
  gb: rules(4700, 22500, 3, 4, 5, true, 1730, 49, 'limited'),
  kr: rules(3150, 19800, 2, 4, 6, false, 1150, 50, 'full'),
  fr: rules(3100, 18500, 3, 3, 5, true, 1150, 46, 'full'),
  de: rules(3250, 19000, 3, 4, 5, true, 1150, 46, 'full'),
  it: rules(2800, 17300, 2, 4, 7, true, 1000, 45, 'full'),
  cn: rules(3300, 20000, 2, 5, 8, false, 1300, 52, 'limited'),
  au: rules(5100, 23500, 4, 4, 6, true, 1870, 48, 'limited'),
};
