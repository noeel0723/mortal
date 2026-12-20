import { programAdmissionAge, programById } from '../data/academics.ts';
import { policyForCity, schoolStartAges } from '../data/nationalPolicies.ts';
import {
  clubDisplayName, clubEntryMode, clubInstitutionNoun, clubLeadershipTitle, clubOffered, isSchoolClubId, schoolClub,
} from '../data/schoolClubs.ts';
import { talentClubBonus } from '../data/talents.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { skillsForInterest } from './hobbies.ts';
import { discoverInterest } from './interests.ts';
import { hasMetPlayer, recordFirstMeeting } from './introductions.ts';
import { clamp, record } from './journal.ts';
import { physicalHealthMarkers, physicalTrainingLoad, trainingFatigueIssue } from './lifestyleState.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { hasAcademicMedicalAccommodation, isHospitalized, medicalMobilityIssue } from './medicalFunction.ts';
import { communicationCapacity, ensureNpc, makeNpc, npcProfile, npcRandom } from './npcs.ts';
import { activeClubMembership, currentClass, enrollmentCity, findContact, isPeer, isSchoolStage, schoolClubMemberIds } from './school.ts';
import { relationshipMemory, successfulContact } from './relationships.ts';
import { incidentalPractice, skillAt } from './skills.ts';
import { pickStoryTemplate } from './stories.ts';
import type { StoryTemplate } from './stories.ts';
import type { AcademicAction, AcademicLevel, Enrollment, SchoolClubMembership } from './academicTypes.ts';
import type { Contact, Effect, Life, SchoolContact } from './types.ts';

type ClubAction = Extract<AcademicAction, { type: 'school-club' }>;
const practiceGains = [8, 5, 2] as const;
const practicePrefix = 'school-practice:';
const practiceKey = (enrollment: Enrollment, club: SchoolClubId) => `${practicePrefix}${enrollment.id}:${club}`;
const totalPracticeCount = (actions: readonly string[]) =>
  actions.filter((key) => key.startsWith(practicePrefix)).length;
const clubPracticeCount = (actions: readonly string[], enrollment: Enrollment, club: SchoolClubId) =>
  actions.filter((key) => key === practiceKey(enrollment, club)).length;

function isPhysicalClub(club: SchoolClubId) {
  return schoolClub(club).category === 'Sports' || club === 'dance';
}

function clubMobilityRequirement(club: SchoolClubId) {
  if (schoolClub(club).category === 'Sports') return 9;
  if (club === 'dance') return 7;
  return 0;
}

export function schoolClubIssue(life: Life, action: ClubAction) {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return 'Activities require an active enrollment.';
  if (!isSchoolClubId(action.club)) return 'This activity is unavailable.';
  if (action.action === 'leave') return enrollment.extracurricular === action.club ? null : 'You are not a member.';
  if (!clubOffered(enrollment.level, action.club, enrollment.programId)) {
    const noun = clubInstitutionNoun(enrollment.level, enrollment.programId);
    return isSchoolStage(enrollment.level)
      ? 'This activity is not offered at your school stage.'
      : `This activity is not offered at your ${noun}.`;
  }
  if (enrollment.yearsFunded <= enrollment.yearsCompleted) return 'Pay this year’s tuition to attend.';
  const activity = schoolClub(action.club);
  const physical = isPhysicalClub(action.club);
  const mobilityEffort = clubMobilityRequirement(action.club);
  if (action.action === 'practice') {
    if (enrollment.extracurricular !== action.club) return 'You are not a member.';
    if (totalPracticeCount(life.usedActions) >= practiceGains.length) return 'You have finished your extra extracurricular sessions for this year.';
    if (isHospitalized(life)) return 'Extra practice is unavailable while hospitalized.';
    if (life.character.attributes.stress >= 90) return 'You need to recover before taking on extra practice.';
    if (physical && life.character.attributes.health < 35) return 'You need to recover before taking on extra physical practice.';
    if (!physical && life.character.attributes.health < 25) return 'Your health is too low for extra sessions right now.';
    return mobilityEffort ? medicalMobilityIssue(life, mobilityEffort) ?? trainingFatigueIssue(life) : null;
  }
  if (action.action !== 'join') return 'This activity action is unavailable.';
  if (activity.category === 'Sports') {
    if (life.character.attributes.health < 40) return 'Your health is too low for this sport right now.';
    const issue = medicalMobilityIssue(life, 9);
    if (issue) return issue;
  } else if (action.club === 'dance') {
    if (life.character.attributes.health < 35) return 'Your health is too low for dance right now.';
    const issue = medicalMobilityIssue(life, 7);
    if (issue) return issue;
  } else if (life.character.attributes.health < 25) {
    return 'Your health is too low to take on a new activity right now.';
  }
  if (enrollment.extracurricular === action.club) return 'You have already joined this activity.';
  if (enrollment.extracurricular) return 'Leave your current activity before joining another.';
  if (life.usedActions.includes(`school-tryout:${action.club}`)) {
    const yearLabel = isSchoolStage(enrollment.level) ? 'school year' : 'academic year';
    const mode = clubEntryMode(action.club, enrollment.level);
    if (mode === 'application') return `You can apply again next ${yearLabel}.`;
    if (mode === 'audition') return `You can audition again next ${yearLabel}.`;
    if (mode === 'tryout') return `You can try out again next ${yearLabel}.`;
    return `You can join again next ${yearLabel}.`;
  }
  return null;
}

