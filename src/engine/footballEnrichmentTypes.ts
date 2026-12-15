import type { FootballAward, FootballCompetition, FootballInjuryId, FootballStage } from '../data/footballCompetitions.ts';
import type { FootballPosition } from '../data/footballWorld.ts';
import type { CountryId } from '../data/geography.ts';

export type CompetitionRecord = {
  kind: FootballCompetition; fixtures: number; appearances: number; starts: number; minutes: number; rating?: number;
  goals?: number; assists?: number; saves?: number; conceded?: number; cleanSheets: number; stage?: FootballStage;
};
export type FootballAchievement = {
  id: string; category: 'trophy' | 'award'; title: 'champion' | FootballAward;
  competition: FootballCompetition | 'league'; organization: string; year: number; appearances: number;
};
export const footballAchievementId = (year: number, organization: string, competition: FootballAchievement['competition'],
  title: FootballAchievement['title']) => `football:${year}:${organization}:${competition}:${title}`;
export type FootballInjury = {
  kind: FootballInjuryId; caseId: string; year: number; origin: 'training' | 'season'; permanent?: true;
};
export type FootballInjuryImpact = { kind: FootballInjuryId; missed: number; caseId: string };
export type ClubCompetitions = {
  qualification: { basis: 'recorded' | 'seeded' | 'ineligible'; tier?: 'primary' | 'secondary' };
  entries: CompetitionRecord[]; achievements: FootballAchievement[]; injury?: FootballInjuryImpact;
};
export type InternationalCall = {
  country: CountryId; year: number; position: FootballPosition; accepted?: true;
  calendar: { kind: 'world' | 'continental'; qualified: boolean }[];
};
export type InternationalSeason = {
  country: CountryId; year: number; position: FootballPosition; records: CompetitionRecord[];
  achievements: FootballAchievement[]; calendar: InternationalCall['calendar'];
};
export type NationalCareer = {
  preferred?: CountryId; represented?: CountryId; retired?: number; call?: InternationalCall;
  lastDecision?: { year: number; accepted: boolean }; seasons: InternationalSeason[];
  status?: 'not-selected' | 'called-up' | 'rotation' | 'regular';
};
export const clubTeamRoles = ['head-coach', 'assistant', 'captain', 'teammate', 'competitor'] as const;
export type ClubTeamRole = typeof clubTeamRoles[number];
export type FootballClubTeam = {
  club: string; members: Partial<Record<ClubTeamRole, string>>; discussionYear?: number;
};
export type FootballEnrichmentAction =
  | { type: 'football-national-choice'; country: CountryId }
  | { type: 'football-call-up'; country: CountryId; year: number; accept: boolean }
  | { type: 'football-international-retire' }
  | { type: 'football-team-meet' }
  | { type: 'football-coach-review'; approach: 'listen' | 'push-back' };
