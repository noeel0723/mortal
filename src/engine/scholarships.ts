import type { Program } from '../data/academics.ts';
import { schoolClub, schoolClubs } from '../data/schoolClubs.ts';
import { weightedAchievementBreakdown } from './academics.ts';
import { scholarshipKinds } from './academicTypes.ts';
import type { Enrollment, ScholarshipKind } from './academicTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp } from './journal.ts';
import { caregiverAvailable } from './legalStatus.ts';
import { hasAcademicMedicalAccommodation, medicalMobilityIssue } from './medicalFunction.ts';
import { isParent, npcProfile, npcRandom } from './npcs.ts';
import { communicationEnded } from './relationships.ts';
import { skillAt } from './skills.ts';
import type { Life } from './types.ts';

export const scholarshipLabels: Record<ScholarshipKind, string> = {
  academic: 'Academic Scholarship', athletic: 'Athletic Scholarship', 'need-based': 'Need-Based Scholarship',
};

const sportsClubSkills = Object.values(schoolClubs)
  .filter(({ category }) => category === 'Sports')
  .map(({ skill }) => skill);

export function scholarshipFor(life: Life, applicationId: string) {
  return life.academic.scholarships.find((item) => item.applicationId === applicationId && item.endedYear === undefined);
}

function topSportsSkill(life: Life) {
  return sportsClubSkills.reduce((best, id) => Math.max(best, skillAt(life, id).proficiency), 0);
}

function hasActiveSportsClub(life: Life, enrollment?: Enrollment | null) {
  const club = enrollment?.extracurricular;
  return !!club && schoolClub(club).category === 'Sports';
}

function financialNeed(life: Life, tuition: number) {
  const independent = life.character.age >= 23 && life.property.residence !== 'family';
  const familyResources = independent ? 0 : life.family
    .filter((person) => person.alive && isParent(life, person.id) && caregiverAvailable(life, person) &&
      !communicationEnded(life, person.id) && person.bond.trust >= 25)
    .reduce((resources, person) => {
      const parent = npcProfile(life, person);
      const supportFactor = Math.max(.35, Math.min(1, (person.bond.trust + person.bond.affection) / 200));
      const disposable = Math.max(0, parent.savings - parent.commitments) * .28 +
        Math.max(0, parent.income - parent.expenses) * .15;
      return resources + disposable * supportFactor;
    }, 0);
  const debtBurden = life.wealth.loans
    .filter(({ status }) => status !== 'paid')
    .reduce((sum, loan) => sum + (loan.balance + loan.interestDue) * .25, 0);
  const playerMeans = Math.max(0, life.character.bank + life.wealth.savings - debtBurden);
  const means = playerMeans + familyResources;
  return clamp(Math.round(100 - means / Math.max(1, tuition) * 16));
}

function youthDevelopmentBonus(life: Life) {
  const bYouth = life.sports?.basketball?.youth ?? life.sports?.basketball?.youthHistory?.findLast((entry) => entry.reason === 'graduated' || entry.rating >= 55);
  const fAcademy = life.sports?.football?.academy ?? life.sports?.football?.academyHistory?.findLast((entry) => entry.reason === 'graduated' || entry.rating >= 55);
  const best = Math.max(bYouth?.rating ?? 0, fAcademy?.rating ?? 0);
  return best >= 45 ? Math.min(5, Math.round((best - 40) / 10)) : 0;
}

function scholarshipStrength(life: Life, program: Program, kind: ScholarshipKind, grades: number, tuition: number) {
  const { smarts, athleticism, discipline } = life.character.attributes;
  const { academic, athletics, relevant } = weightedAchievementBreakdown(life, program);
  const enrollment = life.academic.enrollment?.programId === program.id ? life.academic.enrollment : null;
  const attendance = enrollment?.attendance ?? 82;
  const sportsSkill = topSportsSkill(life);
  const activeSports = hasActiveSportsClub(life, enrollment);
  const need = financialNeed(life, tuition);
  const academicScore = grades * .46 + discipline * .18 + smarts * .16 + attendance * .10 +
    Math.min(12, academic * 2.2) + Math.min(4, relevant * 1.4);
  const athleticScore = athleticism * .42 + sportsSkill * .22 + grades * .12 + discipline * .10 +
    Math.min(14, athletics * 3) + (activeSports ? 4 : 0) + youthDevelopmentBonus(life) + Math.min(4, relevant * 1.4);
  const needScore = need * .60 + grades * .22 + discipline * .10 + smarts * .08;
  if (kind === 'academic') return academicScore;
  if (kind === 'athletic') return athleticScore;
  return needScore;
}

const requestKey = (id: string, kind: ScholarshipKind) => `scholarship:${id}:${kind}`;

