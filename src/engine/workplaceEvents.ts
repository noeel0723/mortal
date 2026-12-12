import { workplaceEventCatalog } from '../data/workplaceEvents.ts';
import { jobById } from '../data/jobs.ts';
import { workplaceEventIds } from './careerTypes.ts';
import type { WorkContact, WorkplaceEventId, WorkplaceIssueKind } from './careerTypes.ts';
import { hasMetPlayer } from './introductions.ts';
import { friendshipExperience } from './friendships.ts';
import { recordLifeEvent } from './journal.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { npcProfile, npcRandom } from './npcs.ts';
import { communicationEnded, knownRelationship, openConcern, recordSocialExperience, takingSpace } from './relationships.ts';
import { jobSkillStrength } from './skillIntegration.ts';
import { activeCoworkers, isCurrentCoworker, supervisorFor } from './workplace.ts';
import { logWorkplaceIssue, reportWorkplaceIssue, settleWorkplaceIssue, showWorkplaceOutcome, workplaceReception } from './workplaceInteractions.ts';
import type { WorkplaceOutcome } from './workplaceInteractions.ts';
import type { Life } from './types.ts';

export function isWorkplaceEvent(id: unknown): id is WorkplaceEventId {
  return workplaceEventIds.some((event) => event === id);
}

const incidentKinds: Partial<Record<WorkplaceEventId, WorkplaceIssueKind>> = {
  'workplace-bullying': 'bullying', 'workplace-conflict': 'conflict', 'workplace-unfair': 'unfair',
};

export function workplaceDecisionText(id: WorkplaceEventId, person: WorkContact, supportingPerson?: WorkContact) {
  switch (id) {
    case 'workplace-bullying': return `${person.name} singled me out and made cutting remarks during the shift. I have to decide how to respond.`;
    case 'workplace-workload': return `${person.name} asked me to take on extra duties while the team was already stretched.`;
    case 'workplace-assignment': return `${person.name} and I were given an assignment I haven’t handled before. I can ask for help or take responsibility for it myself.`;
    case 'workplace-conflict': return `${person.name} and I disagreed about who was responsible for a task. The disagreement is slowing down our work.`;
    case 'workplace-recognition': return `${person.name} thanked me for a result that stood out.${supportingPerson ? ` ${supportingPerson.name} contributed to it too.` : ''}`;
    case 'workplace-gossip': return `${person.name} started sharing rumors during a break. I can join in or steer clear.`;
    case 'workplace-unfair': return `${person.name} reassigned a task after I had done most of the work, and my contribution was left out of the review.`;
    case 'workplace-outing': return `${person.name} invited me to spend some time with the team after work.`;
  }
}

export function workplaceDecisionPeople(life: Life) {
  const decision = life.career.workplaceDecision;
  if (!decision || decision.employerId !== life.career.current?.employerId) return undefined;
  const person = life.career.contacts.find(({ id }) => id === decision.person);
  const supportingPerson = life.career.contacts.find(({ id }) => id === decision.supportingPerson);
  if (!person || !isCurrentCoworker(life, person) || (decision.supportingPerson && (!supportingPerson || !isCurrentCoworker(life, supportingPerson)))) return undefined;
  return { decision, person, supportingPerson };
}

