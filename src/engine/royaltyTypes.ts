import type { CountryId } from '../data/geography.ts';

export const royalRanks = ['baron', 'count', 'duke', 'prince', 'monarch'] as const;
export type RoyalRank = typeof royalRanks[number];

export const royalDecrees = ['national-holiday', 'fund-arts', 'raise-stipend', 'ban-paparazzi'] as const;
export type RoyalDecree = typeof royalDecrees[number];

export const royalDilemmaKinds = [
  'royal-scandal',
  'palace-intrigue',
  'public-protest',
  'throne-succession',
] as const;
export type RoyalDilemmaKind = typeof royalDilemmaKinds[number];

export type RoyalDilemmaChoice = 'primary' | 'secondary' | 'tertiary';

export type RoyalEndReason = 'abdicated' | 'deposed' | 'emigrated' | 'incarcerated' | 'died';

export type RoyaltyState = {
  houseName: string;
  country: CountryId;
  rank: RoyalRank;
  origin: 'birth' | 'marriage';
  respect: number; // 0-100 public respect
  stipendAnnual: number; // cents/year
  startedYear: number;
  yearsReigned: number;
  decreesIssued: number;
  publicServices: number;
  active: boolean;
  endedYear?: number;
  endReason?: RoyalEndReason;
  lastServiceYear?: number;
  lastDecreeYear?: number;
  lastBanquetYear?: number;
  lastGalaYear?: number;
};

export type RoyaltyAction =
  | { type: 'royalty-gala' }
  | { type: 'royalty-service' }
  | { type: 'royalty-decree'; decree: RoyalDecree }
  | { type: 'royalty-banquet' }
  | { type: 'royalty-ascend' }
  | { type: 'royalty-abdicate' }
  | { type: 'royalty-dilemma'; dilemma: RoyalDilemmaKind; choice: RoyalDilemmaChoice };
