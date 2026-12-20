export const carCategories = ['economy', 'utility', 'luxury', 'sports'] as const;
export type CarCategory = typeof carCategories[number];

export const carCategoryLabels: Record<CarCategory, string> = {
  economy: 'Economy',
  utility: 'Utility',
  luxury: 'Luxury',
  sports: 'Sports',
};

export type CarDefinition = {
  id: string;
  name: string;
  category: CarCategory;
  vehicleType: string;
  price: number;
  assetPath: string;
  description: string;
  color: number;
  fallbackDesign: number;
};

export const legacyCarBasePrices: ReadonlyMap<string, number> = new Map([
  ['toyota-agya', 11800],
  ['honda-brio', 12800],
  ['toyota-yaris', 14500],
  ['toyota-corolla', 19200],
  ['honda-civic', 21000],
  ['volkswagen-golf', 23500],
  ['toyota-avanza', 22000],
  ['honda-crv', 31500],
  ['jeep-wrangler', 38500],
  ['toyota-fortuner', 41000],
  ['ford-f-150', 44500],
  ['bmw-m3', 88000],
  ['audi-a8', 96000],
  ['range-rover', 112000],
  ['porsche-panamera', 115000],
  ['mercedes-benz-s-class', 122000],
  ['bmw-i7', 135000],
  ['bentley-continental-gt', 225000],
  ['mazda-mx5', 35000],
  ['ford-mustang', 54000],
  ['toyota-gr-supra-a90', 62000],
  ['nissan-gt-r', 118000],
  ['chevrolet-corvette-z06', 125000],
  ['nissan-skyline-gt-r-r34', 145000],
  ['porsche-911-gt3-rs', 260000],
  ['ferrari-488', 265000],
  ['lamborghini-aventador', 410000],
]);

