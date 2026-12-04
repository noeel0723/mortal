import { academicDecisionIds } from './academicTypes.ts';
import type { AcademicDecisionId, Enrollment } from './academicTypes.ts';
import { changeBond, relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { hasMetPlayer } from './introductions.ts';
import { clamp, record } from './journal.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { isParent, npcProfile, npcRandom, remember } from './npcs.ts';
import { currentClass, findContact, isPeer, isSchoolStage } from './school.ts';
import { developAcademicSkills } from './skillIntegration.ts';
import type { Contact, Effect, Life } from './types.ts';

export function isAcademicDecision(id: unknown): id is AcademicDecisionId {
  return academicDecisionIds.some((event) => event === id);
}

export const academicDecisionTitles: Record<AcademicDecisionId, string> = {
  'academic-bullying': 'Bullying at School', 'academic-poor-grades': 'Poor Grades',
  'academic-attendance': 'Attendance Meeting', 'academic-competition': 'Academic Competition',
  'academic-probation': 'Academic Probation',
};

export function academicDecisionText(life: Life, id: AcademicDecisionId) {
  const event = life.academic.decision;
  const enrollment = life.academic.enrollment;
  const teacher = findContact(life, event?.teacher);
  const peer = findContact(life, event?.peer);
  if (!enrollment || !teacher) return 'I needed to decide how to respond to a situation at school.';
  switch (id) {
    case 'academic-bullying': return `${peer?.name ?? 'A classmate'} has been singling me out after class. ${teacher.name} is available if I want to report what happened.`;
    case 'academic-poor-grades': return `${teacher.name} returned my work. My Grades are ${enrollment.performance}% and I need to decide what to do next.`;
    case 'academic-attendance': return isSchoolStage(enrollment.level) ?
      `${teacher.name} asked me to come to the principal’s office to explain why my attendance fell to ${enrollment.attendance}%.` :
      `${teacher.name} called me in to discuss my ${enrollment.attendance}% attendance.`;
    case 'academic-competition': return `${teacher.name} offered to enter me in an academic competition and help me prepare. Do I want to take part?`;
    case 'academic-probation': return `${teacher.name} explained the terms of my probation. If my Grades or attendance stay low, I could repeat a year, fail to graduate, or lose my place.`;
  }
}

function expectedParent(life: Life) {
  return life.family.find(({ id, alive }) => alive && isParent(life, id));
}

export function offerAcademicDecision(life: Life, enrollment: Enrollment) {
  if (life.pending || life.academic.enrollment?.id !== enrollment.id) return;
  const roster = currentClass(life).filter(({ alive, id }) => alive && hasMetPlayer(life, id));
  const teacher = roster.find((person) => !isPeer(person));
  if (!teacher) return;
  const random = npcRandom(life, `academic-decision:${enrollment.id}`, life.year);
  const peer = roster.filter((person) => isPeer(person) && !person.friend && person.bond.affection < 48)
    .sort((a, b) => b.bond.resentment - a.bond.resentment || a.bond.affection - b.bond.affection)[0];
  let id: AcademicDecisionId | undefined;
  if (enrollment.probation) id = 'academic-probation';
  else if (enrollment.attendance < 62 && !onMedicalLeave(life)) id = 'academic-attendance';
  else if (isSchoolStage(enrollment.level) && peer && random.next() < (life.character.attributes.charisma < 45 ? .23 : .09)) id = 'academic-bullying';
  else if (enrollment.performance < 54) id = 'academic-poor-grades';
  else if (enrollment.performance >= 62 && enrollment.attendance >= 66 && random.next() < .27) id = 'academic-competition';
  if (!id) return;
  const parent = id === 'academic-bullying' ? expectedParent(life) : undefined;
  life.academic.decision = { id, enrollmentId: enrollment.id, teacher: teacher.id,
    ...(id === 'academic-bullying' && peer ? { peer: peer.id } : {}), ...(parent ? { parent: parent.id } : {}) };
  life.pending = id;
  if (!life.seen.includes(id)) life.seen.push(id);
  record(life, 'school', academicDecisionText(life, id));
}

type Outcome = { text: string; grades?: number; attendance?: number; pressure?: number; effort?: number; effects?: Effect;
  relationship?: { person: Contact; trust?: number; respect?: number; affection?: number; resentment?: number } };

function resolveOutcome(life: Life, enrollment: Enrollment, id: AcademicDecisionId, choice: string, teacher: Contact): Outcome | null {
  const event = life.academic.decision!;
  const peer = findContact(life, event.peer);
  const parent = findContact(life, event.parent);
  const { smarts, charisma, discipline } = life.character.attributes;
  const random = npcRandom(life, `academic-response:${enrollment.id}:${id}`, life.year);
  const name = teacher.name;
  if (id === 'academic-bullying' && peer?.alive) {
    if (choice === 'report') return { text: `I reported what ${peer.name} had been doing. ${name} listened and arranged for us to work separately.`,
      pressure: -5, attendance: 2, effects: { stress: -4, happiness: 2 }, relationship: { person: teacher, trust: 4 } };
    if (choice === 'parents' && parent?.alive) {
      const supportive = npcProfile(life, parent).traits.empathy + parent.bond.trust >= 90;
      return { text: supportive ? `I told ${parent.name}, who listened and helped me plan how to ask ${name} for support.` :
        `I told ${parent.name}. They asked for more details before deciding how to help.`,
      pressure: supportive ? -4 : -1, effects: { stress: supportive ? -6 : -2, happiness: supportive ? 3 : 0 },
      relationship: { person: parent, trust: supportive ? 4 : 1 } };
    }
    if (choice === 'stand-up') {
      const worked = charisma * .55 + discipline * .25 + random.integer(-12, 18) >= 46;
      return { text: worked ? `I calmly told ${peer.name} to stop. They backed off and left me alone.` :
        `I asked ${peer.name} to stop. They argued with me, and I left the conversation.`,
      pressure: worked ? -3 : 5, effects: { happiness: worked ? 3 : -2, stress: worked ? -2 : 4 },
      relationship: { person: peer, respect: worked ? 3 : 0, resentment: worked ? 0 : 4 } };
    }
    if (choice === 'ignore') return { text: `I tried to ignore ${peer.name}. I found it harder to concentrate in class afterward.`,
      grades: -2, pressure: 5, effects: { happiness: -4, stress: 5 } };
  }
  if (id === 'academic-poor-grades') {
    if (choice === 'help') return { text: `${name} showed me where my reasoning went wrong. I worked through an example with their help.`,
      grades: 3, pressure: -3, effects: { smarts: 1, stress: -3 }, relationship: { person: teacher, trust: 3 } };
    if (choice === 'study') return { text: 'I made time to redo my weakest assignments before the next set of lessons.',
      grades: 1, effort: 1, pressure: 3, effects: { discipline: 2, stress: 3 } };
    if (choice === 'accept') return { text: 'I accepted my marks and gave myself time to think about what to change next.',
      effects: { happiness: -1, stress: -1 } };
  }
  if (id === 'academic-attendance') {
    if (choice === 'explain') return { text: `I explained why I had missed classes. ${name} helped me arrange a practical way to catch up.`,
      attendance: 5, pressure: -3, effects: { stress: -3 }, relationship: { person: teacher, trust: 3 } };
    if (choice === 'apologize') return { text: `I apologized to ${name} and agreed to follow a stricter timetable.`,
      attendance: 3, effects: { discipline: 3, stress: 1 }, relationship: { person: teacher, respect: 4 } };
    if (choice === 'accept') return { text: 'I accepted the formal warning and the work I missed was marked late.',
      grades: -2, pressure: 2, effects: { happiness: -2, stress: 2 } };
  }
  if (id === 'academic-competition') {
    if (choice === 'decline') return { text: `I thanked ${name} and declined so I could keep up with my ordinary coursework.`, effects: { stress: -2 } };
    if (choice === 'participate') {
      const score = smarts * .32 + enrollment.performance * .34 + discipline * .24 + teacher.bond.trust * .10 + random.integer(-10, 14);
      const placed = score >= 68;
      if (placed) (life.academic.achievements ??= []).push({ kind: 'academic', title: 'Academic Competition Award',
        year: life.year, institutionId: enrollment.institutionId, programId: enrollment.programId });
      developAcademicSkills(life, enrollment.programId, 2);
      return { text: placed ? `I placed in the competition. ${name} congratulated me after the results were announced.` :
        `I missed out on a place, but ${name} helped me understand where I could improve.`,
      grades: placed ? 3 : 1, pressure: 3, effects: { smarts: 2, happiness: placed ? 5 : -1, stress: 3, reputation: placed ? 2 : 0 },
      relationship: { person: teacher, respect: placed ? 4 : 2 } };
    }
  }
  if (id === 'academic-probation') {
    if (choice === 'improve') {
      enrollment.improvementPlan = true;
      return { text: `${name} helped me set up an attendance and study plan. I’ll have to follow through this year to stay on track.`,
        attendance: 4, effects: { discipline: 2, stress: 2 }, relationship: { person: teacher, trust: 3 } };
    }
    if (choice === 'ignore') return { text: 'I left without agreeing to a plan. The probation warning stayed on my record.',
      attendance: -3, pressure: 3, effects: { discipline: -2, stress: 3 }, relationship: { person: teacher, trust: -3 } };
  }
  return null;
}

export function answerAcademicDecision(life: Life, id: AcademicDecisionId, choice: string) {
  const event = life.academic.decision;
  const enrollment = life.academic.enrollment;
  const teacher = findContact(life, event?.teacher);
  if (event?.id !== id || !enrollment || event.enrollmentId !== enrollment.id || !teacher?.alive) return 'This academic decision is no longer available.';
  const outcome = resolveOutcome(life, enrollment, id, choice, teacher);
  if (!outcome) return 'That response is unavailable.';
  delete life.academic.decision;
  const before = enrollment.performance;
  enrollment.performance = clamp(before + (outcome.grades ?? 0));
  enrollment.attendance = clamp(enrollment.attendance + (outcome.attendance ?? 0));
  enrollment.stress = clamp(enrollment.stress + (outcome.pressure ?? 0));
  if (outcome.effort) enrollment.studyEffort = Math.min(3, (enrollment.studyEffort ?? 0) + outcome.effort);
  const result = recordNotice(life, 'school', academicDecisionTitles[id], outcome.text, outcome.effects);
  if (outcome.relationship) {
    const { person, ...bond } = outcome.relationship;
    const previous = relationshipSnapshot(life, person);
    changeBond(person, bond, 1);
    remember(life, person, outcome.text);
    result.relationships = [relationshipResult(life, person, previous)];
  }
  if (before !== enrollment.performance) result.meter = resultMeter('Grades', before, enrollment.performance);
  return null;
}
