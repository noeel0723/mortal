import { employerById } from '../data/employers.ts';
import { countryOf } from '../data/geography.ts';
import { jobById } from '../data/jobs.ts';
import { professionForJob, professions } from '../data/professions.ts';
import { professionalChoices, professionalScenarios } from '../data/professionalEvents.ts';
import { jobCompetencies } from '../data/skillLinks.ts';
import { professionalEvent } from './careerTypes.ts';
import type { ProfessionalDecision } from './careerTypes.ts';
import { record, recordLifeEvent } from './journal.ts';
import { hasMetPlayer } from './introductions.ts';
import { npcProfile, npcRandom } from './npcs.ts';
import { activeSpecialty, professionalWorkIssue, professionalYears } from './professionalDevelopment.ts';
import { communicationEnded, takingSpace } from './relationships.ts';
import { incidentalPractice } from './skills.ts';
import { jobSkillStrength } from './skillIntegration.ts';
import type { Life } from './types.ts';
import { activeCoworkers, supervisorFor } from './workplace.ts';
import { showWorkplaceOutcome } from './workplaceInteractions.ts';

const activityMarker = 'profession:activity';

export function professionalActivityIssue(life: Life) {
  return professionalWorkIssue(life) ?? (life.usedActions.includes(activityMarker) ? 'You already handled a professional assignment this year.' : null);
}

export function professionalDecisionContext(life: Life) {
  const current = life.career.current;
  const decision = life.career.professionalDecision;
  if (!current || !decision || current.jobId !== decision.jobId || current.employerId !== decision.employerId || decision.year !== life.year) return undefined;
  const profession = professionForJob(current.jobId);
  const scenario = professionalScenarios[decision.scenario];
  if (!profession || !scenario?.professions?.includes(profession)) return undefined;
  const colleague = activeCoworkers(life).find((person) => person.id === decision.colleague);
  if (decision.colleague && !colleague) return undefined;
  return { current, decision, profession, scenario, colleague };
}

export function professionalDecisionText(life: Life, context: NonNullable<ReturnType<typeof professionalDecisionContext>>) {
  const { current, scenario, colleague } = context;
  const specialty = activeSpecialty(current);
  const employer = employerById.get(current.employerId)!.name;
  const assignment = scenario.activity && specialty ? `My next assignment at ${employer} was ${specialty.assignment}.` :
    `${scenario.prompt} This was part of my work at ${employer}.`;
  return colleague ? `${assignment} I could ask ${colleague.name} for another perspective.` : assignment;
}

function queueProfessionalDecision(life: Life, scenario: string) {
  const { career } = life;
  const job = career.current!;
  const available = activeCoworkers(life).filter((person) =>
    hasMetPlayer(life, person.id) && !communicationEnded(life, person.id) && !takingSpace(life, person.id));
  const supervisor = supervisorFor(life);
  const profession = professionForJob(job.jobId);
  const colleague = available.find((person) => professionForJob(npcProfile(life, person).job ?? '') === profession) ??
    available.find((person) => person.id === supervisor?.id) ?? available.find((person) => person.role === 'Co-worker');
  const decision: ProfessionalDecision = { scenario, jobId: job.jobId, employerId: job.employerId, year: life.year,
    ...(colleague && { colleague: colleague.id }) };
  career.professionalDecision = decision;
  life.pending = professionalEvent;
  if (!life.seen.includes(professionalEvent)) life.seen.push(professionalEvent);
  recordLifeEvent(life, { id: professionalEvent, category: 'career' }, professionalDecisionText(life, professionalDecisionContext(life)!), colleague?.id);
}

export function startProfessionalActivity(life: Life) {
  const issue = professionalActivityIssue(life);
  if (issue) return issue;
  const profession = professionForJob(life.career.current!.jobId)!;
  life.usedActions.push(activityMarker);
  queueProfessionalDecision(life, professions[profession].activity);
  return null;
}

export function offerProfessionalDecision(life: Life) {
  if (professionalWorkIssue(life)) return;
  const { career } = life;
  const current = career.current!;
  if (current.startedYear === life.year || life.year - (career.professionalEventYear ?? life.year - 3) < 3) return;
  const profession = professionForJob(current.jobId)!;
  const specialty = activeSpecialty(current);
  const company = life.world.employers[current.employerId]!;
  const random = npcRandom(life, `professional-event:${current.employerId}:${current.jobId}`, life.year);
  const chance = .22 + (current.stress >= 60 || company.health < 45 ? .08 : 0) + (specialty ? .04 : 0);
  if (random.next() >= chance) return;
  const events = Object.entries(professionalScenarios).filter(([id, scenario]) =>
    scenario && !scenario.activity && scenario.professions.includes(profession) &&
    (!scenario.award || (current.performance >= 70 && career.reputation >= 20)) &&
    (id !== 'research-breakthrough' || current.jobId === 'professor' || specialty?.title === 'Research'));
  const selected = events[random.integer(0, Math.max(0, events.length - 1))];
  if (!selected) return;
  career.professionalEventYear = life.year;
  queueProfessionalDecision(life, selected[0]);
}

