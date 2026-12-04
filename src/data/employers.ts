import type { Industry } from '../engine/careerTypes.ts';
import type { City } from '../engine/types.ts';
import { cityCatalog, cityIds, cityIdFor } from './geography.ts';
import type { CityId, CountryId } from './geography.ts';
import { jobs, jobById } from './jobs.ts';
import { venueFor } from './localVenues.ts';
import { institutions } from './academics.ts';

type Organization = 'technology' | 'professional-services' | 'school' | 'university' | 'retail' | 'hospital' | 'clinic' |
  'pharmacy' | 'veterinary' | 'bank' | 'law-firm' | 'engineering' | 'public-agency' | 'studio';
export type EmployerCapability = 'operating-theatre' | 'emergency-department' | 'clinical-pharmacy' | 'critical-care' |
  'security-team' | 'civil-infrastructure' | 'electrical-systems' | 'corporate-law';
type Employer = { id: string; name: string; city: City; cityId: CityId; countryId: CountryId; type: 'employer'; organization: Organization;
  capabilities: readonly EmployerCapability[]; industries: readonly Industry[]; stability: number; payFlex: number; culture: number };

export const organizationLabels: Record<Organization, string> = {
  technology: 'Technology company', 'professional-services': 'Professional services', school: 'School', university: 'University',
  retail: 'Retail & hospitality', hospital: 'Hospital', clinic: 'Clinic', pharmacy: 'Pharmacy', veterinary: 'Veterinary clinic',
  bank: 'Bank', 'law-firm': 'Law firm', engineering: 'Engineering company', 'public-agency': 'Public agency', studio: 'Creative studio',
};

const legacyEmployers: readonly Omit<Employer, 'cityId' | 'countryId' | 'type' | 'organization' | 'capabilities'>[] = [
  { id: 'tidebyte', name: 'Tidebyte Systems', city: 'Alder Bay', industries: ['Technology'], stability: 72, payFlex: 68, culture: 62 },
  { id: 'signalworks', name: 'Signalworks Veyra', city: 'Northwick', industries: ['Technology', 'Engineering'], stability: 80, payFlex: 56, culture: 65 },
  { id: 'lifeline', name: 'Lifeline Medical Centre', city: 'Northwick', industries: ['Healthcare'], stability: 91, payFlex: 42, culture: 58 },
  { id: 'mere-health', name: 'Mere Community Clinic', city: 'Bellmere', industries: ['Healthcare'], stability: 82, payFlex: 52, culture: 76 },
  { id: 'aster', name: 'Aster Credit Union', city: 'Alder Bay', industries: ['Finance', 'Administration'], stability: 86, payFlex: 61, culture: 63 },
  { id: 'cedar', name: 'Cedar Advisory', city: 'Bellmere', industries: ['Finance', 'Legal'], stability: 74, payFlex: 71, culture: 57 },
  { id: 'harbour-learning', name: 'Harbour Learning Trust', city: 'Alder Bay', industries: ['Education'], stability: 88, payFlex: 46, culture: 78 },
  { id: 'bellmere-academy', name: 'Bellmere Learning Academy', city: 'Bellmere', industries: ['Education', 'Administration'], stability: 78, payFlex: 56, culture: 73 },
  { id: 'ridge-line', name: 'Ridge Line Engineering', city: 'Northwick', industries: ['Engineering'], stability: 75, payFlex: 74, culture: 59 },
  { id: 'civic-veyra', name: 'Veyra Civic Services', city: 'Northwick', industries: ['Administration', 'Legal'], stability: 94, payFlex: 45, culture: 70 },
  { id: 'orchard', name: 'Orchard Market & Café', city: 'Bellmere', industries: ['Retail', 'Hospitality'], stability: 70, payFlex: 52, culture: 75 },
  { id: 'harbour-hall', name: 'Harbour Hall', city: 'Alder Bay', industries: ['Retail', 'Hospitality'], stability: 67, payFlex: 57, culture: 64 },
  { id: 'switchback', name: 'Switchback Stores', city: 'Northwick', industries: ['Retail', 'Hospitality'], stability: 76, payFlex: 49, culture: 66 },
  { id: 'inkwater', name: 'Inkwater Studio', city: 'Alder Bay', industries: ['Creative & Media'], stability: 65, payFlex: 67, culture: 74 },
  { id: 'northprint', name: 'Northprint Press', city: 'Northwick', industries: ['Creative & Media'], stability: 77, payFlex: 53, culture: 67 },
];

