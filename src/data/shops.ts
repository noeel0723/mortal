import { carRegistry } from './cars.ts';
import type { CarCategory } from './cars.ts';
import { houseRegistry } from './houses.ts';
import type { HouseCategory, HouseSize } from './houses.ts';
import { motorcycleRegistry } from './motorcycles.ts';
import type { MotorcycleCategory } from './motorcycles.ts';

export const assetKinds = ['houses', 'cars', 'motorcycles'] as const;
export type AssetKind = typeof assetKinds[number];
export type VehicleKind = 'cars' | 'motorcycles';
type Listing = {
  id: string;
  name: string;
  detail: string;
  price: number;
  color: number;
  category?: HouseCategory | CarCategory | MotorcycleCategory;
  housingSize?: HouseSize;
  assetPath?: string;
  description?: string;
  legacy?: true;
  fallbackDesign?: number;
  trackOnly?: true;
};

// Retained solely for loading existing saved lives with historical ownership, transaction, and valuation records.
// Hidden from new shopping listings and blocked from new purchases.
const legacyHouses: readonly Listing[] = [
  { id: 'cedar-starter', name: 'Cedar Starter House', detail: 'A simple one-bedroom house with a small front porch.', price: 42000, color: 0xf1c284, housingSize: 'compact', legacy: true, fallbackDesign: 0 },
  { id: 'maple-cottage', name: 'Maple Cottage', detail: 'A two-bedroom cottage with a pitched roof and a garden.', price: 62000, color: 0xf4d1ac, housingSize: 'compact', legacy: true, fallbackDesign: 1 },
  { id: 'brick-terrace', name: 'Redbrick Terrace', detail: 'A narrow brick townhouse with three bedrooms.', price: 84000, color: 0xca7b68, housingSize: 'compact', legacy: true, fallbackDesign: 2 },
  { id: 'sunset-bungalow', name: 'Sunset Bungalow', detail: 'A single-storey home with a shaded veranda.', price: 105000, color: 0xf9d195, housingSize: 'spacious', legacy: true, fallbackDesign: 3 },
  { id: 'harbor-loft', name: 'Harbor Loft', detail: 'A converted warehouse loft with wide windows.', price: 142000, color: 0xbc8380, housingSize: 'compact', legacy: true, fallbackDesign: 4 },
  { id: 'pine-chalet', name: 'Pine Ridge Chalet', detail: 'A timber chalet with a steep roof and a balcony.', price: 188000, color: 0xb47654, housingSize: 'spacious', legacy: true, fallbackDesign: 5 },
  { id: 'courtyard-villa', name: 'Courtyard Villa', detail: 'A spacious villa built around a private courtyard.', price: 255000, color: 0xf4d6aa, housingSize: 'spacious', legacy: true, fallbackDesign: 6 },
  { id: 'glasshouse', name: 'Hilltop Glass House', detail: 'A modern home with floor-to-ceiling windows.', price: 340000, color: 0x98c5d2, housingSize: 'spacious', legacy: true, fallbackDesign: 7 },
  { id: 'lakeside-manor', name: 'Lakeside Manor', detail: 'A large estate with symmetrical wings and a lakeside garden.', price: 490000, color: 0xe8deca, housingSize: 'spacious', legacy: true, fallbackDesign: 8 },
  { id: 'skyline-penthouse', name: 'Skyline Penthouse', detail: 'A top-floor residence with a wraparound terrace.', price: 680000, color: 0x80a4be, housingSize: 'spacious', legacy: true, fallbackDesign: 9 },
];
const legacyCars: readonly Listing[] = [
  { id: 'golf-gti', name: 'Volkswagen Golf GTI', detail: 'Sport hatchback', price: 28000, color: 0xd4dbe6, legacy: true, fallbackDesign: 2 },
  { id: 'subaru-wrx', name: 'Subaru WRX', detail: 'Sport sedan', price: 46500, color: 0x6388e0, legacy: true, fallbackDesign: 4 },
  { id: 'mustang-gt', name: 'Ford Mustang GT', detail: 'Muscle coupe', price: 64000, color: 0xe4a759, legacy: true, fallbackDesign: 5 },
  { id: 'porsche-gt3', name: 'Porsche 911 GT3', detail: 'Track-focused sports car', price: 152000, color: 0xa9d5e7, legacy: true, fallbackDesign: 7 },
  { id: 'ferrari-296', name: 'Ferrari 296 GTB', detail: 'Mid-engine supercar', price: 272000, color: 0xdc525c, legacy: true, fallbackDesign: 8 },
  { id: 'lamborghini-revuelto', name: 'Lamborghini Revuelto', detail: 'Flagship supercar', price: 435000, color: 0xedc053, legacy: true, fallbackDesign: 9 },
];

