import {
  basketballPositions, basketballTeam, basketballTeamPositionNeed, cityBasketballTeams,
} from '../data/basketballWorld.ts';
import type { BasketballTeam } from '../data/basketballWorld.ts';
import { professionalSports } from '../data/professionalSports.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { trainingFatigueIssue } from './lifestyleState.ts';
import { medicalMobilityIssue, physicalIllnessSeverity } from './medicalFunction.ts';
import { activePrison } from './prisonState.ts';
import { currentResidency } from './residency.ts';
import { isSchoolStage } from './school.ts';
import { skillAt, skillRandom, trainSkill, trainingIssue } from './skills.ts';
import {
  currentSportsContract, footballInterestLevels, isSportRetired,
} from './sportsTypes.ts';
import type {
  BasketballAction, BasketballInterest, BasketballState, BasketballYouthRecord,
} from './sportsTypes.ts';
import type { Life } from './types.ts';

const basketball = professionalSports.basketball;

export const basketballInterestLabels: Record<BasketballInterest['level'], string> = {
  monitoring: 'Monitoring',
  interested: 'Interested',
  invited: 'Invited to Tryout',
};

export const basketballEvaluationLabels = { promising: 'Promising', steady: 'Steady', 'at-risk': 'At Risk' } as const;
export const basketballYouthEndLabels: Record<BasketballYouthRecord['reason'], string> = {
  graduated: 'Completed',
  released: 'Released',
  left: 'Left voluntarily',
  relocated: 'Moved away',
  died: 'Life ended',
};

type BasketballDevAction = Extract<
  BasketballAction,
  { type: 'basketball-youth-tryout' | 'basketball-youth-offer' | 'basketball-youth-train' | 'basketball-youth-leave' }
>;

function basketballState(life: Life): BasketballState {
  const career = life.sports ??= { contracts: [], seasons: [] };
  return career.basketball ??= {};
}

export function basketballDevelopmentSummary(life: Life) {
  const skill = skillAt(life, basketball.skill);
  const enrollment = life.academic.enrollment;
  const academicHistory = life.academic.history;
  const activeClub = enrollment?.extracurricular === basketball.schoolClub;
  const activeIsSchool = activeClub && isSchoolStage(enrollment?.level);
  const activeIsCampus = activeClub && !isSchoolStage(enrollment?.level);
  const history = (life.academic.clubHistory ?? []).filter((item) => item.club === basketball.schoolClub);

  const levelForEnrollment = (enrollmentId: string) => {
    if (enrollment?.id === enrollmentId) return enrollment.level;
    return academicHistory.find((entry) => entry.enrollmentId === enrollmentId)?.level;
  };
  const levelForAchievement = (programId: string, year: number) => {
    if (enrollment?.programId === programId) return enrollment.level;
    return academicHistory.find((entry) => entry.programId === programId && year >= entry.startedYear && year <= entry.endedYear)?.level;
  };

  let schoolHistoryYears = 0;
  let campusHistoryYears = 0;
  for (const item of history) {
    const years = item.ended?.activeYears ?? 0;
    if (!years) continue;
    const level = levelForEnrollment(item.enrollmentId);
    if (!level || isSchoolStage(level)) schoolHistoryYears += years;
    else campusHistoryYears += years;
  }

  const schoolYears = schoolHistoryYears + (activeIsSchool ? enrollment?.clubYears ?? 0 : 0);
  const campusYears = campusHistoryYears + (activeIsCampus ? enrollment?.clubYears ?? 0 : 0);
  const achievements = (life.academic.achievements ?? []).filter(({ club }) => club === basketball.schoolClub);
  let schoolAwards = 0;
  let campusAwards = 0;
  for (const award of achievements) {
    const level = levelForAchievement(award.programId, award.year);
    if (!level || isSchoolStage(level)) schoolAwards++;
    else campusAwards++;
  }
  const leadership = history.some((item) => item.ended?.leader === true) || (activeClub && enrollment?.clubLeader === true);
  const competitions = skill.showcases.filter(({ outcome }) =>
    outcome === 'Participated' || outcome === 'Finalist' || outcome === 'Winner').length;

  const state = life.sports?.basketball;
  const graduate = state?.youthHistory?.findLast(({ reason }) => reason === 'graduated');
  const activeYouth = state?.youth;
  const clubPerformance = activeClub ? enrollment?.clubPerformance ?? 0 : 0;

  return {
    skill: skill.proficiency,
    aptitude: skill.aptitude,
    experience: skill.experience,
    schoolYears,
    campusYears,
    schoolAwards,
    campusAwards,
    leadership,
    competitions,
    activeIsSchool,
    activeIsCampus,
    clubPerformance,
    activeYouth,
    graduate,
  };
}

