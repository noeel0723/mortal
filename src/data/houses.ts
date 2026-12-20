export const houseCategories = [
  'entry-level',
  'mid-class',
  'upper-middle',
  'upper-class',
  'luxury',
  'ultra-luxury',
] as const;
export type HouseCategory = typeof houseCategories[number];

export const houseCategoryLabels: Record<HouseCategory, string> = {
  'entry-level': 'Entry-Level',
  'mid-class': 'Mid-Class',
  'upper-middle': 'Upper-Middle',
  'upper-class': 'Upper-Class',
  luxury: 'Luxury',
  'ultra-luxury': 'Ultra-Luxury',
};

export type HouseSize = 'compact' | 'spacious';

export type HouseDefinition = {
  id: string;
  name: string;
  category: HouseCategory;
  propertyType: string;
  size: HouseSize;
  price: number;
  assetPath: string;
  description: string;
  color: number;
  fallbackDesign: number;
};

export const legacyHouseBasePrices: ReadonlyMap<string, number> = new Map([
  ['blue-porch-starter', 42000],
  ['urban-walkup-apartment', 56000],
  ['nordic-yellow-cottage', 68000],
  ['cedar-shingle-cottage', 84000],
  ['tropical-modern-home', 118000],
  ['english-country-cottage', 142000],
  ['suburban-brick-home', 168000],
  ['minimalist-cantilever-home', 195000],
  ['georgian-brick-townhouse', 260000],
  ['timber-glass-villa', 315000],
  ['modern-prairie-residence', 375000],
  ['alpine-luxury-chalet', 440000],
  ['rooftop-terrace-residence', 580000],
  ['mediterranean-cream-villa', 720000],
  ['modern-pool-villa', 880000],
  ['red-brick-cupola-estate', 1350000],
  ['french-archway-manor', 1820000],
  ['french-mansard-chateau', 2400000],
  ['skyline-penthouse-tower', 4500000],
  ['wayne-mansion', 8500000],
  ['avengers-tower', 12500000],
]);