export function scholarshipRequestIssue(life: Life, program: Program, id: string, kind: ScholarshipKind, grades: number, tuition: number) {
  if (!scholarshipKinds.includes(kind)) return 'Choose a scholarship type.';
  if (tuition <= 0) return 'This program has no tuition to cover.';
  if (life.academic.scholarships.some(({ applicationId }) => applicationId === id)) return 'A scholarship has already been awarded for this place.';
  if (life.usedActions.includes(requestKey(id, kind))) return 'You already applied for this scholarship this year.';
  const { athleticism } = life.character.attributes;
  const enrollment = life.academic.enrollment?.programId === program.id ? life.academic.enrollment : null;
  const accommodated = hasAcademicMedicalAccommodation(life);
  if (kind === 'academic') {
    if (grades < 57) return 'Academic scholarships require at least 57% Grades.';
    if (enrollment && enrollment.attendance < 60 && !accommodated) return 'Academic scholarships require at least 60% attendance.';
  }
  if (kind === 'athletic') {
    const hasSportsRecord = (life.academic.achievements ?? []).some(({ club }) => club && schoolClub(club).category === 'Sports') ||
      hasActiveSportsClub(life, enrollment) ||
      youthDevelopmentBonus(life) > 0 ||
      topSportsSkill(life) >= 40;
    if (athleticism < 47 || !hasSportsRecord) {
      return 'Athletic scholarships require 47% Athleticism and sports participation, skill, or an athletic achievement.';
    }
  }
  if (kind === 'need-based') {
    if (financialNeed(life, tuition) < 38) return 'Your household resources are above the need-based limit.';
    if (grades < 48) return 'Need-based scholarships require at least 48% Grades.';
  }
  return null;
}

export function applyForScholarship(life: Life, program: Program, id: string, kind: ScholarshipKind, grades: number, tuition: number) {
  life.usedActions.push(requestKey(id, kind));
  const score = scholarshipStrength(life, program, kind, grades, tuition) + npcRandom(life, requestKey(id, kind), life.year).integer(-10, 8);
  const threshold = Math.max(53, (program.scholarshipScore ?? 60) - (kind === 'academic' ? 3 : 5));
  const name = scholarshipLabels[kind];
  if (score < threshold) {
    recordNotice(life, 'school', 'Scholarship Declined', `My ${name} application for ${program.title} was declined.`);
    return;
  }
  const coverage = score >= Math.max(86, threshold + 22) ? 1 : score >= threshold + 13 ? .75 : score >= threshold + 6 ? .5 : .25;
  const annualAmount = Math.min(tuition, Math.max(1, Math.round(tuition * coverage)));
  life.academic.scholarships.push({ applicationId: id, programId: program.id, awardedYear: life.year, annualAmount, receivedTotal: 0, kind });
  recordNotice(life, 'school', coverage === 1 ? 'Full Scholarship Awarded' : 'Partial Scholarship Awarded',
    `I received a ${name} covering ${Math.round(coverage * 100)}% of tuition for ${program.title}.`);
}

export function reviewScholarship(life: Life, enrollment: Enrollment) {
  const award = scholarshipFor(life, enrollment.id);
  if (!award || !award.receivedTotal || award.awardedYear === life.year || enrollment.yearsCompleted + 1 >= enrollment.duration) return;
  const kind = award.kind ?? 'academic';
  const accommodated = hasAcademicMedicalAccommodation(life, true);
  const sportsMedicalWaiver = accommodated || !!medicalMobilityIssue(life, 9);
  const activeSports = hasActiveSportsClub(life, enrollment) && (enrollment.clubPerformance ?? 0) >= 48;
  const passes = kind === 'academic'
    ? enrollment.performance >= 63 && (enrollment.attendance >= 64 || accommodated) && life.character.attributes.discipline >= 38
    : kind === 'athletic'
      ? (activeSports || sportsMedicalWaiver) && (enrollment.attendance >= 58 || accommodated) && enrollment.performance >= 50
      : financialNeed(life, enrollment.tuition) >= 30 && enrollment.performance >= 48 && (enrollment.attendance >= 55 || accommodated);
  const name = scholarshipLabels[kind];
  if (passes) {
    if (award.warningYear !== undefined) {
      delete award.warningYear;
      recordNotice(life, 'school', 'Scholarship Retained', `I met the renewal requirements and kept my ${name}.`);
    }
  } else if (award.warningYear === undefined) {
    award.warningYear = life.year;
    const reason = kind === 'academic'
      ? 'raise my Grades, attendance, and discipline'
      : kind === 'athletic'
        ? 'stay active in a school sport and keep up with my classes'
        : 'meet the financial need and academic progress requirements';
    recordNotice(life, 'school', 'Scholarship Warning', `My ${name} is on warning. I need to ${reason} before the next annual review.`);
  } else {
    award.endedYear = life.year;
    recordNotice(life, 'school', 'Scholarship Ended', `My ${name} was discontinued after another year below the renewal requirements. I must arrange future tuition myself.`);
  }
}
