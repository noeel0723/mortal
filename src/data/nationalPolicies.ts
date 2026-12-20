import { countryIds, countryOf } from './geography.ts';
import type { City, CountryId } from './geography.ts';
import { immigrationPolicies } from './immigrationPolicies.ts';

export type MedicalService = 'consultation' | 'emergency' | 'hospital' | 'surgery' | 'mental' | 'medication' |
  'preventive' | 'dental' | 'optometry' | 'fertility' | 'cosmetic';
export type IncomeKind = 'earnings' | 'rent' | 'investment' | 'pension';
export type Policy = {
  tax: { threshold: number; brackets: readonly (readonly [from: number, percent: number])[];
    employee: number; taxable: readonly IncomeKind[] };
  health: { model: string; coverage: Record<MedicalService, number>; protectEmergency: boolean; freeMinorPrimaryCare: boolean };
  pension: { normalAge: number; voluntaryAge: number; eligibilityAge: number; minimumYears: number;
    employee: number; employer: number; accrual: number; cap: number; replacementLimit: number };
  education: { entry: number; years: readonly [primary: number, secondary: number, high: number]; leaving: number;
    higherAge: number; graduationGrade: number; graduationAttendance: number; admission: number;
    durations: readonly [undergraduate: number, masters: number, doctorate: number, vocational: number];
    direct: readonly string[]; tuition: number; publicSubsidy: number; vocationalSubsidy: number; privateSchoolFee: number;
    scholarships: boolean; loans: boolean };
  employment: { partTimeAge: number; fullTimeAge: number; minorHours: number; schoolHours: number; standardHours: number;
    overtime: number; protection: 'standard' | 'extended' };
  legal: { adulthood: number; bar: number; club: number; alcohol: number; gambling: number; driving: number;
    motorcycle: number; responsibility: number; electiveCare: number;
    passport: { years: number; fee: number };
    civilRegistration: 'local'; identityRecord: 'birth-record'; residencyRecord: 'current-residence' };
  family: { marriageAge: number; marriageFee: number; divorceFee: number; childcareSupport: number;
    adoptionAge: number; adoptionFee: number; adoptionHousing: 'job-or-home' | 'home'; adoptionSavings: number;
    adoptionCapacity: number; singleAdoption: boolean };
};

const allIncome = ['earnings', 'rent', 'investment', 'pension'] as const;
const earnedAndAssets = ['earnings', 'rent', 'investment'] as const;
const tax = (threshold: number, low: number, middle: number, high: number, employee: number,
  taxable: readonly IncomeKind[] = allIncome): Policy['tax'] => ({
  threshold: threshold * 100,
  brackets: [[threshold * 100, low], [(threshold + 46000) * 100, middle], [(threshold + 106000) * 100, high]],
  employee,
  taxable,
});
const health = (model: string, consultation: number, emergency: number, hospital: number, surgery: number, mental: number,
  medication: number, preventive: number, dental: number, optometry: number, fertility: number): Policy['health'] => ({
  model, coverage: { consultation, emergency, hospital, surgery, mental, medication, preventive, dental, optometry, fertility, cosmetic: 0 },
  protectEmergency: true, freeMinorPrimaryCare: true,
});
const pension = (normalAge: number, voluntaryAge: number, eligibilityAge: number, minimumYears: number,
  employee: number, employer: number, accrual: number, cap: number, replacementLimit = 45): Policy['pension'] =>
  ({ normalAge, voluntaryAge, eligibilityAge, minimumYears, employee, employer, accrual, cap: cap * 100, replacementLimit });
const education = (entry: number, years: Policy['education']['years'], leaving: number, higherAge: number,
  graduationGrade: number, graduationAttendance: number, admission: number, durations: Policy['education']['durations'],
  tuition: number, publicSubsidy: number, vocationalSubsidy: number, privateSchoolFee: number,
  direct: readonly string[] = [], loans = true): Policy['education'] =>
  ({ entry, years, leaving, higherAge, graduationGrade, graduationAttendance, admission, durations, tuition, publicSubsidy,
    vocationalSubsidy, privateSchoolFee, direct, scholarships: true, loans });
const employment = (partTimeAge: number, fullTimeAge: number, minorHours: number, schoolHours: number, standardHours: number,
  overtime: number, protection: Policy['employment']['protection'] = 'standard'): Policy['employment'] =>
  ({ partTimeAge, fullTimeAge, minorHours, schoolHours, standardHours, overtime, protection });
const legal = (adulthood: number, bar: number, club: number, alcohol: number, gambling: number, driving: number,
  motorcycle: number, responsibility: number, electiveCare = 18, passportYears = 10, passportFee = 3300): Policy['legal'] =>
  ({ adulthood, bar, club, alcohol, gambling, driving, motorcycle, responsibility, electiveCare,
    passport: { years: passportYears, fee: passportFee },
    civilRegistration: 'local', identityRecord: 'birth-record', residencyRecord: 'current-residence' });
