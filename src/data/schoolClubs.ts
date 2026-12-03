import type { SchoolStage, Stat } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

type SchoolClub = { name: string; description: string; icon: Emoji; from: SchoolStage; benefit: Stat; tryout?: number };
export const schoolClubs = {
  art: { name: 'Art Club', description: 'Draw, paint and share work with other students.', icon: 'art', from: 'primary', benefit: 'happiness' },
  music: { name: 'Music Club', description: 'Practice and perform with a group.', icon: 'music', from: 'primary', benefit: 'discipline' },
  drama: { name: 'Drama Club', description: 'Rehearse scenes and help put on a show.', icon: 'acting', from: 'secondary', benefit: 'charisma' },
  debate: { name: 'Debate Club', description: 'Build a case and listen to the other side.', icon: 'talk', from: 'secondary', benefit: 'smarts' },
  science: { name: 'Science Club', description: 'Work through experiments together.', icon: 'study', from: 'primary', benefit: 'smarts' },
  council: { name: 'Student Council', description: 'Represent students and help plan school events.', icon: 'classroom', from: 'high', benefit: 'discipline' },
  basketball: { name: 'Basketball', description: 'Practice with the school team. A tryout is required.', icon: 'basketball', from: 'secondary', benefit: 'health', tryout: 52 },
  football: { name: 'Football', description: 'Train for school matches. A tryout is required.', icon: 'football', from: 'secondary', benefit: 'health', tryout: 55 },
  swimming: { name: 'Swimming', description: 'Work on technique in the school swim group.', icon: 'swimming', from: 'primary', benefit: 'health' },
} as const satisfies Record<string, SchoolClub>;

export type SchoolClubId = keyof typeof schoolClubs;
export const schoolClubIds = Object.keys(schoolClubs) as SchoolClubId[];
export const isSchoolClubId = (id: unknown): id is SchoolClubId => typeof id === 'string' && Object.hasOwn(schoolClubs, id);
const level = { primary: 0, secondary: 1, high: 2 };
export const clubOffered = (stage: SchoolStage, id: SchoolClubId) => level[stage] >= level[schoolClubs[id].from];
export const schoolClub = (id: SchoolClubId): SchoolClub => schoolClubs[id];
