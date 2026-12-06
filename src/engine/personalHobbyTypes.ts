import type { EntertainmentCategory } from '../data/entertainment.ts';
import type { SkillId } from '../data/skills.ts';

export const interestYearLimit = 4;
export const affinityYearLimit = 8;
export const favoriteLimit = 6;
export const hobbySessionLimit = 4;
export const hobbyYearMilestones = [3, 5, 10] as const;

export const projectCatalog = {
  'short-story': { name: 'Short Story', title: 'The Last Stop', skills: ['writing'], age: 6, base: 32, ceiling: 52 },
  novel: { name: 'Novel', title: 'The Quiet Hours', skills: ['writing'], age: 12, base: 12, ceiling: 22 },
  painting: { name: 'Painting', title: 'A Place to Return', skills: ['painting'], age: 6, base: 31, ceiling: 45 },
  sketchbook: { name: 'Sketchbook', title: 'Everyday Lines', skills: ['drawing'], age: 4, base: 27, ceiling: 42 },
  'photo-collection': { name: 'Photo Collection', title: 'Light Where I Live', skills: ['photography'], age: 8, base: 22, ceiling: 37 },
  song: { name: 'Original Song', title: 'First Light', skills: ['guitar', 'piano', 'violin', 'drums', 'singing'], age: 7, base: 21, ceiling: 34 },
  'small-game': { name: 'Small Game', title: 'Little Wayfinder', skills: ['programming'], age: 10, base: 13, ceiling: 24 },
  'recipe-collection': { name: 'Recipe Collection', title: 'From My Kitchen', skills: ['cooking'], age: 8, base: 24, ceiling: 39 },
} as const satisfies Record<string, { name: string; title: string; skills: readonly SkillId[]; age: number; base: number; ceiling: number }>;

export type ProjectKind = keyof typeof projectCatalog;
export const projectStatuses = ['in-progress', 'paused', 'completed', 'abandoned'] as const;
export type ProjectStatus = typeof projectStatuses[number];
export const projectLimit = 32;
export const unfinishedProjectLimit = 2;
export const projectStartsPerYear = 3;
export const projectSessionsPerYear = 6;
export const projectSessionsPerProject = 4;
export const readingMilestoneCount = 5;
export const varietyMilestoneCount = 5;

export type InterestRecord = { affinity: number; discovered?: number; pinned?: true; lastYear: number; exposures: number;
  annual: { year: number; count: number; change: number } };
export type HobbyRecord = { firstStarted?: number; activeSince?: number; lastPractice?: number; lifetime: number;
  years: number; streak: number; best: number; sessionsThisYear: number };
export type CreativeProject = { id: string; kind: ProjectKind; skill: SkillId; title: string; started: number; status: ProjectStatus;
  progress: number; sessions: number; craft: number; lastWork?: number; sessionsThisYear: number; ended?: number; quality?: number };
export type ArchivedProject = Pick<CreativeProject, 'id' | 'kind' | 'skill' | 'title' | 'started' | 'quality'> &
  { status: 'completed' | 'abandoned'; ended: number };
export type PersonalProject = CreativeProject | ArchivedProject;
export type PersonalMilestone = { year: number; ref: string };
export type PersonalHobbies = {
  interests: Record<string, InterestRecord>;
  hobbies: Partial<Record<SkillId, HobbyRecord>>;
  projects: CreativeProject[];
  archive?: ArchivedProject[];
  milestones: Record<string, PersonalMilestone>;
  categories: Partial<Record<EntertainmentCategory, number>>;
  books: Record<string, number>;
};

export type PersonalHobbyAction =
  | { type: 'pin-interest'; id: string; pinned: boolean }
  | { type: 'hobby-time'; skill: SkillId; mode: 'try' | 'spend'; expected: number }
  | { type: 'start-project'; kind: ProjectKind; skill: SkillId; title: string; expected: number }
  | { type: 'manage-project'; id: string; choice: 'work' | 'pause' | 'resume' | 'abandon'; expected: ProjectStatus; sessions: number };
