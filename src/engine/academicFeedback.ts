import { changeBond, relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp } from './journal.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { npcProfile, npcRandom, remember } from './npcs.ts';
import type { Enrollment } from './academicTypes.ts';
import type { Contact, Effect, Life } from './types.ts';

export type AcademicOutcome = { text: string; grades?: number; attendance?: number; pressure?: number; effort?: number;
  effects?: Effect; relationship?: { person: Contact } & Partial<Contact['bond']> };

type Situation = 'bullying' | 'coursework' | 'attendance' | 'probation';

export function teacherResponse(life: Life, enrollment: Enrollment, teacher: Contact, situation: Situation, peer?: Contact) {
  const traits = npcProfile(life, teacher).traits;
  const { empathy, discipline, temperament, loyalty } = traits;
  const bond = teacher.bond;
  const preparation = (enrollment.studyEffort ?? 0) * 2 + (enrollment.attendance - 65) * .16;
  const concern = situation === 'bullying' ? (peer?.bond.resentment ?? 0) * .12 + 3 :
    situation === 'attendance' && onMedicalLeave(life) ? 12 : preparation;
  const strictness = (situation === 'attendance' || situation === 'probation') && enrollment.attendance < 55 && !onMedicalLeave(life)
    ? Math.max(0, discipline - 55) * .18 : 0;
  const seed = npcRandom(life, `academic-feedback:${enrollment.id}:${teacher.id}:${situation}`, life.year);
  const score = empathy * .34 + discipline * .12 + (100 - temperament) * .13 + loyalty * .07 +
    bond.trust * .16 + bond.respect * .12 + bond.familiarity * .06 - bond.resentment * .18 + concern - strictness + seed.integer(-9, 10);
  return score >= 56 ? 'supportive' : score >= 41 ? 'neutral' : 'unhelpful';
}

export function courseworkResponse(life: Life, enrollment: Enrollment, teacher: Contact): AcademicOutcome {
  const response = teacherResponse(life, enrollment, teacher, 'coursework');
  if (response === 'supportive') return { text: `I asked ${teacher.name} for academic feedback. They walked me through a mistake and gave me another example to try.`,
    grades: 3, pressure: -4, effects: { smarts: 1, stress: -3, happiness: 2 }, relationship: { person: teacher, trust: 3, respect: 2 } };
  if (response === 'neutral') return { text: `I asked ${teacher.name} for academic feedback. They pointed me to the relevant material and left me to work through it.`,
    grades: 1, pressure: -1, effects: { discipline: 1 }, relationship: { person: teacher, familiarity: 1 } };
  return { text: `I asked ${teacher.name} for academic feedback. They told me to review the assignment again and ended the conversation before I could ask a follow-up question.`,
    pressure: 3, effects: { stress: 3, happiness: -2 }, relationship: { person: teacher, trust: -2 } };
}

export function applyAcademicResponse(life: Life, enrollment: Enrollment, title: string, outcome: AcademicOutcome) {
  const before = enrollment.performance;
  enrollment.performance = clamp(before + (outcome.grades ?? 0));
  if (outcome.grades) enrollment.performanceRecorded = true;
  enrollment.attendance = clamp(enrollment.attendance + (outcome.attendance ?? 0));
  enrollment.stress = clamp(enrollment.stress + (outcome.pressure ?? 0));
  if (outcome.effort) enrollment.studyEffort = Math.min(3, (enrollment.studyEffort ?? 0) + outcome.effort);
  const result = recordNotice(life, 'school', title, outcome.text, outcome.effects);
  if (outcome.relationship) {
    const { person, ...bond } = outcome.relationship;
    const previous = relationshipSnapshot(life, person);
    changeBond(person, bond, 1);
    remember(life, person, outcome.text);
    result.relationships = [relationshipResult(life, person, previous)];
  }
  if (before !== enrollment.performance) result.meter = resultMeter('Grades', before, enrollment.performance);
}
