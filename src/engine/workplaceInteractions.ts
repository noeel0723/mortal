import { changeBond, relationshipResult, relationshipSnapshot, socialMood } from './activityEffects.ts';
import { applyCareerEffect } from './career.ts';
import { workInteractions } from './careerTypes.ts';
import type { CareerEffect, WorkContact, WorkInteraction, WorkplaceIssue, WorkplaceIssueKind } from './careerTypes.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { friendshipExperience } from './friendships.ts';
import { hasMetPlayer } from './introductions.ts';
import { clamp } from './journal.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { npcProfile, npcRandom, remember } from './npcs.ts';
import { communicationEnded, knownRelationship, openConcern, recordSocialExperience, socialReturn, takingSpace, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability } from './socialContext.ts';
import { isCurrentCoworker, isWorkContact } from './workplace.ts';
import type { Emoji } from '../theme/tokens.ts';
import type { Effect, Life } from './types.ts';

export const workInteractionRows = {
  conversation: { label: 'Conversation', detail: 'Get to know them between tasks.', icon: 'talk' },
  compliment: { label: 'Compliment', detail: 'Acknowledge something they did well.', icon: 'compliment' },
  'discuss-work': { label: 'Discuss Work', detail: 'Talk through current responsibilities.', icon: 'work' },
  advice: { label: 'Ask for Advice', detail: 'Ask how to handle a challenge at work.', icon: 'guidance' },
  feedback: { label: 'Ask for Feedback', detail: 'Hear how they assess your performance.', icon: 'stats' },
  report: { label: 'Report a Problem', detail: 'Bring up an unresolved workplace incident.', icon: 'files' },
  argue: { label: 'Argue', detail: 'Challenge them about a disagreement.', icon: 'insult' },
  help: { label: 'Ask for Help', detail: 'See if they can help with a task.', icon: 'support' },
  time: { label: 'Spend Time Together', detail: 'Catch up during a break.', icon: 'together' },
} as const satisfies Record<WorkInteraction, { label: string; detail: string; icon: Emoji }>;

export const issueNames: Record<WorkplaceIssueKind, string> = { bullying: 'bullying', conflict: 'a workplace conflict', unfair: 'unfair treatment' };

export function assignedWorkInteractions(person: WorkContact): readonly WorkInteraction[] {
  return person.role === 'Co-worker' ? ['conversation', 'compliment', 'discuss-work', 'help', 'time', 'argue'] :
    ['conversation', 'compliment', 'discuss-work', 'advice', 'feedback', 'report', 'argue'];
}

export function workplaceIssueFor(life: Life, except?: string) {
  return life.career.workplaceIssues?.filter((issue) => issue.employerId === life.career.current?.employerId &&
    issue.resolvedYear === undefined && issue.person !== except && life.year - issue.year <= 3)
    .sort((a, b) => b.severity - a.severity || b.year - a.year)[0];
}

export function logWorkplaceIssue(life: Life, person: WorkContact, kind: WorkplaceIssueKind, severity: number, playerConduct?: true) {
  const issues = life.career.workplaceIssues ?? [];
  const employerId = life.career.current!.employerId;
  const existing = issues.find((item) => item.employerId === employerId && item.person === person.id && item.kind === kind && item.resolvedYear === undefined);
  const conduct = playerConduct ?? existing?.playerConduct;
  const issue: WorkplaceIssue = { employerId, person: person.id, kind, year: life.year,
    severity: Math.max(severity, existing?.severity ?? 0), ...(conduct && { playerConduct: conduct }) };
  life.career.workplaceIssues = [...issues.filter((item) => item !== existing), issue];
  return issue;
}

export function settleWorkplaceIssue(life: Life, issue: WorkplaceIssue) {
  life.career.workplaceIssues = life.career.workplaceIssues?.map((item) => item === issue ? { ...item, resolvedYear: life.year } : item);
}

const interactionKey = (person: WorkContact, activity: WorkInteraction) => `work-interaction:${person.id}:${activity}`;
const teamworkGain = 'workplace:teamwork-gain';

