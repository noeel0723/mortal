import { clubEntryMode, clubLeadershipTitle, clubOffered, isSchoolClubId, schoolClub } from '../data/schoolClubs.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { skillsForInterest } from './hobbies.ts';
import { discoverInterest } from './interests.ts';
import { hasMetPlayer, recordFirstMeeting } from './introductions.ts';
import { record } from './journal.ts';
import { hasAcademicMedicalAccommodation, medicalMobilityIssue } from './medicalFunction.ts';
import { communicationCapacity, ensureNpc, makeNpc, npcProfile, npcRandom } from './npcs.ts';
import { activeClubMembership, currentClass, enrollmentCity, findContact, isPeer, isSchoolStage, schoolClubMemberIds } from './school.ts';
import { relationshipMemory, successfulContact } from './relationships.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import type { AcademicAction, Enrollment, SchoolClubMembership } from './academicTypes.ts';
import type { Contact, Life, SchoolContact } from './types.ts';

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
  if (!clubOffered(enrollment.level, action.club)) {
    return isSchoolStage(enrollment.level) ? 'This activity is not offered at your school stage.' : 'This activity is not offered at your university.';
  }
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
  if (life.usedActions.includes(`school-tryout:${action.club}`)) {
    const yearLabel = isSchoolStage(enrollment.level) ? 'school year' : 'academic year';
    const mode = clubEntryMode(action.club);
    if (mode === 'application') return `You can apply again next ${yearLabel}.`;
    if (mode === 'audition') return `You can audition again next ${yearLabel}.`;
    if (mode === 'tryout') return `You can try out again next ${yearLabel}.`;
    return `You can enroll again next ${yearLabel}.`;
  }
  return null;
}

function legacyMembers(life: Life, enrollment: Enrollment, club: SchoolClubId) {
  return schoolClubMemberIds(enrollment, club).filter((id) => findContact(life, id)?.city === enrollmentCity(life, enrollment));
}

function clubInterest(life: Life, person: Contact, club: SchoolClubId) {
  const { skill, category } = schoolClub(club);
  return npcProfile(life, person).interests.some((interest) => skillsForInterest(interest).includes(skill) ||
    (category === 'Academic Clubs' && ['reading', 'chess'].includes(interest)) ||
    (category === 'Arts & Creative' && ['music', 'sketching', 'photography'].includes(interest)));
}

function membership(life: Life, enrollment: Enrollment, club: SchoolClubId, joined = false): SchoolClubMembership {
  const existing = activeClubMembership(life, enrollment);
  if (existing) return existing;
  const record: SchoolClubMembership = { club, enrollmentId: enrollment.id, institutionId: enrollment.institutionId,
    members: legacyMembers(life, enrollment, club), ...(joined && { startedYear: life.year }) };
  (life.academic.clubHistory ??= []).push(record);
  return record;
}