export function basketballDevelopmentRating(life: Life) {
  const { weights } = basketball;
  const { athleticism, discipline, health } = life.character.attributes;
  const summary = basketballDevelopmentSummary(life);
  const expBonus = Math.min(
    9,
    summary.schoolYears * .9 + summary.campusYears * 1.3 +
    (summary.schoolAwards + summary.campusAwards) * 1.0 +
    (summary.leadership ? 1.5 : 0) +
    summary.competitions * .75 + summary.experience / 130,
  );
  return clamp(
    summary.skill * weights.skill +
    athleticism * weights.athleticism +
    discipline * weights.discipline +
    health * weights.health +
    expBonus +
    (summary.aptitude - 55) * .06 +
    (life.character.talent === 'athletic' ? 3 : 0),
  );
}

export function basketballInterest(life: Life, teamId: string) {
  const scouting = life.sports?.basketball?.scouting;
  return scouting?.year === life.year && scouting.city === life.character.city
    ? scouting.interests.find((item) => item.team === teamId)?.level
    : undefined;
}

export function basketballYouthRecruitment(life: Life, team: BasketballTeam) {
  const summary = basketballDevelopmentSummary(life);
  const { athleticism, discipline, health, smarts } = life.character.attributes;
  const position = life.sports?.basketball?.position;
  const need = basketballTeamPositionNeed(team.id, life.year);
  const group = position && basketballPositions[position].group;
  const groupSignal = group === 'guard'
    ? (smarts + discipline + athleticism) / 3
    : (athleticism + health + discipline) / 3;
  const suitability = group
    ? (groupSignal - 55) * .09 + (position === need ? 4 : basketballPositions[need].group === group ? 2 : 0)
    : 0;
  const youthSource = summary.activeYouth ?? summary.graduate;
  const youthBonus = youthSource
    ? Math.min(8, Math.max(0, (youthSource.rating - 35) / 8) + 1.5 + (youthSource.team === team.id ? 2 : 0))
    : 0;
  const campusBonus = summary.campusYears > 0 ? Math.min(5, summary.campusYears * 1.4 + summary.campusAwards) : 0;
  const proSeasons = life.sports?.seasons.filter((s) => s.basketball && s.availability === 'available').length ?? 0;
  const proBonus = Math.min(8, proSeasons * 1.5);
  const ageCost = Math.max(0, life.character.age - basketball.prime.to) * basketball.prime.decline +
    Math.max(0, basketball.entryAge - life.character.age) * 1.1;
  const rating = Math.round(clamp(basketballDevelopmentRating(life) + suitability + youthBonus + campusBonus + proBonus - ageCost));
  const pathway = life.sports?.contracts.some((c) => c.sport === 'basketball')
    ? 'Free agent'
    : summary.campusYears > 0 || summary.activeIsCampus
      ? 'University basketball'
      : youthSource
        ? 'Youth development'
        : summary.schoolYears > 0 || summary.activeIsSchool
          ? 'School basketball'
          : 'Independent training';
  return { rating, threshold: team.difficulty, need, position: position ?? need, experience: proBonus, pathway };
}

function devActionIssue(life: Life) {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending || life.notices.length || life.sports?.offer || life.sports?.basketball?.youthOffer || life.sports?.football?.academyOffer) {
    return 'Finish the current event first.';
  }
  if (isSportRetired(life, 'basketball') || life.career.retiredYear !== null) return 'You have retired.';
  return null;
}