function isAvailableClubContact(life: Life, person: Contact | undefined, city: string): person is Contact {
  return !!person && person.alive && person.city === city && !activeNpcCustody(life, person.id);
}

function legacyMembers(life: Life, enrollment: Enrollment, club: SchoolClubId) {
  const city = enrollmentCity(life, enrollment);
  return schoolClubMemberIds(enrollment, club).filter((id) => isAvailableClubContact(life, findContact(life, id), city));
}

function clubInterest(life: Life, person: Contact, club: SchoolClubId) {
  const { skill, category } = schoolClub(club);
  return npcProfile(life, person).interests.some((interest) => skillsForInterest(interest).includes(skill) ||
    (category === 'Academic Clubs' && ['reading', 'chess'].includes(interest)) ||
    (category === 'Arts & Creative' && ['music', 'sketching', 'photography'].includes(interest)));
}

function clubPeerAge(life: Life, enrollment: Enrollment, id: string) {
  const random = npcRandom(life, `club-peer-age:${id}`);
  const city = enrollmentCity(life, enrollment);
  if (isSchoolStage(enrollment.level)) {
    const policy = policyForCity(city).education;
    const starts = schoolStartAges(policy);
    const stageIdx = enrollment.level === 'primary' ? 0 : enrollment.level === 'secondary' ? 1 : 2;
    const minAge = starts[enrollment.level];
    const maxAge = minAge + policy.years[stageIdx] - 1;
    return Math.max(minAge, Math.min(maxAge, life.character.age + random.integer(-1, 1)));
  }
  const program = programById.get(enrollment.programId);
  const minimum = program ? programAdmissionAge(program) : 18;
  if (enrollment.level === 'postgraduate' && !program?.directEntry) {
    const low = Math.max(22, minimum + 3);
    const high = Math.max(low + 6, Math.min(34, life.character.age + 2));
    return random.integer(low, high);
  }
  const high = Math.max(minimum + 5, Math.min(26, life.character.age + 2));
  return random.integer(minimum, high);
}

function membership(life: Life, enrollment: Enrollment, club: SchoolClubId, joined = false): SchoolClubMembership {
  const existing = activeClubMembership(life, enrollment);
  if (existing) return existing;
  const entry: SchoolClubMembership = {
    club, enrollmentId: enrollment.id, institutionId: enrollment.institutionId,
    members: legacyMembers(life, enrollment, club), ...(joined && { startedYear: life.year }),
  };
  (life.academic.clubHistory ??= []).push(entry);
  return entry;
}

function populateClub(life: Life, enrollment: Enrollment, club: SchoolClubId, joined = false) {
  const history = membership(life, enrollment, club, joined);
  const city = enrollmentCity(life, enrollment);
  const activity = schoolClub(club);
  const displayName = clubDisplayName(club, enrollment.level);
  const noun = clubInstitutionNoun(enrollment.level, enrollment.programId);
  const classmates = currentClass(life).filter((person) => isAvailableClubContact(life, person, city) && hasMetPlayer(life, person.id));
  const last = life.academic.clubHistory?.findLast((item) => item.ended && item.club === club &&
    item.enrollmentId === enrollment.id && item.institutionId === enrollment.institutionId);
  const clubId = `${enrollment.id}-${enrollment.institutionId}-${club}`.toLowerCase().replaceAll(/[^a-z0-9-]/g, '-');
  const activeMembers = history.members.filter((id) => isAvailableClubContact(life, findContact(life, id), city));
  const interested = classmates.filter((person) => isPeer(person) && clubInterest(life, person, club));
  const fallbackClassmates = classmates.filter((person) => isPeer(person) && !interested.includes(person));
  for (const id of [...new Set([
    ...(last?.members ?? []),
    ...interested.map((person) => person.id),
    ...fallbackClassmates.slice(0, 1).map((person) => person.id),
  ])]) {
    if (activeMembers.length >= 2) break;
    const person = findContact(life, id);
    if (isAvailableClubContact(life, person, city) && !history.members.includes(id)) {
      history.members.push(id);
      activeMembers.push(id);
    }
  }
  let introduced: Contact | undefined;
  for (let index = 1; activeMembers.length < 3 && index <= history.members.length + 3; index++) {
    const id = `npc-school-club-${clubId}-${index}`;
    const returning = findContact(life, id);
    if (returning) {
      if (isAvailableClubContact(life, returning, city) && !history.members.includes(id)) {
        history.members.push(id);
        activeMembers.push(id);
      }
      continue;
    }
    if (!communicationCapacity(life)) break;
    const peerAge = clubPeerAge(life, enrollment, id);
    const peer = makeNpc(life, id, peerAge, 'Acquaintance', undefined, { city });
    peer.occupation = 'Student';
    life.social.people.push(peer);
    recordFirstMeeting(life, peer, `At ${noun} in ${displayName}`);
    history.members.push(id);
    activeMembers.push(id);
    introduced ??= peer;
  }
  const currentAdviser = findContact(life, history.adviser);
  if (isAvailableClubContact(life, currentAdviser, city)) return introduced;
  const faculty = classmates.find((person) => !isPeer(person) && clubInterest(life, person, club));
  const adviserBase = `npc-school-adviser-${clubId}`;
  const returning = findContact(life, last?.adviser ?? adviserBase);
  if (faculty || isAvailableClubContact(life, returning, city)) {
    history.adviser = faculty?.id ?? returning!.id;
  } else {
    let adviserId = adviserBase;
    for (let suffix = 2; findContact(life, adviserId); suffix++) adviserId = `${adviserBase}-${suffix}`;
    const adviser: SchoolContact = {
      ...makeNpc(life, adviserId, npcRandom(life, adviserId).integer(28, 53), 'Acquaintance', undefined, { city }),
      city, role: isSchoolStage(enrollment.level) ? 'Teacher' : 'Professor', stage: enrollment.level,
      ...(enrollment.id !== enrollment.programId || !isSchoolStage(enrollment.level) ? { cohortId: enrollment.id } : {}),
      occupation: activity.category === 'Sports' ? `${displayName} Coach` : `${displayName} Adviser`, clubAdviser: club,
    };
    life.schoolContacts.push(adviser);
    recordFirstMeeting(life, adviser, activity.category === 'Sports' ? `As my coach for ${displayName}` : `As my adviser for ${displayName}`);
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
    return isAvailableClubContact(life, person, city) ? [person] : [];
  });
  const adviser = findContact(life, history?.adviser);
  return { adviser: isAvailableClubContact(life, adviser, city) ? adviser : undefined, peers };
}