export function workplaceInteractionIssue(life: Life, person: WorkContact, activity: WorkInteraction) {
  if (life.character.causeOfDeath || life.pending) return 'Resolve the current life event first.';
  if (!isCurrentCoworker(life, person) || !hasMetPlayer(life, person.id)) return 'Available with your current workplace.';
  if (communicationEnded(life, person.id) || takingSpace(life, person.id)) return 'Respect their communication boundaries.';
  if (!assignedWorkInteractions(person).includes(activity)) return 'This interaction is unavailable with this role.';
  if (onMedicalLeave(life)) return 'Workplace interactions are on hold during medical leave.';
  if (activity === 'report' && !workplaceIssueFor(life, person.id)) return 'There is no unresolved incident to report to them.';
  if (life.usedActions.includes(interactionKey(person, activity))) return 'You already did this with them this year.';
  return null;
}

export function workplaceReception(life: Life, person: WorkContact, topic: string, adjustment = 0) {
  const traits = npcProfile(life, person).traits;
  const job = life.career.current!;
  const company = life.world.employers[job.employerId]!;
  const history = job.warnings * 9 + Math.max(0, person.bond.resentment - 25) * .16;
  const score = traits.empathy * .22 + traits.discipline * .14 + (100 - traits.temperament) * .09 +
    person.bond.trust * .16 + person.bond.respect * .11 + job.performance * .12 + life.career.reputation * .08 +
    company.health * .08 - job.stress * .10 - history + adjustment + npcRandom(life, `work-response:${person.id}:${topic}`, life.year).integer(-11, 12);
  return score >= 53 ? 'supportive' : score >= 38 ? 'neutral' : 'negative';
}

export type WorkplaceOutcome = { text: string; career?: CareerEffect; effects?: Effect;
  bonds?: { person: WorkContact; changes: Partial<WorkContact['bond']> }[] };

export function showWorkplaceOutcome(life: Life, title: string, outcome: WorkplaceOutcome) {
  const before = life.career.current?.performance;
  if (outcome.career) applyCareerEffect(life, outcome.career);
  const notice = recordNotice(life, 'career', title, outcome.text, outcome.effects);
  if (outcome.bonds?.length) notice.relationships = outcome.bonds.map(({ person, changes }) => {
    const previous = relationshipSnapshot(life, person);
    changeBond(person, changes, 1);
    remember(life, person, outcome.text);
    return relationshipResult(life, person, previous);
  });
  const after = life.career.current?.performance;
  if (before !== undefined && after !== undefined && before !== after) notice.meter = resultMeter('Performance', before, after);
  return notice;
}

export function reportWorkplaceIssue(life: Life, reporter: WorkContact, issue: WorkplaceIssue, formal = false): WorkplaceOutcome {
  const subject = life.career.contacts.find(({ id }) => id === issue.person);
  const context = subject ? `${issueNames[issue.kind]} involving ${subject.name}` : issueNames[issue.kind];
  const response = workplaceReception(life, reporter, `report:${issue.kind}`, (issue.severity - 45) * .32 + (formal ? 6 : 0));
  if (formal || response === 'supportive') settleWorkplaceIssue(life, issue);
  if (response === 'supportive') return { text: `${reporter.name} reviewed my report about ${context} and put a plan in place to prevent it happening again.`,
    career: { satisfaction: 5, security: 3, stress: -5, reputation: 1 }, effects: { happiness: 2, stress: -3 },
    bonds: [{ person: reporter, changes: { trust: 4, respect: 2 } }] };
  if (formal || response === 'neutral') return { text: formal ? `I filed a formal complaint about ${context}. ${reporter.name} logged it and closed the immediate concern with a documented decision.` :
    `${reporter.name} recorded my report about ${context} and asked me to document anything else that happens.`,
    career: { stress: formal ? 1 : -1, security: formal ? 2 : 0 }, bonds: [{ person: reporter, changes: { familiarity: 1 } }] };
  return { text: `${reporter.name} downplayed my report about ${context}. I left the conversation without a plan to resolve it.`,
    career: { satisfaction: -4, stress: 5 }, effects: { happiness: -2, stress: 3 }, bonds: [{ person: reporter, changes: { trust: -4 } }] };
}

