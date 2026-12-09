import { isSkillId, physicalSkill, skills } from '../data/skills.ts';
import type { SkillId } from '../data/skills.ts';
import { entertainmentLocationIssue } from './entertainment.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { awardPersonalMilestone, discoverInterest, interestModifier, personalHobbies, pinInterest } from './interests.ts';
import { clamp, record } from './journal.ts';
import { leisureBudgetIssue, useLeisureAllowance } from './lifestyleProgress.ts';
import { medicalFocusPenalty } from './medicalFunction.ts';
import { hobbySessionLimit, hobbyYearMilestones, projectCatalog, projectLimit, projectSessionsPerProject, projectSessionsPerYear,
  projectStartsPerYear, unfinishedProjectLimit } from './personalHobbyTypes.ts';
import type { CreativeProject, HobbyRecord, PersonalHobbyAction, ProjectKind } from './personalHobbyTypes.ts';
import { incidentalPractice, openingIssue, skillAt, skillRandom, trainingIssue } from './skills.ts';
import type { Life } from './types.ts';

const emptyHobby = (): HobbyRecord => ({ lifetime: 0, years: 0, streak: 0, best: 0, sessionsThisYear: 0 });

export function noteHobbySelection(life: Life, skill: SkillId, enabled: boolean) {
  const state = personalHobbies(life);
  const previous = state.hobbies[skill];
  const { activeSince: _, ...before } = previous ?? emptyHobby();
  if (enabled) {
    state.hobbies[skill] = { ...before, ...(!previous && { firstStarted: life.year }), activeSince: life.year };
    const name = skills[skill].name;
    if (!state.milestones['first-hobby'] && !previous) {
      awardPersonalMilestone(life, 'first-hobby', skill, `I made ${name.toLowerCase()} the first hobby I recorded in my journal.`);
    } else record(life, 'life', previous ? `I decided to return to ${name.toLowerCase()}.` : `I decided to make ${name.toLowerCase()} a regular hobby.`);
  } else {
    state.hobbies[skill] = before;
    record(life, 'life', `I put my ${skills[skill].name.toLowerCase()} hobby aside for now.`);
  }
}

export function hobbyParticipationCount(life: Life, skill: SkillId) {
  const item = life.personalHobbies?.hobbies[skill];
  return item?.lastPractice === life.year ? item.sessionsThisYear : 0;
}

export function noteHobbyParticipation(life: Life, skill: SkillId) {
  if (!life.skills.hobbies.includes(skill) || hobbyParticipationCount(life, skill) >= hobbySessionLimit) return;
  const state = personalHobbies(life);
  const before = state.hobbies[skill] ?? emptyHobby();
  const sameYear = before.lastPractice === life.year;
  const streak = sameYear ? before.streak : before.lastPractice === life.year - 1 ? before.streak + 1 : 1;
  const years = before.years + Number(!sameYear);
  state.hobbies[skill] = { ...before, lastPractice: life.year, lifetime: before.lifetime + 1, years, streak,
    best: Math.max(streak, before.best), sessionsThisYear: sameYear ? before.sessionsThisYear + 1 : 1 };
  for (const goal of hobbyYearMilestones) {
    if (!sameYear && years === goal) awardPersonalMilestone(life, `hobby-years:${skill}:${goal}`, skill,
      `I had spent ${goal} active years pursuing ${skills[skill].name.toLowerCase()}.`);
  }
}

export function advanceHobbyYear(life: Life) {
  const entries = life.personalHobbies?.hobbies;
  if (!entries || life.character.causeOfDeath) return;
  for (const [skill, item] of Object.entries(entries)) {
    if (item?.streak && (item.lastPractice ?? 0) < life.year - 1) entries[skill as SkillId] = { ...item, streak: 0 };
  }
}

function hobbyLocationIssue(life: Life, skill: SkillId) {
  if (physicalSkill(skill) || skill === 'dance') return entertainmentLocationIssue(life, 11);
  return entertainmentLocationIssue(life);
}