function populateClub(life: Life, enrollment: Enrollment, club: SchoolClubId, joined = false) {
  const history = membership(life, enrollment, club, joined);
  const city = enrollmentCity(life, enrollment);
  const activity = schoolClub(club);
  const classmates = currentClass(life).filter((person) => person.alive && person.city === city && hasMetPlayer(life, person.id));
  const last = life.academic.clubHistory?.findLast((item) => item.ended && item.club === club &&
    item.enrollmentId === enrollment.id && item.institutionId === enrollment.institutionId);
  const clubId = `${enrollment.id}-${enrollment.institutionId}-${club}`.toLowerCase().replaceAll(/[^a-z0-9-]/g, '-');
  const activeMembers = history.members.filter((id) => {
    const person = findContact(life, id);
    return person?.alive && person.city === city;
  });
  const interested = classmates.filter((person) => isPeer(person) && clubInterest(life, person, club));
  for (const id of [...new Set([...(last?.members ?? []), ...interested.map((person) => person.id)])]) {
    if (activeMembers.length >= 2) break;
    const person = findContact(life, id);
    if (person?.alive && person.city === city && !history.members.includes(id)) {
      history.members.push(id);
      activeMembers.push(id);
    }
  }
  let introduced: Contact | undefined;
  for (let index = 1; activeMembers.length < 3 && index <= history.members.length + 3; index++) {
    const id = `npc-school-club-${clubId}-${index}`;
    const returning = findContact(life, id);
    if (returning) {
      if (returning.alive && returning.city === city && !history.members.includes(id)) {
        history.members.push(id);
        activeMembers.push(id);
      }
      continue;
    }
    if (!communicationCapacity(life)) break;
    const peer = makeNpc(life, id, life.character.age, 'Acquaintance', undefined, { city });
    life.social.people.push(peer);
    recordFirstMeeting(life, peer, `At ${isSchoolStage(enrollment.level) ? 'school' : 'university'} in ${activity.name}`);
    history.members.push(id);
    activeMembers.push(id);
    introduced ??= peer;
  }
  const currentAdviser = findContact(life, history.adviser);
  if (currentAdviser?.alive && currentAdviser.city === city) return introduced;
  const faculty = classmates.find((person) => !isPeer(person) && clubInterest(life, person, club));
  const adviserBase = `npc-school-adviser-${clubId}`;
  const returning = findContact(life, last?.adviser ?? adviserBase);
  if (faculty || (returning?.alive && returning.city === city)) {
    history.adviser = faculty?.id ?? returning!.id;
  } else {
    let adviserId = adviserBase;
    for (let suffix = 2; findContact(life, adviserId); suffix++) adviserId = `${adviserBase}-${suffix}`;
    const adviser: SchoolContact = { ...makeNpc(life, adviserId, npcRandom(life, adviserId).integer(28, 53), 'Acquaintance', undefined, { city }),
      city, role: isSchoolStage(enrollment.level) ? 'Teacher' : 'Professor', stage: enrollment.level,
      ...(enrollment.id !== enrollment.programId || !isSchoolStage(enrollment.level) ? { cohortId: enrollment.id } : {}),
      occupation: activity.category === 'Sports' ? `${activity.name} Coach` : `${activity.name} Adviser`, clubAdviser: club };
    life.schoolContacts.push(adviser);
    recordFirstMeeting(life, adviser, `As my adviser for ${activity.name}`);
    const profile = ensureNpc(life, adviser);
    profile.interests = [activity.skill, profile.interests.find((interest) => interest !== activity.skill)!];
    history.adviser = adviser.id;
  }
  return introduced;
}

export function schoolClubRoster(life: Life, enrollment: Enrollment) {
  const club = enrollment.extracurricular;
  const history = activeClubMembership(life, enrollment);
  const city = enrollmentCity(life, enrollment);
  const ids = history?.members ?? (club ? legacyMembers(life, enrollment, club) : []);
  const peers = ids.flatMap((id) => {
    const person = findContact(life, id);
    return person?.alive && person.city === city ? [person] : [];
  });
  const adviser = findContact(life, history?.adviser);
  return { adviser: adviser?.alive && adviser.city === city ? adviser : undefined, peers };
}