export function basketballYouthParticipationIssue(life: Life) {
  if (activePrison(life)) return 'Youth development is unavailable while incarcerated.';
  if (life.travel?.active) return 'Return home before attending youth basketball sessions.';
  if (currentResidency(life).type === 'Expired Residency') return 'Renew your residence permit before taking part.';
  if (!isSchoolStage(life.academic.enrollment?.level)) return 'You need to stay enrolled in school.';
  return activeCaseIssue(life) ?? medicalMobilityIssue(life, 12) ??
    (life.character.attributes.health < basketball.youth.minimumHealth || physicalIllnessSeverity(life) >= 2
      ? 'Recover before attending youth basketball training.' : null);
}

function youthEnrollmentIssue(life: Life, team: BasketballTeam) {
  const { age } = life.character;
  const { minAge, maxAge } = basketball.youth;
  if (age < minAge || age > maxAge) return `Youth basketball programs accept players aged ${minAge}–${maxAge}.`;
  if (life.sports?.basketball?.youth || life.sports?.football?.academy || currentSportsContract(life)) {
    return 'You already have an active sports development or professional commitment.';
  }
  if (team.city !== life.character.city) return `You need to live in ${team.city}.`;
  return basketballYouthParticipationIssue(life);
}

export function basketballYouthTryoutIssue(life: Life, team: BasketballTeam) {
  const issue = devActionIssue(life) ?? youthEnrollmentIssue(life, team);
  if (issue) return issue;
  if (life.sports?.basketball?.lastYouthTryout?.year === life.year) return 'You already attended a youth basketball tryout this year.';
  if (basketballDevelopmentSummary(life).skill < basketball.youth.minimumSkill) return `Reach ${basketball.youth.minimumSkill}% Basketball skill.`;
  if (life.character.attributes.energy < basketball.minimum.energy) return 'Rest before trying out for the youth program.';
  return trainingFatigueIssue(life) ?? null;
}

export function basketballYouthOfferIssue(life: Life) {
  const offer = life.sports?.basketball?.youthOffer;
  const team = offer && basketballTeam(offer.team);
  if (!offer || !team || offer.year !== life.year) return 'This youth development offer is no longer available.';
  return youthEnrollmentIssue(life, team);
}

export function basketballYouthSessions(life: Life) {
  const training = life.sports?.basketball?.youth?.training;
  return training?.year === life.year ? training.sessions : 0;
}

export function basketballYouthTrainingIssue(life: Life) {
  const active = life.sports?.basketball?.youth;
  if (!active || basketballTeam(active.team)?.city !== life.character.city) return 'You need a local youth basketball membership.';
  if (basketballYouthSessions(life) >= basketball.youth.trainingLimit) return 'You have used your youth basketball training sessions this year.';
  return devActionIssue(life) ?? basketballYouthParticipationIssue(life) ?? trainingIssue(life, basketball.skill, 'practice');
}

function endYouthProgram(life: Life, reason: BasketballYouthRecord['reason']) {
  const state = life.sports?.basketball;
  const youth = state?.youth;
  if (!state || !youth) return;
  const { team, joined, rating } = youth;
  const name = basketballTeam(team)!.name;
  state.youthHistory = [...(state.youthHistory ?? []), { team, joined, rating, reason, ended: life.year }]
    .slice(-basketball.youth.historyLimit);
  delete state.youth;
  if (reason === 'died') return;
  if (reason === 'graduated') {
    recordNotice(life, 'career', 'Youth basketball completed',
      `I completed my youth basketball development with ${name}. I can now pursue university basketball or a professional tryout when eligible.`);
  } else if (reason === 'released') {
    recordNotice(life, 'career', 'Youth program place lost',
      `${name} released me from its youth basketball program after my development stalled.`);
  } else {
    recordNotice(life, 'career', 'Left youth basketball',
      `I left the ${name} youth basketball program${reason === 'relocated' ? ' when I moved away' : ''}.`);
  }
}