export function hobbyTimeIssue(life: Life, skill: SkillId, mode: 'try' | 'spend') {
  if (!isSkillId(skill) || (mode !== 'try' && mode !== 'spend')) return 'Choose a valid hobby.';
  const issue = hobbyLocationIssue(life, skill) ?? leisureBudgetIssue(life);
  if (issue) return issue;
  const definition = skills[skill];
  if (life.character.age < definition.age) return `Available from age ${definition.age}.`;
  if (mode === 'try') return skillAt(life, skill).firstYear !== null ? 'You have already tried this skill.' : trainingIssue(life, skill, 'practice');
  if (!life.skills.hobbies.includes(skill)) return 'Add this as an active hobby first.';
  return hobbyParticipationCount(life, skill) >= hobbySessionLimit ? 'You’ve finished the personal hobby sessions for this year.' : null;
}

function spendHobbyTime(life: Life, action: Extract<PersonalHobbyAction, { type: 'hobby-time' }>) {
  const { skill, mode } = action;
  const issue = hobbyTimeIssue(life, skill, mode);
  if (issue) return issue;
  const count = hobbyParticipationCount(life, skill);
  if (action.expected !== count) return 'Open the hobby again before starting another session.';
  const { sequence, benefit } = useLeisureAllowance(life);
  const { happiness, health, stress } = life.character.attributes;
  const interest = `hobby:${skill}`;
  const random = skillRandom(life.seed, `hobby-time:${skill}:${life.year}:${sequence}`);
  const score = 55 + interestModifier(life, [interest]) + (happiness - stress) / 12 - Math.max(45 - health, 0) / 4 -
    count * 4 + random.integer(-25, 24);
  const outcome = score >= 68 ? 'favorite' : score >= 50 ? 'enjoyed' : score >= 30 ? 'quiet' : 'disappointed';
  const name = skills[skill].name.toLowerCase();
  const opening = mode === 'try' ? random.pick([
    `I tried ${name} for the first time.`,
    `I gave ${name} a first try to see how it felt.`,
  ]) : random.pick([
    `I set aside some time for ${name}.`,
    `I went back to ${name} when I had some time to myself.`,
    `I spent a while on ${name} at my own pace.`,
    `I carved out a quiet hour to focus on ${name}.`,
  ]);
  const endings = {
    favorite: ['I was still enjoying it when I had to stop.', 'I lost track of time and left feeling energized.', 'Everything clicked into place and I didn’t want to wrap up.'],
    enjoyed: ['It helped me clear my head.', 'It felt good to stay immersed in something of my own.', 'I finished the session in a noticeably lighter mood.'],
    quiet: ['It made for a quiet change of pace.', 'It was steady and low-pressure, nothing dramatic.', 'I kept it casual and wrapped up when I felt ready.'],
    disappointed: ['I found myself watching the clock and decided to stop.', 'My focus kept drifting, so I packed it in early.', 'It wasn’t coming together today, so I set it aside.'],
  };
  const beforeSkill = skillAt(life, skill).proficiency;
  if (mode === 'try' || count === 0 && score >= 58 && benefit > 0) incidentalPractice(life, skill, 1, 48);
  const afterSkill = skillAt(life, skill).proficiency;
  const notice = recordNotice(life, 'life', mode === 'try' ? 'Trying a Hobby' : 'Hobby Time', `${opening} ${random.pick(endings[outcome])}`, {
    happiness: score >= 50 ? Math.ceil((outcome === 'favorite' ? 3 : 2) * benefit) : score < 30 && benefit > 0 ? -1 : 0,
    stress: score >= 50 ? -Math.ceil(2 * benefit) : 0,
  });
  notice.meter = afterSkill > beforeSkill
    ? resultMeter(skills[skill].name, beforeSkill, afterSkill)
    : resultMeter('Happiness', happiness, life.character.attributes.happiness);
  if (mode === 'spend') noteHobbyParticipation(life, skill);
  discoverInterest(life, interest, outcome, mode);
  return null;
}

export const projectTitleValid = (title: unknown): title is string => typeof title === 'string' && title === title.trim() &&
  title.length >= 1 && title.length <= 48 && !/[\p{Cc}\p{Cf}]/u.test(title);
const unfinished = (item: CreativeProject) => item.status === 'paused' || item.status === 'in-progress';
export const projectQuality = (quality: number) => quality >= 92 ? 'Exceptional' : quality >= 77 ? 'Excellent' :
  quality >= 60 ? 'Good' : quality >= 41 ? 'Competent' : 'Modest';
export const personalProjects = (life: Life) => [...(life.personalHobbies?.archive ?? []), ...(life.personalHobbies?.projects ?? [])];

