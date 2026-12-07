import type { EntertainmentActivity } from '../data/entertainment.ts';
import type { City } from '../data/geography.ts';
import type { RecreationGuest } from './entertainmentTypes.ts';

export type SharedContent = EntertainmentActivity | 'cinema' | 'books';
export type SharedPlan = { activity: SharedContent; ref: string; guests: string[]; mode: 'social' | 'family' };
export const invitationStatuses = ['pending', 'accepted', 'declined', 'expired'] as const;
export const invitationPayers = ['split', 'host', 'player', 'parent'] as const;
export type InvitationPayer = typeof invitationPayers[number];
export type RecreationInvitation = { id: string; year: number; city: City; initiator: RecreationGuest; plan: SharedPlan; quote: number;
  title: string; status: typeof invitationStatuses[number]; entry: number; sequence?: number; payer?: InvitationPayer };
export type KnownRecreationPreference = { discovered: number; updated: number; change: number };
export type ProjectPresentation = { project: string; guest: RecreationGuest; year: number; reaction: typeof projectReactions[number] };
export const projectReactions = ['admired', 'encouraging', 'constructive', 'polite', 'limited'] as const;
export const knownPreferenceLimit = 8;
export const projectAudienceLimit = 4;
export type SocialRecreationState = {
  known: Record<string, Record<string, KnownRecreationPreference>>;
  invitation?: RecreationInvitation;
  presentations: ProjectPresentation[];
};
export type SocialRecreationAction =
  | { type: 'share-entertainment'; plan: SharedPlan; quote: number; sequence: number }
  | { type: 'recreation-invitation'; id: string; accept: boolean; quote?: number; sequence?: number }
  | { type: 'share-project'; project: string; person: string };
