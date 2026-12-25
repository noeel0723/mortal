import type { Emoji } from '../theme/tokens.ts';

export const worldEraIds = [
  'golden-stability',
  'ai-tech-boom',
  'global-recession',
  'entertainment-golden-age',
  'real-estate-boom',
  'space-renaissance',
  'inflation-surge',
] as const;
export type WorldEraId = typeof worldEraIds[number];

export type WorldEraState = {
  id: WorldEraId;
  startYear: number;
  endYear: number;
};

export type WorldEraSpec = {
  id: WorldEraId;
  title: string;
  icon: Emoji;
  tagline: string;
  headline: string;
  salaryFactor: number;
  propertyFactor: number;
  entertainmentFactor: number;
  spaceFactor: number;
};

export const worldEraSpecs: Record<WorldEraId, WorldEraSpec> = {
  'golden-stability': {
    id: 'golden-stability',
    title: 'Global Stability',
    icon: 'globe',
    tagline: 'Balanced markets & steady economic growth',
    headline: 'Global markets settled into a period of steady, balanced growth across major economies.',
    salaryFactor: 1.0,
    propertyFactor: 1.0,
    entertainmentFactor: 1.0,
    spaceFactor: 1.0,
  },
  'ai-tech-boom': {
    id: 'ai-tech-boom',
    title: 'AI & Tech Boom',
    icon: 'sparkle',
    tagline: 'Tech salaries, startups & studio valuations surge (+18%)',
    headline: 'Breakthrough AI and automation triggered a global tech boom — tech pay and valuations are soaring.',
    salaryFactor: 1.14,
    propertyFactor: 1.06,
    entertainmentFactor: 1.12,
    spaceFactor: 1.10,
  },
  'global-recession': {
    id: 'global-recession',
    title: 'Global Recession',
    icon: 'warning',
    tagline: 'Property prices discounted (-16%) · Tighter job market',
    headline: 'A global economic downturn cooled real estate prices and tightened corporate budgets worldwide.',
    salaryFactor: 0.90,
    propertyFactor: 0.84,
    entertainmentFactor: 0.88,
    spaceFactor: 0.92,
  },
  'entertainment-golden-age': {
    id: 'entertainment-golden-age',
    title: 'Entertainment Golden Age',
    icon: 'star',
    tagline: 'Box office, Fame, Brand Deals & Studios boom (+22%)',
    headline: 'Streaming wars and global fandom sparked an Entertainment Golden Age — studios and stars are cashing in.',
    salaryFactor: 1.04,
    propertyFactor: 1.02,
    entertainmentFactor: 1.22,
    spaceFactor: 1.0,
  },
  'real-estate-boom': {
    id: 'real-estate-boom',
    title: 'Real Estate Surge',
    icon: 'home',
    tagline: 'Property valuations & rentals climb sharply (+18%)',
    headline: 'Historic urban demand pushed real estate values and rental yields to record highs.',
    salaryFactor: 1.03,
    propertyFactor: 1.18,
    entertainmentFactor: 1.0,
    spaceFactor: 1.0,
  },
  'space-renaissance': {
    id: 'space-renaissance',
    title: 'Space Race Renaissance',
    icon: 'trophy',
    tagline: 'Space Agency funding, salaries & mission odds surge (+25%)',
    headline: 'A renewed global Space Race unlocked record budgets for orbital, Lunar, and Mars expeditions.',
    salaryFactor: 1.06,
    propertyFactor: 1.0,
    entertainmentFactor: 1.05,
    spaceFactor: 1.25,
  },
  'inflation-surge': {
    id: 'inflation-surge',
    title: 'Inflation Surge',
    icon: 'bank',
    tagline: 'Living costs & prices rise (+12%) · Assets hedge inflation',
    headline: 'Global supply shocks pushed consumer prices higher, making hard assets and equity prized hedges.',
    salaryFactor: 1.06,
    propertyFactor: 1.12,
    entertainmentFactor: 1.04,
    spaceFactor: 1.0,
  },
};