export function closeSchoolClubMembership(life: Life, enrollment: Enrollment, reason: NonNullable<SchoolClubMembership['ended']>['reason']) {
  if (!enrollment.extracurricular) return;
  const entry = membership(life, enrollment, enrollment.extracurricular);
  entry.ended = {
    year: life.year, reason, performance: schoolClubPerformance(life, enrollment),
    activeYears: enrollment.clubYears ?? 0, ...(enrollment.clubLeader && { leader: true }),
  };
}

function activityReadiness(life: Life, club: SchoolClubId, enrollment?: Enrollment | null) {
  const item = schoolClub(club);
  const { attributes, talent } = life.character;
  const relevantSkill = skillAt(life, item.skill).proficiency;
  const grades = enrollment?.performance ?? Math.round((attributes.smarts + attributes.discipline) / 2);
  const bonus = talentClubBonus(talent, club);
  if (club === 'council') {
    return attributes.charisma * .30 + relevantSkill * .30 + attributes.discipline * .25 + grades * .15 + bonus;
  }
  if (club === 'debate') {
    return attributes.smarts * .30 + attributes.charisma * .30 + relevantSkill * .25 + attributes.discipline * .15 + bonus;
  }
  if (item.category === 'Sports') {
    return attributes.athleticism * .35 + relevantSkill * .30 + attributes.health * .20 + attributes.discipline * .15 + bonus;
  }
  if (item.category === 'Academic Clubs') {
    return attributes.smarts * .40 + relevantSkill * .30 + attributes.discipline * .25 + attributes.health * .05 + bonus;
  }
  return attributes.creativity * .35 + relevantSkill * .35 + attributes.discipline * .20 + attributes.charisma * .10 + bonus;
}

function priorClubRecord(life: Life, club: SchoolClubId) {
  return life.academic.clubHistory?.findLast((entry) => entry.club === club && !!entry.ended);
}

function selectionThreshold(club: SchoolClubId, stage: AcademicLevel) {
  const base = schoolClub(club).tryout ?? 42;
  if (stage === 'secondary') return base - 4;
  if (stage === 'high') return base;
  return base + 3;
}

export function schoolClubPerformance(life: Life, enrollment: Enrollment) {
  if (enrollment.clubPerformance !== undefined) return enrollment.clubPerformance;
  if (!enrollment.extracurricular) return 0;
  return Math.max(25, Math.min(70, Math.round(activityReadiness(life, enrollment.extracurricular, enrollment) * .72)));
}

