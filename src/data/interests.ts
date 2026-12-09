import { homeEntertainment } from './entertainment.ts';
import { books } from './localSocial.ts';
import { isSkillId, skillIds, skills } from './skills.ts';
import type { SkillId } from './skills.ts';
import type { Emoji } from '../theme/tokens.ts';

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

const interestGroupIcons: Record<Group, Emoji> = {
  Movies: 'cinema',
  Television: 'camera',
  Music: 'music',
  'Video Games': 'activities',
  Reading: 'library',
  Sports: 'football',
  'Arts & Culture': 'art',
  'Learning & Nature': 'study',
  Activities: 'star',
};

const interestIcons: Readonly<Record<string, Emoji>> = {
  'movie:animation': 'cinema',
  'movie:adventure': 'guidance',
  'movie:comedy': 'acting',
  'movie:action': 'fire',
  'movie:drama': 'cinema',
  'movie:mystery': 'search',
  'movie:romance': 'rose',
  'movie:science-fiction': 'microscope',
  'movie:horror': 'nightlife',
  'movie:documentary': 'camera',
  'series:animation': 'camera',
  'series:comedy': 'acting',
  'series:drama': 'camera',
  'series:mystery': 'search',
  'series:reality': 'megaphone',
  'music:pop': 'singing',
  'music:rock': 'guitar',
  'music:hip-hop': 'singing',
  'music:classical': 'violin',
  'music:jazz': 'piano',
  'music:electronic': 'lightning',
  'music:r-and-b': 'music',
  'music:indie': 'guitar',
  'music:country': 'guitar',
  'music:traditional': 'drums',
  'music:folk': 'guitar',
  'games:puzzle': 'chess',
  'games:adventure': 'guidance',
  'games:racing': 'car',
  'games:sports': 'football',
  'games:simulation': 'computer',
  'games:sandbox': 'build',
  'games:role-playing': 'activities',
  'games:strategy': 'chess',
  'games:action': 'fire',
  'games:horror': 'nightlife',
  'sports:football': 'football',
  'sports:basketball': 'basketball',
  'sports:tennis': 'tennis',
  'sports:motorsport': 'car',
  'subject:sport-events': 'trophy',
  'reading:fiction': 'library',
  'reading:philosophy': 'thoughts',
  'reading:science': 'microscope',
  'reading:history': 'history',
  'reading:psychology': 'thoughts',
  'reading:business': 'career',
  'reading:technology': 'laptop',
  'reading:biography': 'person',
  'reading:comics': 'art',
  'subject:nature': 'tree',
  'subject:history': 'history',
  'subject:science': 'microscope',
  'subject:art': 'paintbrush',
  'subject:photography': 'photography',
  'subject:culture': 'world',
  'subject:food': 'restaurant',
  'subject:performance': 'acting',
};

export function interestIcon(id: string): Emoji {
  const mapped = interestIcons[id];
  if (mapped) return mapped;
  if (id.startsWith('hobby:')) {
    const skill = id.slice(6);
    if (isSkillId(skill)) return skills[skill].icon;
  }
  const definition = personalInterestCatalog[id];
  return definition ? interestGroupIcons[definition.group] : 'star';
}

export function entertainmentInterest(activity: string, ref: string) {
  const id = activity === 'documentary' ? `subject:${ref}` :
    venueInterests[`${activity}:${ref.split(':').at(-1)}`] ?? `${activity}:${ref}`;
  return Object.hasOwn(personalInterestCatalog, id) ? id : undefined;
}
