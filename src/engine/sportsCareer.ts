import { countryOf } from '../data/geography.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { localFootballClub, professionalSports, sportsOrganization } from '../data/professionalSports.ts';
import type { ProfessionalSport } from '../data/professionalSports.ts';
import { hasTalent } from '../data/talents.ts';
import { activeCombatCareer } from './combat.ts';
import { ensurePublicFame } from './fame.ts';
import { enqueueSportsAwardNotice, formatSportsAwardTitle } from './sportsAwards.ts';
import { basketballLeague, basketballTeam } from '../data/basketballWorld.ts';
import type { BasketballInjuryId } from '../data/basketballCompetitions.ts';
import { footballClub, footballLeague } from '../data/footballWorld.ts';
import {
  basketballReadiness, basketballRetirementStory, basketballSigningStory, basketballTrainingSessions,
  basketballTryoutIssue, performBasketballPosition, performBasketballTraining, performBasketballTryout,
  projectBasketballSeason, registerBasketballPlayer, settleBasketballSeason,
} from './basketballCareer.ts';
import { projectBasketballInternationalSeason, projectBasketballPlayoffsAndAwards } from './basketballCompetitions.ts';
import {
  basketballMarketOfferIssue, basketballOfferRevision, foreignBasketballMove, grantBasketballWorkPermit,
  negotiateBasketballTerms, performBasketballDraft, performBasketballTradeRequest,
} from './basketballContracts.ts';
import { endBasketballDevelopmentOnDeath, performBasketballDevelopment } from './basketballDevelopment.ts';
import type { BasketballInternationalSeason } from './basketballEnrichmentTypes.ts';
import { activeBasketballInjury, basketballInjuryPlan, basketballRecoveryAbsence } from './basketballInjury.ts';
import { applyBasketballNational, nationalBasketballIssue } from './basketballNational.ts';
import { basketballCoachFeedback, basketballCoachPlayingTime, basketballTeamIssue, introduceBasketballTeam } from './basketballTeam.ts';
import { endFootballDevelopmentOnDeath, footballInterest, footballRecruitment, performFootballDevelopment, sportsReadiness } from './footballDevelopment.ts';
import {
  footballOfferRevision, footballSalaryRange, foreignFootballMove,
  grantClubWorkPermit, negotiateFootballTerms, performFootballTransferRequest,
} from './footballContracts.ts';
import { footballRetirementStory, footballSeasonStory, footballSigningStory } from './footballNarratives.ts';
import {
  closeFootballDevelopmentYear, footballContractPosition, improveTechnicalAbility, positionAttributes,
  projectFootballPerformance, registerFootballPlayer,
} from './footballPerformance.ts';
import { endEmployment } from './career.ts';
import { projectClubCompetitions, projectInternationalSeason, summarizeFootballAchievements } from './footballCompetitions.ts';
import { activeFootballInjury, footballInjuryPlan, footballInjuryTrainingIssue, footballRecoveryAbsence, recordFootballInjury } from './footballInjury.ts';
import { applyFootballNational, nationalFootballIssue, settleNationalFootball } from './footballNational.ts';
import { footballCoachReview, footballTeamIssue, introduceFootballTeam } from './footballTeam.ts';
import type { InternationalSeason } from './footballEnrichmentTypes.ts';
import type { FootballInjuryId } from '../data/footballCompetitions.ts';
import { enqueueNotice, recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, record } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { medicalMobilityIssue, medicalWorkIssue, onMedicalLeave } from './medicalFunction.ts';
import { activePrison } from './prisonState.ts';
import { emigrate } from './migration.ts';
import { relocate, relocationIssue } from './relocation.ts';
import { currentResidency } from './residency.ts';
import { skillRandom, trainSkill, trainingIssue } from './skills.ts';
import { basketballOfferId, currentSportContract, currentSportsContract, footballOfferId, isSportRetired, sportsTrainingLimit } from './sportsTypes.ts';
import type { BasketballAttributes, FootballAttributes, FootballMarketOffer, SportsAction, SportsAvailability, SportsContract, SportsOffer, SportsSeason } from './sportsTypes.ts';
import type { Life } from './types.ts';

