import type { City, CountryId } from '../data/geography.ts';
import type { WorldState } from './worldTypes.ts';

export const migrationPaths = ['employment', 'education', 'family', 'independent', 'returning'] as const;
export type MigrationPath = typeof migrationPaths[number];
export const migrationPathLabels: Record<MigrationPath, string> = {
  employment: 'Employment', education: 'Education', family: 'Family Reunification',
  independent: 'Financially Independent', returning: 'Returning Citizen',
};
export const applicationStatuses = ['pending', 'approved', 'rejected', 'withdrawn', 'expired', 'completed'] as const;
export type ImmigrationApplication = {
  id: string; city: City; pathway: MigrationPath; origin: CountryId; year: number; fee: number;
  status: typeof applicationStatuses[number]; decisionYear?: number; reason?: string;
};
export type Citizenship = { country: CountryId; year: number; method: 'birth' | 'naturalization'; fee?: number; releasedYear?: number };
export type Residence = { country: CountryId; arrived: number; pathway?: MigrationPath; type: 'temporary' | 'permanent'; expires?: number };
export type MigrationRecord = {
  application: string; origin: City; destination: City; year: number; age: number; pathway: MigrationPath;
  members: { id: string; name: string; residence: 'citizen' | 'temporary' }[];
  vehicles: string[]; cost: number; residence: 'citizen' | Residence['type'];
};
export type ResidencyChange = { country: CountryId; year: number; kind: 'renewal' | 'permanent'; fee: number };
export type InternationalState = {
  initialCountry: CountryId; archivedWorlds: Partial<Record<CountryId, WorldState>>;
  applications: ImmigrationApplication[]; moves: MigrationRecord[]; citizenships: Citizenship[];
  residences: Residence[]; residencyHistory: ResidencyChange[];
  recognitions: { country: CountryId; profession: string; year: number; fee: number }[];
};
export type MigrationAction =
  | { type: 'immigration-apply'; city: City; pathway: MigrationPath }
  | { type: 'immigration-decide' | 'immigration-withdraw'; id: string }
  | { type: 'emigrate'; id: string; members: string[]; vehicles: string[] }
  | { type: 'residency-service'; service: 'renew' | 'permanent' }
  | { type: 'naturalize'; release: boolean }
  | { type: 'recognize-qualification'; profession: string };

export const immigrationReceipt = (id: string) => `Immigration application · ${id}`;
export const migrationReceipt = (id: string) => `International relocation · ${id}`;
export const residencyReceipt = (country: CountryId, year: number, kind: ResidencyChange['kind']) => `Residency · ${country}-${year}-${kind}`;
export const citizenshipReceipt = (country: CountryId, year: number) => `Naturalization · ${country}-${year}`;
export const recognitionReceipt = (country: CountryId, profession: string) => `Credential recognition · ${country}-${profession}`;