export function performWorkplaceInteraction(life: Life, id: string, activity: WorkInteraction) {
  const person = findContact(life, id);
  if (!person || !isWorkContact(person) || !workInteractions.includes(activity)) return 'This workplace interaction is unavailable.';
  const issue = workplaceInteractionIssue(life, person, activity);
  if (issue) return issue;
  const item = workInteractionRows[activity];
  const name = person.name;
  const before = life.career.current!.performance;
  const topic = `work:${activity}`;
  const returns = socialReturn(life, person.id, topic);
  life.usedActions.push(interactionKey(person, activity));
  trackConnection(life, person.id, topic);
  const unavailable = activity === 'report' || activity === 'argue' ? null : availability(life, person, { key: topic, demanding: activity === 'time' });
  if (unavailable) {
    showWorkplaceOutcome(life, item.label, { text: `${name} couldn’t make time for me. ${unavailable.reason}`, bonds: [{ person, changes: {} }] });
    return null;
  }
  if (activity === 'report') {
    showWorkplaceOutcome(life, item.label, reportWorkplaceIssue(life, person, workplaceIssueFor(life, person.id)!));
    return null;
  }
  const response = workplaceReception(life, person, topic, activity === 'argue' ? -9 : 0);
  if (activity === 'argue') {
    const escalated = response === 'negative' || person.bond.resentment >= 45;
    if (escalated) {
      logWorkplaceIssue(life, person, 'conflict', 64, true);
      if (knownRelationship(life, person)) openConcern(life, person.id, 'argument', 64);
    }
    showWorkplaceOutcome(life, item.label, { text: escalated ? `My disagreement with ${name} escalated and delayed the team’s work.` :
      `${name} listened while I disagreed. We settled the immediate issue, although the conversation felt tense.`,
      career: escalated ? { performance: -4, security: -8, satisfaction: -4, reputation: -4, stress: 7 } : { stress: 2 },
      effects: { stress: escalated ? 5 : 1 }, bonds: [{ person, changes: escalated ? { trust: -9, resentment: 12 } : { respect: 1, resentment: 2 } }] });
    return null;
  }
  const supportive = response === 'supportive';
  const negative = response === 'negative';
  const work = activity === 'discuss-work' || activity === 'help' || activity === 'feedback' || activity === 'advice';
  const improve = supportive && work && before < 100 && life.usedActions.filter((key) => key === teamworkGain).length < 2;
  if (improve) life.usedActions.push(teamworkGain);
  const stories = {
    conversation: `I had a good conversation with ${name} between tasks.`, compliment: `${name} appreciated that I recognized their work.`,
    'discuss-work': `${name} and I identified one change that made the task easier.`, advice: `${name} suggested a way to prioritize my next assignment.`,
    feedback: `${name} said my current performance was ${before}% and ${before >= 65 ? 'showed me how to build on what was working' : 'helped me pick one specific area to improve'}.`,
    help: `${name} worked through the difficult part with me.`, time: `I spent a break with ${name} and we got to know each other better.`,
  };
  const text = supportive ? stories[activity] : negative ? activity === 'feedback' ?
    `${name} called my ${before}% performance into question and ended the meeting without a clear next step.` :
    `${name} was short with me and returned to their work before we got anywhere.` : activity === 'feedback' ?
      `${name} noted my ${before}% performance and asked me to review the usual targets before our next meeting.` :
      `${name} was polite, but kept the conversation brief.`;
  const previous = relationshipSnapshot(life, person);
  const notice = showWorkplaceOutcome(life, item.label, { text, career: supportive ? { performance: improve ? 2 : 0, satisfaction: 1, stress: work ? -2 : 0 } :
    negative ? { satisfaction: -1, stress: 2 } : undefined,
    effects: supportive ? socialMood(life, (work ? 1 : 2) * returns) : negative ? { stress: 2 } : undefined,
    bonds: [{ person, changes: supportive ? { trust: Math.round((work ? 3 : 1) * returns),
      familiarity: Math.round((work ? 1 : 3) * returns), affection: Math.round((work ? 1 : 3) * returns) } :
      negative ? { trust: -1, resentment: 3 } : { familiarity: Math.round(returns) } }] });
  const quality = negative ? -.35 : (supportive ? .75 : .35) * returns;
  recordSocialExperience(life, person, topic, quality, text, activity === 'help' ? 'support' : 'time', 1);
  if (activity !== 'compliment') friendshipExperience(life, person, quality);
  notice.relationships = [relationshipResult(life, person, previous)];
  return null;
}