function clubPracticeStory(life: Life, club: SchoolClubId, displayName: string, fatigued: boolean) {
  const tpl = (id: string, text: string): StoryTemplate => ({ id, text });
  const freshPools: Record<SchoolClubId, readonly StoryTemplate[]> = {
    football: [
      tpl('club.prac.football.01', `I spent extra time practicing my passing and off-the-ball movement during ${displayName} training.`),
      tpl('club.prac.football.02', `I stayed after ${displayName} drills to sharpen my first touch and finishing under pressure.`),
      tpl('club.prac.football.03', `I ran extra agility cones and short scrimmage drills with ${displayName} until my timing felt sharper.`),
      tpl('club.prac.football.04', `I worked on weaker-foot passes and set-piece positioning during an extra ${displayName} session.`),
    ],
    basketball: [
      tpl('club.prac.basketball.01', `I stayed late in the gym working on free throws and footwork for ${displayName}.`),
      tpl('club.prac.basketball.02', `I put in extra ball-handling and defensive spacing drills with ${displayName}.`),
      tpl('club.prac.basketball.03', `I practiced pull-up jumpers and fast-break passes until my rhythm locked in for ${displayName}.`),
      tpl('club.prac.basketball.04', `I spent an extra gym session working on rebounding angles and screening for ${displayName}.`),
    ],
    volleyball: [
      tpl('club.prac.volleyball.01', `I worked on timing my serves and cleaner passes during extra ${displayName} drills.`),
      tpl('club.prac.volleyball.02', `I spent extra court time practicing rotations and net coverage for ${displayName}.`),
      tpl('club.prac.volleyball.03', `I drilled defensive digs and quick court communication with teammates in ${displayName}.`),
      tpl('club.prac.volleyball.04', `I stayed after ${displayName} practice to steady my approach and spike timing.`),
    ],
    swimming: [
      tpl('club.prac.swimming.01', `I put in extra laps focusing on cleaner turns and steadier breathing for ${displayName}.`),
      tpl('club.prac.swimming.02', `I worked on my stroke pacing in the pool until my splits felt more consistent.`),
      tpl('club.prac.swimming.03', `I drilled streamline starts and kick endurance during an extra ${displayName} pool session.`),
      tpl('club.prac.swimming.04', `I spent extra time refining my stroke efficiency in the lane for ${displayName}.`),
    ],
    track: [
      tpl('club.prac.track.01', `I ran extra interval sets and practiced cleaner starts on the track for ${displayName}.`),
      tpl('club.prac.track.02', `I worked on pacing and stride form during an extra ${displayName} training session.`),
      tpl('club.prac.track.03', `I stayed on the track for extra acceleration drills and cooldown stretches with ${displayName}.`),
      tpl('club.prac.track.04', `I timed repeat laps to keep my finishing kick steady for ${displayName}.`),
    ],
    science: [
      tpl('club.prac.science.01', `I helped set up an experiment in ${displayName} and worked out why our results differed from what we expected.`),
      tpl('club.prac.science.02', `I stayed after ${displayName} to double-check our lab measurements and refine the procedure.`),
      tpl('club.prac.science.03', `I tested a new hypothesis with equipment in ${displayName} and logged every trial carefully.`),
      tpl('club.prac.science.04', `I organized our group’s data charts in ${displayName} so our next demonstration would run smoothly.`),
    ],
    mathematics: [
      tpl('club.prac.math.01', `I worked through a challenging set of problem-solving puzzles with ${displayName}.`),
      tpl('club.prac.math.02', `I stayed for an extra ${displayName} session comparing faster ways to crack competition-style problems.`),
      tpl('club.prac.math.03', `I broke down a stubborn geometry proof on the board during an extra ${displayName} meeting.`),
      tpl('club.prac.math.04', `I timed myself on a tricky logic set in ${displayName} and reviewed every step I missed.`),
    ],
    debate: [
      tpl('club.prac.debate.01', `I practiced answering counterarguments in ${displayName} without losing track of my main point.`),
      tpl('club.prac.debate.02', `I ran timed rebuttal drills in ${displayName} and tightened up how I framed my opening case.`),
      tpl('club.prac.debate.03', `I researched evidence cards and tested cross-examination questions during extra ${displayName} prep.`),
      tpl('club.prac.debate.04', `I practiced pacing my delivery in ${displayName} so my closing summary landed clearly.`),
    ],
    computer: [
      tpl('club.prac.computer.01', `I stayed late in ${displayName} debugging a tricky script until the whole demo ran cleanly.`),
      tpl('club.prac.computer.02', `I spent extra time in ${displayName} testing a small project and learning a cleaner way to structure it.`),
      tpl('club.prac.computer.03', `I worked through a logic puzzle and refactored a messy function during extra ${displayName} lab time.`),
      tpl('club.prac.computer.04', `I helped troubleshoot a peer’s build in ${displayName} and picked up a neat shortcut myself.`),
    ],
    art: [
      tpl('club.prac.art.01', `I stayed in the studio for ${displayName}, reworking shading and composition until a piece finally came together.`),
      tpl('club.prac.art.02', `I experimented with a new medium during an extra ${displayName} session and liked where it was heading.`),
      tpl('club.prac.art.03', `I filled several sketch pages testing perspective and brushwork for ${displayName}.`),
      tpl('club.prac.art.04', `I spent extra quiet time in ${displayName} layering color and refining fine details on my canvas.`),
    ],
    music: [
      tpl('club.prac.music.01', `I worked slowly through a difficult section of the piece in ${displayName} until the rhythm held steady.`),
      tpl('club.prac.music.02', `I put in extra rehearsal time with ${displayName}, focusing on cleaner dynamics and timing.`),
      tpl('club.prac.music.03', `I practiced scales and phrasing at a slower tempo for ${displayName} before bringing it back up to speed.`),
      tpl('club.prac.music.04', `I stayed in the practice room working out a tricky key change for ${displayName}.`),
    ],
    band: [
      tpl('club.prac.band.01', `I rehearsed a tricky transition with ${displayName} until our section locked into the tempo.`),
      tpl('club.prac.band.02', `I stayed after ${displayName} rehearsal to polish the toughest bars of our upcoming set.`),
      tpl('club.prac.band.03', `I worked on blending dynamics and cue timing with the rest of ${displayName}.`),
      tpl('club.prac.band.04', `I ran through our concert arrangement twice more so every entrance felt automatic in ${displayName}.`),
    ],
    drama: [
      tpl('club.prac.drama.01', `I rehearsed a tough scene in ${displayName} several times until my delivery felt natural rather than forced.`),
      tpl('club.prac.drama.02', `I spent extra time in ${displayName} running lines and working on stage blocking with the cast.`),
      tpl('club.prac.drama.03', `I practiced vocal projection and timing cues on stage during extra ${displayName} rehearsal.`),
      tpl('club.prac.drama.04', `I worked through character pacing and quick scene changes with ${displayName}.`),
    ],
    dance: [
      tpl('club.prac.dance.01', `I ran through the choreography for ${displayName} again until the footwork transitions smoothed out.`),
      tpl('club.prac.dance.02', `I spent extra studio time sharpening my timing and balance for ${displayName}.`),
      tpl('club.prac.dance.03', `I practiced synchronization in front of the studio mirror during an extra ${displayName} session.`),
      tpl('club.prac.dance.04', `I drilled a demanding turn sequence for ${displayName} until my landings felt light and controlled.`),
    ],
    council: [
      tpl('club.prac.council.01', `I stayed late with ${displayName} organizing student feedback and ironing out plans for the next event.`),
      tpl('club.prac.council.02', `I put in extra coordination work for ${displayName} so our proposals were ready before the meeting.`),
      tpl('club.prac.council.03', `I drafted clear meeting notes and checked in with other committees for ${displayName}.`),
      tpl('club.prac.council.04', `I helped coordinate logistics and volunteer schedules during an extra ${displayName} planning session.`),
    ],
  };
  const tiredPool: StoryTemplate[] = club === 'council' ? [
    tpl('club.prac.tired.council.01', `I put in another round of work for ${displayName}, though fatigue made it harder to stay sharp.`),
    tpl('club.prac.tired.council.02', `I pushed through extra ${displayName} planning despite feeling worn down from the pace.`),
    tpl('club.prac.tired.council.03', `I wrapped up a few leftover items for ${displayName}, knowing I needed to rest before taking on more.`),
  ] : [
    tpl('club.prac.tired.gen.01', `I pushed through another extra session for ${displayName}, though tiredness slowed my progress this time.`),
    tpl('club.prac.tired.gen.02', `I kept practicing for ${displayName} even while fatigue crept in, focusing on keeping my form steady.`),
    tpl('club.prac.tired.gen.03', `My focus dipped during the extra ${displayName} session, so I kept things simple rather than overdoing it.`),
  ];
  return pickStoryTemplate(life, `club-prac:${club}:${fatigued ? 'tired' : 'fresh'}`, fatigued ? tiredPool : freshPools[club]);
}

