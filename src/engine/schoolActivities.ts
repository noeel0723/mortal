import { institutionById } from '../data/academics.ts';
import { clubLeadershipTitle, clubOffered, isSchoolClubId, schoolClub } from '../data/schoolClubs.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import { recordNotice } from './eventNotices.ts';
import { recordFirstMeeting } from './introductions.ts';
import { record } from './journal.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { communicationCapacity, makeNpc, npcRandom } from './npcs.ts';
import { findContact, isSchoolStage } from './school.ts';
import { relationshipMemory, successfulContact } from './relationships.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import type { AcademicAction, Enrollment } from './academicTypes.ts';
import type { Life } from './types.ts';

type ClubAction = Extract<AcademicAction, { type: 'school-club' }>;

export function schoolClubIssue(life: Life, action: ClubAction) {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return 'Activities require an active enrollment.';
  if (!isSchoolClubId(action.club)) return 'This activity is unavailable.';
  if (action.action === 'leave') return enrollment.extracurricular === action.club ? null : 'You are not a member.';
  if (action.action !== 'join' || !clubOffered(enrollment.level, action.club)) return 'This activity is not offered at your school stage.';
  if (enrollment.yearsFunded <= enrollment.yearsCompleted) return 'Pay this year’s tuition to attend.';
  if (schoolClub(action.club).category === 'Sports') {
    if (life.character.attributes.health < 40) return 'Your health is too low for this sport right now.';
    const issue = medicalMobilityIssue(life, 9);
    if (issue) return issue;
  }
  if (enrollment.extracurricular === action.club) return 'You have already joined this activity.';
  if (enrollment.extracurricular) return 'Leave your current activity before joining another.';
  if (life.usedActions.includes(`school-tryout:${action.club}`)) return 'You can try out again next school year.';
  return null;
}

function introduceClubPeer(life: Life, enrollment: Enrollment, club: SchoolClubId) {
  const id = `npc-school-club-${enrollment.id}-${club}`;
  if (findContact(life, id) || !communicationCapacity(life)) return undefined;
  const peer = makeNpc(life, id, life.character.age, 'Acquaintance');
  peer.city = institutionById.get(enrollment.institutionId)?.city ?? life.character.city;
  life.social.people.push(peer);
  recordFirstMeeting(life, peer, `At ${isSchoolStage(enrollment.level) ? 'school' : 'university'} in ${schoolClub(club).name}`);
  return peer;
}

function activityReadiness(life: Life, club: SchoolClubId) {
  const item = schoolClub(club);
  const attributes = life.character.attributes;
  return attributes[item.aptitude] * .38 + attributes.health * .20 + attributes.discipline * .20 +
    attributes.charisma * .12 + skillAt(life, item.skill).proficiency * .10;
}

export function performSchoolClubAction(life: Life, { action, club }: ClubAction) {
  const enrollment = life.academic.enrollment!;
  const item = schoolClub(club);
  if (action === 'leave') {
    delete enrollment.extracurricular;
    delete enrollment.clubYears;
    delete enrollment.clubLeader;
    recordNotice(life, 'school', 'Activity Left', `I left ${item.name}.`);
    return;
  }
  if (item.tryout !== undefined) {
    life.usedActions.push(`school-tryout:${club}`);
    const readiness = activityReadiness(life, club) + npcRandom(life, `school-tryout:${club}`, life.year).integer(-8, 8);
    if (readiness < item.tryout) {
      recordNotice(life, 'school', 'Tryout Result', `I tried out for ${item.name}, but didn’t make the team this year.`);
      return;
    }
  }
  enrollment.extracurricular = club;
  const peer = introduceClubPeer(life, enrollment, club);
  const intro = item.tryout === undefined ? `I joined ${item.name}.` : `I made the ${item.name} team after tryouts.`;
  recordNotice(life, 'school', 'Activity Joined', `${intro}${peer ? ` I met ${peer.name} at our first session.` : ''}`);
}

export function settleSchoolClub(life: Life, enrollment: Enrollment) {
  const club = enrollment.extracurricular;
  if (!club) return;
  const activity = schoolClub(club);
  const consistent = enrollment.attendance >= 68 && life.character.attributes.health >= 45 &&
    (activity.category !== 'Sports' || !medicalMobilityIssue(life, 9));
  record(life, 'school', consistent ? `I kept up with ${activity.name} this school year and made progress.` :
    `I stayed in ${activity.name}, though I struggled to attend regularly this year.`,
  consistent ? { [activity.benefit]: 1, happiness: activity.benefit === 'happiness' ? 2 : 1 } : undefined);
  if (!consistent) return;
  const years = (enrollment.clubYears ?? 0) + 1;
  enrollment.clubYears = years;
  incidentalPractice(life, activity.skill, enrollment.clubLeader ? 3 : 2, 55);
  const peer = findContact(life, `npc-school-club-${enrollment.id}-${club}`);
  if (peer?.alive) {
    successfulContact(life, peer);
    relationshipMemory(life, peer.id, 'experience', 3);
  }
  const quality = activityReadiness(life, club) + years * 5 + npcRandom(life, `activity-result:${club}`, life.year).integer(-6, 6);
  const leadership = years >= 2 && quality >= 68 && !enrollment.clubLeader && life.character.age >= 12;
  if (!leadership && quality < 58) return;
  const title = leadership ? `${activity.name} ${clubLeadershipTitle(club)}` :
    activity.category === 'Sports' ? `${activity.name} Team Award` : `${activity.name} Achievement`;
  if (leadership) {
    enrollment.clubLeader = true;
    incidentalPractice(life, 'leadership', 2, 55);
  }
  (life.academic.achievements ??= []).push({ kind: 'extracurricular', title, year: life.year,
    institutionId: enrollment.institutionId, programId: enrollment.programId, club });
  recordNotice(life, 'school', title, leadership ? `After ${years} active years, I was chosen to lead ${activity.name}.` :
    `My work in ${activity.name} earned recognition at the end of the school year.`, { happiness: 3, reputation: 1 });
}
