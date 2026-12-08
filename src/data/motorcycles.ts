export const motorcycleCategories = ['economy', 'lifestyle', 'sports'] as const;
export type MotorcycleCategory = typeof motorcycleCategories[number];

export const motorcycleCategoryLabels: Record<MotorcycleCategory, string> = {
  economy: 'Economy',
  lifestyle: 'Lifestyle',
  sports: 'Sports',
};

export type MotorcycleDefinition = {
  id: string;
  name: string;
  category: MotorcycleCategory;
  vehicleType: string;
  price: number;
  assetPath: string;
  description: string;
  color: number;
  fallbackDesign: number;
};

// Centralized registry of the 6 active motorcycle models backed by PNG assets.
// Stable IDs and base prices are preserved for matching existing models (`yamaha-nmax`, `vespa-primavera`, `ducati-panigale`).
export const motorcycleRegistry: readonly MotorcycleDefinition[] = [
  // Economy
  {
    id: 'honda-beat', name: 'Honda Beat', category: 'economy', vehicleType: 'Commuter scooter',
    price: 6800, assetPath: 'motorcycles/honda-beat.png',
    description: 'Light, agile commuter scooter built for quick everyday city rides.',
    color: 0x4b5e75, fallbackDesign: 0,
  },
  {
    id: 'yamaha-nmax', name: 'Yamaha NMAX', category: 'economy', vehicleType: 'City scooter',
    price: 9200, assetPath: 'motorcycles/yamaha-nmax.png',
    description: 'Comfortable city scooter balancing smooth daily commuting with steady road presence.',
    color: 0x8996b7, fallbackDesign: 1,
  },

  // Lifestyle
  {
    id: 'vespa-primavera', name: 'Vespa Primavera', category: 'lifestyle', vehicleType: 'Classic scooter',
    price: 12500, assetPath: 'motorcycles/vespa-primavera.png',
    description: 'Timeless Italian scooter styled for relaxed city cruising.',
    color: 0xffcf91, fallbackDesign: 2,
  },
  {
    id: 'harley-davidson-fat-boy', name: 'Harley-Davidson Fat Boy', category: 'lifestyle', vehicleType: 'Classic cruiser',
    price: 26500, assetPath: 'motorcycles/harley-davidson-fat-boy.png',
    description: 'Iconic heavyweight cruiser crafted for laid-back boulevard and highway rides.',
    color: 0x474f59, fallbackDesign: 4,
  },

  // Sports
  {
    id: 'kawasaki-ninja', name: 'Kawasaki Ninja', category: 'sports', vehicleType: 'Sport motorcycle',
    price: 22500, assetPath: 'motorcycles/kawasaki-ninja.png',
    description: 'Sharp-handling sportbike engineered for responsive acceleration and weekend rides.',
    color: 0x62b454, fallbackDesign: 3,
  },
  {
    id: 'ducati-panigale', name: 'Ducati Panigale V4', category: 'sports', vehicleType: 'Italian superbike',
    price: 104000, assetPath: 'motorcycles/ducati-panigale-v4.png',
    description: 'Exotic Italian superbike built for blistering pace and commanding street presence.',
    color: 0xe75961, fallbackDesign: 8,
  },
] as const;

export const motorcycleById = new Map(motorcycleRegistry.map((bike) => [bike.id, bike]));
export const isMotorcycleCategory = (value: unknown): value is MotorcycleCategory =>
  motorcycleCategories.some((category) => category === value);
export const motorcyclesByCategory = (category: MotorcycleCategory) =>
  motorcycleRegistry.filter((bike) => bike.category === category);
