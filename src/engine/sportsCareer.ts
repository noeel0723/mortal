import { policyForCity } from '../data/nationalPolicies.ts';
import { localFootballClub, professionalSports, sportsOrganization } from '../data/professionalSports.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import { footballPositions } from '../data/footballWorld.ts';
import type { FootballClub } from '../data/footballWorld.ts';
import { developmentRating, endFootballDevelopmentOnDeath, footballInterest, footballRecruitment, performFootballDevelopment, sportsReadiness } from './footballDevelopment.ts';
import { endEmployment } from './career.ts';
import { enqueueNotice, recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, record } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { medicalMobilityIssue, medicalWorkIssue, onMedicalLeave } from './medicalFunction.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { currentResidency } from './residency.ts';
import { skillRandom, trainSkill, trainingIssue } from './skills.ts';
import { currentSportsContract, sportsTrainingLimit } from './sportsTypes.ts';
import type { SportsAction, SportsAvailability, SportsContract, SportsOffer, SportsSeason } from './sportsTypes.ts';
import type { Life } from './types.ts';

export const sportsSeasonTitle = 'Professional Season Complete';
export { sportsReadiness } from './footballDevelopment.ts';

function availability(life: Life, sport: ProfessionalSport): { status: SportsAvailability; issue?: string } {
  if (activePrison(life)) return { status: 'unavailable', issue: 'You cannot play while incarcerated.' };
  if (currentResidency(life).type === 'Expired Residency') return { status: 'unavailable', issue: 'Renew your residence permit before playing.' };
  const medical = medicalWorkIssue(life, true) ?? medicalMobilityIssue(life, 12);
  if (medical || onMedicalLeave(life) || life.character.attributes.health < professionalSports[sport].minimum.health) {
    return { status: 'medical', issue: medical ?? 'Recover before returning to professional play.' };
  }
  return { status: 'available' };
}

export function sportsParticipation(life: Life, sport: ProfessionalSport) {
  if (life.travel?.active) return { status: 'unavailable' as const, issue: 'Finish your trip before returning to club activities.' };
  return availability(life, sport);
}

export function sportsEntryIssues(life: Life, sport: ProfessionalSport, trial = true) {
  const { minimum } = professionalSports[sport];
  const { age, attributes, causeOfDeath } = life.character;
  if (causeOfDeath) return ['This life has ended.'];
  if (life.sports?.retired?.sport === sport) return ['You retired from this sport.'];
  if (life.career.retiredYear !== null) return ['You have retired from full-time work.'];
  const minAge = Math.max(professionalSports[sport].entryAge, policyForCity(life.character.city).employment.fullTimeAge);
  const participation = sportsParticipation(life, sport);
  const restriction = activeCaseIssue(life);
  return [
    ...(age < minAge ? [`Professional trials open at age ${minAge}.`] : []),
    ...(sportsReadiness(life, sport).skill < minimum.skill ? [`Reach ${minimum.skill}% ${professionalSports[sport].name} skill.`] : []),
    ...(attributes.athleticism < minimum.athleticism ? [`Reach ${minimum.athleticism}% Athleticism.`] : []),
    ...(attributes.health < minimum.health ? [`Reach ${minimum.health}% Health.`] : participation.issue ? [participation.issue] : []),
    ...(trial && attributes.energy < minimum.energy ? ['Rest before attending a professional trial.'] : []),
    ...(life.academic.enrollment ? ['Finish or withdraw from your current enrollment before taking a full-time contract.'] : []),
    ...(restriction ? [restriction] : []),
  ];
}

export function footballSalaryRange(life: Life, club: FootballClub) {
  const regional = residentEarningsFactor(life.world, club.city);
  return { min: indexedCents(club.salary.min, regional), max: indexedCents(club.salary.max, regional) };
}

export function sportsTrialIssue(life: Life, sport: ProfessionalSport, clubId?: string) {
  if (!Object.hasOwn(professionalSports, sport)) return 'This sport is not available yet.';
  const club = clubId === undefined ? localFootballClub(life.character.city) : sportsOrganization(clubId);
  if (!club || club.sport !== sport) return 'Choose an available football club.';
  if (club.city !== life.character.city) return `You need to live in ${club.city} before attending a trial here.`;
  if (life.pending || life.notices.length || life.sports?.offer || life.sports?.football?.academyOffer) return 'Finish the current event first.';
  if (currentSportsContract(life)) return 'You already have an active professional contract.';
  if (life.sports?.football?.academy) return 'Complete your academy pathway before taking a professional trial.';
  if (life.sports?.lastTrial === life.year) return 'You already attended a professional trial this year.';
  if (life.sports?.contracts.at(-1)?.ended?.year === life.year) return 'Look for a new trial next year.';
  const entryIssue = sportsEntryIssues(life, sport)[0];
  if (entryIssue) return entryIssue;
  const { rating, threshold } = footballRecruitment(life, club);
  return rating + 10 < threshold ? `This club needs a readiness rating of at least ${threshold - 10} to consider a trial.` : null;
}

