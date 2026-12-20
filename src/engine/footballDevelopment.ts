import { cityFootballClubs, clubPositionNeed, footballClub, footballPositionForGroup, footballPositions, isFootballPosition } from '../data/footballWorld.ts';
import type { FootballClub } from '../data/footballWorld.ts';
import { professionalSports } from '../data/professionalSports.ts';
import { hasTalent } from '../data/talents.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, record } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { trainingFatigueIssue } from './lifestyleState.ts';
import { medicalMobilityIssue, physicalIllnessSeverity } from './medicalFunction.ts';
import { activePrison } from './prisonState.ts';
import { currentResidency } from './residency.ts';
import { isSchoolStage } from './school.ts';
import { skillAt, skillRandom, trainSkill, trainingIssue } from './skills.ts';
import { currentSportsContract, footballInterestLevels, isSportRetired } from './sportsTypes.ts';
import type { AcademyRecord, FootballDevelopment, FootballDevelopmentAction, FootballInterest } from './sportsTypes.ts';
import type { Life } from './types.ts';

const football = professionalSports.football;

export const footballInterestLabels: Record<FootballInterest['level'], string> = {
  monitoring: 'Monitoring', interested: 'Interested', invited: 'Trial invitation',
};

export const academyEvaluationLabels = { promising: 'Promising', steady: 'Developing', 'at-risk': 'At risk' } as const;
export const academyEndLabels: Record<AcademyRecord['reason'], string> = {
  graduated: 'Graduated', released: 'Released', left: 'Left voluntarily', relocated: 'Moved away', died: 'Life ended',
};

function footballState(life: Life) {
  const career = life.sports ??= { contracts: [], seasons: [] };
  return career.football ??= {};
}

export function sportsReadiness(life: Life, sport: ProfessionalSport) {
  const definition = professionalSports[sport];
  const skill = skillAt(life, definition.skill);
  const enrollment = life.academic.enrollment;
  const schoolYears = (life.academic.clubHistory ?? []).reduce((total, item) =>
    item.club === definition.schoolClub ? total + (item.ended?.activeYears ?? 0) : total,
  enrollment?.extracurricular === definition.schoolClub ? enrollment.clubYears ?? 0 : 0);
  const schoolAwards = (life.academic.achievements ?? []).filter(({ club }) => club === definition.schoolClub).length;
  const competitions = skill.showcases.filter(({ outcome }) => outcome === 'Participated' || outcome === 'Finalist' || outcome === 'Winner').length;
  return { skill: skill.proficiency, schoolYears, schoolAwards, competitions, experience: skill.experience };
}

export function developmentRating(life: Life, sport: ProfessionalSport) {
  const { weights } = professionalSports[sport];
  const { athleticism, discipline, health } = life.character.attributes;
  const { skill, schoolYears, schoolAwards, competitions, experience } = sportsReadiness(life, sport);
  const experienceBonus = Math.min(8, schoolYears + schoolAwards + competitions * .75 + experience / 120);
  return clamp(skill * weights.skill + athleticism * weights.athleticism + discipline * weights.discipline +
    health * weights.health + experienceBonus + (hasTalent(life, 'sports') ? 6 : 0));
}

export function footballRecruitment(life: Life, club: FootballClub) {
  const state = life.sports?.football;
  const position = state?.position;
  const need = clubPositionNeed(club.id, life.year);
  const form = sportsReadiness(life, football.id);
  const { athleticism, discipline, health, smarts } = life.character.attributes;
  const group = position && footballPositions[position].group;
  const groupReadiness = {
    goalkeeper: (discipline + athleticism) / 2, defender: (discipline + health) / 2,
    midfielder: (discipline + smarts) / 2, forward: (athleticism + health) / 2,
  };
  const suitability = group ? (groupReadiness[group] - 55) * .09 + (group === need ? 4 : 0) : 0;
  const experience = Math.min(8, (life.sports?.seasons.filter((season) => season.availability === 'available').length ?? 0) * 1.5);
  const graduate = state?.academyHistory?.findLast(({ reason }) => reason === 'graduated');
  const academy = state?.academy ?? graduate;
  const academyBonus = academy ? Math.min(9, Math.max(0, (academy.rating - 35) / 8) + 1.5 +
    (academy.club === club.id ? 2 : 0)) : 0;
  const ageCost = Math.max(0, life.character.age - football.prime.to) * football.prime.decline +
    Math.max(0, football.entryAge - life.character.age) * 1.1;
  const rating = Math.round(clamp(developmentRating(life, football.id) + suitability + experience + academyBonus - ageCost));
  const threshold = club.difficulty;
  const pathway = life.sports?.contracts.some((c) => c.sport === 'football') ? 'Free agent' : academy ? 'Academy' :
    form.schoolYears || form.schoolAwards || life.academic.enrollment?.extracurricular === football.schoolClub ? 'School football' :
      'Independent training';
  return { rating, threshold, need, position: position ?? footballPositionForGroup[need], experience, pathway };
}

