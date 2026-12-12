import { academicDecisionIds } from './academicTypes.ts';
import type { AcademicDecisionId, Enrollment } from './academicTypes.ts';
import { applyAcademicResponse, courseworkResponse, teacherResponse } from './academicFeedback.ts';
import type { AcademicOutcome } from './academicFeedback.ts';
import { hasMetPlayer } from './introductions.ts';
import { recordLifeEvent } from './journal.ts';
import { hasAcademicMedicalAccommodation } from './medicalFunction.ts';
import { isParent, npcProfile, npcRandom } from './npcs.ts';
import { currentClass, findContact, isPeer, isSchoolStage } from './school.ts';
import { developAcademicSkills } from './skillIntegration.ts';
import type { Contact, Life } from './types.ts';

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
    case 'academic-probation': return isSchoolStage(enrollment.level)
      ? `${teacher.name} explained what I need to do to get off probation. If my Grades or attendance stay low, I could repeat the year or fall short of graduation.`
      : `${teacher.name} explained the terms of my academic probation. If my Grades or attendance stay low, I could be dismissed from the program or fail to graduate.`;
  }
}

function expectedParent(life: Life) {
  return life.family.find(({ id, alive }) => alive && isParent(life, id));
}

export function offerAcademicDecision(life: Life, enrollment: Enrollment, priority: 'required' | 'optional' = 'required') {
  if (life.pending || life.academic.enrollment?.id !== enrollment.id) return;
  if (priority === 'optional' && (enrollment.startedYear === life.year || enrollment.yearsFunded <= enrollment.yearsCompleted)) return;
  const roster = currentClass(life).filter(({ alive, id }) => alive && hasMetPlayer(life, id));
  const teacher = roster.find((person) => !isPeer(person));
  if (!teacher) return;
  const random = npcRandom(life, `academic-decision:${enrollment.id}`, life.year);
  const peer = roster.filter((person) => isPeer(person) && !person.friend && person.bond.affection < 48)
    .sort((a, b) => b.bond.resentment - a.bond.resentment || a.bond.affection - b.bond.affection)[0];
  let id: AcademicDecisionId | undefined;
  if (priority === 'required') {
    if (enrollment.probation) id = 'academic-probation';
    else if (enrollment.attendance < 62 && !hasAcademicMedicalAccommodation(life)) id = 'academic-attendance';
    else if (enrollment.performance < 54) id = 'academic-poor-grades';
  } else if (isSchoolStage(enrollment.level) && peer && random.next() < (life.character.attributes.charisma < 45 ? .23 : .09)) id = 'academic-bullying';
  else if (enrollment.performance >= 62 && enrollment.attendance >= 66 && random.next() < .27) id = 'academic-competition';
  if (!id) return;
  const parent = id === 'academic-bullying' ? expectedParent(life) : undefined;
  life.academic.decision = { id, enrollmentId: enrollment.id, teacher: teacher.id,
    ...(id === 'academic-bullying' && peer ? { peer: peer.id } : {}), ...(parent ? { parent: parent.id } : {}) };
  life.pending = id;
  if (!life.seen.includes(id)) life.seen.push(id);
  recordLifeEvent(life, { id, category: 'school' }, academicDecisionText(life, id), (id === 'academic-bullying' ? peer : teacher)?.id);
}

function resolveOutcome(life: Life, enrollment: Enrollment, id: AcademicDecisionId, choice: string, teacher: Contact): AcademicOutcome | null {
  const event = life.academic.decision!;
  const peer = findContact(life, event.peer);
  const parent = findContact(life, event.parent);
  const { smarts, charisma, discipline } = life.character.attributes;
  const random = npcRandom(life, `academic-response:${enrollment.id}:${id}`, life.year);
  const name = teacher.name;
  if (id === 'academic-bullying' && peer?.alive) {
    if (choice === 'report') {
      const response = teacherResponse(life, enrollment, teacher, 'bullying', peer);
      if (response === 'supportive') return { text: `I reported what ${peer.name} had been doing. ${name} listened and arranged for us to work separately.`,
        pressure: -5, attendance: 2, effects: { stress: -4, happiness: 2 }, relationship: { person: teacher, trust: 4 } };
      if (response === 'neutral') return { text: `${name} took down my account about ${peer.name} and said they would watch what happened after class.`,
        pressure: -1, effects: { stress: -1 }, relationship: { person: teacher, trust: 1 } };
      return { text: `${name} brushed off my report about ${peer.name}. I went back to class worried the situation would continue.`,
        grades: -1, pressure: 4, effects: { stress: 4, happiness: -3 }, relationship: { person: teacher, trust: -4 } };
    }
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
    if (choice === 'help') return courseworkResponse(life, enrollment, teacher);
    if (choice === 'study') return { text: 'I made time to redo my weakest assignments before the next set of lessons.',
      grades: 1, effort: 1, pressure: 3, effects: { discipline: 2, stress: 3 } };
    if (choice === 'accept') return { text: 'I accepted my marks and gave myself time to think about what to change next.',
      effects: { happiness: -1, stress: -1 } };
  }
  if (id === 'academic-attendance') {
    if (choice === 'explain' || choice === 'apologize') {
      const apologized = choice === 'apologize';
      const response = teacherResponse(life, enrollment, teacher, 'attendance');
      const opening = apologized ? `I apologized to ${name} for missing classes.` : `I explained to ${name} why I had missed classes.`;
      if (response === 'supportive') return { text: `${opening} We worked out a timetable and a way to catch up.`,
        attendance: apologized ? 4 : 5, pressure: -3, effects: { stress: -3, discipline: apologized ? 2 : 0, happiness: 1 },
        relationship: { person: teacher, trust: 3, respect: apologized ? 2 : 0 } };
      if (response === 'neutral') return { text: `${opening} They reminded me of the attendance target and asked me to check in later.`,
        attendance: apologized ? 2 : 1, effects: { discipline: 1 }, relationship: { person: teacher, respect: 1 } };
      return { text: `${opening} They cut the discussion short and left the warning in place.`, pressure: 3,
        effects: { stress: 3, happiness: -2 }, relationship: { person: teacher, trust: -2 } };
    }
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
      const response = teacherResponse(life, enrollment, teacher, 'probation');
      if (response === 'supportive') return { text: `${name} helped me set up an attendance and study plan. I’ll have to follow through this year.`,
        attendance: 4, pressure: -2, effects: { discipline: 2, stress: -2, happiness: 1 }, relationship: { person: teacher, trust: 3 } };
      if (response === 'neutral') return { text: `${name} handed me the requirements. I put together a plan based on the listed deadlines.`,
        attendance: 2, effects: { discipline: 2, stress: 1 }, relationship: { person: teacher, respect: 1 } };
      return { text: `${name} dismissed my request for help. I made my own plan and signed up to review the material independently.`,
        pressure: 3, effects: { discipline: 1, stress: 4, happiness: -2 }, relationship: { person: teacher, trust: -2 } };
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
  applyAcademicResponse(life, enrollment, academicDecisionTitles[id], outcome);
  return null;
}
