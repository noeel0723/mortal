import type { CountryId } from './geography.ts';
import type { RoyalDecree, RoyalRank } from '../engine/royaltyTypes.ts';
import type { Gender } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

export type RoyalHouseSpec = {
  houseName: string;
  titles: Record<RoyalRank, { man: string; woman: string; neutral: string }>;
};

export const royalHouseByCountry: Record<CountryId, RoyalHouseSpec> = {
  gb: {
    houseName: 'House of Windsor-Albion',
    titles: {
      baron: { man: 'Baron', woman: 'Baroness', neutral: 'Baron' },
      count: { man: 'Earl', woman: 'Countess', neutral: 'Earl' },
      duke: { man: 'Duke', woman: 'Duchess', neutral: 'Duke' },
      prince: { man: 'Prince', woman: 'Princess', neutral: 'Royal Heir' },
      monarch: { man: 'King', woman: 'Queen', neutral: 'Monarch' },
    },
  },
  id: {
    houseName: 'Keraton Nusantara',
    titles: {
      baron: { man: 'Raden', woman: 'Raden Ajeng', neutral: 'Raden' },
      count: { man: 'Adipati', woman: 'Kanjeng Putri', neutral: 'Adipati' },
      duke: { man: 'Pangeran', woman: 'Putri', neutral: 'Pangeran' },
      prince: { man: 'Putra Mahkota', woman: 'Putri Mahkota', neutral: 'Pewaris Takhta' },
      monarch: { man: 'Sultan', woman: 'Ratu', neutral: 'Sovereign' },
    },
  },
  jp: {
    houseName: 'Imperial House of Yamato',
    titles: {
      baron: { man: 'Baron', woman: 'Baroness', neutral: 'Baron' },
      count: { man: 'Viscount', woman: 'Viscountess', neutral: 'Viscount' },
      duke: { man: 'Marquess', woman: 'Marchioness', neutral: 'Marquess' },
      prince: { man: 'Crown Prince', woman: 'Imperial Princess', neutral: 'Imperial Heir' },
      monarch: { man: 'Emperor', woman: 'Empress', neutral: 'Sovereign' },
    },
  },
  fr: {
    houseName: 'Maison de Valois-Lumière',
    titles: {
      baron: { man: 'Baron', woman: 'Baronne', neutral: 'Baron' },
      count: { man: 'Comte', woman: 'Comtesse', neutral: 'Comte' },
      duke: { man: 'Duc', woman: 'Duchesse', neutral: 'Duc' },
      prince: { man: 'Prince', woman: 'Princesse', neutral: 'Prince' },
      monarch: { man: 'Roi', woman: 'Reine', neutral: 'Souverain' },
    },
  },
  de: {
    houseName: 'Haus von Hohenberg',
    titles: {
      baron: { man: 'Freiherr', woman: 'Freifrau', neutral: 'Baron' },
      count: { man: 'Graf', woman: 'Gräfin', neutral: 'Graf' },
      duke: { man: 'Herzog', woman: 'Herzogin', neutral: 'Herzog' },
      prince: { man: 'Kronprinz', woman: 'Kronprinzessin', neutral: 'Royal Heir' },
      monarch: { man: 'Kaiser', woman: 'Kaiserin', neutral: 'Monarch' },
    },
  },
  it: {
    houseName: 'Casa di Savoia-Aurea',
    titles: {
      baron: { man: 'Barone', woman: 'Baronessa', neutral: 'Barone' },
      count: { man: 'Conte', woman: 'Contessa', neutral: 'Conte' },
      duke: { man: 'Duca', woman: 'Duchessa', neutral: 'Duca' },
      prince: { man: 'Principe', woman: 'Principessa', neutral: 'Principe' },
      monarch: { man: 'Re', woman: 'Regina', neutral: 'Sovrano' },
    },
  },
  kr: {
    houseName: 'House of Joseon-Han',
    titles: {
      baron: { man: 'Lord', woman: 'Lady', neutral: 'Lord' },
      count: { man: 'Count', woman: 'Countess', neutral: 'Count' },
      duke: { man: 'Grand Duke', woman: 'Grand Duchess', neutral: 'Grand Duke' },
      prince: { man: 'Crown Prince', woman: 'Crown Princess', neutral: 'Royal Heir' },
      monarch: { man: 'King', woman: 'Queen', neutral: 'Monarch' },
    },
  },
  cn: {
    houseName: 'House of Jin-Long',
    titles: {
      baron: { man: 'Noble Lord', woman: 'Noble Lady', neutral: 'Noble' },
      count: { man: 'Marquis', woman: 'Marchioness', neutral: 'Marquis' },
      duke: { man: 'Duke', woman: 'Duchess', neutral: 'Duke' },
      prince: { man: 'Imperial Prince', woman: 'Imperial Princess', neutral: 'Imperial Heir' },
      monarch: { man: 'Emperor', woman: 'Empress', neutral: 'Sovereign' },
    },
  },
  us: {
    houseName: 'House of Sterling-Astor',
    titles: {
      baron: { man: 'Baron', woman: 'Baroness', neutral: 'Baron' },
      count: { man: 'Count', woman: 'Countess', neutral: 'Count' },
      duke: { man: 'Duke', woman: 'Duchess', neutral: 'Duke' },
      prince: { man: 'Prince', woman: 'Princess', neutral: 'Royal Heir' },
      monarch: { man: 'King', woman: 'Queen', neutral: 'Monarch' },
    },
  },
  au: {
    houseName: 'House of Southern Cross',
    titles: {
      baron: { man: 'Baron', woman: 'Baroness', neutral: 'Baron' },
      count: { man: 'Earl', woman: 'Countess', neutral: 'Earl' },
      duke: { man: 'Duke', woman: 'Duchess', neutral: 'Duke' },
      prince: { man: 'Prince', woman: 'Princess', neutral: 'Royal Heir' },
      monarch: { man: 'King', woman: 'Queen', neutral: 'Monarch' },
    },
  },
  veyra: {
    houseName: 'House of Veyra',
    titles: {
      baron: { man: 'Baron', woman: 'Baroness', neutral: 'Baron' },
      count: { man: 'Count', woman: 'Countess', neutral: 'Count' },
      duke: { man: 'Duke', woman: 'Duchess', neutral: 'Duke' },
      prince: { man: 'Prince', woman: 'Princess', neutral: 'Royal Heir' },
      monarch: { man: 'King', woman: 'Queen', neutral: 'Monarch' },
    },
  },
};