export const sportsSeasonTitle = 'Professional Season Complete';
export { sportsReadiness } from './footballDevelopment.ts';
export { footballSalaryRange, footballTransferRequestIssue } from './footballContracts.ts';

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
  if (isSportRetired(life, sport)) return ['You retired from this sport.'];
  if (life.career.retiredYear !== null) return ['You have retired from full-time work.'];
  if (activeCombatCareer(life)) return ['Retire from Combat Sports before pursuing a pro team contract.'];
  const minAge = Math.max(professionalSports[sport].entryAge, policyForCity(life.character.city).employment.fullTimeAge);
  const participation = sportsParticipation(life, sport);
  const injuryIssue = trial && sport === 'football' ? footballInjuryTrainingIssue(life) : null;
  const skillLevel = sport === 'basketball' ? basketballReadiness(life).skill : sportsReadiness(life, sport).skill;
  const requiredSkill = Math.max(20, minimum.skill - (hasTalent(life, 'sports') ? 10 : 0));
  const restriction = activeCaseIssue(life);
  return [
    ...(age < minAge ? [`Professional ${sport === 'basketball' ? 'tryouts' : 'trials'} open at age ${minAge}.`] : []),
    ...(skillLevel < requiredSkill ? [`Reach ${requiredSkill}% ${professionalSports[sport].name} skill.`] : []),
    ...(attributes.athleticism < minimum.athleticism ? [`Reach ${minimum.athleticism}% Athleticism.`] : []),
    ...(attributes.health < minimum.health ? [`Reach ${minimum.health}% Health.`] : participation.issue ? [participation.issue] : []),
    ...(injuryIssue ? [injuryIssue] : []),
    ...(trial && attributes.energy < minimum.energy ? [`Rest before attending a professional ${sport === 'basketball' ? 'tryout' : 'trial'}.`] : []),
    ...(life.academic.enrollment ? ['Finish or withdraw from your current enrollment before taking a full-time contract.'] : []),
    ...(restriction ? [restriction] : []),
  ];
}

export function sportsTrialIssue(life: Life, sport: ProfessionalSport, clubId?: string) {
  if (!Object.hasOwn(professionalSports, sport)) return 'This sport is not available yet.';
  if (sport === 'basketball') return basketballTryoutIssue(life, sportsEntryIssues(life, 'basketball'), clubId);
  const club = clubId === undefined ? localFootballClub(life.character.city) : footballClub(clubId);
  if (!club || club.sport !== sport) return 'Choose an available football club.';
  if (club.city !== life.character.city) return `You need to live in ${club.city} before attending a trial here.`;
  if (life.pending || life.notices.length || life.sports?.offer || life.sports?.football?.academyOffer) return 'Finish the current event first.';
  if (currentSportsContract(life)) return 'You already have an active professional contract.';
  if (life.sports?.football?.academy) return 'Complete your academy pathway before taking a professional trial.';
  if (life.sports?.lastTrial === life.year) return 'You already attended a professional trial this year.';
  if (life.sports?.contracts.some((c) => c.start === life.year)) return 'You already signed a professional sports contract this year.';
  const latest = life.sports?.contracts.at(-1);
  if (latest?.ended?.year === life.year && (latest.sport === 'football' || latest.ended.reason !== 'expired')) {
    return 'Look for a new trial next year.';
  }
  const entryIssue = sportsEntryIssues(life, sport)[0];
  if (entryIssue) return entryIssue;
  const { rating, threshold } = footballRecruitment(life, club);
  return rating + 10 < threshold ? `This club needs a readiness rating of at least ${threshold - 10} to consider a trial.` : null;
}

export function sportsOfferIssue(life: Life, offer: SportsOffer) {
  const org = sportsOrganization(offer.organization);
  const isDraft = offer.sport === 'basketball' && (offer.draftRound === 'first' || offer.draftRound === 'second');
  if (!org || offer.start !== life.year) return 'This offer is no longer available.';
  if (isDraft ? org.country !== countryOf(life.character.city) : org.city !== life.character.city) return 'This offer is no longer available.';
  if (currentSportsContract(life) || life.sports?.football?.academy || life.sports?.basketball?.youth) return 'You already have a sports commitment.';
  if (life.sports?.contracts.some((c) => c.start === life.year)) return 'You already signed a professional sports contract this year.';
  if (!offer.renewal) {
    const entry = sportsEntryIssues(life, offer.sport, false)[0];
    if (entry) return entry;
    return isDraft && org.city !== life.character.city ? relocationIssue(life, org.city) : null;
  }
  if (life.character.causeOfDeath || life.career.retiredYear !== null || life.academic.enrollment) return 'You are no longer available for a full-time contract.';
  return activeCaseIssue(life) ?? sportsParticipation(life, offer.sport).issue ?? null;
}

