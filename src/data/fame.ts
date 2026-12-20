import type {
  ActingRoleTier,
  AgentTier,
  ContentTier,
  FameTrack,
  ReleaseCertification,
  ReleaseFormat,
  TourTier,
} from '../engine/fameTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const fameTrackCatalog: Record<FameTrack, {
  id: FameTrack;
  name: string;
  roleTitle: string;
  icon: Emoji;
  description: string;
  keyStats: string;
}> = {
  musician: {
    id: 'musician',
    name: 'Music Artist',
    roleTitle: 'Recording Artist',
    icon: 'singing',
    description: 'Drop singles & albums, sign labels, and headline tours.',
    keyStats: 'Singing / Instrument · Creativity · Charisma',
  },
  actor: {
    id: 'actor',
    name: 'Film & TV Actor',
    roleTitle: 'Actor',
    icon: 'acting',
    description: 'Audition from indie films to blockbusters and win awards.',
    keyStats: 'Acting · Looks · Charisma',
  },
  creator: {
    id: 'creator',
    name: 'Content Creator',
    roleTitle: 'Digital Creator',
    icon: 'camera',
    description: 'Go viral, drop merch, and land brand sponsorships.',
    keyStats: 'Charisma · Creativity · Photography',
  },
};

export function fameTierLabel(fame: number): string {
  if (fame >= 85) return 'Global Icon';
  if (fame >= 60) return 'A-List Star';
  if (fame >= 35) return 'Celebrity';
  if (fame >= 15) return 'Rising Star';
  return 'Aspiring Talent';
}

export const certificationLabels: Record<ReleaseCertification, string> = {
  none: 'Standard',
  gold: 'Gold',
  platinum: 'Platinum',
  'multi-platinum': 'Multi-Platinum',
  diamond: 'Diamond',
};

export const releaseFormatSpecs: Record<ReleaseFormat, {
  label: string;
  baseCost: number;
  detail: string;
  fameGain: number;
  hypeGain: number;
  salesMultiplier: number;
}> = {
  single: {
    label: 'Single',
    baseCost: 8_000, // $80
    detail: 'Quick release for fast hype.',
    fameGain: 5,
    hypeGain: 12,
    salesMultiplier: 1.0,
  },
  album: {
    label: 'Full Album',
    baseCost: 45_000, // $450
    detail: 'Major release with lasting royalties.',
    fameGain: 11,
    hypeGain: 20,
    salesMultiplier: 2.6,
  },
};

export const labelTiers = {
  indie: {
    id: 'indie' as const,
    name: 'Indie Collective Records',
    minFame: 8,
    minSkill: 25,
    royaltyPercent: 72,
    advance: 55_000, // $550
    years: 3,
    detail: '72% royalty split · Creative freedom.',
  },
  major: {
    id: 'major' as const,
    name: 'Meridian Music Group',
    minFame: 32,
    minSkill: 45,
    royaltyPercent: 60,
    advance: 240_000, // $2,400
    years: 4,
    detail: '60% split · Strong chart push.',
  },
  global: {
    id: 'global' as const,
    name: 'Apex Global Entertainment',
    minFame: 62,
    minSkill: 65,
    royaltyPercent: 54,
    advance: 750_000, // $7,500
    years: 4,
    detail: '54% split · Worldwide promotion.',
  },
} as const;

export const tourSpecs: Record<TourTier, {
  label: string;
  minFame: number;
  baseGross: number;
  fameGain: number;
  stress: number;
  detail: string;
}> = {
  club: {
    label: 'Club & Theater Tour',
    minFame: 15,
    baseGross: 95_000, // $950
    fameGain: 6,
    stress: 5,
    detail: 'Regional live music venues.',
  },
  arena: {
    label: 'National Arena Tour',
    minFame: 45,
    baseGross: 420_000, // $4,200
    fameGain: 10,
    stress: 9,
    detail: 'Sold-out national arena dates.',
  },
  stadium: {
    label: 'Global Stadium Tour',
    minFame: 75,
    baseGross: 1_350_000, // $13,500
    fameGain: 14,
    stress: 13,
    detail: 'World stadium tour across continents.',
  },
};