export function performSchoolClubAction(life: Life, { action, club }: ClubAction) {
  const enrollment = life.academic.enrollment!;
  const item = schoolClub(club);
  const displayName = clubDisplayName(club, enrollment.level);
  const mode = clubEntryMode(club, enrollment.level);
  const institution = clubInstitutionNoun(enrollment.level, enrollment.programId);
  if (action === 'leave') {
    closeSchoolClubMembership(life, enrollment, 'left');
    delete enrollment.extracurricular;
    delete enrollment.clubYears;
    delete enrollment.clubLeader;
    delete enrollment.clubPerformance;
    const leaveTitle = mode === 'tryout' ? 'Left Team' : mode === 'application' ? 'Left Council' :
      club === 'band' ? 'Left Band' : item.category === 'Sports' ? 'Activity Left' : 'Club Left';
    const leaveStory = mode === 'tryout'
      ? `I stepped away from the ${institution} ${displayName.toLowerCase()} team to free up my schedule.`
      : mode === 'application'
        ? `I stepped down from ${displayName} and handed off my remaining responsibilities.`
        : club === 'band'
          ? `I left ${displayName} and turned in my sheet music for the year.`
          : `I decided to step away from ${displayName} for now.`;
    recordNotice(life, 'school', leaveTitle, leaveStory);
    return;
  }
  if (action === 'practice') {
    const totalCount = totalPracticeCount(life.usedActions);
    const before = schoolClubPerformance(life, enrollment);
    const readiness = activityReadiness(life, club, enrollment);
    const physical = isPhysicalClub(club);
    const healthFactor = physical ? (.75 + life.character.attributes.health / 400) : 1;
    const fatigue = physical ? Math.max(0, physicalTrainingLoad(life) - totalCount) : 0;
    const highEndTaper = before >= 85 ? .7 : 1;
    const gain = Math.max(1, Math.round(practiceGains[totalCount]! * (.72 + readiness / 160) * healthFactor * highEndTaper / (1 + fatigue * .09)));
    enrollment.clubPerformance = Math.min(100, before + gain);
    life.usedActions.push(practiceKey(enrollment, club));
    enrollment.stress = Math.min(100, enrollment.stress + totalCount + 1);
    incidentalPractice(life, item.skill, Math.max(1, 3 - totalCount), 60);
    populateClub(life, enrollment, club);
    const title = club === 'council' ? 'Extra Council Work' : 'Extra Practice';
    const story = clubPracticeStory(life, club, displayName, totalCount > 0);
    const notice = recordNotice(life, 'school', title, story,
      { stress: 2 + totalCount, ...(physical ? { energy: -3, ...(totalCount === 2 ? { health: -1 } : {}) } : {}) });
    notice.meter = resultMeter('Performance', before, enrollment.clubPerformance);
    discoverInterest(life, club === 'science' ? 'subject:science' : `hobby:${item.skill}`, gain >= 4 ? 'enjoyed' : 'quiet', club);
    return;
  }
  const prior = priorClubRecord(life, club);
  if (mode !== 'join') {
    life.usedActions.push(`school-tryout:${club}`);
    const priorBonus = prior?.ended
      ? Math.min(5, Math.round(prior.ended.activeYears * 1.5 + (prior.ended.performance >= 70 ? 2 : 0)))
      : 0;
    const readiness = activityReadiness(life, club, enrollment) + priorBonus +
      npcRandom(life, `school-tryout:${club}`, life.year).integer(-9, 9);
    const threshold = selectionThreshold(club, enrollment.level);
    if (readiness < threshold) {
      if (mode === 'application') {
        recordNotice(life, 'school', 'Application Result', `I applied for ${displayName} at my ${institution}, but my application wasn’t selected this year.`);
      } else if (mode === 'audition') {
        recordNotice(life, 'school', 'Audition Result', `I auditioned for ${displayName}, but wasn’t selected for a spot this year.`);
      } else {
        recordNotice(life, 'school', 'Tryout Result', `I tried out for the ${institution} ${displayName.toLowerCase()} team, but didn’t make the roster this year.`);
      }
      return;
    }
  }
  delete enrollment.clubYears;
  delete enrollment.clubLeader;
  enrollment.extracurricular = club;
  const freshPerformance = Math.max(25, Math.min(70, Math.round(activityReadiness(life, club, enrollment) * .72)));
  enrollment.clubPerformance = prior?.ended
    ? Math.max(freshPerformance, Math.min(72, Math.round(freshPerformance * .55 + prior.ended.performance * .45)))
    : freshPerformance;
  const peer = populateClub(life, enrollment, club, true);
  const metNote = peer ? ` I met ${peer.name} at our first ${mode === 'application' ? 'meeting' : mode === 'audition' ? 'rehearsal' : mode === 'tryout' ? 'practice' : 'session'}.` : '';
  if (mode === 'application') {
    recordNotice(life, 'school', 'Application Accepted',
      `My application for ${displayName} at my ${institution} was accepted.${metNote}`);
  } else if (mode === 'audition') {
    recordNotice(life, 'school', 'Audition Accepted',
      `I passed my audition and joined ${displayName}.${metNote}`);
  } else if (mode === 'tryout') {
    recordNotice(life, 'school', 'Made the Team',
      `I made the ${institution} ${displayName.toLowerCase()} team after tryouts.${metNote}`);
  } else if (item.category === 'Sports' && enrollment.level === 'primary') {
    recordNotice(life, 'school', 'Activity Joined',
      `I joined the ${displayName.toLowerCase()} group at school to learn the basics and play with classmates.${metNote}`);
  } else {
    recordNotice(life, 'school', item.category === 'Sports' ? 'Activity Joined' : 'Club Joined',
      `I joined ${displayName} at my ${institution}.${metNote}`);
  }
}