export function reconcileBasketballLocation(life: Life) {
  const state = life.sports?.basketball;
  if (!state) return;
  if (state.youth && basketballTeam(state.youth.team)?.city !== life.character.city) endYouthProgram(life, 'relocated');
  if (state.youthOffer && basketballTeam(state.youthOffer.team)?.city !== life.character.city) delete state.youthOffer;
  if (state.scouting?.city !== life.character.city) delete state.scouting;
}

export function endBasketballDevelopmentOnDeath(life: Life) {
  const state = life.sports?.basketball;
  if (!state) return;
  endYouthProgram(life, 'died');
  delete state.youthOffer;
  delete state.scouting;
}

export function performBasketballDevelopment(life: Life, action: BasketballDevAction) {
  switch (action.type) {
    case 'basketball-youth-tryout': {
      const team = basketballTeam(action.team);
      if (!team) return 'Choose an available youth basketball program.';
      const issue = basketballYouthTryoutIssue(life, team);
      if (issue) return issue;
      const state = basketballState(life);
      state.lastYouthTryout = { team: team.id, year: life.year };
      const random = skillRandom(life.seed, `basketball-youth-tryout:${life.year}:${team.id}`);
      const rating = Math.round(clamp(basketballDevelopmentRating(life) + random.integer(-6, 6)));
      const target = 33 + team.youth * .14;
      const accepted = rating >= target - 8 && random.next() < Math.max(.18, Math.min(.90, .60 + (rating - target) * .024));
      if (accepted) state.youthOffer = { team: team.id, year: life.year, rating };
      recordNotice(
        life,
        'career',
        accepted ? 'Youth basketball tryout passed' : 'Youth basketball tryout unsuccessful',
        `I attended a youth basketball tryout with ${team.name} in ${team.city}. ${accepted
          ? 'The coaches offered me a place in their youth development program.'
          : 'They encouraged me to keep working on my game, but there was no spot for me this year.'}`,
        { energy: -3 },
      ).meter = resultMeter('Tryout performance', rating, rating);
      return null;
    }
    case 'basketball-youth-offer': {
      const state = life.sports?.basketball;
      const offer = state?.youthOffer;
      if (!state || !offer || action.team !== offer.team || action.year !== offer.year || offer.year !== life.year ||
          life.notices.length || life.pending) return 'This youth development offer is no longer available.';
      const team = basketballTeam(offer.team)!;
      if (action.accept) {
        const issue = basketballYouthOfferIssue(life);
        if (issue) return issue;
        state.youth = { team: team.id, joined: life.year, rating: offer.rating };
      }
      delete state.youthOffer;
      recordNotice(
        life,
        'career',
        action.accept ? 'Joined youth basketball' : 'Youth basketball offer declined',
        action.accept
          ? `I joined the ${team.name} youth basketball program in ${team.city} alongside my school studies.`
          : `I turned down the youth basketball place with ${team.name}.`,
      );
      return null;
    }
    case 'basketball-youth-train': {
      const issue = basketballYouthTrainingIssue(life);
      if (issue) return issue;
      const youth = life.sports!.basketball!.youth!;
      const failed = trainSkill(life, basketball.skill, 'practice', `${basketballTeam(youth.team)!.name} Youth Program`);
      if (failed) return failed;
      youth.training = { year: life.year, sessions: basketballYouthSessions(life) + 1 };
      return null;
    }
    case 'basketball-youth-leave': {
      const issue = devActionIssue(life);
      if (issue) return issue;
      if (!life.sports?.basketball?.youth) return 'You are not in a youth basketball program.';
      endYouthProgram(life, 'left');
      return null;
    }
  }
}