export function projectStartIssue(life: Life, kind: ProjectKind, skill: SkillId, title?: string) {
  if (!Object.hasOwn(projectCatalog, kind) || !isSkillId(skill)) return 'Choose a valid creative project.';
  const definition = projectCatalog[kind];
  if (!(definition.skills as readonly SkillId[]).includes(skill)) return 'Use a skill that fits this project.';
  const issue = hobbyLocationIssue(life, skill);
  if (issue) return issue;
  const age = Math.max(definition.age, skills[skill].age);
  if (life.character.age < age) return `Available from age ${age}.`;
  if (skillAt(life, skill).firstYear === null) return `Try ${skills[skill].name} first.`;
  if (title !== undefined && !projectTitleValid(title)) return 'Enter a title between 1 and 48 characters.';
  const projects = life.personalHobbies?.projects ?? [];
  if (projects.filter(unfinished).length >= unfinishedProjectLimit) return 'Finish or abandon one of your two unfinished projects first.';
  if (projects.filter(({ started }) => started === life.year).length >= projectStartsPerYear) return 'You’ve started enough projects for this year.';
  return null;
}

export function projectManageIssue(life: Life, item: CreativeProject, choice: Extract<PersonalHobbyAction, { type: 'manage-project' }>['choice']) {
  const issue = openingIssue(life);
  if (issue) return issue;
  if (!unfinished(item)) return 'This project is part of your history.';
  if (choice === 'abandon') return entertainmentLocationIssue(life);
  if (choice === 'pause') return item.status === 'in-progress' ? entertainmentLocationIssue(life) : 'This project is already paused.';
  if (choice === 'resume') return item.status === 'paused' ? hobbyLocationIssue(life, item.skill) : 'This project is already in progress.';
  if (choice !== 'work' || item.status !== 'in-progress') return 'Resume this project before working on it.';
  const workIssue = hobbyLocationIssue(life, item.skill) ?? leisureBudgetIssue(life);
  if (workIssue) return workIssue;
  const sessions = (life.personalHobbies?.projects ?? []).reduce((total, project) => total +
    (project.lastWork === life.year ? project.sessionsThisYear : 0), 0);
  if (sessions >= projectSessionsPerYear || item.lastWork === life.year && item.sessionsThisYear >= projectSessionsPerProject) {
    return 'You’ve used this year’s available project sessions.';
  }
  return null;
}

function startProject(life: Life, action: Extract<PersonalHobbyAction, { type: 'start-project' }>) {
  const title = typeof action.title === 'string' ? action.title.trim() : '';
  const issue = projectStartIssue(life, action.kind, action.skill, title);
  if (issue) return issue;
  const count = personalProjects(life).length;
  if (action.expected !== count) return 'Review your creative projects before starting another.';
  const id = `project-${count + 1}`;
  const state = personalHobbies(life);
  if (state.projects.length >= projectLimit) {
    const previous = state.projects.find((item) => !unfinished(item) && item.ended !== undefined && item.ended < life.year);
    if (!previous || previous.status !== 'completed' && previous.status !== 'abandoned' || previous.ended === undefined) {
      return 'There are too many recent project records to start another today.';
    }
    const { kind, skill, title, started, ended, status, quality } = previous;
    state.archive = [...(state.archive ?? []), { id: previous.id, kind, skill, title, started, ended, status,
      ...(quality !== undefined && { quality }) }];
    state.projects = state.projects.filter(({ id }) => id !== previous.id);
  }
  state.projects.push({ id, kind: action.kind, skill: action.skill, title, started: life.year,
    status: 'in-progress', progress: 0, sessions: 0, craft: 0, sessionsThisYear: 0 });
  const type = projectCatalog[action.kind].name.toLowerCase();
  record(life, 'life', `I started working on “${title}”, a new ${type}.`);
  awardPersonalMilestone(life, 'first-project', id, 'I started my first personal creative project.');
  return null;
}

