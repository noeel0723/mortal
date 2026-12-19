import { footballClub } from '../data/footballWorld.ts';
import { recordNotice } from './eventNotices.ts';
import { clubTeamRoles } from './footballEnrichmentTypes.ts';
import type { ClubTeamRole, FootballClubTeam } from './footballEnrichmentTypes.ts';
import { recordFirstMeeting } from './introductions.ts';
import { clamp } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { communicationCapacity, makeNpc, npcRandom } from './npcs.ts';
import { activePrison } from './prisonState.ts';
import { findContact } from './school.ts';
import { footballPlayerProfile, registerFootballPlayer, squadRoleLabels } from './footballPerformance.ts';
import { currentSportContract } from './sportsTypes.ts';
import type { Life } from './types.ts';

export const footballTeamLabels: Record<ClubTeamRole, string> = {
  'head-coach': 'Head Coach', assistant: 'Assistant Coach', captain: 'Team Captain', teammate: 'Teammate', competitor: 'Positional Competitor',
};

export function footballTeamContacts(life: Life) {
  const team = life.sports?.team;
  if (team?.club !== currentSportContract(life, 'football')?.organization) return [];
  return clubTeamRoles.flatMap((role) => {
    const id = team?.members[role];
    const person = id && findContact(life, id);
    return person && person.alive && person.city === life.character.city ? [{ role, person }] : [];
  });
}

export function footballTeamIssue(life: Life) {
  if (!currentSportContract(life, 'football') || life.character.causeOfDeath) return 'You need a current football contract.';
  if (life.pending || life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if (activePrison(life) || life.travel?.active) return 'You cannot meet with the squad right now.';
  return activeCaseIssue(life) ?? medicalMobilityIssue(life, 4) ?? null;
}

export function introduceFootballTeam(life: Life) {
  const contract = currentSportContract(life, 'football');
  if (!contract) return 0;
  const career = life.sports!;
  const club = footballClub(contract.organization)!;
  const team: FootballClubTeam = career.team?.club === club.id ? career.team : (career.team = { club: club.id, members: {} });
  let added = 0;
  for (const role of clubTeamRoles) {
    const known = team.members[role];
    const existing = known && findContact(life, known);
    if (existing && existing.alive && existing.city === club.city) continue;
    const safeClub = club.id.replace(/[^a-z0-9-]+/gi, '-');
    const base = `npc-football-${safeClub}-${role}`;
    let id = base;
    let person = findContact(life, id);
    for (let suffix = 2; person && (!person.alive || person.city !== club.city); suffix++) {
      id = `${base}-${suffix}`;
      person = findContact(life, id);
    }
    if (!person) {
      if (!communicationCapacity(life)) continue;
      const random = npcRandom(life, id);
      const age = role === 'head-coach' || role === 'assistant' ? random.integer(35, 61) :
        role === 'captain' ? random.integer(26, 34) : random.integer(19, 33);
      const contact = makeNpc(life, id, age, 'Acquaintance', undefined, { city: club.city });
      contact.occupation = footballTeamLabels[role];
      life.social.people.push(contact);
      recordFirstMeeting(life, contact, `At ${club.name}, as my ${footballTeamLabels[role].toLowerCase()}`);
      person = contact;
    }
    team.members[role] = person.id;
    added++;
  }
  return added;
}

export function footballCoachReview(life: Life, approach: 'listen' | 'push-back') {
  const issue = footballTeamIssue(life);
  if (issue) return issue;
  if (approach !== 'listen' && approach !== 'push-back') return 'Choose a response.';
  const career = life.sports!;
  const team = career.team;
  const coach = footballTeamContacts(life).find((entry) => entry.role === 'head-coach')?.person;
  if (!coach || !team) return 'Meet the current head coach first.';
  if (team.discussionYear === life.year) return 'You already discussed your performance this year.';
  const contract = currentSportContract(life, 'football')!;
  const profile = registerFootballPlayer(life, contract);
  team.discussionYear = life.year;
  const fatigue = profile.fitness < 52;
  const pushLeverage = profile.overall * .45 + profile.reputation * .25 + contract.performance * .20 +
    (profile.role === 'key-player' ? 10 : profile.role === 'first-team' ? 4 : -4) - (fatigue ? 12 : 0);
  const pushWon = approach === 'push-back' &&
    pushLeverage + npcRandom(life, `football-coach-push:${life.year}:${contract.organization}`).integer(-10, 10) >= 68;
  const trustDelta = approach === 'listen' ? (fatigue ? 3 : 2) : pushWon ? 2 : -3;
  const trust = Math.round(clamp(profile.trust + trustDelta));
  career.professional!.manager = { ...career.professional!.manager!, trust };
  const topic = fatigue ? 'raised concerns about my physical readiness' : `reviewed my ${squadRoleLabels[profile.role].toLowerCase()} role`;
  const responseText = approach === 'listen'
    ? 'I listened and agreed to work on the feedback.'
    : pushWon
      ? 'I stood my ground and backed it up with my recent form. The coach respected my confidence.'
      : 'I pushed back, and the coach expected me to prove my point on the pitch.';
  recordNotice(life, 'career', 'Coach feedback',
    `${coach.name} ${topic}. ${responseText}`,
    { stress: approach === 'listen' || pushWon ? -1 : 2 }).meter = {
    label: 'Manager Trust', value: trust, change: trust - profile.trust,
  };
  return null;
}

export function reflectFootballCoachInteraction(life: Life, previous: Life, id: string) {
  const old = findContact(previous, id);
  const now = findContact(life, id);
  const contract = currentSportContract(life, 'football');
  const professional = life.sports?.professional;
  const manager = professional?.manager;
  const team = life.sports?.team;
  const key = 'football:coach-relationship';
  if (!old || !now || !contract || !team || team.club !== contract.organization ||
      team.members['head-coach'] !== id || !professional || !manager || life.usedActions.includes(key)) return;
  const delta = Math.sign(now.bond.trust - old.bond.trust - (now.bond.resentment - old.bond.resentment));
  if (!delta) return;
  life.usedActions.push(key);
  professional.manager = { ...manager, trust: Math.round(clamp(manager.trust + delta)) };
}
