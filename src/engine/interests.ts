import { personalInterestCatalog } from '../data/interests.ts';
import { skills } from '../data/skills.ts';
import { talentMatchesSkill } from '../data/talents.ts';
import type { SkillId } from '../data/skills.ts';
import type { EntertainmentCategory } from '../data/entertainment.ts';
import type { EntertainmentOutcome } from './entertainmentTypes.ts';
import { clamp, record } from './journal.ts';
import { affinityYearLimit, favoriteLimit, interestYearLimit, projectCatalog, readingMilestoneCount, varietyMilestoneCount } from './personalHobbyTypes.ts';
import type { PersonalHobbies } from './personalHobbyTypes.ts';
import { openingIssue, skillRandom } from './skills.ts';
import type { Life } from './types.ts';

export const personalHobbies = (life: Life): PersonalHobbies => life.personalHobbies ??= {
  interests: {}, hobbies: {}, projects: [], milestones: {}, categories: {}, books: {},
};

export function awardPersonalMilestone(life: Life, id: string, ref: string, story?: string) {
  const state = personalHobbies(life);
  if (Object.hasOwn(state.milestones, id)) return;
  state.milestones[id] = { year: life.year, ref };
  if (story) record(life, 'life', story);
}

export function interestLabel(affinity: number | undefined) {
  if (affinity === undefined) return 'Undiscovered';
  return affinity < 25 ? 'Dislikes' : affinity < 41 ? 'Little Interest' : affinity < 60 ? 'Neutral' : affinity < 80 ? 'Interested' : 'Favorite';
}

export function discoveredInterests(life: Life) {
  return Object.entries(life.personalHobbies?.interests ?? {}).filter(([, value]) => value.discovered !== undefined)
    .sort((a, b) => Number(!!b[1].pinned) - Number(!!a[1].pinned) || b[1].affinity - a[1].affinity ||
      personalInterestCatalog[a[0]]!.title.localeCompare(personalInterestCatalog[b[0]]!.title));
}

export function interestAffinity(life: Life, id: string | undefined) {
  const entry = id ? life.personalHobbies?.interests[id] : undefined;
  return entry?.discovered === undefined ? undefined : entry.affinity;
}

export function interestModifier(life: Life, ids: readonly (string | undefined)[]) {
  const affinities = ids.flatMap((id) => {
    const affinity = interestAffinity(life, id);
    return affinity === undefined ? [] : [affinity];
  });
  return affinities.length ? (affinities.reduce((sum, value) => sum + value, 0) / affinities.length - 50) / 7 : 0;
}

export function suggestedHobbies(life: Life) {
  return [...new Set(discoveredInterests(life).filter(([, value]) => value.affinity >= 60 || value.pinned)
    .flatMap(([id]) => personalInterestCatalog[id]!.suggestions))]
    .filter((id) => life.character.age >= skills[id].age && !life.skills.hobbies.includes(id)).slice(0, 6);
}

export function discoverInterest(life: Life, id: string | undefined, outcome: EntertainmentOutcome, source: string) {
  const definition = id && Object.hasOwn(personalInterestCatalog, id) ? personalInterestCatalog[id] : undefined;
  if (!id || !definition || life.character.causeOfDeath || life.character.age < definition.age) return;
  const state = personalHobbies(life);
  const prior = state.interests[id];
  const annual = prior?.annual.year === life.year ? prior.annual : { year: life.year, count: 0, change: 0 };
  if (annual.count >= interestYearLimit) return;
  const random = skillRandom(life.seed, `interest:${id}:${source}:${life.year}:${prior?.exposures ?? 0}`);
  const { personality, talent, age } = life.character;
  const match = talent !== null && definition.suggestions.some((skill) => skills[skill].talents.includes(talent) || talentMatchesSkill(talent, skill));
  const tendency = (personality === 'curious' && definition.group === 'Learning & Nature' ||
    personality === 'thoughtful' && definition.group === 'Reading' ||
    personality === 'outgoing' && definition.group === 'Arts & Culture' ? 4 : 0) + (match ? 5 : 0);
  const base = prior?.affinity ?? random.integer(33, 63) + tendency;
  const effect = { favorite: 5, enjoyed: 3, quiet: 0, disappointed: -3 }[outcome];
  const adjusted = annual.count >= 2 ? Math.trunc(effect / 2) : effect;
  const delta = Math.max(-affinityYearLimit - annual.change, Math.min(affinityYearLimit - annual.change, adjusted));
  const affinity = clamp(base + delta);
  const exposures = (prior?.exposures ?? 0) + 1;
  const opportunity = { favorite: 72, enjoyed: 48, quiet: 21, disappointed: 14 }[outcome];
  const discovered = prior?.discovered ?? (random.integer(1, 100) <= Math.min(88, opportunity + tendency + (exposures - 1) * 9 + Math.min(8, (age - 4) / 2)) ?
    life.year : undefined);
  state.interests[id] = { ...prior, affinity, exposures, lastYear: life.year,
    ...(discovered !== undefined && { discovered }), annual: { year: life.year, count: annual.count + 1, change: annual.change + affinity - base } };
  if (prior?.discovered === undefined && discovered !== undefined) {
    const title = definition.title.toLowerCase();
    if (!state.milestones['first-interest']) awardPersonalMilestone(life, 'first-interest', id,
      `I started to form my own opinion about ${title}. It was the first interest I took note of.`);
    else record(life, 'life', outcome === 'disappointed' && affinity < 41 ? `I realized that ${title} might not be my thing.` :
      outcome === 'favorite' || outcome === 'enjoyed' ? `I found I enjoyed ${title} more than I expected.` : `I started paying more attention to ${title}.`);
  }
}

