import type {
  BasketballAward, BasketballCompetitionKind, BasketballInjuryId, BasketballInternationalKind,
  BasketballMedal, BasketballPlayoffStage, BasketballTeamHonor,
} from '../data/basketballCompetitions.ts';
import type { BasketballPosition } from '../data/basketballWorld.ts';
import type { CountryId } from '../data/geography.ts';

export type BasketballAchievementTitle = BasketballTeamHonor | BasketballAward | BasketballMedal;

export type BasketballAchievement = {
  id: string;
  category: 'team' | 'award' | 'selection' | 'medal';
  title: BasketballAchievementTitle;
  competition: BasketballCompetitionKind;
  organization: string;
  league?: string;
  year: number;
  games: number;
};

export const basketballAchievementId = (
  year: number,
  organization: string,
  competition: BasketballCompetitionKind,
  title: BasketballAchievementTitle,
) => `basketball:${year}:${organization}:${competition}:${title}`;

export type BasketballPlayoffRecord = {
  qualified: boolean;
  stage: BasketballPlayoffStage;
  games: number;
  played: number;
  started: number;
  minutes: number;
  rating?: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
};

export type BasketballInjury = {
  kind: BasketballInjuryId;
  caseId: string;
  year: number;
  origin: 'training' | 'season';
  permanent?: true;
};

export type BasketballInjuryHistoryEntry = BasketballInjury & { missed: number };
export type BasketballInjuryImpact = { kind: BasketballInjuryId; missed: number; caseId: string };

export type BasketballSeasonCompetitions = {
  playoffs: BasketballPlayoffRecord;
  achievements: BasketballAchievement[];
  injury?: BasketballInjuryImpact;
};

export type BasketballInternationalCalendarItem = {
  kind: 'world' | 'continental' | 'games';
  qualified: boolean;
};

export type BasketballInternationalCall = {
  country: CountryId;
  year: number;
  position: BasketballPosition;
  accepted?: true;
  calendar: BasketballInternationalCalendarItem[];
};

export type BasketballInternationalRecord = {
  kind: BasketballInternationalKind;
  games: number;
  played: number;
  started: number;
  minutes: number;
  rating?: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  stage?: BasketballPlayoffStage;
  medal?: BasketballMedal;
};

export type BasketballInternationalSeason = {
  country: CountryId;
  year: number;
  position: BasketballPosition;
  records: BasketballInternationalRecord[];
  achievements: BasketballAchievement[];
  calendar: BasketballInternationalCalendarItem[];
};

export type BasketballNationalCareer = {
  preferred?: CountryId;
  represented?: CountryId;
  retired?: number;
  call?: BasketballInternationalCall;
  lastDecision?: { year: number; accepted: boolean };
  seasons: BasketballInternationalSeason[];
  status?: 'not-selected' | 'called-up' | 'rotation' | 'regular';
};

export const basketballTeamRoles = ['head-coach', 'teammate-1', 'teammate-2', 'teammate-3'] as const;
export type BasketballTeamRole = typeof basketballTeamRoles[number];

export type BasketballTeamState = {
  team: string;
  members: Partial<Record<BasketballTeamRole, string>>;
  feedbackYear?: number;
  playingTimeYear?: number;
};

export type BasketballEnrichmentAction =
  | { type: 'basketball-national-choice'; country: CountryId }
  | { type: 'basketball-call-up'; country: CountryId; year: number; accept: boolean }
  | { type: 'basketball-international-retire' }
  | { type: 'basketball-team-meet' }
  | { type: 'basketball-coach-feedback'; approach: 'listen' | 'push-back' }
  | { type: 'basketball-coach-playing-time' };
