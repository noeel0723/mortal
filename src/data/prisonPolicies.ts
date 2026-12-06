import { countryOf, type City, type CountryId } from './geography.ts';

// Fictional correctional policy values used only by Mortal.
const policyData: Record<CountryId, readonly [duration: number, parole: number, programs: number, name: string]> = {
  veyra: [1, .50, 3, 'Correctional Centre'], us: [1.12, .60, 3, 'Correctional Center'],
  jp: [1.06, .58, 3, 'Rehabilitation Centre'], id: [.96, .55, 2, 'Lembaga Pemasyarakatan'],
  gb: [1, .52, 3, 'Correctional Centre'], kr: [1.05, .57, 3, 'Correctional Center'],
  fr: [.96, .50, 3, 'Centre correctionnel'], de: [.98, .51, 3, 'Justizvollzugsanstalt'],
  it: [.99, .53, 2, 'Istituto penitenziario'], cn: [1.08, .60, 2, 'Correctional Centre'],
  au: [1.02, .54, 3, 'Correctional Centre'],
};

export function prisonPolicy(country: CountryId) {
  const [durationFactor, paroleFraction, programs, office] = policyData[country];
  return { durationFactor, paroleFraction, programs, office };
}

export const prisonName = (city: City) => `${city} · ${prisonPolicy(countryOf(city)).office}`;
export const prisonActivities = {
  exercise: { title: 'Exercise', detail: 'Stay active with a supervised fitness session.' },
  read: { title: 'Read a Book', detail: 'Spend time with a book from the facility library.' },
  study: { title: 'Study', detail: 'Work toward completing your current prison course.' },
  meditate: { title: 'Meditate', detail: 'Take some time to decompress.' },
  socialize: { title: 'Socialize', detail: 'Spend time getting to know an inmate.' },
  counseling: { title: 'Counseling', detail: 'Talk with a counselor and work on your reintegration plan.' },
} as const;
export const prisonJobs = {
  library: { title: 'Library Assistant', detail: 'Organize reading materials in the facility library.', pay: 1600, hours: 8, health: 25 },
  kitchen: { title: 'Kitchen Assistant', detail: 'Help with meal preparation.', pay: 1900, hours: 10, health: 35 },
  laundry: { title: 'Laundry Worker', detail: 'Sort and prepare facility laundry.', pay: 1750, hours: 9, health: 32 },
  workshop: { title: 'Workshop Assistant', detail: 'Help maintain supplies for supervised workshops.', pay: 2250, hours: 12, health: 48 },
} as const;
export const prisonPrograms = {
  general: { title: 'General Education', units: 3 },
  literacy: { title: 'Literacy Program', units: 2 },
  vocational: { title: 'Vocational Basics', units: 4 },
  development: { title: 'Personal Development', units: 3 },
} as const;

export const prisonActivityLimit = 6;
export const prisonVisitLimit = 3;
export const prisonCurrentInmates = 5;
export const prisonRosterLimit = prisonCurrentInmates + 2 * 25;
