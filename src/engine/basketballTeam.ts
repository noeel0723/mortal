import { basketballTeam } from '../data/basketballWorld.ts';
import { basketballPlayerProfile, basketballRoleLabels, registerBasketballPlayer } from './basketballCareer.ts';
import { basketballTeamRoles } from './basketballEnrichmentTypes.ts';
import type { BasketballTeamRole, BasketballTeamState } from './basketballEnrichmentTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { recordFirstMeeting } from './introductions.ts';
import { clamp } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { communicationCapacity, makeNpc, npcRandom } from './npcs.ts';
import { activePrison } from './prisonState.ts';
import { findContact } from './school.ts';
import { currentSportContract } from './sportsTypes.ts';
import type { Life } from './types.ts';

export const basketballTeamLabels: Record<BasketballTeamRole, string> = {
  'head-coach': 'Head Coach',
  'teammate-1': 'Teammate',
  'teammate-2': 'Teammate',
  'teammate-3': 'Teammate',
};

export function basketballTeamContacts(life: Life) {
  const team = life.sports?.basketball?.team;
  if (team?.team !== currentSportContract(life, 'basketball')?.organization) return [];
  return basketballTeamRoles.flatMap((role) => {
    const id = team?.members[role];
    const person = id && findContact(life, id);
    return person && person.alive && person.city === life.character.city ? [{ role, person }] : [];
  });
}

export function basketballTeamChemistryBonus(life: Life) {
  const teammates = basketballTeamContacts(life).filter((entry) => entry.role !== 'head-coach');
  if (!teammates.length) return 0;
  const avg = teammates.reduce((sum, { person }) =>
    sum + person.bond.trust * .5 + person.bond.affection * .35 - person.bond.resentment * .45, 0) / teammates.length;
  return Math.max(-2, Math.min(3, Math.round((avg - 40) / 14)));
}

export function basketballMissingTeamCount(life: Life) {
  const contract = currentSportContract(life, 'basketball');
  if (!contract) return 0;
  const teamOrg = basketballTeam(contract.organization);
  if (!teamOrg) return 0;
  const team = life.sports?.basketball?.team;
  return basketballTeamRoles.filter((role) => {
    const id = team?.team === teamOrg.id ? team.members[role] : undefined;
    const person = id && findContact(life, id);
    return !person || !person.alive || person.city !== teamOrg.city;
  }).length;
}

