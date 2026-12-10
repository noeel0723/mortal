import type { AcademicLevel } from '../engine/academicTypes.ts';
import { programById } from './academics.ts';
import type { SchoolStage, Stat } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';
import type { SkillId } from './skills.ts';

type SchoolClub = {
  name: string; description: string; icon: Emoji; from: SchoolStage; benefit: Stat;
  tryout?: number;
  category: 'Academic Clubs' | 'Sports' | 'Arts & Creative';
  skill: SkillId; aptitude: Stat;
};

const sport = (name: string, icon: Emoji, skill: SkillId, tryout: number): SchoolClub => ({
  name,
  description: `Practice skills and compete in ${name.toLowerCase()}.`,
  icon, skill, category: 'Sports', from: 'primary', aptitude: 'athleticism', benefit: 'athleticism', tryout,
});

export const schoolClubs = {
  science: { name: 'Science Club', description: 'Run experiments and explore scientific topics together.', icon: 'microscope', from: 'primary', benefit: 'smarts', category: 'Academic Clubs', skill: 'mathematics', aptitude: 'smarts' },
  mathematics: { name: 'Mathematics Club', description: 'Solve problems and prepare for math competitions.', icon: 'math', from: 'primary', benefit: 'smarts', category: 'Academic Clubs', skill: 'mathematics', aptitude: 'smarts' },
  debate: { name: 'Debate Club', description: 'Build a case and practice persuasive speaking.', icon: 'talk', from: 'secondary', benefit: 'smarts', category: 'Academic Clubs', skill: 'public-speaking', aptitude: 'charisma' },
  computer: { name: 'Computer Club', description: 'Collaborate on coding and technology projects.', icon: 'computer', from: 'secondary', benefit: 'discipline', category: 'Academic Clubs', skill: 'programming', aptitude: 'smarts' },
  council: { name: 'Student Council', description: 'Represent students and help organize campus events.', icon: 'classroom', from: 'high', benefit: 'charisma', category: 'Academic Clubs', skill: 'leadership', aptitude: 'charisma', tryout: 45 },
  football: sport('Football', 'football', 'football', 45),
  basketball: sport('Basketball', 'basketball', 'basketball', 44),
  volleyball: sport('Volleyball', 'volleyball', 'volleyball', 42),
  swimming: sport('Swimming', 'swimming', 'swimming', 41),
  track: sport('Track & Field', 'running', 'running', 42),
  art: { name: 'Art Club', description: 'Draw, paint, and share creative work.', icon: 'art', from: 'primary', benefit: 'creativity', category: 'Arts & Creative', skill: 'painting', aptitude: 'creativity' },
  music: { name: 'Music Club', description: 'Practice instruments and perform with classmates.', icon: 'music', from: 'primary', benefit: 'creativity', category: 'Arts & Creative', skill: 'singing', aptitude: 'creativity' },
  drama: { name: 'Drama Club', description: 'Rehearse scenes and perform in stage productions.', icon: 'acting', from: 'secondary', benefit: 'creativity', category: 'Arts & Creative', skill: 'acting', aptitude: 'creativity', tryout: 40 },
  dance: { name: 'Dance Club', description: 'Learn choreography and perform together.', icon: 'dance', from: 'primary', benefit: 'creativity', category: 'Arts & Creative', skill: 'dance', aptitude: 'creativity' },
  band: { name: 'School Band', description: 'Rehearse and perform ensemble concerts.', icon: 'drums', from: 'secondary', benefit: 'creativity', category: 'Arts & Creative', skill: 'drums', aptitude: 'creativity', tryout: 41 },
} as const satisfies Record<string, SchoolClub>;

export type SchoolClubId = keyof typeof schoolClubs;
export type ClubEntryMode = 'tryout' | 'application' | 'audition' | 'join';
export const schoolClubIds = Object.keys(schoolClubs) as SchoolClubId[];
export const isSchoolClubId = (id: unknown): id is SchoolClubId => typeof id === 'string' && Object.hasOwn(schoolClubs, id);

const stageRank: Record<AcademicLevel, number> = {
  primary: 0, secondary: 1, high: 2, equivalency: -1, vocational: 2, undergraduate: 2, postgraduate: 2,
};

