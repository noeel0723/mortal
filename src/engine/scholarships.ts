import type { Program } from '../data/academics.ts';
import { schoolClub } from '../data/schoolClubs.ts';
import { scholarshipKinds } from './academicTypes.ts';
import type { Enrollment, ScholarshipKind } from './academicTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp } from './journal.ts';
import { isParent, npcProfile, npcRandom } from './npcs.ts';
import { programCompetencies } from './skillIntegration.ts';
import type { Life } from './types.ts';

export const scholarshipLabels: Record<ScholarshipKind, string> = {
  academic: 'Academic Scholarship', athletic: 'Athletic Scholarship', 'need-based': 'Need-Based Scholarship',
};

export function scholarshipFor(life: Life, applicationId: string) {
  return life.academic.scholarships.find((item) => item.applicationId === applicationId && item.endedYear === undefined);
}

function financialNeed(life: Life, tuition: number) {
  const familyResources = life.family.filter(({ id, alive }) => alive && isParent(life, id)).reduce((resources, person) => {
    const parent = npcProfile(life, person);
    return resources + Math.max(0, parent.savings - parent.commitments) * .35 +
      Math.max(0, parent.income - parent.expenses) * .18;
  }, 0);
  const means = life.character.bank + life.wealth.savings + familyResources;
  return clamp(100 - means / Math.max(1, tuition) * 16);
}

function achievementsFor(life: Life, program: Program) {
  const skills = programCompetencies(program.id);
  const achievements = life.academic.achievements ?? [];
  const academic = achievements.filter(({ kind }) => kind === 'academic').length;
  const athletics = achievements.filter(({ club }) => club && schoolClub(club).category === 'Sports').length;
  const relevant = achievements.filter(({ club }) => club && skills.includes(schoolClub(club).skill)).length;
  return { academic, athletics, relevant };
}

function scholarshipStrength(life: Life, program: Program, kind: ScholarshipKind, grades: number, tuition: number) {
  const { smarts, athleticism, discipline } = life.character.attributes;
  const { academic, athletics, relevant } = achievementsFor(life, program);
  const need = financialNeed(life, tuition);
  const academicScore = grades * .55 + smarts * .25 + discipline * .12 + Math.min(13, academic * 4) + Math.min(5, relevant * 2);
  const athleticScore = athleticism * .55 + grades * .15 + discipline * .12 + Math.min(20, athletics * 7) + Math.min(5, relevant * 2);
  const needScore = need * .64 + grades * .23 + smarts * .10 + Math.min(6, academic + athletics + relevant);
  if (kind === 'academic') return academicScore;
  if (kind === 'athletic') return athleticScore;
  return needScore;
}

const requestKey = (id: string, kind: ScholarshipKind) => `scholarship:${id}:${kind}`;

export function scholarshipRequestIssue(life: Life, program: Program, id: string, kind: ScholarshipKind, grades: number, tuition: number) {
  if (!scholarshipKinds.includes(kind)) return 'Choose a scholarship type.';
  if (life.academic.scholarships.some(({ applicationId }) => applicationId === id)) return 'A scholarship has already been awarded for this place.';
  if (life.usedActions.includes(requestKey(id, kind))) return 'You already applied for this scholarship this year.';
  const { athleticism } = life.character.attributes;
  if (kind === 'academic' && grades < 57) return 'Academic scholarships require at least 57% Grades.';
  if (kind === 'athletic' && (athleticism < 47 || !achievementsFor(life, program).athletics)) {
    return 'Athletic scholarships require 47% Athleticism and a school sports achievement.';
  }
  if (kind === 'need-based' && financialNeed(life, tuition) < 38) return 'Your household resources are above the need-based limit.';
  return null;
}

export function applyForScholarship(life: Life, program: Program, id: string, kind: ScholarshipKind, grades: number, tuition: number) {
  life.usedActions.push(requestKey(id, kind));
  const score = scholarshipStrength(life, program, kind, grades, tuition) + npcRandom(life, requestKey(id, kind), life.year).integer(-12, 9);
  const threshold = Math.max(53, (program.scholarshipScore ?? 60) - (kind === 'academic' ? 3 : 5));
  const name = scholarshipLabels[kind];
  if (score < threshold) {
    recordNotice(life, 'school', 'Scholarship Declined', `My ${name} application for ${program.title} was declined.`);
    return;
  }
  const coverage = score >= Math.max(88, threshold + 23) ? 1 : score >= threshold + 14 ? .75 : score >= threshold + 7 ? .5 : .25;
  const annualAmount = Math.max(1, Math.round(tuition * coverage));
  life.academic.scholarships.push({ applicationId: id, programId: program.id, awardedYear: life.year, annualAmount, receivedTotal: 0, kind });
  recordNotice(life, 'school', coverage === 1 ? 'Full Scholarship Awarded' : 'Partial Scholarship Awarded',
    `I received a ${name} covering ${Math.round(coverage * 100)}% of tuition for ${program.title}.`);
}

export function reviewScholarship(life: Life, enrollment: Enrollment) {
  const award = scholarshipFor(life, enrollment.id);
  if (!award || !award.receivedTotal || award.awardedYear === life.year || enrollment.yearsCompleted + 1 >= enrollment.duration) return;
  const kind = award.kind ?? 'academic';
  const club = enrollment.extracurricular;
  const sports = club && schoolClub(club).category === 'Sports' && (enrollment.clubPerformance ?? 0) >= 53;
  const passes = kind === 'academic' ? enrollment.performance >= 63 && enrollment.attendance >= 64 :
    kind === 'athletic' ? (sports || life.character.attributes.athleticism >= 72) && enrollment.attendance >= 58 && enrollment.performance >= 50 :
      financialNeed(life, enrollment.tuition) >= 32 && enrollment.performance >= 48 && enrollment.attendance >= 55;
  const name = scholarshipLabels[kind];
  if (passes) {
    if (award.warningYear !== undefined) {
      delete award.warningYear;
      recordNotice(life, 'school', 'Scholarship Retained', `I met the renewal conditions for my ${name}.`);
    }
  } else if (award.warningYear === undefined) {
    award.warningYear = life.year;
    const reason = kind === 'academic' ? 'raise my Grades and attendance' : kind === 'athletic' ?
      'stay active in sports and keep up with classes' : 'meet the financial need and academic progress requirements';
    recordNotice(life, 'school', 'Scholarship Warning', `My ${name} remains in place for now. I must ${reason} by the next review.`);
  } else {
    award.endedYear = life.year;
    recordNotice(life, 'school', 'Scholarship Ended', `I did not meet the renewal conditions for my ${name}. I have to arrange the remaining tuition myself.`);
  }
}