export function answerProfessionalDecision(life: Life, choice: string) {
  const context = professionalDecisionContext(life);
  if (!context || !professionalChoices.some((id) => id === choice)) return 'This professional decision is no longer available.';
  const { current, decision, profession, scenario, colleague } = context;
  const job = jobById.get(current.jobId)!;
  const specialty = activeSpecialty(current);
  const skill = scenario.activity && specialty ? specialty.skill : jobCompetencies(job)[0]!;
  const task = scenario.activity && specialty ? specialty.assignment : scenario.task;
  const attributes = life.character.attributes;
  const company = life.world.employers[current.employerId]!;
  const years = professionalYears(life, profession);
  const support = colleague ? (colleague.bond.trust - 25) / 12 + npcProfile(life, colleague).traits.discipline / 22 : 0;
  const paired = choice === 'consult';
  const preparation = (life.skills.entries[skill]?.proficiency ?? 0) * .18 + jobSkillStrength(life, job) * .14;
  const roll = npcRandom(life, `professional-response:${decision.scenario}:${current.jobId}:${choice}`, life.year).integer(-15, 15);
  const score = current.performance * .35 + preparation + Math.min(13, years * 2.5) + attributes.smarts * .19 +
    attributes.discipline * .16 + attributes.health * .10 - (attributes.stress + current.stress) * .09 +
    (company.health - 50) * .14 + (paired ? 2 + support : 0) + roll;
  const target = scenario.difficulty + (specialty?.pressure ?? 0) * .5;
  const success = score >= target;
  const safeReferral = ['patient-complaint', 'ethical-dilemma', 'academic-misconduct', 'security-incident'].includes(decision.scenario);
  const award = choice !== 'refer' && (scenario.award ? success : score >= target + 17) &&
    !current.achievements?.some((entry) => entry.title === 'Professional Excellence' && entry.scenario === decision.scenario);
  delete life.career.professionalDecision;
  if (award) {
    const bonus = Math.round(current.salary * .015);
    if (bonus) record(life, 'career', 'I received a bonus for recognized professional work.', { bank: bonus }, 'employment-bonus',
      countryOf(employerById.get(current.employerId)!.city));
    current.achievements = [...(current.achievements ?? []), { year: life.year, jobId: current.jobId, title: 'Professional Excellence', scenario: decision.scenario }];
  }
  if (choice !== 'refer') incidentalPractice(life, skill, success ? (paired ? 2 : 3) : 1, 72);
  const text = choice === 'refer' ? scenario.award ? 'I declined the nomination and kept my attention on the work.' :
    `I handed off the ${task.replace(/^an? /, '')}. The issue moved forward, and I carried less of the workload.` :
    scenario.award ? success ? (paired ? 'I submitted the work with credit to the team. The panel recognized our contribution.' :
      'I submitted my work and was recognized by the award panel.') : 'I put the work forward, but the panel selected another submission.' :
      success ? `I completed the ${task.replace(/^an? /, '')}${paired && colleague ? ` with ${colleague.name}` : ''}. The review held up.` :
        `The ${task.replace(/^an? /, '')} came back for corrections${paired ? ' after a second review' : ''}. It added work to my next shift.`;
  showWorkplaceOutcome(life, award ? 'Professional Excellence' : scenario.title, {
    text: award && !scenario.award ? `${text} My employer recognized the result.` : text,
    career: choice === 'refer' ? { performance: scenario.award || safeReferral ? 0 : -1, stress: -2, reputation: safeReferral ? 1 : 0 } :
      success ? { performance: paired ? 3 : 5, reputation: award ? 5 : 2, stress: paired ? 1 : 3 } :
        { performance: paired ? -2 : -4, reputation: scenario.award ? 0 : -1, stress: paired ? 3 : 5 },
    effects: choice === 'refer' ? { stress: -1 } : success ? { happiness: award ? 4 : 2, discipline: paired ? 0 : 1 } : { stress: 2 },
    bonds: colleague && paired ? [{ person: colleague, changes: success ? { trust: 3, respect: 2 } : { familiarity: 1 } }] : undefined,
  });
  return null;
}