export function footballInterest(life: Life, club: string) {
  const scouting = life.sports?.football?.scouting;
  return scouting?.year === life.year && scouting.city === life.character.city
    ? scouting.interests.find((item) => item.club === club)?.level : undefined;
}

function developmentActionIssue(life: Life) {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending || life.notices.length || life.sports?.offer || life.sports?.football?.academyOffer || life.sports?.basketball?.youthOffer) return 'Finish the current event first.';
  if (isSportRetired(life, 'football') || life.career.retiredYear !== null) return 'You have retired.';
  return null;
}

export function footballPositionIssue(life: Life) {
  return developmentActionIssue(life) ??
    (life.character.age < football.participationAge ? `Available from age ${football.participationAge}.` : null) ??
    (currentSportsContract(life)?.position ? 'Your current club has already registered your position.' : null);
}

export function academyParticipationIssue(life: Life) {
  if (activePrison(life)) return 'Academy activities are unavailable while incarcerated.';
  if (life.travel?.active) return 'Return home before attending academy activities.';
  if (currentResidency(life).type === 'Expired Residency') return 'Renew your residence permit before taking part.';
  if (!isSchoolStage(life.academic.enrollment?.level)) return 'You need to stay enrolled in school.';
  return activeCaseIssue(life) ?? medicalMobilityIssue(life, 12) ??
    (life.character.attributes.health < football.academy.minimumHealth || physicalIllnessSeverity(life) >= 2
      ? 'Recover before attending academy activities.' : null);
}

function academyEnrollmentIssue(life: Life, club: FootballClub) {
  const { age } = life.character;
  const { minAge, maxAge } = football.academy;
  if (age < minAge || age > maxAge) return `Academies accept players aged ${minAge}–${maxAge}.`;
  if (life.sports?.football?.academy || life.sports?.basketball?.youth || currentSportsContract(life)) return 'You already have a sports commitment.';
  if (club.city !== life.character.city) return `You need to live in ${club.city}.`;
  return academyParticipationIssue(life);
}

export function academyTrialIssue(life: Life, club: FootballClub) {
  const issue = developmentActionIssue(life) ?? academyEnrollmentIssue(life, club);
  if (issue) return issue;
  if (life.sports?.football?.lastAcademyTrial?.year === life.year) return 'You already attended an academy trial this year.';
  if (sportsReadiness(life, football.id).skill < football.academy.minimumSkill) return `Reach ${football.academy.minimumSkill}% Football skill.`;
  if (life.character.attributes.energy < football.minimum.energy) return 'Rest before trying out for the academy.';
  return trainingFatigueIssue(life) ?? null;
}

export function academyOfferIssue(life: Life) {
  const offer = life.sports?.football?.academyOffer;
  const club = offer && footballClub(offer.club);
  if (!offer || !club || offer.year !== life.year) return 'This academy place is no longer available.';
  return academyEnrollmentIssue(life, club);
}

export function academySessions(life: Life) {
  const training = life.sports?.football?.academy?.training;
  return training?.year === life.year ? training.sessions : 0;
}

export function academyTrainingIssue(life: Life) {
  const active = life.sports?.football?.academy;
  if (!active || footballClub(active.club)?.city !== life.character.city) return 'You need a local academy membership.';
  if (academySessions(life) >= football.academy.trainingLimit) return 'You have used your academy training sessions this year.';
  return developmentActionIssue(life) ?? academyParticipationIssue(life) ?? trainingIssue(life, football.skill, 'practice');
}