const family = (marriageFee: number, divorceFee: number, childcareSupport: number, adoptionAge: number, adoptionFee: number,
  adoptionHousing: Policy['family']['adoptionHousing'], adoptionSavings: number, adoptionCapacity = 4,
  singleAdoption = true): Policy['family'] =>
  ({ marriageAge: 18, marriageFee, divorceFee, childcareSupport, adoptionAge, adoptionFee, adoptionHousing,
    adoptionSavings, adoptionCapacity, singleAdoption });

// Fictional Mortal rules. Amounts are cents in the shared currency, percentages are whole numbers except pension rates.
const countryPolicies: Record<CountryId, Policy> = {
  veyra: {
    tax: tax(24000, 8, 16, 21, 0, ['earnings']), health: health('Public safety net', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0),
    pension: pension(65, 65, 65, 5, 2, 1.1, 1.55, 46000), education: education(6, [6, 3, 3], 16, 18, 40, 45, 0, [3, 2, 4, 2], 100, 0, 0, 0),
    employment: employment(16, 18, 20, 20, 40, 10), legal: legal(18, 18, 18, 18, 18, 18, 18, 14, 18, 8, 2350),
    family: family(0, 0, 0, 18, 3500, 'job-or-home', 0),
  },
  us: {
    tax: tax(28500, 9, 17, 25, 2), health: health('Mixed public and private coverage', 15, 50, 32, 26, 25, 20, 52, 9, 12, 0),
    pension: pension(67, 62, 67, 10, 3.1, 2.4, 1.45, 55000), education: education(6, [5, 3, 4], 17, 18, 42, 47, 0, [4, 2, 4, 2], 115, 12, 18, 1400),
    employment: employment(16, 18, 20, 18, 40, 10), legal: legal(18, 18, 18, 21, 21, 16, 17, 14),
    family: family(850, 1200, 12, 21, 42000, 'home', 3000),
  },
  gb: {
    tax: tax(34000, 12, 22, 32, 2), health: health('Public health service', 92, 100, 90, 85, 75, 68, 94, 42, 45, 23),
    pension: pension(67, 63, 67, 8, 3, 2, 1.6, 49000), education: education(5, [6, 5, 2], 18, 18, 43, 47, 2, [3, 1, 3, 2], 105, 23, 34, 1400, ['medical-school', 'undergraduate-law', 'integrated-engineering']),
    employment: employment(16, 18, 20, 17, 38, 10, 'extended'), legal: legal(18, 18, 18, 18, 18, 17, 17, 12),
    family: family(620, 980, 26, 21, 29500, 'home', 2400),
  },
  jp: {
    tax: tax(27000, 7, 15, 24, 3, earnedAndAssets), health: health('National health insurance', 70, 86, 72, 70, 61, 70, 82, 59, 26, 28),
    pension: pension(65, 60, 65, 10, 3.2, 3, 1.55, 46500), education: education(6, [6, 3, 3], 15, 18, 43, 49, 2, [4, 2, 3, 2], 100, 22, 28, 1000, ['medical-school', 'dental-school', 'pharmacy-school', 'veterinary-school']),
    employment: employment(16, 18, 18, 16, 40, 8), legal: legal(18, 18, 20, 20, 20, 18, 16, 14),
    family: family(380, 730, 25, 25, 30500, 'home', 2800),
  },
  kr: {
    tax: tax(26000, 8, 17, 27, 2, earnedAndAssets), health: health('National health insurance', 68, 82, 70, 67, 56, 60, 80, 38, 18, 35),
    pension: pension(65, 60, 65, 10, 2.8, 2.8, 1.6, 47000), education: education(6, [6, 3, 3], 15, 18, 44, 49, 3, [4, 2, 3, 2], 108, 18, 25, 1300, ['medical-school', 'dental-school']),
    employment: employment(17, 19, 19, 16, 40, 12), legal: legal(19, 18, 19, 19, 19, 18, 16, 14, 19, 10, 3050),
    family: family(420, 810, 29, 23, 31500, 'home', 2600),
  },
  id: {
    tax: tax(31000, 5, 13, 20, 1, earnedAndAssets), health: health('Subsidized public network', 75, 87, 66, 56, 42, 50, 84, 28, 22, 10),
    pension: pension(62, 58, 62, 7, 1.7, 2, 1.35, 37000), education: education(6, [6, 3, 3], 15, 18, 40, 45, 0, [4, 2, 3, 2], 87, 28, 38, 750, ['medical-school', 'law-school'], false),
    employment: employment(16, 18, 16, 14, 40, 8), legal: legal(18, 18, 21, 21, 21, 17, 17, 14, 18, 5, 1950),
    family: family(280, 530, 16, 24, 22000, 'job-or-home', 1600),
  },
  fr: {
    tax: tax(39000, 10, 22, 31, 4), health: health('Social health insurance', 76, 88, 83, 77, 65, 70, 88, 54, 36, 47),
    pension: pension(64, 60, 64, 10, 4, 3.2, 1.72, 52000), education: education(6, [5, 4, 3], 16, 18, 44, 47, 2, [3, 2, 3, 2], 91, 58, 60, 1200, ['medical-school', 'pharmacy-school']),
    employment: employment(16, 18, 18, 16, 35, 10, 'extended'), legal: legal(18, 18, 18, 18, 18, 17, 16, 13),
    family: family(0, 680, 38, 24, 26500, 'home', 2300),
  },
  de: {
    tax: tax(36000, 11, 23, 33, 4), health: health('Statutory health insurance', 81, 94, 88, 80, 72, 65, 91, 58, 32, 29),
    pension: pension(67, 63, 67, 8, 4, 4, 1.76, 52500), education: education(6, [4, 6, 3], 18, 18, 44, 48, 2, [3, 2, 3, 3], 95, 62, 66, 1250, ['medical-school', 'dental-school', 'law-school', 'integrated-engineering', 'vocational-nursing']),
    employment: employment(16, 18, 17, 15, 38, 10, 'extended'), legal: legal(18, 18, 18, 18, 18, 18, 16, 14),
    family: family(510, 890, 34, 25, 28500, 'home', 2600),
  },
  it: {
    tax: tax(28000, 12, 21, 30, 3), health: health('Regional public health service', 78, 92, 85, 77, 60, 61, 88, 28, 24, 30),
    pension: pension(67, 63, 67, 10, 3.5, 3, 1.7, 48500), education: education(6, [5, 3, 5], 16, 19, 43, 46, 1, [3, 2, 3, 2], 91, 42, 48, 950, ['medical-school', 'dental-school', 'law-school', 'veterinary-school']),
    employment: employment(16, 18, 18, 16, 40, 8, 'extended'), legal: legal(18, 18, 18, 18, 18, 18, 16, 14),
    family: family(350, 760, 27, 24, 27500, 'home', 2200),
  },
  cn: {
    tax: tax(32000, 6, 16, 26, 2, earnedAndAssets), health: health('Basic public insurance', 64, 78, 70, 62, 42, 54, 76, 22, 19, 24),
    pension: pension(63, 60, 63, 10, 3, 3.1, 1.45, 42500), education: education(6, [6, 3, 3], 15, 18, 44, 49, 3, [4, 2, 4, 3], 94, 32, 46, 1350, ['medical-school', 'law-school', 'pharmacy-school']),
    employment: employment(16, 18, 18, 16, 40, 9), legal: legal(18, 18, 18, 18, 21, 18, 18, 16),
    family: family(240, 520, 19, 25, 24500, 'home', 2600, 3, false),
  },
  au: {
    tax: tax(35500, 10, 21, 30, 2), health: health('Public Medicare-style coverage', 83, 96, 90, 76, 63, 69, 88, 29, 45, 34),
    pension: pension(67, 60, 67, 8, 2, 4, 1.55, 53500), education: education(5, [7, 3, 3], 17, 18, 42, 46, 1, [3, 2, 4, 2], 110, 35, 45, 1450, ['medical-school', 'undergraduate-law']),
    employment: employment(16, 18, 20, 18, 38, 10, 'extended'), legal: legal(18, 18, 18, 18, 18, 17, 17, 14),
    family: family(730, 1100, 33, 23, 34000, 'home', 3400),
  },
};

export const nationalPolicies = Object.fromEntries(countryIds.map((id) => [id, { ...countryPolicies[id], immigration: immigrationPolicies[id] }])) as
  Record<CountryId, Policy & { immigration: typeof immigrationPolicies[CountryId] }>;

// Fictional travel rules for the simulation.
export function petImportPolicy(country: CountryId) {
  const preventive = country === 'au' || country === 'jp' || country === 'gb';
  return { documentation: preventive ? 2700 : 1500, preventive };
}
export const policyForCountry = (id: CountryId) => nationalPolicies[id];
export const policyForCity = (city: City) => policyForCountry(countryOf(city));

export const schoolStartAges = ({ entry, years }: Policy['education']) =>
  ({ primary: entry, secondary: entry + years[0], high: entry + years[0] + years[1] });

export const schoolGraduationAge = ({ entry, years }: Policy['education']) => entry + years[0] + years[1] + years[2];