const employerNames = {
  us: (name: string) => [`${name} Systems`, `${name} Credit & Advisory`, `${name} Learning Institute`, `${name} Market Group`],
  jp: (name: string) => [`${name} Systems`, `${name} Sōgō Office`, `${name} Gakuen`, `${name} Shōten Group`],
  id: (name: string) => [`PT ${name} Teknologi`, `Kantor Konsultan ${name}`, `Yayasan Pendidikan ${name}`, `PT Niaga ${name}`],
  gb: (name: string) => [`${name} Digital Works`, `${name} Advisory Partnership`, `${name} Learning Trust`, `${name} High Street Stores`],
  kr: (name: string) => [`${name} Digital Lab`, `${name} Consulting Group`, `${name} Education Foundation`, `${name} Sanghoe`],
  fr: (name: string) => [`${name} Numérique`, `Conseil ${name}`, `Fondation scolaire ${name}`, `Marchés de ${name}`],
  de: (name: string) => [`${name} Systemtechnik`, `${name} Beratungsgruppe`, `${name} Schulverbund`, `${name} Handelsgruppe`],
  it: (name: string) => [`${name} Sistemi`, `Studio Consulenze ${name}`, `Fondazione Scolastica ${name}`, `Mercati ${name}`],
  cn: (name: string) => [`${name} Digital Systems`, `${name} Business Advisory`, `${name} Education Group`, `${name} Trading Company`],
  au: (name: string) => [`${name} Software Co.`, `${name} Professional Services`, `${name} Schools Network`, `${name} Market Collective`],
};
const sectors = [
  ['technology', 'technology', ['Technology', 'Engineering', 'Creative & Media'], ['security-team', 'electrical-systems']],
  ['services', 'professional-services', ['Finance', 'Legal', 'Administration'], ['corporate-law']],
  ['education', 'school', ['Education'], []],
  ['market', 'retail', ['Retail', 'Hospitality'], []],
  ['health', 'hospital', ['Healthcare'], ['operating-theatre', 'emergency-department', 'clinical-pharmacy', 'critical-care']],
  ['clinic', 'clinic', ['Healthcare'], []],
  ['pharmacy', 'pharmacy', ['Healthcare'], []],
  ['veterinary', 'veterinary', ['Healthcare'], []],
  ['university', 'university', ['Education'], []],
  ['bank', 'bank', ['Finance', 'Administration'], []],
  ['law', 'law-firm', ['Legal'], ['corporate-law']],
  ['engineering', 'engineering', ['Engineering'], ['civil-infrastructure', 'electrical-systems']],
] as const satisfies readonly (readonly [string, Organization, readonly Industry[], readonly EmployerCapability[]])[];

const addedNames = {
  us: (name: string) => [`${name} Pharmacy`, `${name} Animal Hospital`, `${name} Community Bank`, `${name} Law Partners`, `${name} Engineering`],
  jp: (name: string) => [`${name} Yakkyoku`, `${name} Dōbutsu Clinic`, `${name} Ginkō`, `${name} Hōritsu Office`, `${name} Engineering`],
  id: (name: string) => [`Apotek ${name}`, `Klinik Hewan ${name}`, `Bank ${name}`, `Kantor Hukum ${name}`, `PT Rekayasa ${name}`],
  gb: (name: string) => [`${name} Chemists`, `${name} Veterinary Practice`, `${name} Bank`, `${name} Solicitors`, `${name} Engineering Partners`],
  kr: (name: string) => [`${name} Yakguk`, `${name} Animal Clinic`, `${name} Savings Bank`, `${name} Legal Partners`, `${name} Engineering Group`],
  fr: (name: string) => [`Pharmacie ${name}`, `Clinique vétérinaire ${name}`, `Banque ${name}`, `Cabinet d’avocats ${name}`, `${name} Ingénierie`],
  de: (name: string) => [`${name}-Apotheke`, `Tierklinik ${name}`, `${name} Bank`, `Kanzlei ${name}`, `${name} Ingenieurbüro`],
  it: (name: string) => [`Farmacia ${name}`, `Clinica Veterinaria ${name}`, `Banca ${name}`, `Studio Legale ${name}`, `${name} Ingegneria`],
  cn: (name: string) => [`${name} Community Pharmacy`, `${name} Animal Hospital`, `${name} Commercial Bank`, `${name} Law Office`, `${name} Civil & Electrical Engineering`],
  au: (name: string) => [`${name} Pharmacy`, `${name} Vet Clinic`, `${name} Mutual Bank`, `${name} Legal`, `${name} Infrastructure`],
};