function clubAnnualEffects(club: SchoolClubId, completedActions: readonly string[]): Effect {
  const { category } = schoolClub(club);
  if (club === 'council') return { charisma: 1, discipline: 1, reputation: 1 };
  if (category === 'Sports') return { athleticism: 1, health: Number(!physicalHealthMarkers.some((marker) => completedActions.includes(marker))) };
  if (category === 'Academic Clubs') return { smarts: 1, discipline: 1 };
  return { creativity: 1, happiness: 1 };
}

function clubCompetitionContext(club: SchoolClubId, stage: AcademicLevel, programId?: string) {
  const isPrimary = stage === 'primary';
  const isSchool = isSchoolStage(stage);
  const displayName = clubDisplayName(club, stage);
  const scope = isPrimary ? 'school' : isSchool ? 'interschool' : 'intercollegiate';
  const noun = clubInstitutionNoun(stage, programId);
  switch (club) {
    case 'football':
    case 'basketball':
    case 'volleyball':
      return {
        event: isPrimary ? `school ${displayName.toLowerCase()} match` : `${scope} ${displayName.toLowerCase()} tournament`,
        awards: isPrimary ? [`${displayName} Youth Sportsmanship Award`]
          : [`${displayName} Championship Award`, `${displayName} Tournament MVP`],
      };
    case 'swimming':
      return {
        event: isPrimary ? 'school swim meet' : `${scope} swim meet`,
        awards: isPrimary ? ['Youth Swim Ribbon'] : ['Swim Meet Medalist', 'Freestyle Event Winner'],
      };
    case 'track':
      return {
        event: isPrimary ? 'school athletics meet' : `${scope} athletics meet`,
        awards: isPrimary ? ['Youth Track Ribbon'] : ['Athletics Meet Medalist', 'Track & Field Finals Award'],
      };
    case 'science':
    case 'mathematics':
      return {
        event: `${scope} academic competition`,
        awards: isPrimary ? [`${displayName} Merit Certificate`] : [`${displayName} Competition Award`, `${displayName} Distinction`],
      };
    case 'debate':
      return {
        event: `${scope} debate competition`,
        awards: ['Best Speaker Award', 'Debate Competition Award'],
      };
    case 'computer':
      return {
        event: `${scope} coding showcase`,
        awards: ['Computing Project Award', 'Computer Club Distinction'],
      };
    case 'art':
      return {
        event: `${noun} art exhibition`,
        awards: isPrimary ? ['Young Artist Exhibition Award'] : ['Art Exhibition Distinction', 'Featured Artist Award'],
      };
    case 'music':
    case 'band':
      return {
        event: `${noun} concert`,
        awards: isPrimary ? [`${displayName} Recital Award`] : [`${displayName} Concert Distinction`, `${displayName} Soloist Award`],
      };
    case 'drama':
      return {
        event: `${noun} theatrical performance`,
        awards: ['Stage Performance Award', 'Drama Ensemble Distinction'],
      };
    case 'dance':
      return {
        event: `${noun} dance showcase`,
        awards: isPrimary ? ['Youth Dance Showcase Award'] : ['Choreography Distinction', 'Dance Showcase Award'],
      };
    case 'council':
      return {
        event: `${noun} student assembly`,
        awards: ['Student Service Award', 'Campus Leadership Recognition'],
      };
  }
}

