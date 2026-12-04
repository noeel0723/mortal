import { institutionById } from '../data/academics.ts';
import { clubLeadershipTitle, clubOffered, isSchoolClubId, schoolClub } from '../data/schoolClubs.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { recordFirstMeeting } from './introductions.ts';
import { record } from './journal.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { communicationCapacity, makeNpc, npcRandom } from './npcs.ts';
import { currentClass, findContact, isPeer, isSchoolStage, schoolClubMemberIds } from './school.ts';
import { relationshipMemory, successfulContact } from './relationships.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import type { AcademicAction, Enrollment } from './academicTypes.ts';
import type { Contact, Life } from './types.ts';

type ClubAction = Extract<AcademicAction, { type: 'school-club' }>;
const practiceGains = [8, 5, 2] as const;
const practiceKey = (enrollment: Enrollment, club: SchoolClubId) => `school-practice:${enrollment.id}:${club}`;
const practiceCount = (actions: readonly string[], enrollment: Enrollment, club: SchoolClubId) =>
  actions.filter((key) => key === practiceKey(enrollment, club)).length;

export function schoolClubIssue(life: Life, action: ClubAction) {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return 'Activities require an active enrollment.';
  if (!isSchoolClubId(action.club)) return 'This activity is unavailable.';
  if (action.action === 'leave') return enrollment.extracurricular === action.club ? null : 'You are not a member.';
  if (!clubOffered(enrollment.level, action.club)) return 'This activity is not offered at your school stage.';
  if (enrollment.yearsFunded <= enrollment.yearsCompleted) return 'Pay this year’s tuition to attend.';
  if (action.action === 'practice') {
    if (enrollment.extracurricular !== action.club) return 'You are not a member.';
    if (practiceCount(life.usedActions, enrollment, action.club) >= practiceGains.length) return 'You have finished your extra practice for this year.';
    if (life.character.attributes.health < 35 || life.character.attributes.stress >= 90) return 'You need to recover before taking on extra practice.';
    return medicalMobilityIssue(life, schoolClub(action.club).category === 'Sports' ? 9 : 4);
  }
  if (action.action !== 'join') return 'This activity action is unavailable.';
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

function introduceClubPeers(life: Life, enrollment: Enrollment, club: SchoolClubId) {
  const peers: Contact[] = [];
  for (const id of schoolClubMemberIds(enrollment, club)) {
    if (findContact(life, id) || !communicationCapacity(life)) continue;
    const peer = makeNpc(life, id, life.character.age, 'Acquaintance');
    peer.city = institutionById.get(enrollment.institutionId)?.city ?? life.character.city;
    life.social.people.push(peer);
    recordFirstMeeting(life, peer, `At ${isSchoolStage(enrollment.level) ? 'school' : 'university'} in ${schoolClub(club).name}`);
    peers.push(peer);
  }
  return peers;
}

export function schoolClubRoster(life: Life, enrollment: Enrollment) {
  const club = enrollment.extracurricular;
  const classmates = currentClass(life).filter((person) => person.alive);
  const peers = club ? schoolClubMemberIds(enrollment, club).flatMap((id) => {
    const person = findContact(life, id);
    return person?.alive ? [person] : [];
  }) : [];
  return { adviser: classmates.find((person) => !isPeer(person)), peers: [...peers, ...classmates.filter(isPeer)].slice(0, 3) };
}

function activityReadiness(life: Life, club: SchoolClubId) {
  const item = schoolClub(club);
  const attributes = life.character.attributes;
  return attributes[item.aptitude] * .38 + attributes.health * .20 + attributes.discipline * .20 +
    attributes.charisma * .12 + skillAt(life, item.skill).proficiency * .10;
}

export function schoolClubPerformance(life: Life, enrollment: Enrollment) {
  return enrollment.clubPerformance ?? (enrollment.extracurricular ? Math.round(activityReadiness(life, enrollment.extracurricular) * .75) : 0);
}

export function performSchoolClubAction(life: Life, { action, club }: ClubAction) {
  const enrollment = life.academic.enrollment!;
  const item = schoolClub(club);
  if (action === 'leave') {
    delete enrollment.extracurricular;
    delete enrollment.clubYears;
    delete enrollment.clubLeader;
    delete enrollment.clubPerformance;
    recordNotice(life, 'school', 'Activity Left', `I left ${item.name}.`);
    return;
  }
  if (action === 'practice') {
    const count = practiceCount(life.usedActions, enrollment, club);
    const before = schoolClubPerformance(life, enrollment);
    const gain = Math.round(practiceGains[count]! * (.75 + activityReadiness(life, club) / 160));
    enrollment.clubPerformance = Math.min(100, before + gain);
    life.usedActions.push(practiceKey(enrollment, club));
    const physical = item.category === 'Sports' || club === 'dance';
    enrollment.stress = Math.min(100, enrollment.stress + count + 1);
    incidentalPractice(life, item.skill, 3 - count, 60);
    introduceClubPeers(life, enrollment, club);
    const notice = recordNotice(life, 'school', 'Extra Practice', count ?
      `I practiced ${item.name} again. Fatigue made it harder to improve this time.` : `I put in extra practice for ${item.name}.`,
    { stress: 2 + count, health: physical && count === 2 ? -1 : 0 });
    notice.meter = resultMeter('Performance', before, enrollment.clubPerformance);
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
  enrollment.clubPerformance = schoolClubPerformance(life, enrollment);
  const [peer] = introduceClubPeers(life, enrollment, club);
  const intro = item.tryout === undefined ? `I joined ${item.name}.` : `I made the ${item.name} team after tryouts.`;
  recordNotice(life, 'school', 'Activity Joined', `${intro}${peer ? ` I met ${peer.name} at our first session.` : ''}`);
}

export function settleSchoolClub(life: Life, enrollment: Enrollment, completedActions: readonly string[] = life.usedActions) {
  const club = enrollment.extracurricular;
  if (!club) return;
  const activity = schoolClub(club);
  const consistent = enrollment.attendance >= 68 && life.character.attributes.health >= 45 &&
    (activity.category !== 'Sports' || !medicalMobilityIssue(life, 9));
  const practice = practiceCount(completedActions, enrollment, club);
  const before = schoolClubPerformance(life, enrollment);
  enrollment.clubPerformance = Math.max(0, Math.min(100, before + (consistent ? 2 + practice : -4)));
  introduceClubPeers(life, enrollment, club);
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
  const quality = enrollment.clubPerformance * .65 + activityReadiness(life, club) * .35 +
    npcRandom(life, `activity-result:${club}`, life.year).integer(-9, 9);
  const event = activity.category === 'Sports' ? 'season match' : activity.category === 'Academic Clubs' ? 'interschool competition' : 'school showcase';
  const award = (title: string, message: string) => {
    (life.academic.achievements ??= []).push({ kind: 'extracurricular', title, year: life.year,
      institutionId: enrollment.institutionId, programId: enrollment.programId, club });
    recordNotice(life, 'school', title, message, { happiness: 3, reputation: 1 });
  };
  if (quality >= 66) {
    award(`${activity.name} ${activity.category === 'Sports' ? 'Team Award' : 'Distinction'}`,
      `I represented ${activity.name} at the ${event} and earned an award.`);
  } else {
    record(life, 'school', quality >= 46 ? `I represented ${activity.name} at the ${event} and completed my part.` :
      `I took part in the ${event} with ${activity.name}, but struggled under pressure.`,
    quality >= 46 ? { happiness: 1 } : { stress: 2, happiness: -1 });
  }
  if (years >= 2 && quality >= 72 && !enrollment.clubLeader && life.character.age >= 12) {
    enrollment.clubLeader = true;
    incidentalPractice(life, 'leadership', 2, 55);
    award(`${activity.name} ${clubLeadershipTitle(club)}`, `After ${years} active years, I was chosen to lead ${activity.name}.`);
  }
}
