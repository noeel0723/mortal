import type { AcademicLevel } from '../engine/academicTypes.ts';
import type { SchoolStage, Stat } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';
import type { SkillId } from './skills.ts';

type SchoolClub = { name: string; description: string; icon: Emoji; from: SchoolStage; benefit: Stat; tryout?: number;
  category: 'Academic Clubs' | 'Sports' | 'Arts & Creative'; skill: SkillId; aptitude: Stat };

const sport = (name: string, icon: Emoji, skill: SkillId, tryout?: number): SchoolClub => ({
  name, description: tryout ? `Try out for the ${name.toLowerCase()} team.` : 'Practice technique in the school swim group.',
  icon, skill, category: 'Sports', from: tryout ? 'secondary' : 'primary', aptitude: 'athleticism', benefit: 'health', tryout,
});

export const schoolClubs = {
  science: { name: 'Science Club', description: 'Run experiments together.', icon: 'microscope', from: 'primary', benefit: 'smarts', category: 'Academic Clubs', skill: 'mathematics', aptitude: 'smarts' },
  mathematics: { name: 'Mathematics Club', description: 'Solve problems and join math contests.', icon: 'math', from: 'primary', benefit: 'smarts', category: 'Academic Clubs', skill: 'mathematics', aptitude: 'smarts' },
  debate: { name: 'Debate Club', description: 'Build a case and hear the other side.', icon: 'talk', from: 'secondary', benefit: 'smarts', category: 'Academic Clubs', skill: 'public-speaking', aptitude: 'charisma' },
  computer: { name: 'Computer Club', description: 'Work on software projects.', icon: 'computer', from: 'secondary', benefit: 'discipline', category: 'Academic Clubs', skill: 'programming', aptitude: 'smarts' },
  council: { name: 'Student Council', description: 'Represent students and plan school events.', icon: 'classroom', from: 'high', benefit: 'discipline', category: 'Academic Clubs', skill: 'leadership', aptitude: 'charisma', tryout: 49 },
  football: sport('Football', 'football', 'football', 55),
  basketball: sport('Basketball', 'basketball', 'basketball', 52),
  volleyball: sport('Volleyball', 'volleyball', 'volleyball', 50),
  swimming: sport('Swimming', 'swimming', 'swimming'),
  track: sport('Track & Field', 'running', 'running', 50),
  art: { name: 'Art Club', description: 'Draw, paint and share your work.', icon: 'art', from: 'primary', benefit: 'happiness', category: 'Arts & Creative', skill: 'painting', aptitude: 'creativity' },
  music: { name: 'Music Club', description: 'Practice and perform with a group.', icon: 'music', from: 'primary', benefit: 'discipline', category: 'Arts & Creative', skill: 'singing', aptitude: 'creativity' },
  drama: { name: 'Drama Club', description: 'Rehearse scenes and put on a show.', icon: 'acting', from: 'secondary', benefit: 'charisma', category: 'Arts & Creative', skill: 'acting', aptitude: 'creativity' },
  dance: { name: 'Dance Club', description: 'Learn choreography and perform together.', icon: 'dance', from: 'secondary', benefit: 'happiness', category: 'Arts & Creative', skill: 'dance', aptitude: 'creativity' },
  band: { name: 'School Band', description: 'Audition to perform at school concerts.', icon: 'drums', from: 'secondary', benefit: 'discipline', category: 'Arts & Creative', skill: 'drums', aptitude: 'creativity', tryout: 46 },
} as const satisfies Record<string, SchoolClub>;

export type SchoolClubId = keyof typeof schoolClubs;
export type ClubEntryMode = 'tryout' | 'application' | 'audition' | 'join';
export const schoolClubIds = Object.keys(schoolClubs) as SchoolClubId[];
export const isSchoolClubId = (id: unknown): id is SchoolClubId => typeof id === 'string' && Object.hasOwn(schoolClubs, id);
const level: Record<AcademicLevel, number> = { primary: 0, secondary: 1, high: 2, equivalency: -1, vocational: 2, undergraduate: 2, postgraduate: 2 };
export const clubOffered = (stage: AcademicLevel, id: SchoolClubId) => level[stage] >= level[schoolClubs[id].from];
export const schoolClub = (id: SchoolClubId): SchoolClub => schoolClubs[id];
export function clubEntryMode(id: SchoolClubId): ClubEntryMode {
  if (schoolClubs[id].tryout === undefined) return 'join';
  if (id === 'council') return 'application';
  if (id === 'band') return 'audition';
  return 'tryout';
}
export function clubDescription(id: SchoolClubId, university = false) {
  const club = schoolClubs[id];
  if (!university) return club.description;
  if (id === 'council') return 'Represent students and plan university events.';
  if (id === 'band') return 'Audition to perform at university concerts.';
  if (id === 'swimming') return 'Practice technique in the university swim group.';
  return club.description;
}
export const clubLeadershipTitle = (id: SchoolClubId) => schoolClubs[id].category === 'Sports' ? 'Captain' :
  id === 'band' ? 'Band Leader' : id === 'dance' ? 'Dance Captain' : 'Club President';
