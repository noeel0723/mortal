export const countries = {
  veyra: { name: 'Veyra', cities: ['alder-bay', 'bellmere', 'northwick'] },
  us: { name: 'United States', cities: ['new-york', 'los-angeles', 'chicago', 'houston', 'miami'] },
  jp: { name: 'Japan', cities: ['tokyo', 'osaka', 'kyoto', 'yokohama', 'fukuoka'] },
  id: { name: 'Indonesia', cities: ['jakarta', 'surabaya', 'bandung', 'medan', 'makassar'] },
  gb: { name: 'United Kingdom', cities: ['london', 'manchester', 'birmingham', 'liverpool', 'edinburgh'] },
  kr: { name: 'South Korea', cities: ['seoul', 'busan', 'incheon', 'daegu', 'daejeon'] },
  fr: { name: 'France', cities: ['paris', 'lyon', 'marseille', 'bordeaux', 'toulouse'] },
  de: { name: 'Germany', cities: ['berlin', 'munich', 'hamburg', 'frankfurt', 'cologne'] },
  it: { name: 'Italy', cities: ['rome', 'milan', 'naples', 'florence', 'turin'] },
  cn: { name: 'China', cities: ['beijing', 'shanghai', 'guangzhou', 'shenzhen', 'chengdu'] },
  au: { name: 'Australia', cities: ['sydney', 'melbourne', 'brisbane', 'perth', 'adelaide'] },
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
  london: { name: 'London', countryId: 'gb', identity: 'Ashbourne', description: 'A sprawling river city where financial districts sit alongside markets and residential high streets.' },
  manchester: { name: 'Manchester', countryId: 'gb', identity: 'Bridgewick', description: 'Canals and redeveloped mills link campus neighborhoods, media studios, and music venues.' },
  birmingham: { name: 'Birmingham', countryId: 'gb', identity: 'Hawthorn Vale', description: 'A Midlands hub of workshops, university hospitals, and neighborhoods connected by tram and rail.' },
  liverpool: { name: 'Liverpool', countryId: 'gb', identity: 'Dovemere', description: 'Red-brick streets and former dock sheds frame the Mersey waterfront.' },
  edinburgh: { name: 'Edinburgh', countryId: 'gb', identity: 'Glenbrae', description: 'Steep lanes lead from stone terraces to university buildings, parks, and festival halls.' },
  seoul: { name: 'Seoul', countryId: 'kr', identity: 'Haneul', description: 'A dense capital with riverside trails, busy transfer stations, and late-night shopping streets.' },
  busan: { name: 'Busan', countryId: 'kr', identity: 'Haerim', description: 'Hillside neighborhoods look out over working docks, beaches, and seafood markets.' },
  incheon: { name: 'Incheon', countryId: 'kr', identity: 'Naru', description: 'A coastal gateway where logistics districts and new neighborhoods meet older port streets.' },
  daegu: { name: 'Daegu', countryId: 'kr', identity: 'Dasom', description: 'Textile workshops, medical campuses, and neighborhood markets share a warm inland basin.' },
  daejeon: { name: 'Daejeon', countryId: 'kr', identity: 'Byeolmae', description: 'Research parks and rail connections anchor a city of greenways and university neighborhoods.' },
  paris: { name: 'Paris', countryId: 'fr', identity: 'Valmont', description: 'Boulevards, courtyards, and metro lines connect dense residential districts and cultural institutions.' },
  lyon: { name: 'Lyon', countryId: 'fr', identity: 'Clairerive', description: 'Two rivers border old workshops, hospital campuses, and busy neighborhood kitchens.' },
  marseille: { name: 'Marseille', countryId: 'fr', identity: 'Bellecalanque', description: 'Port neighborhoods climb toward rocky hills above waterfront markets and ferry terminals.' },
  bordeaux: { name: 'Bordeaux', countryId: 'fr', identity: 'Rochevigne', description: 'Trams run between limestone streets, riverside warehouses, and newer university districts.' },
  toulouse: { name: 'Toulouse', countryId: 'fr', identity: 'Roseville', description: 'Pink-brick neighborhoods sit between university campuses, canals, and engineering parks.' },
  berlin: { name: 'Berlin', countryId: 'de', identity: 'Lindenhof', description: 'Neighborhood centers, former industrial yards, and lakeside parks span a widely distributed city.' },
  munich: { name: 'Munich', countryId: 'de', identity: 'Falkenberg', description: 'Engineering campuses and residential streets surround parks, markets, and transit hubs.' },
  hamburg: { name: 'Hamburg', countryId: 'de', identity: 'Hafenweide', description: 'Harbor cranes, canals, and warehouse districts give way to busy shopping streets and quiet courtyards.' },
  frankfurt: { name: 'Frankfurt', countryId: 'de', identity: 'Mainhain', description: 'Bank towers cluster near an old center, with office districts and residential neighborhoods along the Main.' },
  cologne: { name: 'Cologne', countryId: 'de', identity: 'Rheingarten', description: 'Rhine crossings connect media studios, university buildings, and closely spaced neighborhood shops.' },
  rome: { name: 'Rome', countryId: 'it', identity: 'Bellavalle', description: 'Winding streets and apartment districts surround public offices, piazzas, and university buildings.' },
  milan: { name: 'Milan', countryId: 'it', identity: 'Portaluce', description: 'Trams link design studios, offices, and redeveloped industrial areas to residential neighborhoods.' },
  naples: { name: 'Naples', countryId: 'it', identity: 'Chiaromare', description: 'Close-set neighborhoods descend from hillside streets toward a busy bay and ferry port.' },
  florence: { name: 'Florence', countryId: 'it', identity: 'Valdoro', description: 'Workshops and small shops line streets between art schools and river bridges.' },
  turin: { name: 'Turin', countryId: 'it', identity: 'Monteluce', description: 'Arcaded shopping streets and former factories connect engineering campuses beneath the Alpine foothills.' },
  beijing: { name: 'Beijing', countryId: 'cn', identity: 'Qinghe', description: 'Research districts, broad avenues, and older courtyard streets occupy different rings of the capital.' },
  shanghai: { name: 'Shanghai', countryId: 'cn', identity: 'Mingyuan', description: 'A river separates financial towers from older lanes and long stretches of redeveloped wharves.' },
  guangzhou: { name: 'Guangzhou', countryId: 'cn', identity: 'Linghe', description: 'Trade districts and leafy residential streets sit close to busy Pearl River crossings.' },
  shenzhen: { name: 'Shenzhen', countryId: 'cn', identity: 'Xinglan', description: 'Electronics markets, workshops, and office towers grow around coastal parks and new transit lines.' },
  chengdu: { name: 'Chengdu', countryId: 'cn', identity: 'Jinyuan', description: 'Teahouses and neighborhood parks sit alongside technology districts in the Sichuan basin.' },
  sydney: { name: 'Sydney', countryId: 'au', identity: 'Banksia Reach', description: 'Harbor ferries and commuter trains link office districts, coastal walks, and distant suburbs.' },
  melbourne: { name: 'Melbourne', countryId: 'au', identity: 'Wattlebridge', description: 'Tram corridors pass laneway cafés, sports grounds, and university neighborhoods.' },
  brisbane: { name: 'Brisbane', countryId: 'au', identity: 'Rivergum', description: 'A winding river separates riverside cycling paths, hospital precincts, and growing residential districts.' },
  perth: { name: 'Perth', countryId: 'au', identity: 'Jarrah Coast', description: 'Spaced-out suburbs and engineering offices stretch from the Swan River toward the coastal dunes.' },
  adelaide: { name: 'Adelaide', countryId: 'au', identity: 'Mallee Grove', description: 'Parklands surround a compact city center with university campuses and longstanding market streets.' },
} as const;

export type CountryId = keyof typeof countries;
export const countryFlags: Record<CountryId, string> = {
  veyra: '🌍',
  us: '🇺🇸',
  jp: '🇯🇵',
  id: '🇮🇩',
  gb: '🇬🇧',
  kr: '🇰🇷',
  fr: '🇫🇷',
  de: '🇩🇪',
  it: '🇮🇹',
  cn: '🇨🇳',
  au: '🇦🇺',
};
export const countryFlag = (city: City) => countryFlags[countryOf(city)];
export type Country = typeof countries[CountryId]['name'];
export type CityId = keyof typeof cityCatalog;
export type City = typeof cityCatalog[CityId]['name'];
export const countryIds = (Object.keys(countries) as CountryId[]).sort((a, b) => countries[a].name.localeCompare(countries[b].name, 'en'));
export const realCountryIds = countryIds.filter((id) => id !== 'veyra');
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
