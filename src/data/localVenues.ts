import { cityCatalog, cityIds, cityIdFor } from './geography.ts';
import type { City, CountryId } from './geography.ts';
import { expandedVenueNames } from './expandedVenueNames.ts';

export const venueTypes = ['bar', 'nightclub', 'cafe', 'restaurant', 'gym', 'library', 'community', 'salon', 'hospital', 'clinic'] as const;
export type VenueType = typeof venueTypes[number];

const localNames: Record<Extract<CountryId, 'veyra' | 'us' | 'jp' | 'id'>, (stem: string) => readonly string[]> = {
  veyra: (name) => [`${name} Taproom`, `${name} After Dark`, `${name} Café`, `${name} Kitchen`, `${name} Gym`, `${name} Public Library`, `${name} Community Hall`, `${name} Salon & Spa`, `${name} Medical Centre`, `${name} Community Clinic`],
  us: (name) => [`${name} Tavern`, `${name} Night Room`, `${name} Coffeehouse`, `${name} Diner`, `${name} Fitness`, `${name} Public Library`, `${name} Neighborhood Center`, `${name} Studio & Spa`, `${name} Medical Center`, `${name} Family Clinic`],
  jp: (name) => [`${name} Yoru Lounge`, `Club ${name}`, `${name} Kissaten`, `${name} Shokudō`, `${name} Sports Club`, `${name} Toshokan`, `${name} Kōminkan`, `${name} Salon`, `${name} Medical Center`, `${name} Clinic`],
  id: (name) => [`Kedai Malam ${name}`, `Klub Senja ${name}`, `Kopi ${name}`, `Dapur ${name}`, `Pusat Kebugaran ${name}`, `Perpustakaan ${name}`, `Rumah Komunitas ${name}`, `Salon & Spa ${name}`, `Rumah Sakit ${name}`, `Klinik ${name}`],
};

export const venues = cityIds.flatMap((cityId) => {
  const { name: city, countryId, identity } = cityCatalog[cityId];
  const names = countryId === 'veyra' || countryId === 'us' || countryId === 'jp' || countryId === 'id'
    ? localNames[countryId](identity) : expandedVenueNames[cityId as keyof typeof expandedVenueNames];
  return venueTypes.map((type, index) => ({ id: `${cityId}-${type}`, cityId, city, countryId, type, name: names[index]! }));
});
export const venueById = new Map(venues.map((venue) => [venue.id, venue]));
export const venueFor = (city: City, type: VenueType) => venueById.get(`${cityIdFor(city)}-${type}`)!;
