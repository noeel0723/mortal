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
  trackOnly?: true;
};

// Centralized registry of the 13 active motorcycle models backed by PNG assets.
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
    id: 'honda-vario', name: 'Honda Vario', category: 'economy', vehicleType: 'Urban scooter',
    price: 7800, assetPath: 'motorcycles/honda-vario.png',
    description: 'Practical everyday scooter offering crisp styling and dependable urban comfort.',
    color: 0x3b444f, fallbackDesign: 0,
  },
  {
    id: 'yamaha-aerox', name: 'Yamaha Aerox', category: 'economy', vehicleType: 'Sporty scooter',
    price: 8800, assetPath: 'motorcycles/yamaha-aerox.png',
    description: 'Energetic sport scooter pairing sharp bodywork with nimble city performance.',
    color: 0x4573b3, fallbackDesign: 1,
  },
  {
    id: 'yamaha-nmax', name: 'Yamaha NMAX', category: 'economy', vehicleType: 'City scooter',
    price: 9200, assetPath: 'motorcycles/yamaha-nmax.png',
    description: 'Comfortable city scooter balancing smooth daily commuting with steady road presence.',
    color: 0x8996b7, fallbackDesign: 1,
  },

  // Lifestyle
  {
    id: 'kawasaki-w175', name: 'Kawasaki W175', category: 'lifestyle', vehicleType: 'Retro motorcycle',
    price: 9800, assetPath: 'motorcycles/kawasaki-w175.png',
    description: 'Classic retro roadster built with vintage styling for relaxed neighborhood rides.',
    color: 0x5a6b5c, fallbackDesign: 4,
  },
  {
    id: 'yamaha-xsr155', name: 'Yamaha XSR155', category: 'lifestyle', vehicleType: 'Neo-retro roadster',
    price: 11500, assetPath: 'motorcycles/yamaha-xsr155.png',
    description: 'Modern heritage roadster blending classic lines with light, responsive handling.',
    color: 0x7c8691, fallbackDesign: 4,
  },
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
    id: 'yamaha-yzf-r6', name: 'Yamaha YZF-R6', category: 'sports', vehicleType: 'Supersport motorcycle',
    price: 36000, assetPath: 'motorcycles/yamaha-r6.png',
    description: 'High-revving supersport built for agile cornering and spirited weekend sessions.',
    color: 0x3569b8, fallbackDesign: 6,
  },
  {
    id: 'bmw-s1000rr', name: 'BMW S 1000 RR', category: 'sports', vehicleType: 'Superbike',
    price: 78000, assetPath: 'motorcycles/bmw-s1000rr.png',
    description: 'Precision-engineered German superbike renowned for razor-sharp speed and control.',
    color: 0x5c8ad6, fallbackDesign: 9,
  },
  {
    id: 'ducati-panigale', name: 'Ducati Panigale V4', category: 'sports', vehicleType: 'Italian superbike',
    price: 104000, assetPath: 'motorcycles/ducati-panigale-v4.png',
    description: 'Exotic Italian superbike built for blistering pace and commanding street presence.',
    color: 0xe75961, fallbackDesign: 8,
  },
  {
    id: 'kawasaki-ninja-h2r', name: 'Kawasaki Ninja H2R', category: 'sports', vehicleType: 'Track-only hyperbike',
    price: 165000, assetPath: 'motorcycles/kawasaki-ninja-h2r.png',
    description: 'Supercharged closed-course hyperbike engineered exclusively for private track riding.',
    color: 0x2f3b35, fallbackDesign: 9,
    trackOnly: true,
  },
] as const;

export const motorcycleById = new Map(motorcycleRegistry.map((bike) => [bike.id, bike]));
export const isMotorcycleCategory = (value: unknown): value is MotorcycleCategory =>
  motorcycleCategories.some((category) => category === value);
export const motorcyclesByCategory = (category: MotorcycleCategory) =>
  motorcycleRegistry.filter((bike) => bike.category === category);