function workOnProject(life: Life, item: CreativeProject): CreativeProject {
  const { benefit } = useLeisureAllowance(life);
  const { discipline, creativity, health, stress } = life.character.attributes;
  const proficiency = skillAt(life, item.skill).proficiency;
  const definition = projectCatalog[item.kind];
  const yearSessions = item.lastWork === life.year ? item.sessionsThisYear : 0;
  const random = skillRandom(life.seed, `project:${item.id}:${life.year}:${item.sessions}`);
  const interest = `hobby:${item.skill}`;
  const effort = clamp(Math.round(31 + proficiency * .30 + discipline * .16 + creativity * .13 + health * .10 -
    stress * .15 - medicalFocusPenalty(life) * 2 - yearSessions * 6 + interestModifier(life, [interest]) + random.integer(-24, 24)));
  const gain = effort < 25 ? 0 : Math.max(3, Math.min(definition.ceiling, Math.round(definition.base * (.4 + effort / 100))));
  const progress = clamp(item.progress + gain);
  const sessions = item.sessions + 1;
  const craft = item.craft + effort;
  const quality = progress === 100 ? clamp(Math.round(craft / sessions * .64 + proficiency * .20 + creativity * .16 + random.integer(-13, 17))) : undefined;
  const finished = quality !== undefined;
  const qualityLabel = finished ? projectQuality(quality).toLowerCase() : '';
  const text = finished ? random.pick([
    `I finished “${item.title}”. The result felt ${qualityLabel}.`,
    `I put the final touches on “${item.title}” and stepped back—it turned out ${qualityLabel}.`,
    `After all the time I put into “${item.title}”, it’s finally done and feels ${qualityLabel}.`,
  ]) : gain === 0 ? random.pick([
    `I got stuck while working on “${item.title}” and left it for another day.`,
    `A tricky part of “${item.title}” slowed me down, so I stepped away to rethink it.`,
    `Nothing quite came together on “${item.title}” today, so I set it aside for now.`,
  ]) : random.pick([
    `I went back to “${item.title}” and made progress on a section that needed work.`,
    `“${item.title}” began to take shape after another session.`,
    `I kept working on “${item.title}” and left myself a clear place to pick up next time.`,
    `I worked steadily on “${item.title}” and resolved a detail that had been bothering me.`,
  ]);
  recordNotice(life, 'life', finished ? 'Project Completed' : 'Creative Project', text,
    { happiness: finished ? Math.ceil(3 * benefit) : effort >= 56 ? Math.ceil(benefit) : 0, stress: gain === 0 ? 1 : 0 })
    .meter = resultMeter('Project Progress', item.progress, progress);
  if (effort >= 55 && benefit > 0 && !life.usedActions.includes(`project-practice:${item.skill}`)) {
    life.usedActions.push(`project-practice:${item.skill}`);
    incidentalPractice(life, item.skill, 1, 55);
  }
  if (gain > 0) noteHobbyParticipation(life, item.skill);
  discoverInterest(life, interest, effort >= 67 ? 'favorite' : effort >= 50 ? 'enjoyed' : gain ? 'quiet' : 'disappointed', item.kind);
  return { ...item, progress, sessions, craft, lastWork: life.year, sessionsThisYear: yearSessions + 1,
    ...(finished ? { status: 'completed', ended: life.year, quality } : {}) };
}

export function performPersonalHobby(life: Life, action: PersonalHobbyAction) {
  if (action.type === 'pin-interest') return pinInterest(life, action.id, action.pinned);
  if (action.type === 'hobby-time') return spendHobbyTime(life, action);
  if (action.type === 'start-project') return startProject(life, action);
  const state = life.personalHobbies;
  const item = state?.projects.find(({ id }) => id === action.id);
  if (!state || !item || item.status !== action.expected || item.sessions !== action.sessions) return 'This project changed. Open it again.';
  const issue = projectManageIssue(life, item, action.choice);
  if (issue) return issue;
  const updated: CreativeProject = action.choice === 'work' ? workOnProject(life, item) :
    action.choice === 'pause' ? { ...item, status: 'paused' } :
      action.choice === 'resume' ? { ...item, status: 'in-progress' } : { ...item, status: 'abandoned', ended: life.year };
  state.projects = state.projects.map((project) => project === item ? updated : project);
  if (action.choice !== 'work') {
    const verb = { pause: 'put aside', resume: 'returned to', abandon: 'stopped working on' }[action.choice];
    record(life, 'life', `I ${verb} “${item.title}”.`);
  }
  if (updated.status === 'completed') {
    const first = !state.milestones['first-completion'];
    const name = projectCatalog[item.kind].name.toLowerCase();
    awardPersonalMilestone(life, 'first-completion', item.id, 'I completed my first personal project.');
    awardPersonalMilestone(life, `completed:${item.kind}`, item.id, first ? undefined : `I completed my first ${name}.`);
    if (updated.quality! >= 92) awardPersonalMilestone(life, 'exceptional-project', item.id, 'I finished a personal project I was especially proud of.');
  }
  return null;
}
