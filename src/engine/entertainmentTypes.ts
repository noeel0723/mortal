import type { City } from '../data/geography.ts';
import type { EntertainmentActivity, EntertainmentCategory } from '../data/entertainment.ts';

export type EntertainmentAction = { type: 'entertainment'; activity: EntertainmentActivity; ref: string; expectedPrice: number; sequence: number };
export const entertainmentOutcomes = ['favorite', 'enjoyed', 'quiet', 'disappointed'] as const;
export type EntertainmentOutcome = typeof entertainmentOutcomes[number];
export const entertainmentHistoryLimit = 24;
export const entertainmentAttendance = 'entertainment:attended:';
export type EntertainmentReceipt = { kind: 'entertainment'; activity: EntertainmentCategory; ref: string; city: City; sequence: number };
export type EntertainmentExperience = Omit<EntertainmentReceipt, 'kind'> & {
  year: number;
  outcome: EntertainmentOutcome;
  receipt?: number;
};