export function pinInterestIssue(life: Life, id: string, pinned: boolean) {
  const blocked = openingIssue(life);
  if (blocked) return blocked;
  const current = Object.hasOwn(personalInterestCatalog, id) ? life.personalHobbies?.interests[id] : undefined;
  if (!current || current.discovered === undefined || typeof pinned !== 'boolean') return 'Discover this interest first.';
  if (Boolean(current.pinned) === pinned) return 'Your favorites are already up to date.';
  if (pinned && Object.values(life.personalHobbies!.interests).filter((entry) => entry.pinned).length >= favoriteLimit) {
    return `You can pin up to ${favoriteLimit} interests.`;
  }
  return null;
}

export function pinInterest(life: Life, id: string, pinned: boolean) {
  const issue = pinInterestIssue(life, id, pinned);
  if (issue) return issue;
  const state = personalHobbies(life);
  const { pinned: _, ...entry } = state.interests[id]!;
  state.interests[id] = { ...entry, ...(pinned && { pinned: true }) };
  return null;
}

export function noteEntertainmentMilestones(life: Life, activity: EntertainmentCategory, receipt?: number) {
  const state = personalHobbies(life);
  if (state.categories[activity] === undefined) {
    state.categories[activity] = life.year;
    if (Object.keys(state.categories).length === varietyMilestoneCount) {
      awardPersonalMilestone(life, 'recreation-variety', activity, 'I had made time for five different kinds of entertainment.');
    }
  }
  if (activity === 'concert' && receipt !== undefined) {
    awardPersonalMilestone(life, 'first-concert', String(receipt), 'I kept a record of my first live concert.');
  }
}

export function noteReadingMilestone(life: Life, book: string) {
  const state = personalHobbies(life);
  if (state.books[book] !== undefined) return;
  state.books[book] = life.year;
  if (Object.keys(state.books).length === readingMilestoneCount) {
    awardPersonalMilestone(life, 'reading-milestone', book, 'I had finished five different books from the library.');
  }
}

export function personalMilestoneTitle(life: Life, id: string, ref: string) {
  switch (id) {
    case 'first-interest': return 'First Discovered Interest';
    case 'first-hobby': return 'First Recorded Hobby';
    case 'first-project': return 'First Creative Project';
    case 'first-completion': return 'First Completed Project';
    case 'first-concert': return 'First Concert';
    case 'reading-milestone': return 'Five Books Read';
    case 'recreation-variety': return 'Five Kinds of Entertainment';
    case 'exceptional-project': return 'Exceptional Personal Project';
  }
  if (id.startsWith('hobby-years:')) return `${id.split(':').at(-1)} Active Years · ${skills[ref as SkillId]?.name ?? 'Hobby'}`;
  const project = life.personalHobbies?.projects.find((item) => item.id === ref) ?? life.personalHobbies?.archive?.find((item) => item.id === ref);
  return project ? `First Completed ${projectCatalog[project.kind].name}` : 'Personal Milestone';
}
