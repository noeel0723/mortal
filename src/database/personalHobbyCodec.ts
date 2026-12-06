import { entertainmentTitles } from '../data/entertainment.ts';
import { personalInterestCatalog } from '../data/interests.ts';
import { books } from '../data/localSocial.ts';
import { isSkillId, skills } from '../data/skills.ts';
import { entertainmentHistoryLimit } from '../engine/entertainmentTypes.ts';
import { readingHistoryLimit } from '../engine/localSocial.ts';
import { projectTitleValid } from '../engine/personalHobbies.ts';
import { affinityYearLimit, favoriteLimit, hobbySessionLimit, hobbyYearMilestones, interestYearLimit, projectCatalog, projectLimit,
  projectSessionsPerProject, projectSessionsPerYear, projectStartsPerYear, projectStatuses, readingMilestoneCount,
  unfinishedProjectLimit, varietyMilestoneCount } from '../engine/personalHobbyTypes.ts';
import type { Life } from '../engine/types.ts';

const object = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

export function validatePersonalHobbies(life: Life) {
  const state = life.personalHobbies;
  if (state === undefined) return true;
  if (!object(state) || !object(state.interests) || !object(state.hobbies) || !object(state.milestones) ||
    !object(state.categories) || !object(state.books) || !Array.isArray(state.projects) || state.projects.length > projectLimit) return false;
  const born = life.character.birthYear;
  const year = life.year;
  const date = (value: unknown, earliest = born, latest = year): value is number => integer(value, earliest, latest);
  let pinned = 0;
  for (const [id, item] of Object.entries(state.interests)) {
    const definition = Object.hasOwn(personalInterestCatalog, id) && personalInterestCatalog[id];
    if (!definition || !object(item) || !integer(item.affinity, 0, 100) || !date(item.lastYear, born + definition.age) ||
      (item.discovered !== undefined && !date(item.discovered, born + definition.age, item.lastYear)) ||
      (item.pinned !== undefined && (item.pinned !== true || item.discovered === undefined)) ||
      !object(item.annual) || item.annual.year !== item.lastYear || !integer(item.annual.count, 1, interestYearLimit) ||
      !integer(item.annual.change, -affinityYearLimit, affinityYearLimit) ||
      !integer(item.exposures, item.annual.count, (item.lastYear - born - definition.age + 1) * interestYearLimit)) return false;
    if (item.pinned && ++pinned > favoriteLimit) return false;
  }

  for (const [skill, item] of Object.entries(state.hobbies)) {
    if (!isSkillId(skill) || !item || !object(item)) return false;
    const knownSince = life.skills.entries[skill]?.firstYear;
    if (knownSince == null || item.firstStarted !== undefined && !date(item.firstStarted, knownSince) ||
      item.activeSince !== undefined && (!life.skills.hobbies.includes(skill) || !date(item.activeSince, item.firstStarted ?? knownSince))) return false;
    const first = item.firstStarted ?? knownSince;
    if (!integer(item.years, 0, year - first + 1) || !integer(item.lifetime, item.years, item.years * hobbySessionLimit) ||
      !integer(item.best, Number(item.years > 0), item.years) || !integer(item.streak, 0, item.best)) return false;
    if (item.years === 0 ? item.lastPractice !== undefined || item.sessionsThisYear !== 0 :
      !date(item.lastPractice, first + item.years - 1) || !integer(item.sessionsThisYear, 1, Math.min(item.lifetime, hobbySessionLimit))) return false;
  }

  const starts = new Map<number, number>();
  let unfinished = 0;
  let currentSessions = 0;
  const archive = state.archive === undefined ? [] : state.archive;
  if (!Array.isArray(archive) || archive.length + state.projects.length > (year - born + 1) * projectStartsPerYear) return false;
  const projects = [...archive, ...state.projects];
  const byId = new Map(projects.map((item) => [item?.id, item]));
  let started = born;
  for (let index = 0; index < projects.length; index++) {
    const item = byId.get(`project-${index + 1}`);
    if (!item) return false;
    if (!object(item) || !Object.hasOwn(projectCatalog, item.kind) || !isSkillId(item.skill) ||
      !projectStatuses.includes(item.status) || !projectTitleValid(item.title)) return false;
    const definition = projectCatalog[item.kind];
    const skillStart = life.skills.entries[item.skill]?.firstYear;
    if (skillStart == null || !(definition.skills as readonly string[]).includes(item.skill) ||
      !date(item.started, Math.max(started, skillStart, born + definition.age, born + skills[item.skill].age))) return false;
    started = item.started;
    const count = (starts.get(started) ?? 0) + 1;
    if (count > projectStartsPerYear) return false;
    starts.set(started, count);
  }
  for (const archived of archive) {
    if (!object(archived) || 'sessions' in archived || 'progress' in archived || !date(archived.ended, archived.started, year - 1) ||
      (archived.status === 'completed' ? !integer(archived.quality, 0, 100) :
        archived.status !== 'abandoned' || archived.quality !== undefined)) return false;
  }
  for (const item of state.projects) {
    const definition = projectCatalog[item.kind];
    const started = item.started;
    if (!integer(item.sessions, 0, (year - started + 1) * projectSessionsPerProject) ||
      !integer(item.craft, 0, item.sessions * 100) || !integer(item.progress, 0, Math.min(100, item.sessions * definition.ceiling))) return false;
    if (item.sessions === 0 ? item.lastWork !== undefined || item.sessionsThisYear !== 0 :
      !date(item.lastWork, started) || !integer(item.sessionsThisYear, 1, Math.min(item.sessions, projectSessionsPerProject)) ||
      item.sessions - item.sessionsThisYear > (item.lastWork - started) * projectSessionsPerProject) return false;
    if (item.lastWork === year) currentSessions += item.sessionsThisYear;
    if (item.status === 'completed') {
      if (!date(item.ended, started) || item.ended !== item.lastWork || item.progress !== 100 || !integer(item.quality, 0, 100)) return false;
    } else {
      if (item.progress === 100 || item.quality !== undefined) return false;
      if (item.status === 'abandoned') {
        if (!date(item.ended, item.lastWork ?? started)) return false;
      } else if (item.ended !== undefined || ++unfinished > unfinishedProjectLimit) return false;
    }
  }
  if (currentSessions > projectSessionsPerYear) return false;

  const reading = life.social.local?.reading ?? [];
  const experiences = life.entertainment ?? [];
  for (const [book, read] of Object.entries(state.books)) {
    if (!Object.hasOwn(books, book) || !date(read, born + 5) ||
      (!reading.some((item) => item.book === book && item.year === read) &&
        !(reading.length === readingHistoryLimit && read <= reading[0]!.year))) return false;
  }
  for (const [category, first] of Object.entries(state.categories)) {
    if (!Object.hasOwn(entertainmentTitles, category) || !date(first, born + 4) ||
      (!experiences.some((item) => item.activity === category && item.year === first) &&
        !(experiences.length === entertainmentHistoryLimit && first <= experiences[0]!.year))) return false;
  }
  const firstOn = (dates: number[]) => dates.length ? Math.min(...dates) : undefined;
  for (const [id, item] of Object.entries(state.milestones)) {
    if (!object(item) || !date(item.year) || typeof item.ref !== 'string') return false;
    const project = projects.find(({ id }) => id === item.ref);
    if (id === 'first-interest') {
      if (state.interests[item.ref]?.discovered !== item.year || firstOn(Object.values(state.interests).flatMap(({ discovered }) =>
        discovered === undefined ? [] : [discovered])) !== item.year) return false;
    } else if (id === 'first-hobby') {
      if (!isSkillId(item.ref) || state.hobbies[item.ref]?.firstStarted !== item.year ||
        firstOn(Object.values(state.hobbies).flatMap((record) => record?.firstStarted === undefined ? [] : [record.firstStarted])) !== item.year) return false;
    } else if (id === 'first-project') {
      if (project !== byId.get('project-1') || project?.started !== item.year) return false;
    } else if (id === 'first-completion' || id.startsWith('completed:') || id === 'exceptional-project') {
      if (project?.status !== 'completed' || project.ended !== item.year ||
        (id.startsWith('completed:') && id !== `completed:${project.kind}`) ||
        (id === 'exceptional-project' && (project.quality ?? 0) < 92)) return false;
      const earlier = projects.some((other) => other.status === 'completed' && other.ended! < item.year &&
        (id === 'first-completion' || id === 'exceptional-project' && other.quality! >= 92 || id === `completed:${other.kind}`));
      if (earlier) return false;
    } else if (id === 'first-concert') {
      const receipt = /^\d+$/.test(item.ref) ? life.transactions[Number(item.ref)] : undefined;
      if (receipt?.year !== item.year || receipt.detail?.kind !== 'entertainment' ||
        receipt.detail.activity !== 'concert' || state.categories.concert !== item.year) return false;
    } else if (id === 'reading-milestone' || id === 'recreation-variety') {
      const values: Readonly<Record<string, number | undefined>> = id === 'reading-milestone' ? state.books : state.categories;
      const goal = id === 'reading-milestone' ? readingMilestoneCount : varietyMilestoneCount;
      const dates = Object.values(values).filter((value): value is number => value !== undefined).sort((a, b) => a - b);
      if (!Object.hasOwn(values, item.ref) || values[item.ref] !== item.year || dates[goal - 1] !== item.year) return false;
    } else {
      const goal = hobbyYearMilestones.find((years) => id === `hobby-years:${item.ref}:${years}`);
      const record = isSkillId(item.ref) && state.hobbies[item.ref];
      if (!goal || !record || record.years < goal || !date(item.year, (record.firstStarted ?? born) + goal - 1, record.lastPractice)) return false;
    }
  }
  return true;
}
