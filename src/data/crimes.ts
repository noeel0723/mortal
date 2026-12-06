import { countryOf, type City, type CountryId } from './geography.ts';
import { policyForCountry } from './nationalPolicies.ts';

type Offense = {
  id: string; title: string; description: string; category: 'Property' | 'Public Order';
  severity: 1 | 2 | 3 | 4 | 5; minAge: number; response: 'warning-first' | 'standard';
  fine: readonly [number, number]; restitution: readonly [number, number] | null;
  custody?: readonly [number, number];
  incident: string;
};

// All amounts are in Mortal's internal cents before local price adjustments.
export const crimes = [
  { id: 'shoplifting', title: 'Shoplifting', description: 'A minor incident involving unpaid merchandise.',
    category: 'Property', severity: 1, minAge: 12, response: 'warning-first', fine: [1400, 2600], restitution: [650, 1800],
    incident: 'I went through with a minor shoplifting offense.' },
  { id: 'pickpocketing', title: 'Pickpocketing', description: 'A minor theft involving someone’s personal belongings.',
    category: 'Property', severity: 2, minAge: 15, response: 'standard', fine: [2200, 3900], restitution: [1000, 2400],
    incident: 'I was involved in a minor theft of personal belongings.' },
  { id: 'vandalism', title: 'Vandalism', description: 'A minor incident involving damage to property.',
    category: 'Property', severity: 2, minAge: 10, response: 'standard', fine: [1800, 3400], restitution: [1200, 3100],
    incident: 'I damaged property and left someone else with the cost.' },
  { id: 'petty-theft', title: 'Petty Theft', description: 'A nonviolent theft involving low-value property.',
    category: 'Property', severity: 3, minAge: 16, response: 'standard', fine: [2800, 4800], restitution: [1400, 3000],
    incident: 'I went through with a petty theft offense.' },
  { id: 'disorderly-conduct', title: 'Disorderly Conduct', description: 'A minor public disturbance.',
    category: 'Public Order', severity: 1, minAge: 10, response: 'warning-first', fine: [1000, 2000], restitution: null,
    incident: 'I caused a disturbance in public.' },
  { id: 'assault', title: 'Assault', description: 'A serious incident involving harm to another person.',
    category: 'Public Order', severity: 4, minAge: 18, response: 'standard', fine: [3000, 6200], restitution: [2300, 6000],
    custody: [2, 4], incident: 'I was involved in an assault.' },
  { id: 'robbery', title: 'Robbery', description: 'A serious theft involving a confrontation.',
    category: 'Property', severity: 4, minAge: 18, response: 'standard', fine: [3500, 7000], restitution: [2100, 5500],
    custody: [3, 6], incident: 'I was involved in a robbery.' },
  { id: 'burglary', title: 'Burglary', description: 'A serious offense involving unlawful entry.',
    category: 'Property', severity: 4, minAge: 18, response: 'standard', fine: [3100, 6500], restitution: [1700, 4900],
    custody: [2, 5], incident: 'I was involved in a burglary.' },
  { id: 'fraud', title: 'Fraud', description: 'A serious offense involving financial loss.',
    category: 'Property', severity: 4, minAge: 18, response: 'standard', fine: [3900, 7500], restitution: [2400, 6400],
    custody: [2, 4], incident: 'I was involved in a fraud case.' },
  { id: 'serious-property-damage', title: 'Serious Property Damage', description: 'An incident involving substantial damage to property.',
    category: 'Property', severity: 4, minAge: 18, response: 'standard', fine: [3000, 6200], restitution: [2500, 6400],
    custody: [2, 4], incident: 'I caused serious damage to property.' },
  { id: 'homicide', title: 'Homicide', description: 'A severe incident involving loss of life.',
    category: 'Public Order', severity: 5, minAge: 18, response: 'standard', fine: [4400, 8500], restitution: null,
    custody: [8, 16], incident: 'I was involved in an incident in which someone died.' },
] as const satisfies readonly Offense[];

export type CrimeId = typeof crimes[number]['id'];
export const offenseFor = (id: unknown) => crimes.find((offense) => offense.id === id);
export const custodialRange = (offense: (typeof crimes)[number]) => 'custody' in offense ? offense.custody : undefined;
export const offenseSeverity = { 1: 'Minor', 2: 'Minor', 3: 'Moderate', 4: 'Serious', 5: 'Severe' } as const;
export const annualOffenseLimit = 2;

type JusticeSettings = {
  fineFactor: number; restitutionFactor: number; juvenileDiversion: number; freeAdultCounsel: boolean;
  offices: readonly [police: string, court: string, legalAid: string];
};

// Fictional game balance, separate from real legal rules or monetary values.
const jurisdictions: Record<CountryId, JusticeSettings> = {
  veyra: { fineFactor: 1, restitutionFactor: 1, juvenileDiversion: 44, freeAdultCounsel: true, offices: ['Police Service', 'District Court', 'Legal Aid Office'] },
  us: { fineFactor: 1.12, restitutionFactor: 1.05, juvenileDiversion: 36, freeAdultCounsel: false, offices: ['Police Department', 'District Court', 'Public Counsel Office'] },
  jp: { fineFactor: 1.02, restitutionFactor: 1.07, juvenileDiversion: 45, freeAdultCounsel: false, offices: ['Keisatsu Office', 'District Court', 'Legal Support Center'] },
  id: { fineFactor: .92, restitutionFactor: .95, juvenileDiversion: 48, freeAdultCounsel: true, offices: ['Kantor Polisi', 'Pengadilan Distrik', 'Pos Bantuan Hukum'] },
  gb: { fineFactor: 1.04, restitutionFactor: 1, juvenileDiversion: 47, freeAdultCounsel: true, offices: ['Police Service', 'District Court', 'Legal Aid Centre'] },
  kr: { fineFactor: 1.05, restitutionFactor: 1.02, juvenileDiversion: 41, freeAdultCounsel: false, offices: ['Police Office', 'District Court', 'Legal Aid Center'] },
  fr: { fineFactor: 1, restitutionFactor: 1.03, juvenileDiversion: 47, freeAdultCounsel: true, offices: ['Commissariat', 'Tribunal de district', 'Bureau d’aide juridique'] },
  de: { fineFactor: 1.03, restitutionFactor: 1, juvenileDiversion: 48, freeAdultCounsel: false, offices: ['Polizeidienststelle', 'Bezirksgericht', 'Rechtshilfestelle'] },
  it: { fineFactor: .98, restitutionFactor: 1, juvenileDiversion: 45, freeAdultCounsel: true, offices: ['Commissariato', 'Tribunale distrettuale', 'Ufficio di assistenza legale'] },
  cn: { fineFactor: 1.05, restitutionFactor: 1.02, juvenileDiversion: 39, freeAdultCounsel: false, offices: ['Public Safety Office', 'District Court', 'Legal Aid Center'] },
  au: { fineFactor: 1.08, restitutionFactor: 1.03, juvenileDiversion: 44, freeAdultCounsel: true, offices: ['Police Station', 'District Court', 'Legal Aid Centre'] },
};

export function justicePolicy(country: CountryId) {
  const { adulthood, responsibility } = policyForCountry(country).legal;
  return { ...jurisdictions[country], adulthood, responsibility };
}

export function legalInstitution(city: City, office: 'police' | 'court' | 'aid') {
  const { offices } = jurisdictions[countryOf(city)];
  return `${city} · ${offices[office === 'police' ? 0 : office === 'court' ? 1 : 2]}`;
}
