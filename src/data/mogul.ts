import type { MogulProjectTier, MogulStudioKind } from '../engine/mogulTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export type MogulStudioSpec = {
  id: MogulStudioKind;
  title: string;
  icon: Emoji;
  tagline: string;
  startupCost: number; // cents
  talentRole: string;
  projectNoun: string;
  defaultTitles: readonly string[];
};

export const mogulStudioSpecs: Record<MogulStudioKind, MogulStudioSpec> = {
  'film-studio': {
    id: 'film-studio',
    title: 'Film & TV Studio',
    icon: 'cinema',
    tagline: 'Produce movies & franchises for global box office',
    startupCost: 50_000_000, // $500k
    talentRole: 'Lead Actor',
    projectNoun: 'Film',
    defaultTitles: ['Neon Horizon', 'The Last Sovereign', 'Midnight Protocol', 'Velvet Empire', 'Starlight Drift'],
  },
  'record-label': {
    id: 'record-label',
    title: 'Record Label',
    icon: 'music',
    tagline: 'Sign chart-topping artists & release global albums',
    startupCost: 25_000_000, // $250k
    talentRole: 'Recording Artist',
    projectNoun: 'Album',
    defaultTitles: ['Afterglow Deluxe', 'Gold Rush', 'Midnight Pulse', 'Crown & Echo', 'Electric Velvet'],
  },
  'talent-agency': {
    id: 'talent-agency',
    title: 'Talent & Star Agency',
    icon: 'star',
    tagline: 'Represent elite stars & collect annual commissions',
    startupCost: 18_000_000, // $180k
    talentRole: 'Signed Star',
    projectNoun: 'Showcase Deal',
    defaultTitles: ['Global Brand Tour', 'A-List Streaming Deal', 'World Arena Showcase', 'Signature Media Package'],
  },
};

export type MogulProjectSpec = {
  id: MogulProjectTier;
  label: string;
  budget: number; // cents
  minReputation: number;
  baseReturnMultiple: number;
  maxReturnMultiple: number;
};

export const mogulProjectSpecs: Record<MogulProjectTier, MogulProjectSpec> = {
  indie: {
    id: 'indie',
    label: 'Indie Release',
    budget: 15_000_000, // $150k
    minReputation: 0,
    baseReturnMultiple: 1.5,
    maxReturnMultiple: 3.4,
  },
  mainstream: {
    id: 'mainstream',
    label: 'Mainstream Hit',
    budget: 85_000_000, // $850k
    minReputation: 35,
    baseReturnMultiple: 1.8,
    maxReturnMultiple: 4.5,
  },
  blockbuster: {
    id: 'blockbuster',
    label: 'Global Blockbuster',
    budget: 350_000_000, // $3.5M
    minReputation: 60,
    baseReturnMultiple: 2.1,
    maxReturnMultiple: 6.2,
  },
};

export const talentFirstNames = [
  'Aria', 'Mateo', 'Sora', 'Elena', 'Marcus', 'Zara', 'Liam', 'Chloe', 'Dante', 'Maya', 'Kenji', 'Nadia', 'Lucas', 'Camila',
] as const;

export const talentLastNames = [
  'Vance', 'Moreau', 'Sato', 'Reyes', 'Sterling', 'Kowalski', 'Chen', 'Laurent', 'Silva', 'Hargrove', 'Kim', 'Santoso',
] as const;