export function closeSchoolClubMembership(life: Life, enrollment: Enrollment, reason: NonNullable<SchoolClubMembership['ended']>['reason']) {
  if (!enrollment.extracurricular) return;
  const entry = membership(life, enrollment, enrollment.extracurricular);
  entry.ended = { year: life.year, reason, performance: schoolClubPerformance(life, enrollment),
    activeYears: enrollment.clubYears ?? 0, ...(enrollment.clubLeader && { leader: true }) };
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
  const mode = clubEntryMode(club);
  const institution = isSchoolStage(enrollment.level) ? 'school' : 'university';
  if (action === 'leave') {
    closeSchoolClubMembership(life, enrollment, 'left');
    delete enrollment.extracurricular;
    delete enrollment.clubYears;
    delete enrollment.clubLeader;
    delete enrollment.clubPerformance;
    const leaveTitle = mode === 'tryout' ? 'Left Team' : mode === 'application' ? 'Left Council' :
      mode === 'audition' ? 'Left Band' : item.category === 'Sports' ? 'Activity Left' : 'Club Left';
    const leaveStory = mode === 'tryout' ? `I left the ${institution} ${item.name.toLowerCase()} team.` : `I left ${item.name}.`;
    recordNotice(life, 'school', leaveTitle, leaveStory);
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
    populateClub(life, enrollment, club);
    const title = club === 'council' ? 'Extra Council Work' : 'Extra Practice';
    const story = club === 'council'
      ? (count ? `I put in extra work for ${item.name} again. Fatigue made it harder to stay sharp this time.`
        : `I put in extra work for ${item.name}.`)
      : (count ? `I practiced ${item.name} again. Fatigue made it harder to improve this time.`
        : `I put in extra practice for ${item.name}.`);
    const notice = recordNotice(life, 'school', title, story,
      { stress: 2 + count, health: physical && count === 2 ? -1 : 0 });
    notice.meter = resultMeter('Performance', before, enrollment.clubPerformance);
    discoverInterest(life, club === 'science' ? 'subject:science' : `hobby:${item.skill}`, gain >= 4 ? 'enjoyed' : 'quiet', club);
    return;
  }
  if (item.tryout !== undefined) {
    life.usedActions.push(`school-tryout:${club}`);
    const readiness = activityReadiness(life, club) + npcRandom(life, `school-tryout:${club}`, life.year).integer(-8, 8);
    if (readiness < item.tryout) {
      if (mode === 'application') {
        recordNotice(life, 'school', 'Application Result', `I applied for ${item.name} at my ${institution}, but my application wasn’t selected this year.`);
      } else if (mode === 'audition') {
        recordNotice(life, 'school', 'Audition Result', `I auditioned for ${item.name}, but wasn’t selected for a spot this year.`);
      } else {
        recordNotice(life, 'school', 'Tryout Result', `I tried out for the ${institution} ${item.name.toLowerCase()} team, but didn’t make the roster this year.`);
      }
      return;
    }
  }
  enrollment.extracurricular = club;
  enrollment.clubPerformance = schoolClubPerformance(life, enrollment);
  const peer = populateClub(life, enrollment, club, true);
  if (mode === 'application') {
    recordNotice(life, 'school', 'Application Accepted',
      `My application for ${item.name} at my ${institution} was accepted.${peer ? ` I met ${peer.name} at our first meeting.` : ''}`);
  } else if (mode === 'audition') {
    recordNotice(life, 'school', 'Audition Accepted',
      `I passed my audition and joined ${item.name}.${peer ? ` I met ${peer.name} at our first rehearsal.` : ''}`);
  } else if (mode === 'tryout') {
    recordNotice(life, 'school', 'Made the Team',
      `I made the ${institution} ${item.name.toLowerCase()} team after tryouts.${peer ? ` I met ${peer.name} at our first practice.` : ''}`);
  } else {
    recordNotice(life, 'school', item.category === 'Sports' ? 'Activity Joined' : 'Club Joined',
      `I joined ${item.name} at my ${institution}.${peer ? ` I met ${peer.name} at our first session.` : ''}`);
  }
}

export function settleSchoolClub(life: Life, enrollment: Enrollment, completedActions: readonly string[] = life.usedActions) {
  const club = enrollment.extracurricular;
  if (!club) return;
  const activity = schoolClub(club);
  const isSchool = isSchoolStage(enrollment.level);
  const medicalPause = hasAcademicMedicalAccommodation(life) ||
    (activity.category === 'Sports' && !!medicalMobilityIssue(life, 9));
  const consistent = enrollment.attendance >= 68 && life.character.attributes.health >= 45 && !medicalPause;
  const practice = practiceCount(completedActions, enrollment, club);
  const before = schoolClubPerformance(life, enrollment);
  enrollment.clubPerformance = Math.max(0, Math.min(100, before + (consistent ? 2 + practice : medicalPause ? 0 : -4)));
  populateClub(life, enrollment, club);
  record(life, 'school', consistent
    ? `I kept up with ${activity.name} this ${isSchool ? 'school' : 'academic'} year and made progress.`
    : medicalPause
      ? `I stepped back from ${activity.name} this ${isSchool ? 'school' : 'academic'} year while recovering.`
      : `I stayed in ${activity.name}, though I struggled to attend regularly this year.`,
  consistent ? { [activity.benefit]: 1, happiness: activity.benefit === 'happiness' ? 2 : 1 } : undefined);
  if (!consistent) return;
  const years = (enrollment.clubYears ?? 0) + 1;
  enrollment.clubYears = years;
  incidentalPractice(life, activity.skill, enrollment.clubLeader ? 3 : 2, 55);
  const [peer] = schoolClubRoster(life, enrollment).peers;
  if (peer) {
    successfulContact(life, peer);
    relationshipMemory(life, peer.id, 'experience', 3);
  }
  const quality = enrollment.clubPerformance * .65 + activityReadiness(life, club) * .35 +
    npcRandom(life, `activity-result:${club}`, life.year).integer(-9, 9);
  const event = club === 'council' ? `${isSchool ? 'school' : 'university'} student assembly` :
    club === 'track' ? 'track meet' :
    club === 'swimming' ? 'swim meet' :
    activity.category === 'Sports' ? 'season match' :
    activity.category === 'Academic Clubs' ? `${isSchool ? 'interschool' : 'intercollegiate'} competition` :
    club === 'band' || club === 'music' ? `${isSchool ? 'school' : 'university'} concert` :
    `${isSchool ? 'school' : 'university'} showcase`;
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