export function footballMarketOfferIssue(life: Life, offer: FootballMarketOffer, members: string[] = []) {
  const career = life.sports;
  const source = career?.contracts.findLast((c) => c.sport === 'football');
  const lastSeason = career?.seasons.findLast((s) => !s.basketball);
  const club = footballClub(offer.organization);
  if (!club || !source || !career || career.market?.year !== life.year || offer.start !== life.year || source.start !== offer.sourceStart ||
      lastSeason?.contractStart !== source.start || lastSeason?.year !== life.year - 1) {
    return 'This offer has expired.';
  }
  const formerClub = footballClub(source.organization)!;
  if (isSportRetired(life, 'football') || life.career.retiredYear !== null || life.character.causeOfDeath || life.academic.enrollment ||
      life.character.city !== formerClub.city) return 'You are unavailable for this contract.';
  if (!source.ended && !offer.release) return 'Your current club has not agreed to a release.';
  if (source.ended && (source.ended.reason !== 'expired' || source.ended.year !== life.year)) return 'The previous contract is no longer eligible.';
  if (offer.kind === 'renewal' && (!source.ended || source.organization !== club.id)) return 'This renewal is unavailable.';
  const restriction = activeCaseIssue(life) ?? sportsParticipation(life, offer.sport).issue;
  if (restriction) return restriction;
  if (formerClub.country !== club.country) return foreignFootballMove(life, club, offer.release ? source.start : undefined, members).issue;
  return club.city === life.character.city ? null : relocationIssue(life, club.city, offer.release ? source.start : undefined);
}

