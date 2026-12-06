import type { City } from '../data/geography.ts';
import type { EntertainmentActivity, EntertainmentCategory } from '../data/entertainment.ts';

export type EntertainmentAction = { type: 'entertainment'; activity: EntertainmentActivity; ref: string; expectedPrice: number; sequence: number };
export const entertainmentOutcomes = ['favorite', 'enjoyed', 'quiet', 'disappointed'] as const;
export type EntertainmentOutcome = typeof entertainmentOutcomes[number];
export const entertainmentHistoryLimit = 24;
export const entertainmentAttendance = 'entertainment:attended:';
export type RecreationGuest = { id: string; name: string; age: number };
export type RecreationParty = { mode: 'social' | 'family' | 'partner'; guests: RecreationGuest[]; cost: number; unitPrice?: number };
export const unspecifiedScreening = 'legacy-screening';
export type EntertainmentReceipt = { kind: 'entertainment'; activity: EntertainmentCategory; ref: string; city: City; sequence: number; party?: RecreationParty };
export type EntertainmentExperience = Omit<EntertainmentReceipt, 'kind'> & {
  year: number;
  outcome: EntertainmentOutcome;
  receipt?: number;
};