function endAcademy(life: Life, reason: AcademyRecord['reason']) {
  const state = life.sports?.football;
  const academy = state?.academy;
  if (!state || !academy) return;
  const { club, joined, rating } = academy;
  const name = footballClub(club)!.name;
  state.academyHistory = [...(state.academyHistory ?? []), { club, joined, rating, reason, ended: life.year }]
    .slice(-football.academy.historyLimit);
  delete state.academy;
  if (reason === 'died') return;
  if (reason === 'graduated') {
    recordNotice(life, 'career', 'Academy graduation', `I completed my youth development at ${name}. I can now pursue a professional trial when I meet the entry requirements.`);
  } else if (reason === 'released') {
    recordNotice(life, 'career', 'Academy place lost', `${name} released me from its youth academy after my development stalled.`);
  } else {
    recordNotice(life, 'career', 'Left the academy', `I left the ${name} youth academy${reason === 'relocated' ? ' when I moved away' : ''}.`);
  }
}

export function reconcileFootballLocation(life: Life) {
  const state = life.sports?.football;
  if (!state) return;
  if (state.academy && footballClub(state.academy.club)?.city !== life.character.city) endAcademy(life, 'relocated');
  if (state.academyOffer && footballClub(state.academyOffer.club)?.city !== life.character.city) delete state.academyOffer;
  if (state.scouting?.city !== life.character.city) delete state.scouting;
}

export function endFootballDevelopmentOnDeath(life: Life) {
  const state = life.sports?.football;
  if (!state) return;
  endAcademy(life, 'died');
  delete state.academyOffer;
  delete state.scouting;
}

export function performFootballDevelopment(life: Life, action: FootballDevelopmentAction) {
  switch (action.type) {
    case 'football-position': {
      const issue = footballPositionIssue(life);
      if (issue) return issue;
      if (!isFootballPosition(action.position)) return 'Choose a valid football position.';
      const state = footballState(life);
      if (state.position === action.position) return 'That is already your preferred position.';
      state.position = action.position;
      record(life, 'career', `I chose ${footballPositions[action.position].name.toLowerCase()} as my preferred football position.`);
      return null;
    }
    case 'football-academy-trial': {
      const club = footballClub(action.club);
      if (!club) return 'Choose an available academy.';
      const issue = academyTrialIssue(life, club);
      if (issue) return issue;
      const state = footballState(life);
      state.lastAcademyTrial = { club: club.id, year: life.year };
      const random = skillRandom(life.seed, `football-academy-trial:${life.year}:${club.id}`);
      const rating = Math.round(clamp(developmentRating(life, football.id) + random.integer(-6, 6)));
      const target = 33 + club.academy * .14;
      const accepted = rating >= target - 8 && random.next() < Math.max(.18, Math.min(.9, .62 + (rating - target) * .024));
      if (accepted) state.academyOffer = { club: club.id, year: life.year, rating };
      recordNotice(life, 'career', accepted ? 'Academy trial passed' : 'Academy trial unsuccessful',
        `I attended a youth trial with ${club.name} in ${club.city}. ${accepted ? 'They offered me a place in their academy.' :
          'They encouraged me to keep developing, but there was no place for me this year.'}`, { energy: -3 }).meter =
        resultMeter('Trial performance', rating, rating);
      return null;
    }
    case 'football-academy-offer': {
      const state = life.sports?.football;
      const offer = state?.academyOffer;
      if (!state || !offer || action.club !== offer.club || action.year !== offer.year || offer.year !== life.year ||
          life.notices.length || life.pending) return 'This academy offer is no longer available.';
      const club = footballClub(offer.club)!;
      if (action.accept) {
        const issue = academyOfferIssue(life);
        if (issue) return issue;
        state.academy = { club: club.id, joined: life.year, rating: offer.rating };
      }
      delete state.academyOffer;
      recordNotice(life, 'career', action.accept ? 'Joined a youth academy' : 'Academy place declined',
        action.accept ? `I joined the ${club.name} youth academy in ${club.city} alongside my school studies.` :
          `I turned down the academy place with ${club.name}.`);
      return null;
    }
    case 'football-academy-train': {
      const issue = academyTrainingIssue(life);
      if (issue) return issue;
      const academy = life.sports!.football!.academy!;
      const failed = trainSkill(life, football.skill, 'practice', `${footballClub(academy.club)!.name} Youth Academy`);
      if (failed) return failed;
      academy.training = { year: life.year, sessions: academySessions(life) + 1 };
      return null;
    }
    case 'football-academy-leave': {
      const issue = developmentActionIssue(life);
      if (issue) return issue;
      if (!life.sports?.football?.academy) return 'You are not a member of an academy.';
      endAcademy(life, 'left');
      return null;
    }
  }
}