export function basketballTeamIssue(life: Life) {
  if (!currentSportContract(life, 'basketball') || life.character.causeOfDeath) return 'You need an active basketball contract.';
  if (life.pending || life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if (activePrison(life) || life.travel?.active) return 'You cannot meet with your team right now.';
  return activeCaseIssue(life) ?? medicalMobilityIssue(life, 4) ?? null;
}

export function introduceBasketballTeam(life: Life) {
  const contract = currentSportContract(life, 'basketball');
  if (!contract) return 0;
  const career = life.sports!;
  const state = career.basketball ??= {};
  const teamOrg = basketballTeam(contract.organization)!;
  const team: BasketballTeamState = state.team?.team === teamOrg.id
    ? state.team
    : (state.team = { team: teamOrg.id, members: {} });

  let added = 0;
  for (const role of basketballTeamRoles) {
    const known = team.members[role];
    const existing = known && findContact(life, known);
    if (existing && existing.alive && existing.city === teamOrg.city) continue;

    const safeTeam = teamOrg.id.replace(/[^a-z0-9-]+/gi, '-');
    const base = `npc-basketball-${safeTeam}-${role}`;
    let id = base;
    let person = findContact(life, id);
    for (let suffix = 2; person && (!person.alive || person.city !== teamOrg.city); suffix++) {
      id = `${base}-${suffix}`;
      person = findContact(life, id);
    }
    if (!person) {
      if (!communicationCapacity(life)) continue;
      const random = npcRandom(life, id);
      const age = role === 'head-coach' ? random.integer(36, 62) : random.integer(20, 34);
      const contact = makeNpc(life, id, age, 'Acquaintance', undefined, { city: teamOrg.city });
      contact.occupation = role === 'head-coach' ? 'Basketball Head Coach' : 'Professional Basketball Player';
      life.social.people.push(contact);
      recordFirstMeeting(life, contact, `At ${teamOrg.name}, as my ${basketballTeamLabels[role].toLowerCase()}`);
      person = contact;
    }
    team.members[role] = person.id;
    added++;
  }
  return added;
}

export function basketballCoachFeedback(life: Life, approach: 'listen' | 'push-back') {
  const issue = basketballTeamIssue(life);
  if (issue) return issue;
  if (approach !== 'listen' && approach !== 'push-back') return 'Choose a response.';
  const state = life.sports?.basketball;
  const team = state?.team;
  const coach = basketballTeamContacts(life).find((entry) => entry.role === 'head-coach')?.person;
  if (!coach || !team) return 'Meet your head coach first.';
  if (team.feedbackYear === life.year) return 'You already asked for coach feedback this year.';
  const contract = currentSportContract(life, 'basketball')!;
  const profile = registerBasketballPlayer(life, contract);
  team.feedbackYear = life.year;
  const fatigue = profile.fitness < 52;
  const pushLeverage = profile.overall * .45 + profile.reputation * .25 + contract.performance * .20 +
    (profile.role === 'key-player' ? 10 : profile.role === 'starter' ? 4 : -4) - (fatigue ? 12 : 0);
  const pushWon = approach === 'push-back' &&
    pushLeverage + npcRandom(life, `basketball-coach-push:${life.year}:${contract.organization}`).integer(-10, 10) >= 68;
  const trustDelta = approach === 'listen' ? (fatigue ? 3 : 2) : pushWon ? 2 : -3;
  const trust = Math.round(clamp(profile.trust + trustDelta));
  state!.professional!.coach = { ...state!.professional!.coach!, trust };
  coach.bond.trust = Math.round(clamp(coach.bond.trust + (approach === 'listen' || pushWon ? 2 : -2)));
  if (approach === 'listen' || pushWon) {
    coach.bond.respect = Math.round(clamp(coach.bond.respect + 2));
  } else {
    coach.bond.resentment = Math.round(clamp(coach.bond.resentment + 3));
  }
  const topic = fatigue
    ? 'pointed out that my conditioning needed work'
    : `reviewed my play in a ${basketballRoleLabels[profile.role].toLowerCase()} role`;
  const responseText = approach === 'listen'
    ? 'I took the notes seriously and committed to applying them in practice.'
    : pushWon
      ? 'I stood my ground with my on-court production, and the coach respected my confidence.'
      : 'I pushed back on the critique, leaving tension to resolve on the court.';
  recordNotice(
    life,
    'career',
    'Coach feedback',
    `${coach.name} ${topic}. ${responseText}`,
    { stress: approach === 'listen' || pushWon ? -1 : 2 },
  ).meter = { label: 'Coach Trust', value: trust, change: trust - profile.trust };
  return null;
}

export function basketballCoachPlayingTime(life: Life) {
  const issue = basketballTeamIssue(life);
  if (issue) return issue;
  const state = life.sports?.basketball;
  const team = state?.team;
  const coach = basketballTeamContacts(life).find((entry) => entry.role === 'head-coach')?.person;
  if (!coach || !team) return 'Meet your head coach first.';
  if (team.playingTimeYear === life.year) return 'You already discussed playing time with your coach this year.';
  const contract = currentSportContract(life, 'basketball')!;
  const profile = basketballPlayerProfile(life, contract);
  team.playingTimeYear = life.year;

  const deservesMore = profile.role !== 'key-player' && (profile.overall >= 72 || profile.trust >= 68) && profile.fitness >= 55;
  const delta = deservesMore ? 2 : profile.trust < 42 ? -2 : 1;
  const trust = Math.round(clamp(profile.trust + delta));
  state!.professional!.coach = { ...state!.professional!.coach!, trust };
  coach.bond.trust = Math.round(clamp(coach.bond.trust + delta));
  if (delta < 0) coach.bond.resentment = Math.round(clamp(coach.bond.resentment + 2));

  const story = profile.role === 'key-player'
    ? `${coach.name} reaffirmed that the offense runs through me and asked me to stay sharp for heavy minutes.`
    : deservesMore
      ? `${coach.name} acknowledged my work rate and promised a closer look at expanding my rotation minutes.`
      : delta < 0
        ? `${coach.name} told me I had to earn more trust in practice before asking for extra minutes.`
        : `${coach.name} explained how my ${basketballRoleLabels[profile.role].toLowerCase()} role fits the current rotation.`;
  recordNotice(life, 'career', 'Playing time discussion', story, { stress: delta < 0 ? 2 : 0 }).meter = {
    label: 'Coach Trust', value: trust, change: trust - profile.trust,
  };
  return null;
}

export function reflectBasketballCoachInteraction(life: Life, previous: Life, id: string) {
  const old = findContact(previous, id);
  const now = findContact(life, id);
  const contract = currentSportContract(life, 'basketball');
  const state = life.sports?.basketball;
  const professional = state?.professional;
  const coach = professional?.coach;
  const team = state?.team;
  const key = 'basketball:coach-relationship';
  if (!old || !now || !contract || !team || team.team !== contract.organization ||
      team.members['head-coach'] !== id || !professional || !coach || life.usedActions.includes(key)) return;
  const delta = Math.sign(now.bond.trust - old.bond.trust - (now.bond.resentment - old.bond.resentment));
  if (!delta) return;
  life.usedActions.push(key);
  professional.coach = { ...coach, trust: Math.round(clamp(coach.trust + delta)) };
}