const legacyOrganizations: Record<string, Organization> = {
  tidebyte: 'technology', signalworks: 'technology', lifeline: 'hospital', 'mere-health': 'clinic', aster: 'bank', cedar: 'law-firm',
  'harbour-learning': 'university', 'bellmere-academy': 'school', 'ridge-line': 'engineering', 'civic-veyra': 'public-agency',
  orchard: 'retail', 'harbour-hall': 'retail', switchback: 'retail', inkwater: 'studio', northprint: 'studio',
};
const legacyCapabilities: Partial<Record<string, readonly EmployerCapability[]>> = {
  tidebyte: ['security-team'], signalworks: ['electrical-systems'], 'ridge-line': ['civil-infrastructure'], cedar: ['corporate-law'],
  lifeline: ['operating-theatre', 'emergency-department', 'clinical-pharmacy', 'critical-care'],
};

const localEmployers = cityIds.flatMap((id): Employer[] => {
  const { countryId, name: city, identity } = cityCatalog[id];
  if (countryId === 'veyra') return [];
  const [pharmacy, veterinary, bank, law, engineering] = addedNames[countryId](identity);
  const university = institutions.find((school) => school.city === city && school.type === 'university')!;
  const names = [...employerNames[countryId](identity), venueFor(city, 'hospital').name, venueFor(city, 'clinic').name,
    pharmacy, veterinary, university.name, bank, law, engineering];
  return sectors.map(([key, organization, industries, capabilities], index) => ({ id: `${id}-${key}-employer`, name: names[index]!, city, cityId: id, countryId, type: 'employer',
    organization, capabilities, industries, stability: index < 5 ? 72 + index * 3 : 70 + (index % 5) * 4,
    payFlex: index < 5 ? 63 - index * 3 : 56 + (index % 4) * 4, culture: 61 + index }));
});
export const employers: readonly Employer[] = [
  ...legacyEmployers.map((employer): Employer => ({ ...employer, cityId: cityIdFor(employer.city), countryId: 'veyra', type: 'employer',
    organization: legacyOrganizations[employer.id]!, capabilities: legacyCapabilities[employer.id] ?? [] })), ...localEmployers,
];
export const employerById = new Map(employers.map((employer) => [employer.id, employer]));
export const employersIn = (countryId: CountryId) => employers.filter((employer) => employer.countryId === countryId);

const openingGroups = [
  { employers: ['orchard', 'harbour-hall', 'switchback'], jobs: ['retail-assistant', 'cashier', 'weekend-cashier', 'retail-supervisor', 'store-manager'] },
  { employers: ['orchard', 'harbour-hall'], jobs: ['barista', 'restaurant-crew', 'weekend-restaurant-crew', 'cook', 'restaurant-supervisor'] },
  { employers: ['switchback'], jobs: ['weekend-restaurant-crew', 'barista'] },
  { employers: ['aster', 'bellmere-academy', 'civic-veyra'], jobs: ['office-assistant', 'part-time-office-assistant', 'records-clerk', 'office-coordinator', 'administrator'] },
  { employers: ['aster', 'civic-veyra'], jobs: ['operations-manager', 'business-executive'] },
  { employers: ['civic-veyra', 'bellmere-academy'], jobs: ['policy-assistant'] },
  { employers: ['tidebyte', 'signalworks'], jobs: ['junior-developer', 'software-engineer', 'senior-software', 'it-support', 'support-lead', 'engineering-manager'] },
  { employers: ['tidebyte'], jobs: ['data-assistant'] },
  { employers: ['lifeline', 'mere-health'], jobs: ['medical-assistant', 'clinic-lead', 'doctor', 'senior-doctor', 'medical-director',
    'registered-nurse', 'senior-nurse', 'charge-nurse', 'pharmacist', 'senior-pharmacist'] },
  { employers: ['lifeline'], jobs: ['dentist', 'senior-dentist'] },
  { employers: ['mere-health'], jobs: ['veterinarian', 'senior-veterinarian'] },
  { employers: ['aster', 'cedar'], jobs: ['accounts-assistant', 'accountant', 'senior-accountant', 'accounting-manager', 'financial-analyst', 'senior-analyst', 'finance-manager'] },
  { employers: ['harbour-learning', 'bellmere-academy'], jobs: ['teaching-assistant', 'teacher', 'senior-teacher', 'department-head', 'library-assistant', 'peer-tutor'] },
  { employers: ['harbour-learning'], jobs: ['lecturer', 'senior-lecturer', 'professor', 'behavioral-research-assistant'] },
  { employers: ['signalworks', 'ridge-line'], jobs: ['junior-engineer', 'senior-engineer', 'engineering-department-manager'] },
  { employers: ['ridge-line'], jobs: ['research-technician'] },
  { employers: ['cedar', 'civic-veyra'], jobs: ['legal-assistant', 'legal-coordinator', 'lawyer', 'senior-lawyer', 'lead-counsel'] },
  { employers: ['inkwater', 'northprint'], jobs: ['media-assistant', 'communications-specialist', 'freelance-assistant'] },
  { employers: ['inkwater'], jobs: ['graphic-designer', 'senior-designer', 'design-lead'] },
];