const legacyMotorcycles: readonly Listing[] = [
  { id: 'honda-super-cub', name: 'Honda Super Cub', detail: 'Step-through commuter', price: 6500, color: 0x78b9ae, legacy: true, fallbackDesign: 0 },
  { id: 'ninja-400', name: 'Kawasaki Ninja 400', detail: 'Lightweight sportbike', price: 17600, color: 0x8fc86a, legacy: true, fallbackDesign: 3 },
  { id: 'enfield-classic', name: 'Royal Enfield Classic 350', detail: 'Retro roadster', price: 20900, color: 0xab886d, legacy: true, fallbackDesign: 4 },
  { id: 'ktm-duke', name: 'KTM 390 Duke', detail: 'Street naked', price: 26800, color: 0xf39558, legacy: true, fallbackDesign: 5 },
  { id: 'yamaha-mt07', name: 'Yamaha MT-07', detail: 'Middleweight naked', price: 39000, color: 0x659bc7, legacy: true, fallbackDesign: 6 },
  { id: 'triumph-street', name: 'Triumph Street Triple', detail: 'Performance naked', price: 58500, color: 0xe4c866, legacy: true, fallbackDesign: 7 },
  { id: 'bmw-m1000rr', name: 'BMW M 1000 RR', detail: 'Track superbike', price: 149000, color: 0xacc8f0, legacy: true, fallbackDesign: 9 },
];

const activeHouses: readonly Listing[] = houseRegistry.map((house) => ({
  id: house.id,
  name: house.name,
  detail: house.propertyType,
  price: house.price,
  color: house.color,
  category: house.category,
  housingSize: house.size,
  assetPath: house.assetPath,
  description: house.description,
  fallbackDesign: house.fallbackDesign,
}));

const activeCars: readonly Listing[] = carRegistry.map((car) => ({
  id: car.id,
  name: car.name,
  detail: car.vehicleType,
  price: car.price,
  color: car.color,
  category: car.category,
  assetPath: car.assetPath,
  description: car.description,
  fallbackDesign: car.fallbackDesign,
}));

const activeMotorcycles: readonly Listing[] = motorcycleRegistry.map((bike) => ({
  id: bike.id,
  name: bike.name,
  detail: bike.vehicleType,
  price: bike.price,
  color: bike.color,
  category: bike.category,
  assetPath: bike.assetPath,
  description: bike.description,
  fallbackDesign: bike.fallbackDesign,
  ...(bike.trackOnly ? { trackOnly: true as const } : {}),
}));

export const shops = {
  houses: activeHouses,
  cars: activeCars,
  motorcycles: activeMotorcycles,
} as const satisfies Record<AssetKind, readonly Listing[]>;

export type AssetListing = Listing & { kind: AssetKind; design: number };
export const assetCatalog: readonly AssetListing[] = assetKinds.flatMap((kind) =>
  shops[kind].map((listing, design) => ({ ...listing, kind, design: listing.fallbackDesign ?? design })));
const legacyCatalog: readonly AssetListing[] = [
  ...legacyHouses.map((listing, index) => ({ ...listing, kind: 'houses' as const, design: listing.fallbackDesign ?? index })),
  ...legacyCars.map((listing, index) => ({ ...listing, kind: 'cars' as const, design: listing.fallbackDesign ?? index })),
  ...legacyMotorcycles.map((listing, index) => ({ ...listing, kind: 'motorcycles' as const, design: listing.fallbackDesign ?? index })),
];
export const allAssets: readonly AssetListing[] = [...assetCatalog, ...legacyCatalog];
export const assetById = new Map(allAssets.map((listing) => [listing.id, listing]));
export const starterHome = assetById.get(shops.houses[0]!.id)!;
export const legacyStarterHomeId = 'cedar-starter';
