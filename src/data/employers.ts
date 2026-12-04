import type { Industry } from '../engine/careerTypes.ts';
import type { City } from '../engine/types.ts';
import { cityCatalog, cityIds, cityIdFor } from './geography.ts';
import type { CityId, CountryId } from './geography.ts';
import { jobs } from './jobs.ts';
import { venueFor } from './localVenues.ts';

type Employer = { id: string; name: string; city: City; cityId: CityId; countryId: CountryId; type: 'employer'; industries: readonly Industry[]; stability: number; payFlex: number; culture: number };

const legacyEmployers: readonly Omit<Employer, 'cityId' | 'countryId' | 'type'>[] = [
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
};
const sectors = [
  ['technology', ['Technology', 'Engineering', 'Creative & Media']],
  ['services', ['Finance', 'Legal', 'Administration']],
  ['education', ['Education']],
  ['market', ['Retail', 'Hospitality']],
  ['health', ['Healthcare']],
] as const satisfies readonly (readonly [string, readonly Industry[]])[];

const localEmployers = cityIds.flatMap((id): Employer[] => {
  const { countryId, name: city, identity } = cityCatalog[id];
  if (countryId === 'veyra') return [];
  const names = [...employerNames[countryId](identity), venueFor(city, 'hospital').name];
  return sectors.map(([key, industries], index) => ({ id: `${id}-${key}-employer`, name: names[index]!, city, cityId: id, countryId, type: 'employer',
    industries, stability: 72 + index * 3, payFlex: 63 - index * 3, culture: 61 + index }));
});
export const employers: readonly Employer[] = [
  ...legacyEmployers.map((employer): Employer => ({ ...employer, cityId: cityIdFor(employer.city), countryId: 'veyra', type: 'employer' })), ...localEmployers,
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
for (const job of jobs) {
  const local = localEmployers.filter(({ industries }) => industries.includes(job.industry));
  openingEmployers.set(job.id, [...(openingEmployers.get(job.id) ?? []), ...local]);
}

export const employersForJob = (jobId: string): readonly Employer[] => openingEmployers.get(jobId) ?? [];
export const workplaceOffersRole = (employerId: string, jobId: string) => employersForJob(jobId).some(({ id }) => id === employerId);