const vocationalClubs: ReadonlySet<SchoolClubId> = new Set([
  'science', 'mathematics', 'computer', 'council', 'football', 'basketball', 'volleyball', 'swimming', 'track', 'art', 'music',
]);
const postgraduateClubs: ReadonlySet<SchoolClubId> = new Set([
  'science', 'mathematics', 'debate', 'computer', 'council', 'football', 'basketball', 'volleyball', 'swimming', 'track', 'art', 'music',
]);
const professionalClubs: ReadonlySet<SchoolClubId> = new Set([
  'science', 'debate', 'computer', 'council', 'football', 'basketball', 'swimming', 'track',
]);

export function clubOffered(stage: AcademicLevel, id: SchoolClubId, programId?: string) {
  if (stage === 'equivalency') return false;
  if (stage === 'primary' || stage === 'secondary' || stage === 'high') {
    return stageRank[stage] >= stageRank[schoolClubs[id].from];
  }
  if (stage === 'undergraduate') return true;
  if (stage === 'vocational') return vocationalClubs.has(id);
  const program = programId ? programById.get(programId) : undefined;
  if (program?.track === 'professional') return professionalClubs.has(id);
  return postgraduateClubs.has(id);
}

/** Backward-compatible check used by save validation so older saves remain loadable. */
export const clubValidForStage = (stage: AcademicLevel, id: SchoolClubId) =>
  stageRank[stage] >= stageRank[schoolClubs[id].from];

export const schoolClub = (id: SchoolClubId): SchoolClub => schoolClubs[id];

export function clubDisplayName(id: SchoolClubId, stage?: AcademicLevel) {
  if (id === 'band' && stage && !['primary', 'secondary', 'high'].includes(stage)) return 'Campus Band';
  return schoolClubs[id].name;
}

export function clubEntryMode(id: SchoolClubId, stage?: AcademicLevel): ClubEntryMode {
  const club = schoolClubs[id];
  if (stage === 'primary') return 'join';
  if (club.tryout === undefined) return 'join';
  if (id === 'council') return 'application';
  if (id === 'band' || id === 'drama') return 'audition';
  return 'tryout';
}

export function clubInstitutionNoun(stage: AcademicLevel, programId?: string) {
  if (stage === 'primary' || stage === 'secondary' || stage === 'high') return 'school';
  if (stage === 'vocational') return 'college';
  const track = programId ? programById.get(programId)?.track : undefined;
  if (stage === 'postgraduate' && track === 'professional') return 'professional school';
  return 'university';
}

export function clubDescription(id: SchoolClubId, stageOrUniversity: AcademicLevel | boolean = false, programId?: string) {
  const club = schoolClubs[id];
  const stage: AcademicLevel | undefined = typeof stageOrUniversity === 'boolean'
    ? (stageOrUniversity ? 'undergraduate' : 'high')
    : stageOrUniversity;
  const noun = stage ? clubInstitutionNoun(stage, programId) : 'school';
  if (stage === 'primary' && club.category === 'Sports') {
    return `Learn the fundamentals and play ${club.name.toLowerCase()} with classmates.`;
  }
  if (club.category === 'Sports') {
    return `Try out for the ${noun} ${club.name.toLowerCase()} team.`;
  }
  if (id === 'council') return `Represent students and help plan ${noun} events.`;
  if (id === 'band') return `Audition to perform at ${noun} concerts.`;
  if (id === 'drama') return `Audition to rehearse and perform in ${noun} productions.`;
  return club.description;
}

const leadershipTitles: Record<SchoolClubId, string> = {
  football: 'Team Captain',
  basketball: 'Team Captain',
  volleyball: 'Team Captain',
  swimming: 'Swim Captain',
  track: 'Team Captain',
  science: 'Club President',
  mathematics: 'Club President',
  debate: 'Club President',
  computer: 'Club President',
  council: 'Student Council President',
  art: 'Club President',
  music: 'Club President',
  drama: 'Club President',
  dance: 'Dance Captain',
  band: 'Band Leader',
};

export const clubLeadershipTitle = (id: SchoolClubId) => leadershipTitles[id];