const openingEmployers = new Map<string, Employer[]>();
for (const group of openingGroups) {
  for (const job of group.jobs) {
    openingEmployers.set(job, [...(openingEmployers.get(job) ?? []), ...group.employers.map((id) => employerById.get(id)!)]);
  }
}
const medicalRoles: Partial<Record<Organization, readonly string[]>> = {
  hospital: ['medical-assistant', 'clinic-lead', 'doctor', 'senior-doctor', 'medical-director', 'registered-nurse', 'senior-nurse',
    'charge-nurse', 'pharmacist', 'senior-pharmacist', 'dentist', 'senior-dentist'],
  clinic: ['medical-assistant', 'clinic-lead', 'doctor', 'senior-doctor', 'registered-nurse', 'senior-nurse', 'dentist', 'senior-dentist'],
  pharmacy: ['pharmacist', 'senior-pharmacist'], veterinary: ['veterinarian', 'senior-veterinarian'],
};
const academicRoles = ['lecturer', 'senior-lecturer', 'professor', 'behavioral-research-assistant'];
function regionalOpening(company: Employer, job: typeof jobs[number]) {
  const { organization, industries } = company;
  if (!industries.includes(job.industry)) return false;
  if (job.industry === 'Healthcare') return medicalRoles[organization]?.includes(job.id) ?? false;
  if (job.industry === 'Education') {
    const academic = academicRoles.includes(job.id);
    if (organization === 'university') return academic || job.id === 'library-assistant' || job.id === 'peer-tutor';
    return !academic;
  }
  if (job.industry === 'Legal') return organization === 'law-firm' || organization === 'professional-services';
  return true;
}
for (const job of jobs) {
  const local = localEmployers.filter((company) => regionalOpening(company, job));
  openingEmployers.set(job.id, [...(openingEmployers.get(job.id) ?? []), ...local]);
}

export const employersForJob = (jobId: string): readonly Employer[] => openingEmployers.get(jobId) ?? [];
export const workplaceOffersRole = (employerId: string, jobId: string) => employersForJob(jobId).some(({ id }) => id === employerId);
export const employerHasCapability = (employerId: string, capability: EmployerCapability) =>
  employerById.get(employerId)?.capabilities.includes(capability) ?? false;

export const hasLegacyEmployerMarket = (employer: Employer) => employer.countryId === 'veyra' ||
  (['us', 'jp', 'id'].some((country) => country === employer.countryId) &&
    sectors.slice(0, 5).some(([key]) => employer.id === `${employer.cityId}-${key}-employer`));

// The original regional groups advertised every role in their industries. Honor existing positions and market records.
export function workplaceSupportsExistingRole(employerId: string, jobId: string) {
  if (workplaceOffersRole(employerId, jobId)) return true;
  const employer = employerById.get(employerId);
  const role = jobById.get(jobId);
  return !!employer && !!role && employer.countryId !== 'veyra' &&
    hasLegacyEmployerMarket(employer) && employer.industries.includes(role.industry);
}

export function workplaceOffersPromotion(employerId: string, currentJob: string, targetJob: string) {
  return workplaceOffersRole(employerId, targetJob) || (!workplaceOffersRole(employerId, currentJob) &&
    workplaceSupportsExistingRole(employerId, currentJob) && workplaceSupportsExistingRole(employerId, targetJob));
}
