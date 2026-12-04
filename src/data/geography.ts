export const countries = {
  veyra: { name: 'Veyra', cities: ['alder-bay', 'bellmere', 'northwick'] },
  us: { name: 'United States', cities: ['new-york', 'los-angeles', 'chicago', 'houston', 'miami'] },
  jp: { name: 'Japan', cities: ['tokyo', 'osaka', 'kyoto', 'yokohama', 'fukuoka'] },
  id: { name: 'Indonesia', cities: ['jakarta', 'surabaya', 'bandung', 'medan', 'makassar'] },
} as const;

export const cityCatalog = {
  'alder-bay': { name: 'Alder Bay', countryId: 'veyra', identity: 'Alder', description: 'A coastal city with a sheltered harbor and long public promenades.' },
  bellmere: { name: 'Bellmere', countryId: 'veyra', identity: 'Bellmere', description: 'A riverside city with neighborhood libraries, orchards, and a busy central market.' },
  northwick: { name: 'Northwick', countryId: 'veyra', identity: 'Northwick', description: 'A northern city where wooded hills meet old railway neighborhoods.' },
  'new-york': { name: 'New York', countryId: 'us', identity: 'Cedarpoint', description: 'A dense patchwork of neighborhoods with busy transit corridors and theaters.' },
  'los-angeles': { name: 'Los Angeles', countryId: 'us', identity: 'Silver Mesa', description: 'A sprawling city of hillside neighborhoods, studios, and sunny shopping streets.' },
  chicago: { name: 'Chicago', countryId: 'us', identity: 'Lakebridge', description: 'A lakefront city with neighborhood parks, rail lines, and lively commercial streets.' },
  houston: { name: 'Houston', countryId: 'us', identity: 'Bayou Oak', description: 'A large city with green bayous and a wide spread of residential and commercial districts.' },
  miami: { name: 'Miami', countryId: 'us', identity: 'Coral Pines', description: 'A coastal city with busy waterfronts and active neighborhoods after dark.' },
  tokyo: { name: 'Tokyo', countryId: 'jp', identity: 'Aobane', description: 'A vast metro area where quiet residential streets meet busy station districts.' },
  osaka: { name: 'Osaka', countryId: 'jp', identity: 'Kurogawa', description: 'A canal city with covered shopping streets and a lively evening food scene.' },
  kyoto: { name: 'Kyoto', countryId: 'jp', identity: 'Tsukimori', description: 'A basin city with narrow lanes, historic districts, and university neighborhoods.' },
  yokohama: { name: 'Yokohama', countryId: 'jp', identity: 'Minatose', description: 'A port city with hillside homes and waterfront promenades.' },
  fukuoka: { name: 'Fukuoka', countryId: 'jp', identity: 'Shiosaka', description: 'A coastal city with compact neighborhoods, parks, and evening food stalls.' },
  jakarta: { name: 'Jakarta', countryId: 'id', identity: 'Arunika', description: 'A dense metropolitan center with offices, street food, and busy residential districts.' },
  surabaya: { name: 'Surabaya', countryId: 'id', identity: 'Pesisir Jaya', description: 'A port city with tree-lined streets, workshops, and busy markets.' },
  bandung: { name: 'Bandung', countryId: 'id', identity: 'Lembah Pinus', description: 'A highland city with campus neighborhoods, cafés, and cooler evenings.' },
  medan: { name: 'Medan', countryId: 'id', identity: 'Taman Deli', description: 'A trading city with diverse neighborhoods and busy markets.' },
  makassar: { name: 'Makassar', countryId: 'id', identity: 'Layar Selatan', description: 'A coastal city with a working harbor and gathering places along the waterfront.' },
} as const;

export type CountryId = keyof typeof countries;
export type Country = typeof countries[CountryId]['name'];
export type CityId = keyof typeof cityCatalog;
export type City = typeof cityCatalog[CityId]['name'];
export const countryIds = Object.keys(countries) as CountryId[];
export const countryIdFor = (name: unknown) => countryIds.find((id) => countries[id].name === name);
export const cityIds = Object.keys(cityCatalog) as CityId[];
const citiesByName = new Map<City, CityId>(cityIds.map((id) => [cityCatalog[id].name, id]));
export const cityIdFor = (city: City) => citiesByName.get(city)!;
export const cityInfo = (city: City) => cityCatalog[cityIdFor(city)];
export const countryOf = (city: City) => cityInfo(city).countryId;
export const countryCities = (id: CountryId) => countries[id].cities.map((city) => cityCatalog[city].name);
export const allCities: readonly City[] = cityIds.map((id) => cityCatalog[id].name);
export const isCity = (city: unknown): city is City => typeof city === 'string' && citiesByName.has(city as City);
export const isCountryId = (id: unknown): id is CountryId => typeof id === 'string' && Object.hasOwn(countries, id);

export function residenceLocation(city: City) {
  return { city, cityId: cityIdFor(city), countryId: countryOf(city) };
}

export function birthLocation(birthCity: City) {
  const birthCountryId = countryOf(birthCity);
  return { birthCity, birthCityId: cityIdFor(birthCity), birthCountryId,
    birthCountry: countries[birthCountryId].name, nationality: birthCountryId };
}