export function offerWorkplaceDecision(life: Life) {
  const job = life.career.current;
  if (!job || life.pending || onMedicalLeave(life) || life.year - (life.career.workplaceEventYear ?? life.year - 2) < 2) return;
  const roster = activeCoworkers(life).filter((person) => hasMetPlayer(life, person.id) && !communicationEnded(life, person.id) && !takingSpace(life, person.id));
  const supervisor = roster.find(({ role }) => role === 'Supervisor');
  const manager = roster.find(({ role }) => role === 'Manager');
  const peers = roster.filter(({ role }) => role === 'Co-worker');
  const company = life.world.employers[job.employerId]!;
  const random = npcRandom(life, `workplace-event:${job.employerId}`, life.year);
  if (random.next() >= (job.stress >= 60 || company.health < 47 ? .53 : .34)) return;
  const colleague = peers[random.integer(0, Math.max(0, peers.length - 1))];
  const hostile = peers.filter(({ bond }) => bond.resentment >= 25 || bond.trust <= 28)
    .sort((a, b) => b.bond.resentment - a.bond.resentment || a.bond.trust - b.bond.trust)[0];
  const direct = supervisorFor(life);
  const lead = roster.find((person) => person.id === direct?.id);
  const candidates: { id: WorkplaceEventId; person: WorkContact; supportingPerson?: WorkContact; weight: number }[] = [];
  const add = (id: WorkplaceEventId, person: WorkContact | undefined, weight: number, supportingPerson?: WorkContact) => {
    if (person) candidates.push({ id, person, supportingPerson, weight: weight * (life.seen.includes(id) ? .72 : 1) });
  };
  if (hostile && lead) {
    const traits = npcProfile(life, hostile).traits;
    if (traits.empathy < 50 || hostile.bond.resentment >= 42) add('workplace-bullying', hostile, 3, lead);
    add('workplace-conflict', hostile, 4, lead);
  }
  if (lead && (job.stress >= 38 || company.health < 62)) add('workplace-workload', lead, job.stress >= 60 ? 7 : 4);
  add('workplace-assignment', colleague, job.performance < 58 ? 5 : 2);
  if (job.performance >= 63 && colleague) add('workplace-recognition', lead, 5, colleague);
  if (supervisor && lead === supervisor && manager && (supervisor.bond.trust < 36 || npcProfile(life, supervisor).traits.empathy < 35)) {
    add('workplace-unfair', supervisor, 3, manager);
  }
  if (colleague) {
    const traits = npcProfile(life, colleague).traits;
    if (traits.sociability >= 43) add('workplace-gossip', colleague, traits.loyalty < 50 ? 3 : 1);
    if (traits.sociability >= 48 && company.health >= 40) add('workplace-outing', colleague, 3);
  }
  let draw = random.next() * candidates.reduce((total, item) => total + item.weight, 0);
  const selected = candidates.find(({ weight }) => (draw -= weight) < 0);
  if (!selected) return;
  const { id, person, supportingPerson } = selected;
  const incident = incidentKinds[id];
  if (incident) logWorkplaceIssue(life, person, incident, id === 'workplace-bullying' ? 66 : 56);
  life.career.workplaceDecision = { id, employerId: job.employerId, person: person.id, year: life.year,
    ...(supportingPerson && { supportingPerson: supportingPerson.id }) };
  life.career.workplaceEventYear = life.year;
  life.pending = id;
  if (!life.seen.includes(id)) life.seen.push(id);
  recordLifeEvent(life, { id, category: 'career' }, workplaceDecisionText(id, person, supportingPerson), person.id);
}

