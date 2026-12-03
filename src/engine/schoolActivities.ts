import { clubOffered, isSchoolClubId, schoolClub } from '../data/schoolClubs.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import { recordNotice } from './eventNotices.ts';
import { recordFirstMeeting } from './introductions.ts';
import { record } from './journal.ts';
import { communicationCapacity, makeNpc, npcRandom } from './npcs.ts';
import { findContact, isSchoolStage } from './school.ts';
import type { AcademicAction, Enrollment } from './academicTypes.ts';
import type { Life } from './types.ts';

type ClubAction = Extract<AcademicAction, { type: 'school-club' }>;

export function schoolClubIssue(life: Life, action: ClubAction) {
  const enrollment = life.academic.enrollment;
  if (!enrollment || !isSchoolStage(enrollment.level)) return 'School clubs require an active school enrollment.';
  if (!isSchoolClubId(action.club)) return 'This activity is unavailable.';
  if (action.action === 'leave') return enrollment.extracurricular === action.club ? null : 'You are not a member.';
  if (action.action !== 'join' || !clubOffered(enrollment.level, action.club)) return 'This activity is not offered at your school stage.';
  if (enrollment.extracurricular === action.club) return 'You have already joined this activity.';
  if (enrollment.extracurricular) return 'Leave your current activity before joining another.';
  if (life.usedActions.includes(`school-tryout:${action.club}`)) return 'You can try out again next school year.';
  return null;
}

function introduceClubPeer(life: Life, enrollment: Enrollment, club: SchoolClubId) {
  const id = `npc-school-club-${enrollment.id}-${club}`;
  if (findContact(life, id) || !communicationCapacity(life)) return undefined;
  const peer = makeNpc(life, id, life.character.age, 'Acquaintance');
  life.social.people.push(peer);
  recordFirstMeeting(life, peer, `At school in ${schoolClub(club).name}`);
  return peer;
}

export function performSchoolClubAction(life: Life, { action, club }: ClubAction) {
  const enrollment = life.academic.enrollment!;
  const item = schoolClub(club);
  if (action === 'leave') {
    delete enrollment.extracurricular;
    recordNotice(life, 'school', 'Activity Left', `I left ${item.name}.`);
    return;
  }
  if (item.tryout !== undefined) {
    life.usedActions.push(`school-tryout:${club}`);
    const { health, discipline } = life.character.attributes;
    const readiness = health * .7 + discipline * .3 + npcRandom(life, `school-tryout:${club}`, life.year).integer(-8, 8);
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
  const consistent = enrollment.attendance >= 70 && life.character.attributes.health >= 45;
  record(life, 'school', consistent ? `I kept up with ${activity.name} this school year and made progress.` :
    `I stayed in ${activity.name}, though I struggled to attend regularly this year.`,
  consistent ? { [activity.benefit]: 1, happiness: activity.benefit === 'happiness' ? 2 : 1 } : undefined);
}