export function sportsTrainingIssue(life: Life) {
  const contract = currentSportContract(life, 'football');
  if (!contract) return 'You need a current football contract.';
  if (life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if (life.character.attributes.energy < professionalSports[contract.sport].minimum.energy) return 'Rest before taking part in club training.';
  if ((life.sports?.training?.year === life.year ? life.sports.training.sessions : 0) >= sportsTrainingLimit) {
    return 'You have completed your club training sessions for this season.';
  }
  return footballInjuryTrainingIssue(life) ?? sportsParticipation(life, contract.sport).issue ??
    trainingIssue(life, professionalSports[contract.sport].skill, 'practice');
}

function closeContract(life: Life, reason: NonNullable<SportsContract['ended']>['reason']) {
  const contract = currentSportsContract(life);
  if (contract) contract.ended = { year: life.year, reason };
  if (life.sports) {
    delete life.sports.offer;
    if (!contract || contract.sport === 'football') {
      delete life.sports.training;
      delete life.sports.team;
      if (life.sports.professional) delete life.sports.professional.manager;
    }
    if (!contract || contract.sport === 'basketball') {
      if (life.sports.basketball) {
        delete life.sports.basketball.training;
        delete life.sports.basketball.team;
        if (life.sports.basketball.professional) delete life.sports.basketball.professional.coach;
      }
    }
  }
  return contract;
}

export function endSportsOnDeath(life: Life) {
  closeContract(life, 'died');
  if (life.sports) delete life.sports.market;
  if (life.sports?.basketball) {
    delete life.sports.basketball.market;
    if (life.sports.basketball.national) delete life.sports.basketball.national.call;
  }
  if (life.sports?.national) delete life.sports.national.call;
  endFootballDevelopmentOnDeath(life);
  endBasketballDevelopmentOnDeath(life);
}

function signSportsOffer(life: Life, offer: SportsOffer, transfer = false, foreign = false) {
  const career = life.sports!;
  const previousJob = !!life.career.current;
  if (previousJob) endEmployment(life, 'changed jobs');
  life.career.seeking = false;
  const firstInSport = !career.contracts.some((entry) => entry.sport === offer.sport);
  const contract: SportsContract = {
    sport: offer.sport, organization: offer.organization, start: offer.start, end: offer.end,
    salary: offer.salary, ...(offer.position && { position: offer.position }), performance: offer.performance,
  };
  if (offer.sport === 'basketball') {
    const team = basketballTeam(offer.organization)!;
    const previous = career.seasons.findLast((s) => s.basketball);
    career.contracts.push(contract);
    registerBasketballPlayer(life, contract);
    introduceBasketballTeam(life);
    if (offer.renewal && previous?.basketball && previous.year === life.year - 1) {
      career.basketball!.professional!.coach = {
        contractStart: contract.start, trust: previous.basketball.trust, role: previous.basketball.nextRole,
      };
    }
    delete career.offer;
    delete career.market;
    if (career.football) {
      delete career.football.scouting;
      delete career.football.academyOffer;
    }
    if (career.basketball) {
      delete career.basketball.market;
      delete career.basketball.scouting;
      delete career.basketball.youthOffer;
    }
    recordNotice(
      life,
      'career',
      foreign ? 'International basketball move' : transfer ? 'Basketball trade completed' : offer.draftRound ? 'Rookie Contract Signed' :
        offer.renewal ? 'Contract renewed' : firstInSport ? 'Professional Debut' : 'Back in Professional Basketball',
      basketballSigningStory(life, team, contract, {
        first: firstInSport, renewal: offer.renewal, trade: transfer, foreign, draftRound: offer.draftRound, previousJob,
      }),
    );
    return;
  }
  const club = footballClub(offer.organization)!;
  const previous = career.seasons.findLast((s) => !s.basketball);
  career.contracts.push(contract);
  registerFootballPlayer(life, contract);
  introduceFootballTeam(life);
  if (offer.renewal && previous?.football && previous.year === life.year - 1) {
    career.professional!.manager = { contractStart: contract.start, trust: previous.football.trust, role: previous.football.nextRole };
  }
  if (career.football) delete career.football.scouting;
  if (career.basketball) {
    delete career.basketball.market;
    delete career.basketball.scouting;
    delete career.basketball.youthOffer;
    if (career.basketball.national) {
      delete career.basketball.national.call;
      if (career.basketball.national.status !== 'not-selected') career.basketball.national.status = 'not-selected';
    }
  }
  delete career.offer;
  delete career.market;
  recordNotice(life, 'career', transfer ? 'Football transfer completed' : offer.renewal ? 'Contract renewed' :
    firstInSport ? 'Professional Debut' : 'Back in Professional Football',
    footballSigningStory(life, club, contract, { first: firstInSport, renewal: offer.renewal, transfer, foreign, previousJob }));
}

export function performSportsAction(life: Life, action: SportsAction) {
  switch (action.type) {
    case 'sports-trial': {
      if (action.sport === 'basketball') {
        return performBasketballTryout(life, sportsEntryIssues(life, 'basketball'), action.club);
      }
      const issue = sportsTrialIssue(life, action.sport, action.club);
      if (issue) return issue;
      const sport = professionalSports[action.sport];
      const club = action.club === undefined ? localFootballClub(life.character.city) : footballClub(action.club)!;
      const evaluation = footballRecruitment(life, club);
      const invited = footballInterest(life, club.id) === 'invited';
      const career = life.sports ??= { contracts: [], seasons: [] };
      career.lastTrial = life.year;
      const random = skillRandom(life.seed, `professional-trial:${sport.id}:${life.year}:${club.id}`);
      const score = clamp(evaluation.rating + random.integer(-8, 8));
      const edge = score - evaluation.threshold;
      const chance = Math.max(.14, Math.min(.92, .55 + edge * .025 + (invited ? .10 : 0)));
      if (edge >= -7 && random.next() < chance) {
        if (career.basketball) {
          delete career.basketball.market;
          delete career.basketball.scouting;
          delete career.basketball.youthOffer;
        }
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
      if (!career || !offer || offer.start !== action.start || offer.start !== life.year || life.notices.length ||
          (action.revision ?? 0) !== footballOfferRevision(offer)) {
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
      if (offer.sport === 'basketball' && offer.draftRound && club.city !== life.character.city) {
        const moveIssue = relocate(life, club.city);
        if (moveIssue) return moveIssue;
      }
      signSportsOffer(life, offer);
      return null;
    }
    case 'sports-negotiate': {
      const career = life.sports;
      if (!career || life.notices.length || life.pending) return 'Finish the current event first.';
      const global = career.offer;
      const market = career.market;
      const listed = market?.offers.find((offer) => offer.id === action.offer);
      const current = global && global.sport === 'football' && footballOfferId(global.organization, global.start) === action.offer ? global : undefined;
      if (!current && !listed) return 'This offer is no longer available.';
      if (action.revision !== 0 || (current ?? listed)?.negotiated) return 'You already negotiated this offer.';
      if (current) {
        const issue = sportsOfferIssue(life, current);
        if (issue) return issue;
        const result = negotiateFootballTerms(life, current, action);
        if (result.issue) return result.issue;
        if (result.revised) career.offer = result.revised;
        else delete career.offer;
      } else if (listed && market) {
        const members = action.members ?? [];
        if (!Array.isArray(members) || members.some((id) => typeof id !== 'string') || new Set(members).size !== members.length) {
          return 'Choose valid relatives for the move.';
        }
        const issue = footballMarketOfferIssue(life, listed, members);
        if (issue) return issue;
        const result = negotiateFootballTerms(life, listed, action);
        if (result.issue) return result.issue;
        market.offers = market.offers.flatMap((offer) => offer === listed ? result.revised ? [result.revised] : [] : [offer]);
      }
      return null;
    }
    case 'football-market-offer': {
      const career = life.sports;
      const market = career?.market;
      const offer = market?.offers.find((item) => item.id === action.offer);
      if (!career || !market || market.year !== life.year || !offer || action.revision !== footballOfferRevision(offer) ||
          life.pending || life.notices.length || career.offer) return 'This offer is no longer available.';
      const club = footballClub(offer.organization)!;
      if (!action.accept) {
        market.offers = market.offers.filter((item) => item !== offer);
        recordNotice(life, 'career', 'Contract declined', `I turned down the offer from ${club.name}.`);
        return null;
      }
      const members = action.members ?? [];
      if (!Array.isArray(members) || members.some((id) => typeof id !== 'string') || new Set(members).size !== members.length) {
        return 'Choose valid relatives for the move.';
      }
      const issue = footballMarketOfferIssue(life, offer, members);
      if (issue) return issue;
      const source = career.contracts.findLast((c) => c.sport === 'football')!;
      const foreign = footballClub(source.organization)!.country !== club.country;
      const move = foreign ? foreignFootballMove(life, club, offer.release ? source.start : undefined, members) : undefined;
      // The caller mutates a cloned turn. A relocation error discards the entire transition.
      if (offer.release) closeContract(life, 'transferred');
      if (foreign && !move?.application && !move?.sponsored) return 'An approved relocation is required.';
      if (club.city !== life.character.city) {
        const permitId = move?.application?.id ?? (foreign && move?.sponsored ? grantClubWorkPermit(life, club).id : undefined);
        const moveIssue = permitId ? emigrate(life, permitId, members, []) : relocate(life, club.city);
        if (moveIssue) return moveIssue;
      }
      signSportsOffer(life, offer, offer.kind === 'transfer', foreign);
      return null;
    }
    case 'football-transfer-request':
      return performFootballTransferRequest(life, sportsParticipation(life, 'football').issue);
    case 'sports-train': {
      const issue = sportsTrainingIssue(life);
      if (issue) return issue;
      const contract = currentSportContract(life, 'football')!;
      const club = footballClub(contract.organization)!;
      const focus = action.focus;
      if (focus && !(positionAttributes(footballContractPosition(life, contract)) as readonly string[]).includes(focus)) {
        return 'Choose a training focus for your position.';
      }
      if (!life.sports?.professional) registerFootballPlayer(life, contract);
      const failed = trainSkill(life, professionalSports[contract.sport].skill, 'practice', club.name);
      if (failed) return failed;
      const technical = improveTechnicalAbility(life, contract, focus);
      const notice = life.notices.at(-1)!;
      const base = life.journal[notice.entry]!;
      const gain = technical.after - technical.before;
      notice.title = gain > 0 ? `${technical.label} improved` : 'A demanding training session';
      notice.meter = resultMeter(technical.label, technical.before, technical.after);
      const detail = gain > 0 ? `I improved my ${technical.label.toLowerCase()} during club training with ${club.name}.` :
        `I worked on my ${technical.label.toLowerCase()} at ${club.name}. The session gave me practice, but my technical rating stayed the same.`;
      life.journal[notice.entry] = { ...base, text: detail };
      const career = life.sports!;
      const sessions = career.training?.year === life.year ? career.training.sessions : 0;
      career.training = { year: life.year, sessions: sessions + 1 };
      const injury = footballInjuryPlan(life, 'training', life.year);
      if (injury) recordFootballInjury(life, injury.kind, 'training', 0);
      return null;
    }
    case 'sports-leave': {
      if (life.notices.length || life.sports?.offer) return 'Finish the current event first.';
      const career = life.sports;
      const active = currentSportsContract(life);
      const sport = action.sport ?? active?.sport ?? career?.contracts.at(-1)?.sport;
      const latest = sport ? career?.contracts.findLast((entry) => entry.sport === sport) : undefined;
      if (!career || !sport || !latest || isSportRetired(life, sport) || (!action.retire && (!active || active.sport !== sport))) {
        return 'You need an eligible professional sports career.';
      }
      if (active?.sport === sport) closeContract(life, action.retire ? 'retired' : 'left');
      if (sport === 'football') delete career.market;
      if (action.retire) {
        career.retiredSports = { ...career.retiredSports, [sport]: life.year };
        if (sport === 'football') {
          career.retired = { sport: 'football', year: life.year };
          if (career.football) delete career.football.scouting;
          if (career.national) {
            delete career.national.call;
            career.national.retired ??= life.year;
            career.national.status = 'not-selected';
          }
        }
      }
      if (sport === 'basketball') {
        if (career.basketball) {
          delete career.basketball.market;
          if (action.retire) {
            delete career.basketball.scouting;
            delete career.basketball.youthOffer;
            if (career.basketball.national) {
              delete career.basketball.national.call;
              career.basketball.national.retired ??= life.year;
              career.basketball.national.status = 'not-selected';
            }
          }
        }
        const team = basketballTeam(latest.organization)!;
        const bSeasons = career.seasons.filter((s) => s.basketball);
        const totalPoints = bSeasons.reduce((sum, s) => sum + (s.basketball?.points ?? 0), 0);
        recordNotice(life, 'career', action.retire ? 'Retired from Basketball' : 'Left Professional Basketball',
          action.retire ? basketballRetirementStory(life, team, bSeasons.length, totalPoints) :
            `I left ${team.name} before the end of my contract. My completed basketball seasons remain on my career record.`);
        return null;
      }
      const club = footballClub(latest.organization)!;
      const fSeasons = career.seasons.filter((s) => !s.basketball);
      const caps = career.national?.seasons.reduce((sum, row) => sum + row.records.reduce((total, entry) => total + entry.appearances, 0), 0) ?? 0;
      const trophies = fSeasons.reduce((sum, season) => sum + (season.competitions?.achievements.filter((a) => a.category === 'trophy').length ?? 0), 0) +
        (career.national?.seasons.reduce((sum, row) => sum + row.achievements.filter((a) => a.category === 'trophy').length, 0) ?? 0);
      recordNotice(life, 'career', action.retire ? 'Retired from Football' : 'Left Professional Football',
        action.retire ? footballRetirementStory(life, club, fSeasons.length, caps, trophies) :
          `I left ${club.name} before the end of my contract. My previous seasons remain on my career record.`);
      return null;
    }
    case 'basketball-position':
      return performBasketballPosition(life, action.position);
    case 'basketball-train':
      return performBasketballTraining(life, sportsParticipation(life, 'basketball').issue, action.focus);
    case 'basketball-draft':
      return performBasketballDraft(life, sportsEntryIssues(life, 'basketball'), action.league);
    case 'basketball-trade-request':
      return performBasketballTradeRequest(life, sportsParticipation(life, 'basketball').issue);
    case 'basketball-negotiate': {
      const career = life.sports;
      if (!career || life.notices.length || life.pending) return 'Finish the current event first.';
      const global = career.offer;
      const market = career.basketball?.market;
      const listed = market?.offers.find((offer) => offer.id === action.offer);
      const current = global && global.sport === 'basketball' && basketballOfferId(global.organization, global.start) === action.offer ? global : undefined;
      if (!current && !listed) return 'This offer is no longer available.';
      if (action.revision !== 0 || (current ?? listed)?.negotiated) return 'You already negotiated this offer.';
      if (current) {
        const issue = sportsOfferIssue(life, current);
        if (issue) return issue;
        const result = negotiateBasketballTerms(life, current, action);
        if (result.issue) return result.issue;
        if (result.revised) career.offer = result.revised;
        else delete career.offer;
      } else if (listed && market) {
        const members = action.members ?? [];
        if (!Array.isArray(members) || members.some((id) => typeof id !== 'string') || new Set(members).size !== members.length) {
          return 'Choose valid relatives for the move.';
        }
        const issue = basketballMarketOfferIssue(life, listed, sportsParticipation(life, 'basketball').issue, members);
        if (issue) return issue;
        const result = negotiateBasketballTerms(life, listed, action);
        if (result.issue) return result.issue;
        market.offers = market.offers.flatMap((offer) => offer === listed ? result.revised ? [result.revised] : [] : [offer]);
      }
      return null;
    }
    case 'basketball-market-offer': {
      const career = life.sports;
      const market = career?.basketball?.market;
      const offer = market?.offers.find((item) => item.id === action.offer);
      if (!career || !market || market.year !== life.year || !offer || action.revision !== basketballOfferRevision(offer) ||
          life.pending || life.notices.length || career.offer) return 'This offer is no longer available.';
      const team = basketballTeam(offer.organization)!;
      if (!action.accept) {
        market.offers = market.offers.filter((item) => item !== offer);
        recordNotice(life, 'career', 'Contract declined', `I turned down the offer from ${team.name}.`);
        return null;
      }
      const members = action.members ?? [];
      if (!Array.isArray(members) || members.some((id) => typeof id !== 'string') || new Set(members).size !== members.length) {
        return 'Choose valid relatives for the move.';
      }
      const issue = basketballMarketOfferIssue(life, offer, sportsParticipation(life, 'basketball').issue, members);
      if (issue) return issue;
      const foreign = countryOf(life.character.city) !== team.country;
      const move = foreign ? foreignBasketballMove(life, team, offer.release ? offer.sourceStart : undefined, members) : undefined;
      // Atomic transition: if relocation fails, the caller discards the cloned turn.
      if (offer.release) closeContract(life, 'transferred');
      if (foreign && !move?.application && !move?.sponsored) return 'An approved relocation is required.';
      if (team.city !== life.character.city) {
        const permitId = move?.application?.id ?? (foreign && move?.sponsored ? grantBasketballWorkPermit(life, team).id : undefined);
        const moveIssue = permitId ? emigrate(life, permitId, members, []) : relocate(life, team.city);
        if (moveIssue) return moveIssue;
      }
      signSportsOffer(life, offer, offer.kind === 'trade' || (offer.kind === 'international' && offer.release), foreign);
      return null;
    }
    case 'basketball-national-choice': case 'basketball-call-up': case 'basketball-international-retire':
      return applyBasketballNational(life, action);
    case 'basketball-team-meet': {
      const issue = basketballTeamIssue(life);
      if (issue) return issue;
      if (!introduceBasketballTeam(life)) return 'There are no new team members to meet right now.';
      recordNotice(life, 'career', 'Meet the team', 'I met my basketball head coach and teammates.');
      return null;
    }
    case 'basketball-coach-feedback':
      return basketballCoachFeedback(life, action.approach);
    case 'basketball-coach-playing-time':
      return basketballCoachPlayingTime(life);
    case 'basketball-youth-tryout': case 'basketball-youth-offer':
    case 'basketball-youth-train': case 'basketball-youth-leave':
      return performBasketballDevelopment(life, action);
    case 'football-team-meet': {
      const issue = footballTeamIssue(life);
      if (issue) return issue;
      if (!introduceFootballTeam(life)) return 'There are no new squad members to meet right now.';
      recordNotice(life, 'career', 'Meet the squad', 'I met members of my football club and got to know their roles.');
      return null;
    }
    case 'football-coach-review':
      return footballCoachReview(life, action.approach);
    case 'football-national-choice': case 'football-call-up': case 'football-international-retire':
      return applyFootballNational(life, action);
    case 'football-position': case 'football-academy-trial': case 'football-academy-offer':
    case 'football-academy-train': case 'football-academy-leave':
      return performFootballDevelopment(life, action);
  }
}

type ProjectedSportsSeason = SportsSeason & {
  initialAttributes?: FootballAttributes;
  initialBasketballAttributes?: BasketballAttributes;
  newInjury?: { kind: FootballInjuryId; missed: number };
  newBasketballInjury?: { kind: BasketballInjuryId; missed: number };
  international?: InternationalSeason;
  basketballInternational?: BasketballInternationalSeason;
};

export function projectedSportsSeason(life: Life, settlementYear: number, departedJob: boolean): ProjectedSportsSeason | undefined {
  const contract = currentSportsContract(life);
  const year = settlementYear - 1;
  if (!contract || life.character.causeOfDeath || year < contract.start || year >= contract.end ||
    (life.sports?.seasons.at(-1)?.year ?? -Infinity) >= year) return;
  if (contract.sport === 'basketball') {
    const current = activeBasketballInjury(life);
    const fullStatus = availability(life, 'basketball').status;
    const status = current && fullStatus === 'medical' && !onMedicalLeave(life)
      ? availability({ ...life, illnesses: life.illnesses.filter((condition) => condition !== current.condition) }, 'basketball').status
      : fullStatus;
    const team = basketballTeam(contract.organization)!;
    const games = basketballLeague(team.league)!.games;
    const newBasketballInjury = status === 'available' ? basketballInjuryPlan(life, 'season', year, games) : undefined;
    const missed = status === 'available' ? newBasketballInjury?.missed ?? basketballRecoveryAbsence(life, games) : 0;
    const sessions = life.sports?.basketball?.training?.year === year ? life.sports.basketball.training.sessions : 0;
    const { initialAttributes, ...season } = projectBasketballSeason(life, contract, status, sessions, year, departedJob, missed);
    const stats = season.basketball!;
    const basketballCompetitions = projectBasketballPlayoffsAndAwards(life, contract, year, stats, status, missed);
    if (current && missed > 0) {
      basketballCompetitions.injury = { kind: current.injury.kind, caseId: current.injury.caseId, missed };
    }
    const call = life.sports?.basketball?.national?.call;
    const basketballInternational = call && !nationalBasketballIssue(life, call.country)
      ? projectBasketballInternationalSeason(life, year, stats.overall, stats.played / Math.max(1, stats.games))
      : undefined;
    const honors = [...basketballCompetitions.achievements, ...(basketballInternational?.achievements ?? [])];
    const intlCaps = basketballInternational?.records.reduce((sum, entry) => sum + entry.played, 0) ?? 0;
    stats.reputation = Math.round(clamp(stats.reputation + Math.min(9,
      honors.reduce((sum, item) => sum + (item.category === 'team' || item.category === 'medal' ? 3 : 2), 0) +
      Math.min(3, intlCaps * .35))));
    const payStatus = fullStatus === 'available' || status === 'available' ? 1 : fullStatus === 'medical' ? .5 : 0;
    return {
      ...season,
      basketballCompetitions,
      basketballInternational,
      newBasketballInjury,
      earnings: Math.round(contract.salary * (departedJob ? .5 : 1) * payStatus),
      initialBasketballAttributes: initialAttributes,
    };
  }
  const current = activeFootballInjury(life);
  const fullStatus = availability(life, contract.sport).status;
  const status = current && fullStatus === 'medical' && !onMedicalLeave(life) ?
    availability({ ...life, illnesses: life.illnesses.filter((condition) => condition !== current.condition) }, contract.sport).status : fullStatus;
  const club = footballClub(contract.organization)!;
  const fixtures = footballLeague(club.league)!.fixtures;
  const newInjury = status === 'available' ? footballInjuryPlan(life, 'season', year, fixtures) : undefined;
  const missed = status === 'available' ? newInjury?.missed ?? footballRecoveryAbsence(life, fixtures) : 0;
  const sessions = life.sports?.training?.year === year ? life.sports.training.sessions : 0;
  const projection = projectFootballPerformance(life, contract, status, sessions, year, missed);
  const stats = projection.football;
  const call = life.sports?.national?.call;
  const international = call && !nationalFootballIssue(life, call.country) ?
    projectInternationalSeason(life, year, stats.overall, stats.appearances / Math.max(1, stats.fixtures)) : undefined;
  const competitions = projectClubCompetitions(life, contract, year, stats, international);
  if (current && missed > 0) competitions.injury = { kind: current.injury.kind, caseId: current.injury.caseId, missed };
  const nationalAppearances = international?.records.reduce((sum, entry) => sum + entry.appearances, 0) ?? 0;
  const honors = [...competitions.achievements, ...(international?.achievements ?? [])];
  stats.reputation = Math.round(clamp(stats.reputation + Math.min(9,
    honors.reduce((sum, item) => sum + (item.category === 'trophy' ? 3 : 2), 0) + Math.min(3, nationalAppearances * .45))));
  return {
    year, contractStart: contract.start, ...projection, competitions, international, newInjury,
    availability: status, sessions,
    earnings: Math.round(contract.salary * (departedJob ? .5 : 1) * (fullStatus === 'available' || status === 'available' ? 1 :
      fullStatus === 'medical' ? .5 : 0)),
  };
}

// Called once by the income tier, before deductions and household bills.
export function settleSportsSeason(
  life: Life,
  { initialAttributes, initialBasketballAttributes, newInjury, newBasketballInjury, international, basketballInternational, ...season }: ProjectedSportsSeason,
) {
  const career = life.sports;
  const contract = currentSportsContract(life);
  if (!career || !contract || contract.start !== season.contractStart || season.year + 1 !== life.year ||
    (career.seasons.at(-1)?.year ?? -Infinity) >= season.year) return;
  if (contract.sport === 'basketball') {
    settleBasketballSeason(
      life,
      { ...season, initialAttributes: initialBasketballAttributes, newInjury: newBasketballInjury, international: basketballInternational },
      sportsSeasonTitle,
      closeContract,
    );
    return;
  }
  const club = footballClub(contract.organization)!;
  const expires = life.year >= contract.end;
  const stats = season.football;
  if (stats) closeFootballDevelopmentYear(life, contract, stats, initialAttributes);
  const before = contract.performance;
  const receipt = life.transactions.length;
  const balance = life.character.bank;
  record(life, 'career',
    footballSeasonStory(life, club, season.year, season.availability, season.earnings, contract.salary, stats, expires),
    { bank: season.earnings }, 'salary', club.country);
  const earnings = life.character.bank - balance;
  const notice = enqueueNotice(life, sportsSeasonTitle, resultMeter('Performance', before, season.performance));
  if (earnings > 0) notice.context = { money: { amount: earnings, label: 'Professional salary' } };
  const injury = newInjury && recordFootballInjury(life, newInjury.kind, 'season', newInjury.missed);
  const competitions = injury && season.competitions ? { ...season.competitions, injury } : season.competitions;
  career.seasons.push({ ...season, ...(competitions && { competitions }), earnings, ...(earnings > 0 ? { receipt } : {}) });
  settleNationalFootball(life, international);
  const seasonHonors = [...(competitions?.achievements ?? []), ...(international?.achievements ?? [])];
  summarizeFootballAchievements(life, [
    { entries: competitions?.achievements ?? [], country: club.country },
    ...(international ? [{ entries: international.achievements, country: international.country }] : []),
  ]);
  if (seasonHonors.length) {
    const fame = ensurePublicFame(life);
    if (fame) {
      const fameBoost = Math.min(24, seasonHonors.reduce((sum, entry) =>
        sum + (entry.title === 'world-player' ? 14 : entry.category === 'trophy' ? 8 : 5), 0));
      fame.fame = clamp(fame.fame + fameBoost);
      fame.hype = clamp(fame.hype + Math.min(18, fameBoost));
      fame.followers += fameBoost * 3_500;
      fame.publicImage = clamp(fame.publicImage + Math.min(6, Math.ceil(fameBoost / 3)));
      fame.lastActiveYear = life.year;
    }
    const headlineHonor = seasonHonors.find((h) => h.title === 'world-player') ?? seasonHonors[0]!;
    const awardName = formatSportsAwardTitle(headlineHonor.title);
    const pawnValue = headlineHonor.title === 'world-player' ? 180_000 : headlineHonor.category === 'trophy' ? 95_000 : 55_000;
    enqueueSportsAwardNotice(
      life,
      'football',
      awardName,
      `You have won the ${awardName} in ${season.year} with ${club.name}!`,
      pawnValue,
    );
  }
  contract.performance = season.performance;
  delete career.training;
  if (expires) closeContract(life, 'expired');
}