export function answerWorkplaceDecision(life: Life, id: WorkplaceEventId, choice: string) {
  const context = workplaceDecisionPeople(life);
  if (!context || context.decision.id !== id || !workplaceEventCatalog[id].choices.some(([option]) => option === choice)) return 'This workplace decision is no longer available.';
  const { person, supportingPerson } = context;
  const { name } = person;
  const job = life.career.current!;
  const attributes = life.character.attributes;
  const response = workplaceReception(life, person, `${id}:${choice}`, choice === 'confront' ? -7 : 0);
  const receptive = response !== 'negative';
  const supportive = response === 'supportive';
  const issue = life.career.workplaceIssues?.find((item) => item.employerId === job.employerId && item.person === person.id &&
    item.kind === incidentKinds[id] && item.resolvedYear === undefined);
  const bond = (changes: Partial<WorkContact['bond']>): WorkplaceOutcome['bonds'] => [{ person, changes }];
  let outcome: WorkplaceOutcome;
  if (issue && supportingPerson && (choice === 'report' || choice === 'complaint')) {
    outcome = reportWorkplaceIssue(life, supportingPerson, issue, choice === 'complaint');
  } else switch (id) {
    case 'workplace-bullying':
    case 'workplace-conflict':
    case 'workplace-unfair': {
      if (choice === 'ignore' || choice === 'accept') {
        outcome = { text: choice === 'accept' ? `I accepted the decision ${name} made, although I felt overlooked.` : `I left the issue with ${name} alone. It was hard to concentrate afterward.`,
          career: { satisfaction: -4, performance: -2, stress: 5 }, effects: { happiness: -2, stress: 3 }, bonds: bond({ trust: -2 }) };
      } else {
        if (receptive && issue) settleWorkplaceIssue(life, issue);
        if (!receptive && knownRelationship(life, person)) openConcern(life, person.id, 'argument', 58);
        outcome = receptive ? { text: `${name} heard me out. We agreed on how to handle this next time.`,
          career: { satisfaction: 3, performance: supportive ? 2 : 1, stress: -3, reputation: 1 }, bonds: bond({ respect: 3, trust: 2, resentment: -5 }) } :
          { text: `${name} pushed back when I brought it up. The issue carried over into our next shift.`,
            career: { satisfaction: -3, security: -5, stress: 6, reputation: -2 }, effects: { stress: 4 }, bonds: bond({ trust: -5, resentment: 8 }) };
      }
      break;
    }
    case 'workplace-workload':
      outcome = choice === 'accept' ? { text: `I took on the extra work ${name} assigned. I got through it, but it took a lot out of me.`,
        career: { performance: attributes.health >= 55 ? 4 : 1, stress: 8, reputation: 2 }, effects: { stress: 5 }, bonds: bond({ respect: 3 }) } :
        choice === 'negotiate' && receptive ? { text: `${name} agreed to postpone a lower-priority task so I could meet the deadline.`,
          career: { performance: 2, satisfaction: 3, stress: -4 }, effects: { stress: -2 }, bonds: bond({ trust: 3 }) } :
          { text: choice === 'refuse' ? `I declined the extra duties and kept my regular workload.` : `${name} kept the deadlines in place after our discussion.`,
            career: { security: receptive ? 0 : -5, satisfaction: -2, stress: choice === 'refuse' ? -2 : 4 }, bonds: bond({ respect: receptive ? 0 : -3 }) };
      break;
    case 'workplace-assignment': {
      const success = attributes.smarts * .3 + attributes.discipline * .26 + jobSkillStrength(life, jobById.get(job.jobId)!) * .22 +
        job.performance * .22 - job.stress * .1 + npcRandom(life, `assignment:${person.id}`, life.year).integer(-9, 11) >= 49;
      outcome = choice === 'help' ? receptive ? { text: `${name} helped me break the assignment into steps and we finished it together.`,
        career: { performance: 4, stress: -3, satisfaction: 2 }, bonds: bond({ trust: 4, familiarity: 2 }) } :
        { text: `${name} couldn’t help and I had to finish with the time I had left.`, career: { performance: -2, stress: 5 }, bonds: bond({ trust: -1 }) } :
        { text: success ? 'I handled the assignment independently and delivered it on time.' : 'I worked on the assignment alone and had to redo part of it after the deadline.',
          career: success ? { performance: 5, reputation: 3, stress: 4 } : { performance: -5, security: -3, stress: 7 },
          effects: { stress: success ? 2 : 5 }, bonds: bond(success ? { respect: 2 } : {}) };
      break;
    }
    case 'workplace-recognition':
      outcome = choice === 'share' && supportingPerson ? { text: `I thanked ${name} and made sure ${supportingPerson.name} got credit too.`,
        career: { reputation: 3, satisfaction: 4 }, effects: { happiness: 4 }, bonds: [{ person, changes: { respect: 2 } }, { person: supportingPerson, changes: { trust: 5, affection: 3 } }] } :
        { text: `I accepted ${name}’s recognition. It felt good to have my work noticed.`, career: { reputation: 5, satisfaction: 4 },
          effects: { happiness: 3 }, bonds: bond({ respect: 1 }) };
      break;
    case 'workplace-gossip':
      outcome = choice === 'avoid' ? { text: `I stayed out of the gossip and changed the subject with ${name}.`,
        career: { reputation: 1 }, bonds: bond({ respect: receptive ? 2 : 0 }) } :
        { text: `I joined ${name} in trading rumors. The conversation got around and made work awkward later.`,
          career: { reputation: -4, security: -2, stress: 3 }, bonds: bond({ familiarity: 3, trust: -2 }) };
      break;
    case 'workplace-outing':
      outcome = choice === 'attend' ? { text: receptive ? `I joined ${name} after work and we got to know each other better.` : `I went to the outing with ${name}, but the conversation was strained.`,
        career: { satisfaction: receptive ? 4 : -1, stress: receptive ? -3 : 1 }, effects: { happiness: receptive ? 3 : -1 },
        bonds: bond(receptive ? { familiarity: 5, affection: 3, trust: 2 } : { familiarity: 1 }) } :
        { text: `I thanked ${name} for inviting me and kept the evening free.`, effects: { stress: -1 }, bonds: bond({}) };
      if (choice === 'attend' && receptive) {
        recordSocialExperience(life, person, id, .75, outcome.text);
        friendshipExperience(life, person, .75);
      }
      break;
  }
  delete life.career.workplaceDecision;
  showWorkplaceOutcome(life, workplaceEventCatalog[id].title, outcome);
  return null;
}
