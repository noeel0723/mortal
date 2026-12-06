import { homeEntertainment } from './entertainment.ts';
import { books } from './localSocial.ts';
import { skillIds, skills } from './skills.ts';
import type { SkillId } from './skills.ts';

export const interestGroups = ['Movies', 'Television', 'Music', 'Video Games', 'Reading', 'Sports', 'Arts & Culture', 'Learning & Nature', 'Activities'] as const;
type Group = typeof interestGroups[number];
type Definition = { title: string; group: Group; age: number; suggestions: readonly SkillId[] };
const entry = (id: string, title: string, group: Group, age: number, suggestions: readonly SkillId[] = []): [string, Definition] =>
  [id, { title, group, age, suggestions }];

export const readingInterest = (genre: string) => `reading:${genre.toLowerCase().replaceAll(' ', '-')}`;

export const personalInterestCatalog: Readonly<Record<string, Definition>> = Object.fromEntries([
  ...homeEntertainment.movie.map(([id, label, age]) => entry(`movie:${id}`, `${label} films`, 'Movies', age, ['acting', 'writing'])),
  entry('movie:documentary', 'Documentary films', 'Movies', 5, ['writing', 'photography']),
  ...homeEntertainment.series.map(([id, label, age]) => entry(`series:${id}`, label, 'Television', age, ['acting', 'writing'])),
  ...homeEntertainment.music.map(([id, label, age]) => entry(`music:${id}`, label, 'Music', age, ['guitar', 'piano', 'singing'])),
  entry('music:folk', 'Folk music', 'Music', 10, ['guitar', 'singing']),
  ...homeEntertainment.games.map(([id, label, age]) => entry(`games:${id}`, `${label} games`, 'Video Games', age,
    id === 'puzzle' || id === 'strategy' ? ['chess'] : id === 'simulation' || id === 'sandbox' ? ['programming'] : [])),
  ...homeEntertainment.sports.map(([id, label, age]) => entry(`sports:${id}`, `Watching ${label.toLowerCase()}`, 'Sports', age,
    id === 'football' || id === 'basketball' || id === 'tennis' ? [id] : [])),
  ...Object.values(books).map(({ genre }) => entry(readingInterest(genre), `Reading ${genre.toLowerCase()}`, 'Reading', 5)),
  entry('subject:nature', 'Nature & wildlife', 'Learning & Nature', 5, ['photography', 'drawing']),
  entry('subject:history', 'History', 'Learning & Nature', 6, ['writing']),
  entry('subject:science', 'Science', 'Learning & Nature', 6, ['mathematics']),
  entry('subject:art', 'Visual art', 'Arts & Culture', 6, ['drawing', 'painting']),
  entry('subject:photography', 'Photography exhibitions', 'Arts & Culture', 6, ['photography']),
  entry('subject:culture', 'Cultural heritage', 'Arts & Culture', 6, ['foreign-languages']),
  entry('subject:food', 'Food & markets', 'Arts & Culture', 6, ['cooking']),
  entry('subject:performance', 'Live performances', 'Arts & Culture', 8, ['acting', 'dance']),
  entry('subject:sport-events', 'Community sports', 'Sports', 6, ['football', 'basketball']),
  ...skillIds.map((id) => entry(`hobby:${id}`, skills[id].name, 'Activities', skills[id].age, [id])),
]);

const venueInterests: Readonly<Record<string, string>> = {
  'concert:acoustic': 'music:folk', 'concert:pop': 'music:pop', 'concert:jazz': 'music:jazz',
  'concert:chamber': 'music:classical', 'concert:indie': 'music:indie', 'concert:electronic': 'music:electronic',
  'museum:art': 'subject:art', 'museum:history': 'subject:history', 'museum:science': 'subject:science',
  'museum:natural-history': 'subject:nature', 'museum:photography': 'subject:photography', 'museum:heritage': 'subject:culture',
  'local-event:culture': 'subject:culture', 'local-event:food': 'subject:food', 'local-event:market': 'subject:food',
  'local-event:art': 'subject:art', 'local-event:sports': 'subject:sport-events', 'local-event:performance': 'subject:performance',
};

export function entertainmentInterest(activity: string, ref: string) {
  const id = activity === 'documentary' ? `subject:${ref}` :
    venueInterests[`${activity}:${ref.split(':').at(-1)}`] ?? `${activity}:${ref}`;
  return Object.hasOwn(personalInterestCatalog, id) ? id : undefined;
}