export function sportsOfferIssue(life: Life, offer: SportsOffer) {
  if (offer.start !== life.year || sportsOrganization(offer.organization)?.city !== life.character.city) return 'This offer is no longer available.';
  if (currentSportsContract(life) || life.sports?.football?.academy) return 'You already have a football commitment.';
  if (!offer.renewal) return sportsEntryIssues(life, offer.sport, false)[0] ?? null;
  if (life.character.causeOfDeath || life.career.retiredYear !== null || life.academic.enrollment) return 'You are no longer available for a full-time contract.';
  return activeCaseIssue(life) ?? sportsParticipation(life, offer.sport).issue ?? null;
}

export function sportsTrainingIssue(life: Life) {
  const contract = currentSportsContract(life);
  if (!contract) return 'You need a current sports contract.';
  if (life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if ((life.sports?.training?.year === life.year ? life.sports.training.sessions : 0) >= sportsTrainingLimit) {
    return 'You have completed your club training sessions for this season.';
  }
  return sportsParticipation(life, contract.sport).issue ?? trainingIssue(life, professionalSports[contract.sport].skill, 'practice');
}

function closeContract(life: Life, reason: NonNullable<SportsContract['ended']>['reason']) {
  const contract = currentSportsContract(life);
  if (contract) contract.ended = { year: life.year, reason };
  if (life.sports) {
    delete life.sports.offer;
    delete life.sports.training;
  }
  return contract;
}

export function endSportsOnDeath(life: Life) {
  closeContract(life, 'died');
  endFootballDevelopmentOnDeath(life);
}

export function performSportsAction(life: Life, action: SportsAction) {
  switch (action.type) {
    case 'sports-trial': {
      const issue = sportsTrialIssue(life, action.sport, action.club);
      if (issue) return issue;
      const sport = professionalSports[action.sport];
      const club = action.club === undefined ? localFootballClub(life.character.city) : sportsOrganization(action.club)!;
      const evaluation = footballRecruitment(life, club);
      const invited = footballInterest(life, club.id) === 'invited';
      const career = life.sports ??= { contracts: [], seasons: [] };
      career.lastTrial = life.year;
      const random = skillRandom(life.seed, `professional-trial:${sport.id}:${life.year}:${club.id}`);
      const score = clamp(evaluation.rating + random.integer(-8, 8));
      const edge = score - evaluation.threshold;
      const chance = Math.max(.14, Math.min(.92, .55 + edge * .025 + (invited ? .10 : 0)));
      if (edge >= -7 && random.next() < chance) {
        const years = edge >= 14 ? sport.contract.maxYears : edge < 0 ? sport.contract.minYears : sport.contract.years;
        const { min, max } = footballSalaryRange(life, club);
        const share = Math.max(0, Math.min(1, (edge + 7 + evaluation.experience) / 37));
        career.offer = { sport: sport.id, organization: club.id, start: life.year, end: life.year + years,
          salary: Math.round(min + (max - min) * share), position: evaluation.position,
          performance: score, renewal: false };
      }
      const story = career.offer
        ? `I attended a ${sport.name.toLowerCase()} trial with ${club.name} in ${club.city}. The club offered me a professional contract.`
        : `I attended a ${sport.name.toLowerCase()} trial with ${club.name} in ${club.city}, but the club did not offer me a contract.`;
      const notice = recordNotice(life, 'career', career.offer ? 'A Promising Trial' : 'Trial Unsuccessful', story, { energy: -3 });
      notice.meter = resultMeter('Trial Performance', score, score);
      return null;
    }
    case 'sports-offer': {
      const career = life.sports;
      const offer = career?.offer;
      if (!career || !offer || offer.start !== action.start || offer.start !== life.year || life.notices.length) {
        return 'This offer is no longer available.';
      }
      const club = sportsOrganization(offer.organization)!;
      if (!action.accept) {
        delete career.offer;
        recordNotice(life, 'career', 'Contract Declined', `I turned down the offer from ${club.name}.`);
        return null;
      }
      const issue = sportsOfferIssue(life, offer);
      if (issue) return issue;
      const previousJob = !!life.career.current;
      if (previousJob) endEmployment(life, 'changed jobs');
      life.career.seeking = false;
      const first = !career.contracts.length;
      const { renewal, ...contract } = offer;
      career.contracts.push(contract);
      if (career.football) delete career.football.scouting;
      delete career.offer;
      const position = contract.position ? ` as a ${footballPositions[contract.position].name.toLowerCase()}` : '';
      recordNotice(life, 'career', renewal ? 'Contract Renewed' : first ? 'Professional Debut' : 'Back in Professional Football',
        `I ${renewal ? 'renewed my professional contract with' : 'signed a professional contract with'} ${club.name} in ${club.city}${position}.` +
        (previousJob ? ' I left my previous job to take the full-time contract.' : ''));
      return null;
    }
    case 'sports-train': {
      const issue = sportsTrainingIssue(life);
      if (issue) return issue;
      const contract = currentSportsContract(life)!;
      const club = sportsOrganization(contract.organization)!;
      const failed = trainSkill(life, professionalSports[contract.sport].skill, 'practice', club.name);
      if (failed) return failed;
      const career = life.sports!;
      const sessions = career.training?.year === life.year ? career.training.sessions : 0;
      career.training = { year: life.year, sessions: sessions + 1 };
      return null;
    }
    case 'sports-leave': {
      if (life.notices.length || life.sports?.offer) return 'Finish the current event first.';
      const contract = closeContract(life, action.retire ? 'retired' : 'left');
      if (!contract) return 'You need a current sports contract.';
      if (action.retire) life.sports!.retired = { sport: contract.sport, year: life.year };
      const club = sportsOrganization(contract.organization)!;
      recordNotice(life, 'career', action.retire ? 'Retired from Football' : 'Left Professional Football',
        action.retire ? `I retired from professional football at age ${life.character.age} and left ${club.name}.` :
          `I left ${club.name} before the end of my contract. My previous seasons remain on my career record.`);
      return null;
    }
    case 'football-position': case 'football-academy-trial': case 'football-academy-offer':
    case 'football-academy-train': case 'football-academy-leave':
      return performFootballDevelopment(life, action);
  }
}

export function projectedSportsSeason(life: Life, settlementYear: number, departedJob: boolean) {
  const contract = currentSportsContract(life);
  const year = settlementYear - 1;
  if (!contract || life.character.causeOfDeath || year < contract.start || year >= contract.end ||
    (life.sports?.seasons.at(-1)?.year ?? -Infinity) >= year) return;
  const status = availability(life, contract.sport).status;
  const sessions = life.sports?.training?.year === year ? life.sports.training.sessions : 0;
  const { prime } = professionalSports[contract.sport];
  const random = skillRandom(life.seed, `professional-season:${contract.sport}:${year}`);
  const peakShift = skillRandom(life.seed, `athletic-prime:${contract.sport}`).integer(-prime.variation, prime.variation);
  const age = year - life.character.birthYear;
  const ageEffect = age < prime.from + peakShift ? 1.5 :
    age > prime.to + peakShift ? -Math.min(7, (age - prime.to - peakShift) * prime.decline) : 0;
  const gain = status === 'available' ? (developmentRating(life, contract.sport) - contract.performance) * .18 +
    ageEffect + ([0, 2, 3.5, 4.5][sessions] ?? 0) + random.integer(-4, 3) : status === 'medical' ? -2 : -3;
  return {
    year, contractStart: contract.start, performance: Math.round(clamp(contract.performance + gain)),
    availability: status, sessions,
    earnings: Math.round(contract.salary * (departedJob ? .5 : 1) * (status === 'available' ? 1 : status === 'medical' ? .5 : 0)),
  } satisfies SportsSeason;
}

// Called once by the income tier, before deductions and household bills.
export function settleSportsSeason(life: Life, season: SportsSeason) {
  const career = life.sports;
  const contract = currentSportsContract(life);
  if (!career || !contract || contract.start !== season.contractStart || season.year + 1 !== life.year ||
    (career.seasons.at(-1)?.year ?? -Infinity) >= season.year) return;
  const club = sportsOrganization(contract.organization)!;
  const expires = life.year >= contract.end;
  const renew = expires && season.availability !== 'unavailable' && season.performance >= 60;
  const participation = season.availability === 'available' ? season.earnings < contract.salary ?
    'I played the season and received prorated club pay' : 'I played the season and received my contract salary' :
    season.availability === 'medical' ? 'I missed play on medical leave and received reduced contract pay' :
      'I was unavailable for play and did not earn a salary';
  const before = contract.performance;
  const receipt = life.transactions.length;
  const balance = life.character.bank;
  record(life, 'career',
    `My ${season.year} season with ${club.name} ended. ${participation}.` +
    (expires ? renew ? ' My contract expired, and the club offered a renewal.' : ' My contract expired without a renewal offer.' : ''),
    { bank: season.earnings }, 'salary', club.country);
  const earnings = life.character.bank - balance;
  const notice = enqueueNotice(life, sportsSeasonTitle, resultMeter('Performance', before, season.performance));
  if (earnings > 0) notice.context = { money: { amount: earnings, label: 'Professional salary' } };
  career.seasons.push({ ...season, earnings, ...(earnings > 0 ? { receipt } : {}) });
  contract.performance = season.performance;
  delete career.training;
  if (expires) {
    closeContract(life, 'expired');
    if (renew) {
      career.offer = { sport: contract.sport, organization: contract.organization, start: life.year,
        end: life.year + professionalSports[contract.sport].contract.years, salary: contract.salary,
        position: contract.position ?? footballRecruitment(life, club).position, performance: season.performance, renewal: true };
    }
  }
}