export const agentTierSpecs: Record<AgentTier, {
  id: AgentTier;
  name: string;
  minFame: number;
  minSkill: number;
  auditionBonus: number;
  netPayMultiplier: number;
  unlocksBlockbuster: boolean;
  detail: string;
}> = {
  boutique: {
    id: 'boutique',
    name: 'Boutique Talent Agent',
    minFame: 10,
    minSkill: 25,
    auditionBonus: 10,
    netPayMultiplier: 1.05,
    unlocksBlockbuster: false,
    detail: '+10% audition odds · +5% net pay.',
  },
  powerhouse: {
    id: 'powerhouse',
    name: 'Powerhouse Agency',
    minFame: 50,
    minSkill: 50,
    auditionBonus: 18,
    netPayMultiplier: 1.12,
    unlocksBlockbuster: true,
    detail: '+18% odds · +12% net · Unlocks Blockbusters.',
  },
};

export const actingRoleSpecs: Record<ActingRoleTier, {
  label: string;
  minFame: number;
  minSkill: number;
  basePay: number;
  fameGain: number;
  detail: string;
  genres: readonly string[];
  titles: readonly string[];
}> = {
  indie: {
    label: 'Indie Film Role',
    minFame: 0,
    minSkill: 10,
    basePay: 50_000, // $500
    fameGain: 6,
    detail: 'Festival indie drama.',
    genres: ['Drama', 'Coming-of-Age', 'Thriller'],
    titles: ['Glass Harbor', 'Paper Lanterns', 'Quiet Avenue', 'Late November', 'Saltwater'],
  },
  'tv-lead': {
    label: 'TV Drama Lead',
    minFame: 20,
    minSkill: 35,
    basePay: 190_000, // $1,900
    fameGain: 10,
    detail: 'Prime-time TV series lead.',
    genres: ['Crime Drama', 'Medical Series', 'Legal Drama'],
    titles: ['City Precinct', 'The Harbor Ward', 'Midnight Counsel', 'Northside', 'Crown Street'],
  },
  'streaming-lead': {
    label: 'Global Streaming Series',
    minFame: 42,
    minSkill: 52,
    basePay: 420_000, // $4,200
    fameGain: 13,
    detail: 'Prestige global streaming lead.',
    genres: ['Sci-Fi Drama', 'Prestige Thriller', 'Historical Epic'],
    titles: ['Orbital Zero', 'The Velvet Line', 'Empire of Glass', 'Chronicle 9', 'Shadow Protocol'],
  },
  blockbuster: {
    label: 'Major Blockbuster Star',
    minFame: 65,
    minSkill: 68,
    basePay: 980_000, // $9,800
    fameGain: 16,
    detail: 'Global theatrical tentpole lead.',
    genres: ['Action Sci-Fi', 'Epic Adventure', 'Superhero'],
    titles: ['Starfall Rising', 'Iron Horizon', 'Apex Dominion', 'Solaris: Endgame', 'Titan Protocol'],
  },
};

export const contentTierSpecs: Record<ContentTier, {
  label: string;
  baseCost: number;
  viralChance: number;
  followerFactor: number;
  hypeGain: number;
  detail: string;
}> = {
  standard: {
    label: 'Regular Drop',
    baseCost: 0,
    viralChance: 0.14,
    followerFactor: 1.0,
    hypeGain: 8,
    detail: 'Free upload for steady growth.',
  },
  special: {
    label: 'High-Production Special',
    baseCost: 22_000, // $220
    viralChance: 0.34,
    followerFactor: 2.1,
    hypeGain: 15,
    detail: 'Cinematic special with viral upside.',
  },
  collab: {
    label: 'Creator Collab',
    baseCost: 35_000, // $350
    viralChance: 0.44,
    followerFactor: 2.8,
    hypeGain: 18,
    detail: 'Cross-audience collab for fast growth.',
  },
};

export const merchBaseCost = 14_000; // $140 base production cost
export const crisisPrBaseCost = 28_000; // $280 base PR fixer fee

export const musicTitleSuggestions = [
  'Midnight Echo',
  'Neon Skyline',
  'Velvet Rain',
  'Golden Hour',
  'Paper Crown',
  'Starlight Drive',
  'Afterglow',
  'Electric Heart',
] as const;