// Centralized registry of the 27 active car models backed by PNG assets.
// Base prices are stored in cents (100 = $1.00) calibrated to realistic USD automotive prices.
export const carRegistry: readonly CarDefinition[] = [
  // Economy
  {
    id: 'toyota-agya', name: 'Toyota Agya', category: 'economy', vehicleType: 'City hatchback',
    price: 1_180_000, assetPath: 'economy/toyota-agya.png',
    description: 'Compact and affordable city hatchback built for daily errands.',
    color: 0xe39b4f, fallbackDesign: 0,
  },
  {
    id: 'honda-brio', name: 'Honda Brio', category: 'economy', vehicleType: 'Compact hatchback',
    price: 1_280_000, assetPath: 'economy/honda-brio.png',
    description: 'Nimble, easy-to-park hatchback with low running costs.',
    color: 0xd9c24e, fallbackDesign: 0,
  },
  {
    id: 'toyota-yaris', name: 'Toyota Yaris', category: 'economy', vehicleType: 'City hatchback',
    price: 1_750_000, assetPath: 'economy/toyota-yaris.png',
    description: 'Dependable everyday hatchback known for practical urban driving.',
    color: 0x72bcb5, fallbackDesign: 0,
  },
  {
    id: 'toyota-corolla', name: 'Toyota Corolla', category: 'economy', vehicleType: 'Compact sedan',
    price: 2_250_000, assetPath: 'economy/toyota-corolla.png',
    description: 'Trusted compact sedan valued for comfort and long-term reliability.',
    color: 0x9aa8b8, fallbackDesign: 1,
  },
  {
    id: 'honda-civic', name: 'Honda Civic', category: 'economy', vehicleType: 'Compact sedan',
    price: 2_550_000, assetPath: 'economy/honda-civic.png',
    description: 'Balanced compact sedan with crisp handling and everyday versatility.',
    color: 0x8ab1d3, fallbackDesign: 1,
  },
  {
    id: 'volkswagen-golf', name: 'Volkswagen Golf', category: 'economy', vehicleType: 'Compact hatchback',
    price: 2_850_000, assetPath: 'economy/volkswagen-golf.png',
    description: 'Refined hatchback blending practical space with composed road manners.',
    color: 0xd4dbe6, fallbackDesign: 2,
  },

  // Utility
  {
    id: 'toyota-avanza', name: 'Toyota Avanza', category: 'utility', vehicleType: 'Family MPV',
    price: 2_200_000, assetPath: 'utility/toyota-avanza.png',
    description: 'Spacious multi-purpose vehicle tailored for families and group trips.',
    color: 0xb9c2cc, fallbackDesign: 2,
  },
  {
    id: 'honda-crv', name: 'Honda CR-V', category: 'utility', vehicleType: 'Compact SUV',
    price: 3_350_000, assetPath: 'utility/honda-crv.png',
    description: 'Comfortable all-round SUV with generous cabin and cargo room.',
    color: 0x6f849c, fallbackDesign: 2,
  },
  {
    id: 'jeep-wrangler', name: 'Jeep Wrangler', category: 'utility', vehicleType: 'Off-road SUV',
    price: 4_100_000, assetPath: 'utility/jeep-wrangler.png',
    description: 'Rugged four-wheel-drive SUV built for rough trails and open-air drives.',
    color: 0x5c7d5e, fallbackDesign: 2,
  },
  {
    id: 'toyota-fortuner', name: 'Toyota Fortuner', category: 'utility', vehicleType: 'Mid-size SUV',
    price: 4_400_000, assetPath: 'utility/toyota-fortuner.png',
    description: 'Sturdy body-on-frame SUV designed for highway touring and tough roads.',
    color: 0x3b4450, fallbackDesign: 2,
  },
  {
    id: 'ford-f-150', name: 'Ford F-150', category: 'utility', vehicleType: 'Full-size pickup',
    price: 4_850_000, assetPath: 'utility/ford-f-150.png',
    description: 'Capable full-size pickup truck with strong hauling utility.',
    color: 0x4b6a8a, fallbackDesign: 2,
  },

  // Luxury
  {
    id: 'bmw-m3', name: 'BMW M3', category: 'luxury', vehicleType: 'Luxury sport sedan',
    price: 8_800_000, assetPath: 'luxury/bmw-m3.png',
    description: 'High-performance luxury sedan pairing executive comfort with sharp pace.',
    color: 0x77ad86, fallbackDesign: 6,
  },
  {
    id: 'audi-a8', name: 'Audi A8', category: 'luxury', vehicleType: 'Flagship sedan',
    price: 9_800_000, assetPath: 'luxury/audi-a8.png',
    description: 'Quiet, technology-rich executive sedan crafted for smooth long-distance travel.',
    color: 0x565e68, fallbackDesign: 6,
  },
  {
    id: 'range-rover', name: 'Range Rover', category: 'luxury', vehicleType: 'Luxury SUV',
    price: 12_500_000, assetPath: 'luxury/range-rover.png',
    description: 'Commanding luxury SUV combining plush refinement with all-weather capability.',
    color: 0x4b5561, fallbackDesign: 6,
  },
  {
    id: 'porsche-panamera', name: 'Porsche Panamera', category: 'luxury', vehicleType: 'Luxury sport fastback',
    price: 13_000_000, assetPath: 'luxury/porsche-panamera.png',
    description: 'Sleek four-door luxury fastback uniting grand-touring polish with sports-car composure.',
    color: 0x5a6573, fallbackDesign: 6,
  },
  {
    id: 'mercedes-benz-s-class', name: 'Mercedes-Benz S-Class', category: 'luxury', vehicleType: 'Flagship luxury sedan',
    price: 13_500_000, assetPath: 'luxury/mercedes-benz-s-class.png',
    description: 'Prestigious flagship saloon renowned for effortless ride quality.',
    color: 0x2f3742, fallbackDesign: 6,
  },
  {
    id: 'bmw-i7', name: 'BMW i7', category: 'luxury', vehicleType: 'Electric flagship sedan',
    price: 14_500_000, assetPath: 'luxury/bmw-i7.png',
    description: 'Whisper-quiet all-electric flagship saloon built for serene executive comfort.',
    color: 0x465264, fallbackDesign: 6,
  },
  {
    id: 'bentley-continental-gt', name: 'Bentley Continental GT', category: 'luxury', vehicleType: 'Luxury grand tourer',
    price: 26_500_000, assetPath: 'luxury/bentley-continental-gt.png',
    description: 'Handcrafted grand tourer built for effortless speed and presence.',
    color: 0x3b5848, fallbackDesign: 5,
  },

  // Sports
  {
    id: 'mazda-mx5', name: 'Mazda MX-5', category: 'sports', vehicleType: 'Open-top roadster',
    price: 3_500_000, assetPath: 'sports/mazda-mx-5.png',
    description: 'Lightweight two-seat roadster focused on pure driving enjoyment.',
    color: 0xe56570, fallbackDesign: 3,
  },
  {
    id: 'ford-mustang', name: 'Ford Mustang', category: 'sports', vehicleType: 'Muscle coupe',
    price: 5_200_000, assetPath: 'sports/ford-mustang.png',
    description: 'Classic rear-wheel-drive coupe with bold styling and strong acceleration.',
    color: 0xe4a759, fallbackDesign: 5,
  },
  {
    id: 'toyota-gr-supra-a90', name: 'Toyota GR Supra A90', category: 'sports', vehicleType: 'Sports coupe',
    price: 6_200_000, assetPath: 'sports/toyota-supra-a90.png',
    description: 'Focused rear-wheel-drive coupe delivering sharp turn-in and strong turbo pull.',
    color: 0xd94848, fallbackDesign: 5,
  },
  {
    id: 'nissan-gt-r', name: 'Nissan GT-R', category: 'sports', vehicleType: 'Performance coupe',
    price: 12_500_000, assetPath: 'sports/nissan-gt-r.png',
    description: 'All-wheel-drive performance icon engineered for blistering grip and speed.',
    color: 0x707b8a, fallbackDesign: 7,
  },
  {
    id: 'chevrolet-corvette-z06', name: 'Chevrolet Corvette Z06', category: 'sports', vehicleType: 'Mid-engine sports car',
    price: 13_500_000, assetPath: 'sports/corvette-z06.png',
    description: 'High-revving mid-engine American sports car built for ferocious pace.',
    color: 0xc9424b, fallbackDesign: 7,
  },
  {
    id: 'nissan-skyline-gt-r-r34', name: 'Nissan Skyline GT-R R34', category: 'sports', vehicleType: 'Collector sports coupe',
    price: 18_500_000, assetPath: 'sports/skyline-r34.png',
    description: 'Legendary Japanese performance coupe prized by enthusiasts and collectors alike.',
    color: 0x3b6cb5, fallbackDesign: 7,
  },
  {
    id: 'porsche-911-gt3-rs', name: 'Porsche 911 GT3 RS', category: 'sports', vehicleType: 'Track-bred sports car',
    price: 28_000_000, assetPath: 'sports/porsche-gt3rs.png',
    description: 'Aerodynamic, motorsport-derived coupe engineered for razor-sharp precision.',
    color: 0x8ea3b5, fallbackDesign: 8,
  },
  {
    id: 'ferrari-488', name: 'Ferrari 488', category: 'sports', vehicleType: 'Mid-engine supercar',
    price: 31_000_000, assetPath: 'sports/ferrari-488.png',
    description: 'Exotic Italian mid-engine supercar delivering razor-sharp response.',
    color: 0xdc525c, fallbackDesign: 8,
  },
  {
    id: 'lamborghini-aventador', name: 'Lamborghini Aventador', category: 'sports', vehicleType: 'Flagship supercar',
    price: 52_000_000, assetPath: 'sports/lamborghini-aventador.png',
    description: 'Dramatic V12 flagship supercar built to turn heads on every street.',
    color: 0xedc053, fallbackDesign: 9,
  },
] as const;

export const carById = new Map(carRegistry.map((car) => [car.id, car]));
export const isCarCategory = (value: unknown): value is CarCategory =>
  carCategories.some((category) => category === value);
export const carsByCategory = (category: CarCategory) =>
  carRegistry.filter((car) => car.category === category);
