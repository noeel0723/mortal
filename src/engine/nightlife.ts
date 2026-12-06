import { venueFor } from '../data/localVenues.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { changeBond, relationshipResult, relationshipSnapshot, tenseInteraction } from './activityEffects.ts';
import { recordNotice } from './eventNotices.ts';
import { friendshipExperience } from './friendships.ts';
import { intimacyIssue } from './intimacy.ts';
import { hasMetPlayer, recordFirstMeeting } from './introductions.ts';
import { clamp } from './journal.ts';
import { supervisedNightlifeIssue } from './legalStatus.ts';
import { noteLifestyle } from './lifestyleProgress.ts';
import { applyLove, loveIssue } from './love.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { addNightlifeFatigue } from './nightlifeFatigue.ts';
import { afterpartyOuting } from './afterpartyStories.ts';
import { companionStory, nightlifeFlirtStory, outingResult, outingScene, sameCompanionMemory, unavailableStory } from './nightlifeStories.ts';
import { allContacts, communicationCapacity, isFamily, makeNpc, npcProfile, npcRandom, remember } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { activeFor, communicationEnded, inPersonIssue, recordSocialExperience, relationshipMemory, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { applyIntimacy } from './socialEvents.ts';
import type { IntimacyAction } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';
import type { Emoji } from '../theme/tokens.ts';

type NightlifeOption = { title: string; description: string; icon: Emoji; age: number; fee: number;
  happiness: number; stress: number; meeting: number; drinks: number; risk: number; energy: number };

export const nightlife = {
  bar: { title: 'Go to a Bar', description: 'Unwind at a local bar', icon: 'beer', age: 18, fee: 1800,
    happiness: 4, stress: -4, meeting: .22, drinks: .23, risk: .07, energy: 10 },
  club: { title: 'Club Night', description: 'Dance and meet new people', icon: 'dance', age: 18, fee: 4800,
    happiness: 7, stress: -3, meeting: .66, drinks: .43, risk: .18, energy: 16 },
  'house-party': { title: 'House Party', description: 'Join a local party and bring something to share', icon: 'party', age: 18, fee: 2600,
    happiness: 5, stress: -2, meeting: .38, drinks: 0, risk: .18, energy: 0 },
  hangout: { title: 'Late Night Hangout', description: 'Catch up at a late-night café', icon: 'coffee', age: 13, fee: 900,
    happiness: 4, stress: -3, meeting: 0, drinks: 0, risk: .04, energy: 0 },
  afterparty: { title: 'Afterparty', description: 'Keep the night going with someone', icon: 'fire', age: 18, fee: 2200,
    happiness: 3, stress: -1, meeting: 0, drinks: 0, risk: 0, energy: 0 },
} as const satisfies Record<string, NightlifeOption>;
export type NightlifeId = keyof typeof nightlife;
export type NightlifeAction = { type: 'nightlife'; outing: NightlifeId; person?: string; flirt?: boolean };

export const nightlifeIds = Object.keys(nightlife) as NightlifeId[];
const afterpartyReady = 'nightlife:afterparty-ready';
const readyKey = (life: Life) => `${afterpartyReady}:${life.journal.length}`;
const outingKey = (id: NightlifeId) => `nightlife:outing:${id}`;
const canBringCompany = (id: NightlifeId) => id === 'house-party' || id === 'hangout' || id === 'afterparty';
export const nightlifePrice = (life: Life, id: NightlifeId) => localExpense(life.world, life.character.city, nightlife[id].fee);
export function nightlifeAge(life: Life, id: NightlifeId) {
  const rules = policyForCity(life.character.city).legal;
  return Math.max(nightlife[id].age, id === 'bar' ? rules.bar : id === 'club' ? rules.club : 0);
}
export function nightlifeVenue(life: Life, outing: NightlifeId) {
  const type = outing === 'bar' ? 'bar' : outing === 'club' ? 'nightclub' : outing === 'hangout' ? 'cafe' : undefined;
  return type ? venueFor(life.character.city, type) : undefined;
}

function afterpartyAction(life: Life, person?: string): IntimacyAction {
  if (!person) return { type: 'intimacy', encounter: 'hookup' };
  return { type: 'intimacy', encounter: activeFor(life, person) ? 'make-love' : 'contact-hookup', person };
}

export function nightlifeCompanions(life: Life, id: NightlifeId) {
  if (!canBringCompany(id)) return [];
  return allContacts(life).filter((person) => {
    const partner = activeFor(life, person.id);
    if (!person.alive || person.age < nightlifeAge(life, id) || (!partner && isFamily(life, person.id)) || communicationEnded(life, person.id) ||
      !hasMetPlayer(life, person.id) || inPersonIssue(life, person, 'local')) return false;
    if (id === 'afterparty') return !intimacyIssue(life, afterpartyAction(life, person.id)) &&
      !availability(life, person, { key: afterpartyReady, location: 'local' });
    if (id === 'hangout') return partner || ('friend' in person && person.friend && !npcProfile(life, person).formerFriend);
    return true;
  }).sort((a, b) => b.bond.affection - a.bond.affection || a.id.localeCompare(b.id));
}

export const afterpartyVisible = (life: Life) => life.character.age >= 18 && !life.character.causeOfDeath &&
  life.usedActions.includes(readyKey(life)) && !life.usedActions.includes(outingKey('afterparty')) &&
  life.character.attributes.health >= 45 && life.character.attributes.energy >= 55 &&
  !medicalMobilityIssue(life, 7) &&
  (!intimacyIssue(life, afterpartyAction(life)) || nightlifeCompanions(life, 'afterparty').length > 0);

export function expireAfterparty(life: Life) {
  life.usedActions = life.usedActions.filter((key) => key !== afterpartyReady && !key.startsWith(`${afterpartyReady}:`));
}

export function nightlifeIssue(life: Life, action: NightlifeAction): string | null {
  const { outing, person, flirt } = action;
  if (!Object.hasOwn(nightlife, outing)) return 'Choose a nightlife activity.';
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  const legalIssue = supervisedNightlifeIssue(life);
  if (legalIssue) return legalIssue;
  const minAge = nightlifeAge(life, outing);
  if (life.character.age < minAge) return `Available from age ${minAge}.`;
  if (outing === 'afterparty' && !afterpartyVisible(life)) return 'Finish a night out sober and well enough to continue.';
  if (outing !== 'afterparty' && life.usedActions.filter((key) => key === outingKey(outing)).length >= 2) return 'You’ve done this twice this year.';
  if (life.character.attributes.health < 25 || medicalMobilityIssue(life, outing === 'club' ? 9 : 4)) return 'You need time to recover before going out.';
  if (person !== undefined && !nightlifeCompanions(life, outing).some(({ id }) => id === person)) return 'Choose someone available to go with you.';
  if (flirt && outing !== 'club' && outing !== 'house-party') return 'Flirting is unavailable for this outing.';
  if (outing === 'afterparty') {
    const issue = intimacyIssue(life, afterpartyAction(life, person));
    if (issue) return issue;
  }
  return life.character.bank < nightlifePrice(life, outing) ? 'Your balance doesn’t cover this outing.' : null;
}

function meetGuest(life: Life, outing: NightlifeId, visit: number) {
  const id = `npc-nightlife-${life.year}-${outing}-${visit}`;
  if (findContact(life, id) || !communicationCapacity(life)) return undefined;
  const age = npcRandom(life, id).integer(-5, 5) + life.character.age;
  const person = makeNpc(life, id, Math.min(114, Math.max(nightlifeAge(life, outing), age)), 'Acquaintance');
  life.social.people.push(person);
  const city = life.character.city;
  const venue = nightlifeVenue(life, outing);
  recordFirstMeeting(life, person, `At a nightlife outing in ${city}`, undefined, { kind: 'nightlife', city, ...(venue && { venueId: venue.id }) });
  relationshipMemory(life, id, 'meeting', 2);
  return person;
}

function shareOuting(life: Life, person: Contact, outing: Exclude<NightlifeId, 'afterparty'>, drama: boolean) {
  const key = `nightlife:${outing}`;
  const occasion = { key, location: 'local' } as const;
  const outcome = contextualOutcome(life, person, occasion);
  const quality = drama ? -.60 : outcome.weight;
  const text = companionStory(life, person, outing, outcome, drama);
  trackConnection(life, person.id, key);
  if (quality > 0) changeBond(person, outing === 'hangout' ?
    { affection: 5, trust: 4, familiarity: 3 } : { affection: 3, trust: 2, familiarity: 3 }, quality);
  else tenseInteraction(person, quality);
  const earlier = npcProfile(life, person).memories.find((entry) =>
    entry.year === life.year && sameCompanionMemory(entry.text, person, outing, outcome.note, drama));
  remember(life, person, earlier?.text ?? text, quality <= -.35);
  recordSocialExperience(life, person, key, quality, text);
  friendshipExperience(life, person, quality);
  return { text, quality };
}

export function performNightlife(life: Life, action: NightlifeAction) {
  const issue = nightlifeIssue(life, action);
  if (issue) return issue;
  const { outing } = action;
  const option = nightlife[outing];
  const key = outingKey(outing);
  const visit = life.usedActions.filter((item) => item === key).length + 1;
  const cost = nightlifePrice(life, outing);
  const attributes = life.character.attributes;
  const random = npcRandom(life, `${key}:${visit}`, life.year);
  const companion = findContact(life, action.person);
  if (outing === 'afterparty') {
    return applyIntimacy(life, afterpartyAction(life, action.person), true, (matched) => {
      expireAfterparty(life);
      life.usedActions.push(key);
      noteLifestyle(life, 'recreation', cost);
      recordNotice(life, 'community', option.title, afterpartyOuting(life, companion, matched),
        { bank: -cost, happiness: matched ? option.happiness : -1, stress: matched ? option.stress : 0 }, 'leisure');
    });
  }

  expireAfterparty(life);
  const host = companion ?? (outing === 'house-party' ? nightlifeCompanions(life, outing).find((person) =>
    !availability(life, person, { key, demanding: true, location: 'local' })) : undefined);
  const unavailable = host && availability(life, host, { key, location: 'local', demanding: outing === 'house-party' });
  if (unavailable) {
    recordNotice(life, 'community', 'Maybe Another Night', unavailableStory(life, host, outing, unavailable));
    return null;
  }
  life.usedActions.push(key);
  const { health, stress, discipline, charisma, energy } = attributes;
  const personalityRisk = life.character.personality === 'steady' ? -.04 : life.character.personality === 'outgoing' ? .03 : 0;
  const rowdiness = Math.max(0, stress - 45) / 300 + Math.max(0, 50 - discipline) / 250 + personalityRisk;
  const legalAlcohol = life.character.age >= policyForCity(life.character.city).legal.alcohol;
  const drunk = option.drinks > 0 && legalAlcohol && random.next() < option.drinks + rowdiness + Math.max(0, 70 - energy) / 260;
  const rival = outing === 'house-party' && host ? nightlifeCompanions(life, outing).find(({ id }) => id !== host.id &&
    life.social.graph?.some(({ people, type }) => type === 'rival' && people.includes(host.id) && people.includes(id))) : undefined;
  const tension = host ? (host.bond.resentment + npcProfile(life, host).traits.temperament) / 500 + (rival ? .18 : 0) : 0;
  const setback = random.next() < (outing === 'hangout' ? option.risk : option.risk + rowdiness +
    (outing === 'house-party' ? tension : 0) + (drunk ? .14 : 0));
  const good = !setback && random.next() < .81 + charisma / 650 - Math.max(0, stress - 60) / 260;
  const guest = !drunk && !setback && random.next() < option.meeting ? meetGuest(life, outing, visit) : undefined;
  const scene = outingScene(life, outing);
  const previousBond = host && relationshipSnapshot(life, host);
  const company = host && shareOuting(life, host, outing, setback && outing === 'house-party' && !rival);
  const venue = nightlifeVenue(life, outing);
  const text = [venue && `I went to ${venue.name}.`, scene, company?.text, outingResult(life, outing, {
    good, setback, drunk, guest, host, rival, difficultCompany: (company?.quality ?? 0) < 0,
  })].filter(Boolean).join(' ');
  if (drunk) {
    attributes.energy = clamp(energy - option.energy - (setback ? 4 : 0));
    addNightlifeFatigue(life, energy - attributes.energy);
  }
  noteLifestyle(life, 'recreation', cost);
  if (drunk && life.lifestyle) life.lifestyle.recovery = clamp(life.lifestyle.recovery - 5);
  const notice = recordNotice(life, 'community', option.title, text, {
    bank: -cost, happiness: setback ? -2 : good ? option.happiness - (visit - 1) : 1,
    stress: setback ? (outing === 'hangout' ? 1 : 3) : option.stress,
    charisma: outing === 'club' && !setback ? (guest ? 2 : 1) : 0,
    health: drunk ? -(health < 50 || setback ? 4 : 2) : 0,
  }, 'leisure');
  if (drunk && attributes.energy !== energy) life.journal[notice.entry]!.changes.energy = attributes.energy - energy;
  if (host && previousBond) notice.relationships = [relationshipResult(life, host, previousBond)];
  if (action.flirt && !drunk && !setback) {
    const target = [guest, host].find((person) => person && !loveIssue(life, { type: 'romance', action: 'flirt', person: person.id }));
    if (target) applyLove(life, { type: 'romance', action: 'flirt', person: target.id },
      (person, welcomed) => nightlifeFlirtStory(life, outing, person, welcomed, person.id === guest?.id));
  }
  if (outing !== 'hangout' && !drunk && good) life.usedActions.push(readyKey(life));
  return null;
}
