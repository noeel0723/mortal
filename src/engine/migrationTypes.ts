import type { City, CountryId } from '../data/geography.ts';
import type { WorldState } from './worldTypes.ts';
import type { JobApplication } from './careerTypes.ts';
import type { TuitionFunding } from './academicTypes.ts';

export const migrationPaths = ['employment', 'education', 'family', 'independent', 'returning'] as const;
export type MigrationPath = typeof migrationPaths[number];
export const migrationPathLabels: Record<MigrationPath, string> = {
  employment: 'Employment', education: 'Education', family: 'Family Reunification',
  independent: 'Financially Independent', returning: 'Returning Citizen',
};
export const applicationStatuses = ['pending', 'conditional', 'approved', 'rejected', 'withdrawn', 'expired', 'completed'] as const;
export type ImmigrationJobDecision = Omit<JobApplication, 'result' | 'validUntil'> & { result: 'offered' | 'rejected'; expires: number };
export type ImmigrationTuitionFunding = Extract<TuitionFunding, 'cash' | 'student-loan'>;
export type ImmigrationApplication = {
  id: string; city: City; pathway: MigrationPath; origin: CountryId; year: number; fee: number;
  status: typeof applicationStatuses[number]; decisionYear?: number; reason?: string;
  jobs?: ImmigrationJobDecision[];
  study?: { admission: string; funding: ImmigrationTuitionFunding; expires: number };
  evidenceRequired?: true;
};
export type Citizenship = { country: CountryId; year: number; method: 'birth' | 'naturalization'; fee?: number; releasedYear?: number };
export type Residence = { country: CountryId; arrived: number; pathway?: MigrationPath; type: 'temporary' | 'permanent'; expires?: number };
export type MigrationRecord = {
  application: string; origin: City; destination: City; year: number; age: number; pathway: MigrationPath;
  members: { id: string; name: string; residence: 'citizen' | 'temporary'; school?: string }[];
  vehicles: string[]; cost: number; residence: 'citizen' | Residence['type'];
  petCosts?: { base: number; items: { id: string; owner: string; transport: number; documents: number }[] };
  jobOffer?: string;
};
export type ResidencyChange = { country: CountryId; year: number; kind: 'renewal' | 'permanent'; fee: number };
export type NpcResidencyChange = { year: number; fee: number } & (
  { kind: 'renewal'; expires: number; sponsored?: true } | { kind: 'permanent' } | { kind: 'citizenship'; released: CountryId[] }
);
export type NpcResidence = {
  application: string; country: CountryId; arrived: number; pathway: MigrationPath;
  changes: NpcResidencyChange[];
} & (
  { initial: 'citizen'; initialExpiry?: never } | { initial: 'temporary'; initialExpiry: number }
);
export type InternationalState = {
  initialCountry: CountryId; archivedWorlds: Partial<Record<CountryId, WorldState>>;
  applications: ImmigrationApplication[]; moves: MigrationRecord[]; citizenships: Citizenship[];
  residences: Residence[]; residencyHistory: ResidencyChange[];
  recognitions: { country: CountryId; profession: string; year: number; fee: number; credential?: string; application?: string }[];
  npcResidences?: Record<string, NpcResidence[]>;
};
export type MigrationAction =
  | { type: 'immigration-apply'; city: City; pathway: MigrationPath }
  | { type: 'immigration-decide' | 'immigration-withdraw'; id: string }
  | { type: 'immigration-interview'; id: string; vacancy: string; response: string }
  | { type: 'immigration-study'; id: string; program: string; funding: ImmigrationTuitionFunding; scholarship?: 'academic' | 'athletic' | 'need-based' }
  | { type: 'emigrate'; id: string; members: string[]; vehicles: string[]; pets?: string[] }
  | { type: 'residency-service'; service: 'renew' | 'permanent'; member?: string }
  | { type: 'naturalize'; release: boolean }
  | { type: 'recognize-qualification'; profession: string; credential?: string; application?: string };

export const immigrationReceipt = (id: string) => `Immigration application · ${id}`;
export const migrationReceipt = (id: string) => `International relocation · ${id}`;
export const residencyReceipt = (country: CountryId, year: number, kind: ResidencyChange['kind']) => `Residency · ${country}-${year}-${kind}`;
export const dependentResidencyReceipt = (person: string, country: CountryId, year: number) => `Dependent residency · ${person} · ${country}-${year}`;
export const citizenshipReceipt = (country: CountryId, year: number) => `Naturalization · ${country}-${year}`;
export const recognitionReceipt = (country: CountryId, profession: string, credential?: string) =>
  `Credential recognition · ${country}-${profession}${credential ? ` · ${credential}` : ''}`;