export const royalRankSpecs: Record<RoyalRank, { baseStipend: number; prestige: number; label: string }> = {
  baron: { baseStipend: 12_000_000, prestige: 4, label: 'Minor Nobility' },
  count: { baseStipend: 28_000_000, prestige: 6, label: 'Noble Court' },
  duke: { baseStipend: 75_000_000, prestige: 8, label: 'High Nobility' },
  prince: { baseStipend: 180_000_000, prestige: 10, label: 'Royal Heir' },
  monarch: { baseStipend: 450_000_000, prestige: 12, label: 'Sovereign' },
};

export const birthRoyalOptions: readonly { id: RoyalRank | null; label: string; detail: string }[] = [
  { id: null, label: 'Commoner', detail: 'Standard birthright without royal title.' },
  { id: 'baron', label: 'Minor Nobility (Baron / Raden)', detail: 'Born into aristocracy with an annual noble stipend.' },
  { id: 'duke', label: 'High Nobility (Duke / Pangeran)', detail: 'Prestigious court rank and substantial royal estate allowance.' },
  { id: 'prince', label: 'Royal Heir (Prince / Princess)', detail: 'Direct line to the throne with eventual succession.' },
];

export const royalDecreeSpecs: Record<RoyalDecree, {
  title: string;
  icon: Emoji;
  shortDesc: string;
  respectDelta: number;
  stipendBonus: number; // cents one-time or boost
}> = {
  'national-holiday': {
    title: 'Declare National Holiday',
    icon: 'party',
    shortDesc: 'Grant citizens a celebratory day off nationwide.',
    respectDelta: 10,
    stipendBonus: 0,
  },
  'fund-arts': {
    title: 'Fund Arts & Heritage',
    icon: 'art',
    shortDesc: 'Sponsor museums, music halls, and national preservation.',
    respectDelta: 7,
    stipendBonus: 0,
  },
  'raise-stipend': {
    title: 'Expand Royal Treasury',
    icon: 'bank',
    shortDesc: 'Approve a special royal household budget grant.',
    respectDelta: -12,
    stipendBonus: 35_000_000,
  },
  'ban-paparazzi': {
    title: 'Restrict Palace Paparazzi',
    icon: 'shield',
    shortDesc: 'Enforce strict royal privacy zones across the realm.',
    respectDelta: -6,
    stipendBonus: 0,
  },
};

export function royalTitleFor(country: CountryId, rank: RoyalRank, gender: Gender): string {
  const house = royalHouseByCountry[country] ?? royalHouseByCountry.veyra;
  const entry = house.titles[rank];
  if (gender === 'woman') return entry.woman;
  if (gender === 'man') return entry.man;
  return entry.neutral;
}
