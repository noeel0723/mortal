import type {
  ActingRoleTier,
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
    description: 'Drop chart-topping singles & albums, sign record deals, earn streaming royalties, and headline world tours.',
    keyStats: 'Singing / Instrument · Creativity · Charisma',
  },
  actor: {
    id: 'actor',
    name: 'Film & TV Actor',
    roleTitle: 'Actor',
    icon: 'acting',
    description: 'Audition from indie films to global blockbusters, sign with top talent agencies, and win major awards.',
    keyStats: 'Acting · Looks · Charisma',
  },
  creator: {
    id: 'creator',
    name: 'Content Creator',
    roleTitle: 'Digital Creator',
    icon: 'camera',
    description: 'Grow millions of followers, go viral with specials & collabs, and land lucrative brand sponsorships.',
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
  none: 'Standard Release',
  gold: 'Gold Certified',
  platinum: 'Platinum Certified',
  'multi-platinum': 'Multi-Platinum',
  diamond: 'Diamond Classic',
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
    detail: 'Fast, radio-friendly drop to build hype and chart momentum.',
    fameGain: 5,
    hypeGain: 12,
    salesMultiplier: 1.0,
  },
  album: {
    label: 'Full Album',
    baseCost: 45_000, // $450
    detail: 'Full studio project with major sales, award eligibility, and lasting royalties.',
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
    advance: 60_000, // $600
    years: 3,
    detail: 'Creative freedom and high royalty split (72%) for emerging artists.',
  },
  major: {
    id: 'major' as const,
    name: 'Meridian Music Group',
    minFame: 32,
    minSkill: 45,
    royaltyPercent: 60,
    advance: 320_000, // $3,200
    years: 4,
    detail: 'Strong distribution, marketing push, and major chart promotion.',
  },
  global: {
    id: 'global' as const,
    name: 'Apex Global Entertainment',
    minFame: 62,
    minSkill: 65,
    royaltyPercent: 54,
    advance: 1_200_000, // $12,000
    years: 4,
    detail: 'Worldwide promotion machine built for Platinum & Diamond hits.',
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
    baseGross: 110_000, // $1,100
    fameGain: 6,
    stress: 5,
    detail: 'Intimate live shows across regional music halls.',
  },
  arena: {
    label: 'National Arena Tour',
    minFame: 45,
    baseGross: 550_000, // $5,500
    fameGain: 10,
    stress: 9,
    detail: 'Sold-out arenas with full stage production and VIP tickets.',
  },
  stadium: {
    label: 'Global Stadium Tour',
    minFame: 75,
    baseGross: 2_100_000, // $21,000
    fameGain: 14,
    stress: 13,
    detail: 'Iconic world stadium tour across continents.',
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
    basePay: 55_000, // $550
    fameGain: 6,
    detail: 'Festival-circuit independent drama with critical upside.',
    genres: ['Drama', 'Coming-of-Age', 'Thriller'],
    titles: ['Glass Harbor', 'Paper Lanterns', 'Quiet Avenue', 'Late November', 'Saltwater'],
  },
  'tv-lead': {
    label: 'TV Drama Lead',
    minFame: 20,
    minSkill: 35,
    basePay: 220_000, // $2,200
    fameGain: 10,
    detail: 'Starring role in a prime-time network television series.',
    genres: ['Crime Drama', 'Medical Series', 'Legal Drama'],
    titles: ['City Precinct', 'The Harbor Ward', 'Midnight Counsel', 'Northside', 'Crown Street'],
  },
  'streaming-lead': {
    label: 'Global Streaming Series',
    minFame: 42,
    minSkill: 52,
    basePay: 580_000, // $5,800
    fameGain: 13,
    detail: 'Headline a prestige global streaming original with huge buzz.',
    genres: ['Sci-Fi Drama', 'Prestige Thriller', 'Historical Epic'],
    titles: ['Orbital Zero', 'The Velvet Line', 'Empire of Glass', 'Chronicle 9', 'Shadow Protocol'],
  },
  blockbuster: {
    label: 'Major Blockbuster Star',
    minFame: 65,
    minSkill: 68,
    basePay: 1_650_000, // $16,500
    fameGain: 16,
    detail: 'Lead role in a worldwide theatrical tentpole franchise.',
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
    label: 'Regular Content Drop',
    baseCost: 0,
    viralChance: 0.14,
    followerFactor: 1.0,
    hypeGain: 8,
    detail: 'Consistent uploads to keep subscribers engaged ($0).',
  },
  special: {
    label: 'High-Production Special',
    baseCost: 22_000, // $220
    viralChance: 0.34,
    followerFactor: 2.1,
    hypeGain: 15,
    detail: 'Cinematic video, documentary, or live event with strong viral odds.',
  },
  collab: {
    label: 'Celebrity / Creator Collab',
    baseCost: 35_000, // $350
    viralChance: 0.44,
    followerFactor: 2.8,
    hypeGain: 18,
    detail: 'Cross-audience collaboration that rapidly accelerates growth.',
  },
};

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