export function advanceFootballDevelopment(life: Life, couldAttend: boolean, canAttendProfessionalTrial: boolean) {
  const state = life.sports?.football;
  const academy = state?.academy;
  if (academy && academy.evaluation?.year !== life.year) {
    const club = footballClub(academy.club)!;
    const before = academy.rating;
    const sessions = academy.training?.year === life.year - 1 ? academy.training.sessions : 0;
    delete academy.training;
    const form = sportsReadiness(life, football.id);
    const coachScore = Math.round(clamp(developmentRating(life, football.id) * .74 + club.academy * .13 +
      sessions * 3 + Math.min(4, form.competitions) + (couldAttend && sessions ? 0 : -15)));
    academy.rating = Math.round(clamp(before + Math.max(-13, Math.min(13, (coachScore - before) * .55))));
    const result = !couldAttend || !sessions || coachScore < 32 ? 'at-risk' : coachScore >= 55 && sessions >= 2 ? 'promising' : 'steady';
    if (life.character.age > football.academy.maxAge) {
      endAcademy(life, result === 'at-risk' && academy.evaluation?.warnings ? 'released' : 'graduated');
    } else if (result === 'at-risk' && academy.evaluation?.warnings) {
      endAcademy(life, 'released');
    } else {
      const previous = academy.evaluation?.result;
      academy.evaluation = { year: life.year, result, warnings: result === 'at-risk' ? 1 : 0 };
      if (previous !== result && (previous !== undefined || result !== 'steady')) {
        recordNotice(life, 'career', 'Academy evaluation', result === 'at-risk'
          ? `My coach at ${club.name} warned that I could lose my academy place if my development did not improve next year.`
          : result === 'promising' ? `My coach at ${club.name} praised my progress in the academy this year.`
            : `My coach at ${club.name} saw steady development and asked me to keep practicing.`).meter =
          resultMeter('Development', before, academy.rating);
      }
    }
  }
  advanceScouting(life, canAttendProfessionalTrial);
}

function advanceScouting(life: Life, canAttendProfessionalTrial: boolean) {
  if (life.sports?.football?.scouting?.year === life.year) return;
  const { age, attributes } = life.character;
  if (age < football.scouting.minAge || isSportRetired(life, 'football') || life.career.retiredYear !== null ||
      currentSportsContract(life) || life.sports?.offer || life.sports?.market || attributes.health < football.academy.minimumHealth ||
      activePrison(life) || life.travel?.active || medicalMobilityIssue(life, 12) || currentResidency(life).type === 'Expired Residency' ||
      sportsReadiness(life, football.id).skill < football.scouting.minimumSkill) {
    if (life.sports?.football) delete life.sports.football.scouting;
    return;
  }
  const candidates = cityFootballClubs(life.character.city).flatMap((club) => {
    const { rating, threshold } = footballRecruitment(life, club);
    const edge = rating - threshold + skillRandom(life.seed, `football-scouting:${club.id}:${life.year}`).integer(-4, 4);
    if (edge < -10) return [];
    const level: FootballInterest['level'] = canAttendProfessionalTrial && edge >= 9 && rating >= threshold ? 'invited' :
      edge >= 1 ? 'interested' : 'monitoring';
    return [{ club: club.id, level, edge }];
  }).sort((a, b) => footballInterestLevels.indexOf(b.level) - footballInterestLevels.indexOf(a.level) || b.edge - a.edge);
  if (!candidates.length && !life.sports?.football) return;
  const state = footballState(life);
  const previous = state.scouting?.interests ?? [];
  const interests = candidates.slice(0, football.scouting.maxInterests).map(({ club, level }) => ({ club, level }));
  state.scouting = { year: life.year, city: life.character.city, ...(state.position && { position: state.position }), interests };
  const opportunity = interests.find(({ club, level }) => {
    const prior = previous.find((item) => item.club === club)?.level;
    return level === 'invited' ? prior !== 'invited' : level === 'interested' && !previous.some((item) => item.level !== 'monitoring');
  });
  if (!opportunity) return;
  const club = footballClub(opportunity.club)!;
  const invited = opportunity.level === 'invited';
  recordNotice(life, 'career', invited ? 'Professional trial invitation' : 'Scouting interest',
    invited ? `${club.name} in ${club.city} invited me to a trial after reviewing my football development.` :
      `A scout from ${club.name} in ${club.city} took an interest in my football development.`);
}