export function advanceBasketballDevelopment(life: Life, couldAttendYouth: boolean, canAttendProTryout: boolean) {
  const state = life.sports?.basketball;
  const youth = state?.youth;
  if (youth && youth.evaluation?.year !== life.year) {
    const team = basketballTeam(youth.team)!;
    const before = youth.rating;
    const sessions = youth.training?.year === life.year - 1 ? youth.training.sessions : 0;
    delete youth.training;
    const summary = basketballDevelopmentSummary(life);
    const coachScore = Math.round(clamp(
      basketballDevelopmentRating(life) * .74 + team.youth * .13 +
      sessions * 3 + Math.min(4, summary.competitions) + (couldAttendYouth && sessions ? 0 : -15),
    ));
    youth.rating = Math.round(clamp(before + Math.max(-13, Math.min(13, (coachScore - before) * .55))));
    const result = !couldAttendYouth || !sessions || coachScore < 32 ? 'at-risk' : coachScore >= 55 && sessions >= 2 ? 'promising' : 'steady';
    if (life.character.age > basketball.youth.maxAge) {
      endYouthProgram(life, result === 'at-risk' && youth.evaluation?.warnings ? 'released' : 'graduated');
    } else if (result === 'at-risk' && youth.evaluation?.warnings) {
      endYouthProgram(life, 'released');
    } else {
      const previous = youth.evaluation?.result;
      youth.evaluation = { year: life.year, result, warnings: result === 'at-risk' ? 1 : 0 };
      if (previous !== result && (previous !== undefined || result !== 'steady')) {
        recordNotice(
          life,
          'career',
          'Youth basketball evaluation',
          result === 'at-risk'
            ? `My coach at ${team.name} warned that I could lose my youth basketball place if my effort did not improve next year.`
            : result === 'promising'
              ? `My coach at ${team.name} praised my basketball development this year.`
              : `My coach at ${team.name} noted steady progress and encouraged me to keep refining my fundamentals.`,
        ).meter = resultMeter('Development', before, youth.rating);
      }
    }
  }
  advanceBasketballScouting(life, canAttendProTryout);
}

function advanceBasketballScouting(life: Life, canAttendProTryout: boolean) {
  if (life.sports?.basketball?.scouting?.year === life.year) return;
  const { age, attributes } = life.character;
  if (age < basketball.scouting.minAge || isSportRetired(life, 'basketball') || life.career.retiredYear !== null ||
      currentSportsContract(life) || life.sports?.offer || attributes.health < basketball.youth.minimumHealth ||
      activePrison(life) || life.travel?.active || medicalMobilityIssue(life, 12) || currentResidency(life).type === 'Expired Residency' ||
      basketballDevelopmentSummary(life).skill < basketball.scouting.minimumSkill) {
    if (life.sports?.basketball) delete life.sports.basketball.scouting;
    return;
  }
  const candidates = cityBasketballTeams(life.character.city).flatMap((team) => {
    const { rating, threshold } = basketballYouthRecruitment(life, team);
    const edge = rating - threshold + skillRandom(life.seed, `basketball-scouting:${team.id}:${life.year}`).integer(-4, 4);
    if (edge < -10) return [];
    const level: BasketballInterest['level'] = canAttendProTryout && edge >= 9 && rating >= threshold
      ? 'invited'
      : edge >= 1 ? 'interested' : 'monitoring';
    return [{ team: team.id, level, edge }];
  }).sort((a, b) => footballInterestLevels.indexOf(b.level) - footballInterestLevels.indexOf(a.level) || b.edge - a.edge);
  if (!candidates.length && !life.sports?.basketball) return;
  const state = basketballState(life);
  const previous = state.scouting?.interests ?? [];
  const interests = candidates.slice(0, basketball.scouting.maxInterests).map(({ team, level }) => ({ team, level }));
  state.scouting = { year: life.year, city: life.character.city, ...(state.position && { position: state.position }), interests };
  const opportunity = interests.find(({ team, level }) => {
    const prior = previous.find((item) => item.team === team)?.level;
    return level === 'invited' ? prior !== 'invited' : level === 'interested' && !previous.some((item) => item.level !== 'monitoring');
  });
  if (!opportunity) return;
  const team = basketballTeam(opportunity.team)!;
  const invited = opportunity.level === 'invited';
  recordNotice(
    life,
    'career',
    invited ? 'Basketball tryout invitation' : 'Basketball scouting interest',
    invited
      ? `${team.name} in ${team.city} invited me to a professional tryout after following my basketball development.`
      : `A scout from ${team.name} in ${team.city} began following my basketball development.`,
  );
}
