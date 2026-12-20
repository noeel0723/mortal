import type {
  JetDestination,
  LuxuryAssetKind,
  PartyAudience,
  PartyTheme,
} from '../engine/luxuryTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export type LuxuryAssetSpec = {
  id: string;
  kind: LuxuryAssetKind;
  name: string;
  icon: Emoji;
  assetPath: string;
  basePrice: number; // cents
  annualUpkeep: number; // cents/year
  prestige: number; // asset prestige boost
  shortDesc: string;
};

export const luxuryCatalog: readonly LuxuryAssetSpec[] = [
  // Yachts & Watercraft
  {
    id: 'yacht-speed-cruiser',
    kind: 'yacht',
    name: 'Speed Cruiser',
    icon: 'yacht',
    assetPath: 'yachts/yacht-speed-cruiser.png',
    basePrice: 35_000_000,
    annualUpkeep: 1_800_000,
    prestige: 4,
    shortDesc: 'Sleek coastal cruiser built for weekend escapes.',
  },
  {
    id: 'yacht-mediterranean',
    kind: 'yacht',
    name: 'Mediterranean Motor Yacht',
    icon: 'yacht',
    assetPath: 'yachts/yacht-mediterranean.png',
    basePrice: 220_000_000,
    annualUpkeep: 9_500_000,
    prestige: 7,
    shortDesc: 'Three-deck luxury yacht with sun lounge and crew.',
  },
  {
    id: 'yacht-sovereign',
    kind: 'yacht',
    name: 'Superyacht Sovereign',
    icon: 'yacht',
    assetPath: 'yachts/yacht-sovereign.png',
    basePrice: 1_200_000_000,
    annualUpkeep: 42_000_000,
    prestige: 11,
    shortDesc: 'Helipad-ready superyacht for ocean-crossing VIP gatherings.',
  },
  {
    id: 'yacht-leviathan',
    kind: 'yacht',
    name: 'Giga-Yacht Leviathan',
    icon: 'yacht',
    assetPath: 'yachts/yacht-leviathan.png',
    basePrice: 4_500_000_000,
    annualUpkeep: 140_000_000,
    prestige: 15,
    shortDesc: 'Floating private palace with infinity pool and cinema.',
  },

  // Private Jets
  {
    id: 'jet-light-business',
    kind: 'jet',
    name: 'Light Business Jet',
    icon: 'vacation',
    assetPath: 'jets/jet-light-business.png',
    basePrice: 380_000_000,
    annualUpkeep: 16_000_000,
    prestige: 8,
    shortDesc: 'Fast regional private jet with bespoke leather cabin.',
  },
  {
    id: 'jet-transcontinental',
    kind: 'jet',
    name: 'Transcontinental Midsize Jet',
    icon: 'vacation',
    assetPath: 'jets/jet-transcontinental.png',
    basePrice: 1_150_000_000,
    annualUpkeep: 41_000_000,
    prestige: 11,
    shortDesc: 'Nonstop intercontinental cabin with private dining suite.',
  },
  {
    id: 'jet-gulfstream',
    kind: 'jet',
    name: 'Ultra-Long-Range Gulfstream',
    icon: 'vacation',
    assetPath: 'jets/jet-gulfstream.png',
    basePrice: 3_200_000_000,
    annualUpkeep: 110_000_000,
    prestige: 14,
    shortDesc: 'Flagship private jet with master bedroom and lounge.',
  },
  {
    id: 'jet-vip-airliner',
    kind: 'jet',
    name: 'VIP Airliner Penthouse',
    icon: 'vacation',
    assetPath: 'jets/jet-vip-airliner.png',
    basePrice: 7_500_000_000,
    annualUpkeep: 240_000_000,
    prestige: 18,
    shortDesc: 'Converted widebody airliner outfitted as a flying mansion.',
  },
] as const;

export const luxuryById = new Map(luxuryCatalog.map((item) => [item.id, item]));

export const partyThemeSpecs: Record<PartyTheme, { title: string; icon: Emoji; baseCost: number; shortDesc: string }> = {
  'mansion-soiree': {
    title: 'Mansion Soirée',
    icon: 'party',
    baseCost: 1_500_000,
    shortDesc: 'Black-tie champagne gathering at an estate or VIP suite.',
  },
  'yacht-deck': {
    title: 'Yacht Deck Party',
    icon: 'yacht',
    baseCost: 2_800_000,
    shortDesc: 'Sunset DJ set and champagne service aboard your yacht.',
  },
  'celebrity-afterparty': {
    title: 'Celebrity Afterparty',
    icon: 'cocktail',
    baseCost: 4_200_000,
    shortDesc: 'Velvet-rope late-night bash drawing media and VIPs.',
  },
};

export const partyAudienceLabels: Record<PartyAudience, string> = {
  friends: 'Close Friends & Inner Circle',
  'fwb-vip': 'FWB & Exclusive VIPs',
  'high-society': 'High Society & Elites',
};

export const jetDestinationSpecs: Record<JetDestination, { name: string; baseFuelCost: number; vibe: string }> = {
  monaco: { name: 'Monaco Harbor', baseFuelCost: 1_800_000, vibe: 'Riviera casinos, harbor yachts, and Michelin dining' },
  maldives: { name: 'Maldives Atoll', baseFuelCost: 2_200_000, vibe: 'Overwater villas and crystal-clear lagoons' },
  aspen: { name: 'Aspen Chalet', baseFuelCost: 1_600_000, vibe: 'Private alpine slopes and fireside champagne' },
  tokyo: { name: 'Tokyo Penthouse', baseFuelCost: 2_100_000, vibe: 'Skyline omakase and neon rooftop lounges' },
  santorini: { name: 'Santorini Cliffside', baseFuelCost: 1_900_000, vibe: 'Aegean sunsets and secluded infinity pools' },
};