// Centralized registry of the 21 active houses backed by PNG assets.
// Base prices are stored in cents (100 = $1.00) calibrated realistically from starter homes ($85k)
// up to iconic billionaire landmarks like Avengers Tower ($1,000,000,000).
export const houseRegistry: readonly HouseDefinition[] = [
  // Entry-Level (Attainable early-career starter homes & apartments)
  {
    id: 'blue-porch-starter',
    name: 'Blue Porch Starter Home',
    category: 'entry-level',
    propertyType: 'Starter home',
    size: 'compact',
    price: 8_500_000,
    assetPath: 'entry-level/blue-porch-starter.png',
    description: 'A modest single-storey modular starter home with a covered white front porch.',
    color: 0x6f8fb0,
    fallbackDesign: 0,
  },
  {
    id: 'urban-walkup-apartment',
    name: 'Urban Walk-Up Apartment',
    category: 'entry-level',
    propertyType: 'City apartment',
    size: 'compact',
    price: 12_000_000,
    assetPath: 'entry-level/urban-walkup-apartment.png',
    description: 'A compact concrete walk-up apartment unit with a bold red street entrance.',
    color: 0x7c828b,
    fallbackDesign: 4,
  },
  {
    id: 'nordic-yellow-cottage',
    name: 'Nordic Yellow Cottage',
    category: 'entry-level',
    propertyType: 'Compact cottage',
    size: 'compact',
    price: 15_500_000,
    assetPath: 'entry-level/nordic-yellow-cottage.png',
    description: 'A bright yellow timber cottage topped with classic red clay roof tiles.',
    color: 0xe8c76f,
    fallbackDesign: 1,
  },
  {
    id: 'cedar-shingle-cottage',
    name: 'Cedar Shingle Cottage',
    category: 'entry-level',
    propertyType: 'Timber cottage',
    size: 'compact',
    price: 19_000_000,
    assetPath: 'entry-level/cedar-shingle-cottage.png',
    description: 'A warm cedar-shingled two-level cottage with a stone chimney and cozy porch.',
    color: 0xb67247,
    fallbackDesign: 0,
  },

  // Mid-Class (Attainable for skilled workers & established mid-career earners)
  {
    id: 'tropical-modern-home',
    name: 'Tropical Modern House',
    category: 'mid-class',
    propertyType: 'Contemporary house',
    size: 'spacious',
    price: 28_000_000,
    assetPath: 'mid-class/tropical-modern-home.png',
    description: 'A two-storey split-roof tropical home with natural stone walls and a leafy balcony.',
    color: 0xc2956b,
    fallbackDesign: 3,
  },
  {
    id: 'english-country-cottage',
    name: 'Countryside Tile Cottage',
    category: 'mid-class',
    propertyType: 'Country home',
    size: 'spacious',
    price: 35_000_000,
    assetPath: 'mid-class/english-country-cottage.png',
    description: 'A spacious whitewashed country residence with pitched clay roofs and twin chimneys.',
    color: 0xc47357,
    fallbackDesign: 1,
  },
  {
    id: 'suburban-brick-home',
    name: 'Suburban Brick Home',
    category: 'mid-class',
    propertyType: 'Suburban family home',
    size: 'spacious',
    price: 44_000_000,
    assetPath: 'mid-class/suburban-brick-home.png',
    description: 'A classic two-storey brick and sage-siding family house with an attached two-car garage.',
    color: 0x9b6453,
    fallbackDesign: 2,
  },
  {
    id: 'minimalist-cantilever-home',
    name: 'Minimalist Cantilever House',
    category: 'mid-class',
    propertyType: 'Modern residence',
    size: 'spacious',
    price: 55_000_000,
    assetPath: 'mid-class/minimalist-cantilever-home.png',
    description: 'A crisp two-level modern house defined by clean white concrete cantilevers and dark stone.',
    color: 0xc7c6c2,
    fallbackDesign: 7,
  },

  // Upper-Middle (Senior engineers, lawyers, specialists & established professionals)
  {
    id: 'georgian-brick-townhouse',
    name: 'Georgian Brick Townhouse',
    category: 'upper-middle',
    propertyType: 'Heritage townhouse',
    size: 'spacious',
    price: 85_000_000,
    assetPath: 'upper-middle/georgian-brick-townhouse.png',
    description: 'A stately three-storey Georgian red-brick townhouse with dormer windows and an iron balcony.',
    color: 0x9f4d43,
    fallbackDesign: 2,
  },
  {
    id: 'timber-glass-villa',
    name: 'Timber & Glass Villa',
    category: 'upper-middle',
    propertyType: 'Architectural villa',
    size: 'spacious',
    price: 115_000_000,
    assetPath: 'upper-middle/timber-glass-villa.png',
    description: 'A double-height modern timber villa with expansive floor-to-ceiling glass walls.',
    color: 0x8f6b53,
    fallbackDesign: 7,
  },
  {
    id: 'modern-prairie-residence',
    name: 'Modern Prairie Residence',
    category: 'upper-middle',
    propertyType: 'Prairie estate home',
    size: 'spacious',
    price: 150_000_000,
    assetPath: 'upper-middle/modern-prairie-residence.png',
    description: 'A wide-eave architectural residence blending stacked stonework, dark timber, and panoramic windows.',
    color: 0x7c7168,
    fallbackDesign: 5,
  },
  {
    id: 'alpine-luxury-chalet',
    name: 'Alpine Stone Chalet',
    category: 'upper-middle',
    propertyType: 'Mountain chalet',
    size: 'spacious',
    price: 195_000_000,
    assetPath: 'upper-middle/alpine-luxury-chalet.png',
    description: 'An expansive timber-and-stone alpine chalet featuring twin chimneys and a wraparound upper deck.',
    color: 0xa97449,
    fallbackDesign: 5,
  },

  // Upper-Class (Managers, directors, senior physicians & high-income executives)
  {
    id: 'rooftop-terrace-residence',
    name: 'Rooftop Terrace Residence',
    category: 'upper-class',
    propertyType: 'Urban luxury residence',
    size: 'spacious',
    price: 320_000_000,
    assetPath: 'upper-class/rooftop-terrace-residence.png',
    description: 'A three-storey contemporary concrete and glass residence crowned by a shaded rooftop pergola.',
    color: 0x8f9aa5,
    fallbackDesign: 7,
  },
  {
    id: 'mediterranean-cream-villa',
    name: 'Mediterranean Cream Villa',
    category: 'upper-class',
    propertyType: 'Luxury villa',
    size: 'spacious',
    price: 480_000_000,
    assetPath: 'upper-class/mediterranean-cream-villa.png',
    description: 'A grand three-level cream stucco villa with arched windows, flowering balconies, and private garage.',
    color: 0xe6d6b8,
    fallbackDesign: 6,
  },
  {
    id: 'modern-pool-villa',
    name: 'Modern Pool Villa',
    category: 'upper-class',
    propertyType: 'Resort-style villa',
    size: 'spacious',
    price: 680_000_000,
    assetPath: 'upper-class/modern-pool-villa.png',
    description: 'A sleek white glass-front villa opening directly onto a private sunlit swimming pool and dining terrace.',
    color: 0xd9e1e6,
    fallbackDesign: 6,
  },

  // Luxury (Peak executives, investors & established professional athletes)
  {
    id: 'red-brick-cupola-estate',
    name: 'Georgian Cupola Estate',
    category: 'luxury',
    propertyType: 'Country estate',
    size: 'spacious',
    price: 1_250_000_000,
    assetPath: 'luxury/red-brick-cupola-estate.png',
    description: 'A symmetrical red-brick country estate featuring grand arched hall windows, twin wings, and a central cupola.',
    color: 0xa45d52,
    fallbackDesign: 8,
  },
  {
    id: 'french-archway-manor',
    name: 'French Archway Manor',
    category: 'luxury',
    propertyType: 'Classical manor',
    size: 'spacious',
    price: 2_200_000_000,
    assetPath: 'luxury/french-archway-manor.png',
    description: 'A wide limestone French manor framed by glowing arched entry doors, slate roofs, and symmetrical wings.',
    color: 0xdccbb2,
    fallbackDesign: 8,
  },
  {
    id: 'french-mansard-chateau',
    name: 'French Mansard Château',
    category: 'luxury',
    propertyType: 'Grand château',
    size: 'spacious',
    price: 3_800_000_000,
    assetPath: 'luxury/french-mansard-chateau.png',
    description: 'A palatial limestone château with classical columns, sculpted pediments, and a steep slate mansard roof.',
    color: 0xdecda9,
    fallbackDesign: 8,
  },

  // Ultra-Luxury (Only attainable by billionaire CEOs, Royals, or multi-generational dynasties)
  {
    id: 'skyline-penthouse-tower',
    name: 'Skyline Penthouse Tower',
    category: 'ultra-luxury',
    propertyType: 'Luxury residential tower',
    size: 'spacious',
    price: 12_000_000_000,
    assetPath: 'ultra-luxury/skyline-penthouse-tower.png',
    description: 'An iconic glass residential skyscraper featuring a cantilevered sky-deck infinity pool and rooftop pavilion.',
    color: 0x6c92aa,
    fallbackDesign: 9,
  },
  {
    id: 'wayne-mansion',
    name: 'Wayne Mansion',
    category: 'ultra-luxury',
    propertyType: 'Historic grand estate',
    size: 'spacious',
    price: 28_000_000_000,
    assetPath: 'ultra-luxury/wayne-mansion.png',
    description: 'A monumental golden-stone Jacobean manor with towering bays, ornate turrets, and sprawling aristocratic wings.',
    color: 0xc9a876,
    fallbackDesign: 8,
  },
  {
    id: 'avengers-tower',
    name: 'Avengers Tower',
    category: 'ultra-luxury',
    propertyType: 'Iconic landmark skyscraper',
    size: 'spacious',
    price: 100_000_000_000,
    assetPath: 'ultra-luxury/avengers-tower.png',
    description: 'A futuristic winged glass-and-steel landmark skyscraper complete with an elevated rooftop landing pad.',
    color: 0x5c859e,
    fallbackDesign: 9,
  },
] as const;

export const houseById = new Map(houseRegistry.map((house) => [house.id, house]));
export const isHouseCategory = (value: unknown): value is HouseCategory =>
  houseCategories.some((category) => category === value);
export const housesByCategory = (category: HouseCategory) =>
  houseRegistry.filter((house) => house.category === category);