function leadershipReadiness(life: Life, club: SchoolClubId, enrollment: Enrollment, years: number) {
  const { category, skill } = schoolClub(club);
  const { attributes } = life.character;
  const perf = schoolClubPerformance(life, enrollment);
  const relevantSkill = skillAt(life, skill).proficiency;
  const leadershipSkill = skillAt(life, 'leadership').proficiency;
  const bonus = Math.round(talentClubBonus(life.character.talent, club) * .4);
  if (club === 'council') {
    return attributes.charisma * .25 + attributes.discipline * .20 + leadershipSkill * .25 +
      enrollment.performance * .20 + Math.min(10, years * 5) + bonus;
  }
  if (category === 'Sports') {
    return perf * .35 + relevantSkill * .25 + attributes.discipline * .20 + leadershipSkill * .20 + bonus;
  }
  if (category === 'Academic Clubs') {
    return perf * .35 + attributes.discipline * .25 + relevantSkill * .20 + leadershipSkill * .20 + bonus;
  }
  return perf * .35 + relevantSkill * .25 + attributes.creativity * .20 + leadershipSkill * .20 + bonus;
}

export function settleSchoolClub(life: Life, enrollment: Enrollment, completedActions: readonly string[] = life.usedActions) {
  const club = enrollment.extracurricular;
  if (!club) return;
  const activity = schoolClub(club);
  const displayName = clubDisplayName(club, enrollment.level);
  const isSchool = isSchoolStage(enrollment.level);
  const isPrimary = enrollment.level === 'primary';
  const physical = isPhysicalClub(club);
  const mobilityEffort = clubMobilityRequirement(club);
  const medicalPause = hasAcademicMedicalAccommodation(life, true) ||
    (mobilityEffort > 0 && !!medicalMobilityIssue(life, mobilityEffort));
  const healthFloor = physical ? 45 : 30;
  const consistent = !medicalPause && !isHospitalized(life) &&
    enrollment.attendance >= 65 && life.character.attributes.health >= healthFloor;
  const practice = clubPracticeCount(completedActions, enrollment, club);
  const before = schoolClubPerformance(life, enrollment);
  const readiness = activityReadiness(life, club, enrollment);
  const relevantSkill = skillAt(life, activity.skill).proficiency;

  if (medicalPause) {
    // Preserve club progress while recovering from injury or serious illness.
    enrollment.clubPerformance = before;
  } else if (consistent) {
    const target = clamp(Math.round(
      readiness + relevantSkill * .12 + (enrollment.attendance >= 85 ? 3 : 0) -
      (enrollment.probation ? 4 : 0) - (enrollment.stress >= 75 ? 3 : 0),
    ));
    const passiveGain = before < target - 8 ? 4 : before < target ? 3 : before < 92 ? 2 : 1;
    enrollment.clubPerformance = clamp(before + passiveGain + practice * 2);
  } else {
    enrollment.clubPerformance = clamp(before - (enrollment.attendance < 50 ? 5 : 3));
  }

  populateClub(life, enrollment, club);
  const yearLabel = isSchool ? 'school year' : 'academic year';
  record(life, 'school', consistent
    ? `I stayed active in ${displayName} this ${yearLabel} and kept building my skills.`
    : medicalPause
      ? `I stepped back from ${displayName} this ${yearLabel} while recovering.`
      : `I stayed in ${displayName}, though missed classes made it harder to keep up this ${yearLabel}.`,
  consistent ? clubAnnualEffects(club, completedActions) : undefined);

  if (!consistent) return;

  const years = (enrollment.clubYears ?? 0) + 1;
  enrollment.clubYears = years;
  incidentalPractice(life, activity.skill, enrollment.clubLeader ? 3 : 2, 60);
  if (activity.category === 'Arts & Creative') {
    discoverInterest(life, `hobby:${activity.skill}`, 'enjoyed', club);
  }
  const [peer] = schoolClubRoster(life, enrollment).peers;
  if (peer) {
    successfulContact(life, peer);
    relationshipMemory(life, peer.id, 'experience', 3);
  }

  const random = npcRandom(life, `activity-result:${enrollment.id}:${club}`, life.year);
  const quality = enrollment.clubPerformance * .55 + readiness * .30 + relevantSkill * .15 + random.integer(-12, 12);
  const { event, awards } = clubCompetitionContext(club, enrollment.level, enrollment.programId);

  const award = (title: string, message: string) => {
    (life.academic.achievements ??= []).push({
      kind: 'extracurricular', title, year: life.year,
      institutionId: enrollment.institutionId, programId: enrollment.programId, club,
    });
    recordNotice(life, 'school', title, message, { happiness: 3, reputation: isPrimary ? 0 : 1 });
  };

  // 4-tier annual outcome: Ordinary Participation, Good Performance, Outstanding Performance, or Achievement Award.
  const recentAward = (life.academic.achievements ?? []).some((item) =>
    item.club === club && item.institutionId === enrollment.institutionId && item.year >= life.year - 1);
  const maxAwardChance = isPrimary ? .28 : .60;
  const awardChance = quality >= 74
    ? Math.min(maxAwardChance, (isPrimary ? .14 : .24) + (quality - 74) * .018) * (recentAward ? .45 : 1)
    : 0;
  const wonAward = awardChance > 0 && random.next() < awardChance;

  if (wonAward) {
    const existingTitles = new Set((life.academic.achievements ?? [])
      .filter((item) => item.club === club && item.institutionId === enrollment.institutionId)
      .map((item) => item.title));
    const chosenTitle = awards.find((title) => !existingTitles.has(title)) ?? awards[0]!;
    const awardMessage = club === 'council'
      ? `My work organizing the ${event} with ${displayName} earned ${chosenTitle}.`
      : `I stood out with ${displayName} at the ${event} and earned ${chosenTitle}.`;
    award(chosenTitle, awardMessage);
  } else if (quality >= 72) {
    record(life, 'school', club === 'council'
      ? `I delivered an outstanding contribution to the ${event} with ${displayName}.`
      : `I turned in an outstanding performance with ${displayName} at the ${event}.`,
    { happiness: 2, ...(isPrimary ? {} : { reputation: 1 }) });
  } else if (quality >= 56) {
    record(life, 'school', club === 'council'
      ? `I did good work helping run the ${event} with ${displayName}.`
      : `I had a solid showing with ${displayName} at the ${event}.`,
    { happiness: 1 });
  } else {
    record(life, 'school', club === 'council'
      ? `I took part in the ${event} with ${displayName} and learned from the experience.`
      : `I participated in the ${event} with ${displayName} and gained steady experience.`);
  }

  // Activity-specific leadership promotion (requires experience, readiness, and realistic selection uncertainty).
  if (years >= 2 && !enrollment.clubLeader && life.character.age >= 12) {
    const leaderScore = leadershipReadiness(life, club, enrollment, years);
    const leaderChance = leaderScore >= 65 ? Math.min(.82, .34 + (leaderScore - 65) * .022) : 0;
    if (leaderChance > 0 && random.next() < leaderChance) {
      enrollment.clubLeader = true;
      incidentalPractice(life, 'leadership', 2, 60);
      const roleTitle = clubLeadershipTitle(club);
      const achievementTitle = club === 'council' || roleTitle.toLowerCase().includes(displayName.toLowerCase())
        ? roleTitle
        : `${displayName} ${roleTitle}`;
      const leaderStory = activity.category === 'Sports'
        ? `After ${years} active years, I was named ${roleTitle} of ${displayName}.`
        : `After ${years} active years, I was chosen as ${roleTitle} for ${displayName}.`;
      award(achievementTitle, leaderStory);
    }
  }
}
