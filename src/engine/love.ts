import { worldForCity } from './internationalWorld.ts';
import { contextualStyle } from './personalStyle.ts';
import { venueFor } from '../data/localVenues.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { cinemaInterests, cinemaListing, cinemaParticipationIssue, screeningPrice } from './cinema.ts';
import { leisureBudgetIssue, useLeisureAllowance } from './lifestyleProgress.ts';
import { entertainmentLocationIssue, recordEntertainment, recreationOutcome } from './entertainment.ts';
import { unspecifiedScreening } from './entertainmentTypes.ts';
import type { EntertainmentOutcome, EntertainmentReceipt } from './entertainmentTypes.ts';
import { discoverInterest, interestModifier } from './interests.ts';
import { learnNpcPreference, recreationGuest, sharedInterestFit } from './npcRecreation.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { availability } from './socialContext.ts';
import { meetInLaws } from './familyNetwork.ts';
import { householdFor, settleHousehold } from './household.ts';
import { datingGoals, datingIntent, isDatingApp, validDatingPreferences } from './dating.ts';
import { matchesDeclaredLoveInterest } from './identity.ts';
import { firstDateIssue, firstDateOutcome, firstDatePrice } from './firstDates.ts';
import { interestsMatch, sharedHobbies } from './hobbies.ts';
import { clamp } from './journal.ts';
import { loveSearchIssue } from './loveSearch.ts';
import { meetingIssue, startMeeting } from './meetings.ts';
import { communicationCapacity, ensureNpc, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { findContact } from './school.ts';
import { hasMetPlayer } from './introductions.ts';
import { agreementFor, attraction, boundaryEvidence, communicationEnded, inPersonIssue, meaningfulTime, openConcern, recentConnections, relationshipEnded, relationshipEpisode, relationshipMemory,
  repairRelationship, restartRelationship, responseScale, socialReturn, successfulContact, takingSpace, trackConnection, visibleConcerns } from './relationships.ts';
import type { RelationshipState } from './relationshipTypes.ts';
import { pickStory } from './stories.ts';
import { activeRomanceStatuses, dateTiers, datingSources, paidRomanticActivities } from './socialTypes.ts';
import type { DateTier, PaidRomanticActivity, Romance, SocialAction } from './socialTypes.ts';
import type { Contact, Effect, Life } from './types.ts';

export const romanceLabels: Record<Romance['status'], string> = {
  'getting-to-know': 'Getting to Know Each Other', interest: 'Romantic Interest', dating: 'Going on Dates',
  committed: 'Committed Partners', engaged: 'Engaged', married: 'Married',
  'contact-ended': 'Communication Ended', 'broken-up': 'Former Partner', divorced: 'Former Spouse', widowed: 'Late Partner',
};

export const weddingPlans = {
  civil: { label: 'Civil Ceremony', cost: 2500 },
  gathering: { label: 'Family Gathering', cost: 6500 },
  celebration: { label: 'Wedding Celebration', cost: 14000 },
} as const;

export const weddingCost = (life: Life, plan: keyof typeof weddingPlans) =>
  weddingPlans[plan].cost + policyForCity(life.character.city).family.marriageFee;

export const dateActivities = {
  date: { label: 'Go on a Date', cost: 300, affection: 5, trust: 1 },
  dinner: { label: 'Have Dinner Together', cost: 650, affection: 6, trust: 2 },
  movie: { label: 'Watch a Movie', cost: 400, affection: 4, trust: 1 },
  support: { label: 'Offer Support', cost: 0, affection: 3, trust: 5 },
  future: { label: 'Discuss the Future', cost: 0, affection: 2, trust: 4 },
  apologize: { label: 'Apologize', cost: 0, affection: 2, trust: 3 },
} as const;

type DateOption = { label: string; scene: string; interests: readonly string[]; sociability: number };
export const partnerDateOptions = {
  date: {
    simple: { label: 'Coffee for Two', scene: 'shared a small table at a coffee shop', interests: ['coffee', 'reading', 'cooking'], sociability: 35 },
    standard: { label: 'Gallery Outing', scene: 'took an afternoon to explore a gallery', interests: ['art', 'sketching', 'photography'], sociability: 52 },
    premium: { label: 'Concert Night', scene: 'went to a live concert', interests: ['music', 'singing'], sociability: 78 },
  },
  dinner: {
    simple: { label: 'Neighborhood Diner', scene: 'grabbed a booth at the neighborhood diner', interests: ['cooking', 'coffee'], sociability: 45 },
    standard: { label: 'Bistro Dinner', scene: 'split a few dishes at a bistro', interests: ['cooking', 'baking', 'travel'], sociability: 55 },
    premium: { label: 'Fine Dining', scene: 'tried fine dining with a seasonal tasting menu', interests: ['cooking', 'foreign-languages'], sociability: 64 },
  },
  movie: {
    simple: { label: 'Matinee Tickets', scene: 'saw a comedy at a quiet matinee', interests: ['film', 'acting', 'writing'], sociability: 35 },
    standard: { label: 'Evening Screening', scene: 'went to an evening screening of an animated film', interests: ['film', 'drawing', 'sketching'], sociability: 54 },
    premium: { label: 'Premium Seats', scene: 'watched a crowded action premiere from premium seats', interests: ['film', 'photography', 'gaming'], sociability: 76 },
  },
} satisfies Record<PaidRomanticActivity, Record<DateTier, DateOption>>;

const tierMultipliers: Record<DateTier, number> = { simple: .5, standard: 1, premium: 2.5 };
export const isPaidRomanticActivity = (action: string): action is PaidRomanticActivity =>
  paidRomanticActivities.some((kind) => kind === action);

export function partnerDatePrice(life: Life, person: Contact, activity: PaidRomanticActivity, tier: DateTier = 'standard', film?: string) {
  if (activity === 'movie' && film) return screeningPrice(life, film, person.city, 2);
  return localExpense(worldForCity(life, person.city), person.city, Math.round(dateActivities[activity].cost * tierMultipliers[tier]));
}

export function partnerDateOutcome(life: Life, person: Contact, activity: PaidRomanticActivity, tier: DateTier = 'standard', film?: string) {
  const listing = activity === 'movie' && film ? cinemaListing(film) : undefined;
  const option = listing ? { scene: `saw ${listing.title} at the cinema`, interests: ['film', 'acting', 'writing'],
    sociability: listing.showing === 'Matinee' ? 35 : 54 } : partnerDateOptions[activity][tier];
  const { traits, interests } = npcProfile(life, person);
  const { health, stress } = life.character.attributes;
  const { compatibility, trust, resentment } = person.bond;
  const interest = interestsMatch(interests, option.interests);
  const shared = interest && interestsMatch(life.skills.hobbies, option.interests);
  const concern = visibleConcerns(life, person.id)[0]?.severity ?? 0;
  const random = npcRandom(life, `outing:${person.id}:${activity}:${film ?? tier}:${life.journal.length}`, life.year);
  const quality = Math.max(4, Math.min(97, Math.round(35 + compatibility * .18 + trust * .07 + traits.empathy * .05 +
    (health + person.health - 120) * .10 + (shared ? 24 : interest ? 17 : 0) +
    (listing ? sharedInterestFit(life, person, cinemaInterests(listing.id)) : 0) - stress * .20 - resentment * .22 - concern * .15 -
    Math.abs(traits.sociability - option.sociability) * .25 - recentConnections(life, person.id) + contextualStyle(life, 'date', person) + random.integer(-24, 24))));
  const reception: [string, string] = quality >= 80 ? ['We got so caught up in it that neither of us checked the time.', 'We kept talking about our favorite parts afterward.'] :
    quality >= 62 ? ['We enjoyed ourselves and said we’d do it again sometime.', 'It put us both in a good mood.'] :
      quality >= 42 ? ['We had an okay time, though we’d probably pick something different next time.', 'There were a few good moments, but it didn’t really click.'] :
        ['It wasn’t their kind of outing. We called it a night early.', 'Things felt awkward, and we were ready to go home by the end.'];
  const place = activity === 'dinner' ? venueFor(person.city, 'restaurant').name : undefined;
  return { quality, story: `${person.name} and I ${option.scene}. ${place ? `We ate at ${place}. ` : ''}${random.pick(reception)}` };
}

export type LoveAction = Extract<SocialAction, { type: 'meet' | 'dating-match' | 'romance' | 'wedding' }>;
export const isActiveRomance = (entry?: Romance) => !!entry && activeRomanceStatuses.some((status) => entry.status === status);
export const romanceFor = (life: Life, id: string) => life.social.romances.find(({ person }) => person === id);
export const committedRomance = (life: Life) => life.social.romances.find(({ status }) => status === 'engaged' || status === 'married');
export const activeRomances = (life: Life) => life.social.romances.filter(isActiveRomance);
export const activeRomance = (life: Life) => committedRomance(life) ?? life.social.romances.find(isActiveRomance);

export function romanceHistory(life: Life, id: string, text: string) {
  const romance = romanceFor(life, id);
  if (romance) romance.history = [...romance.history.slice(-29), { year: life.year, text }];
}

export function changeRomance(life: Life, id: string, status: Romance['status'], text: string) {
  let romance = romanceFor(life, id);
  const previous = romance?.status;
  if (!romance) {
    romance = { person: id, status, started: life.year, engagement: null, wedding: null, ended: null, history: [] };
    life.social.romances.push(romance);
  }
  if (romance.ended !== null && (status === 'getting-to-know' || status === 'interest' || status === 'dating')) {
    Object.assign(romance, { started: life.year, engagement: null, wedding: null, ended: null });
  }
  romance.status = status;
  if (status === 'dating' && (previous === 'getting-to-know' || previous === 'interest')) romance.started = life.year;
  if (status === 'engaged') romance.engagement = life.year;
  if (status === 'married') romance.wedding = life.year;
  if (status === 'broken-up' || status === 'divorced' || status === 'widowed') romance.ended = life.year;
  romanceHistory(life, id, text);
  if (status === 'dating') {
    delete life.social.profiles[id]?.casualContact;
    restartRelationship(life, id);
    relationshipMemory(life, id, 'date', 8, true, { text, source: 'experienced' });
    if (previous === 'broken-up' || previous === 'divorced') {
      relationshipMemory(life, id, 'reconciliation', 8, true, { text, source: 'experienced' });
      relationshipEpisode(life, id, 'reconciliation', 8, text);
    }
    boundaryEvidence(life, [id], 'date');
  }
  if (status === 'engaged' || status === 'married') {
    relationshipMemory(life, id, status === 'engaged' ? 'engagement' : 'marriage', 12, true, { text, source: 'experienced' });
    if (status === 'married') relationshipEpisode(life, id, 'marriage', 12, text);
    meaningfulTime(life, findContact(life, id)!, 'time', 8);
  }
}

export function endRomance(life: Life, person: Contact, text: string, reason: NonNullable<RelationshipState['endedBecause']> = 'player') {
  const divorce = romanceFor(life, person.id)?.status === 'married';
  const profile = ensureNpc(life, person);
  if (divorce) settleHousehold(life, person);
  if (profile.datingGoal && (reason === 'betrayal' || reason === 'conflict')) profile.datingGoal = 'not-looking';
  changeRomance(life, person.id, divorce ? 'divorced' : 'broken-up', text);
  if (divorce) relationshipMemory(life, person.id, 'divorce', -12, true, { text, source: 'experienced' });
  relationshipEpisode(life, person.id, divorce ? 'divorce' : 'breakup', -12, text);
  person.bond.affection = clamp(person.bond.affection - 12);
  relationshipEnded(life, person.id, reason);
}

export function canPropose(life: Life, romance?: Romance) {
  const person = romance && findContact(life, romance.person);
  return !!person && datingIntent(life, person, 'engage').allowed && !committedRomance(life) && (romance?.status === 'committed' ||
    (romance?.status === 'dating' && agreementFor(life, romance.person) === 'legacy'));
}

function related(life: Life, id: string) {
  return isFamily(life, id) || !!life.social.parents['self']?.some((parent) => life.social.parents[id]?.includes(parent));
}

export function datingCompatibility(life: Life, person: Contact) {
  const { compatibility, affection, familiarity } = person.bond;
  const profile = npcProfile(life, person);
  return clamp(Math.round(compatibility * .6 + affection * .17 + familiarity * .12 + profile.traits.empathy * .11 + Math.min(8, sharedHobbies(life, person).length * 4)));
}

export function loveIssue(life: Life, action: LoveAction, checkPartnerPrice = true): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (action.type === 'meet' || action.type === 'dating-match') {
    const match = action.type === 'dating-match';
    if (match && !datingSources.includes(action.source)) return 'Choose a dating activity.';
    if (match && action.preferences !== undefined && (!isDatingApp(action.source) || !validDatingPreferences(action.preferences))) {
      return 'Choose a valid age range and net worth.';
    }
    if (action.source === 'hobbies' || action.source === 'neighborhood') return meetingIssue(life, action.source);
    if (life.character.age < 18) return 'Dating opens at age 18.';
    if (!communicationCapacity(life)) return 'Your social circle is full.';
    return loveSearchIssue(life, action.source);
  }
  const person = findContact(life, action.person);
  if (!person?.alive) return 'This person is unavailable.';
  if (!hasMetPlayer(life, person.id)) return 'You haven’t met this person yet.';
  if (life.character.age < 18 || person.age < 18) return 'Both people must be adults.';
  const romance = romanceFor(life, person.id);
  if (action.type === 'wedding') {
    if (romance?.status !== 'engaged') return 'You need to be engaged first.';
    const age = policyForCity(life.character.city).family.marriageAge;
    if (Math.min(life.character.age, person.age) < age) return `Civil marriage requires both people to be at least ${age}.`;
    if (related(life, person.id)) return 'This relationship is ineligible for civil marriage.';
    return inPersonIssue(life, person, 'local') ?? (life.character.bank < weddingCost(life, action.plan) ? 'Your balance does not cover the wedding and registration.' : null);
  }
  const kind = action.action;
  if (communicationEnded(life, person.id)) return 'Communication with this person has ended.';
  if (takingSpace(life, person.id) && kind !== 'breakup' && kind !== 'divorce') return 'They’ve asked for time apart.';
  if (kind === 'interest' || kind === 'ask' || kind === 'flirt') {
    if (related(life, person.id)) return 'Dating is unavailable with relatives.';
    if (isActiveRomance(romance)) return 'You are already together.';
    if (!matchesDeclaredLoveInterest(life, person.gender)) return 'They are outside your current dating interest.';
    if (kind !== 'interest') {
      const distance = inPersonIssue(life, person, kind === 'ask' ? 'local' : 'shared');
      if (distance) return distance;
    }
    if (action.action === 'ask' && action.venue !== undefined) {
      const issue = firstDateIssue(life, person, action.venue);
      if (issue) return issue;
    }
    if (npcProfile(life, person).localPartner) return 'This person is seeing someone.';
    if (kind === 'interest' && romance?.status === 'interest') return 'You already marked this interest.';
    if (kind === 'flirt' && life.usedActions.includes(`flirt:${person.id}`)) return 'You have already flirted with them this year.';
  } else if (!romance || !isActiveRomance(romance)) return 'Available with a current partner.';
  else if (kind === 'propose' && !canPropose(life, romance)) return datingIntent(life, person, 'engage').allowed ?
    'Discuss commitment first. Only one engagement or marriage can be active.' : 'Their current relationship goals don’t include engagement.';
  else if (kind === 'divorce' && romance.status !== 'married') return 'Available while married.';
  else if (kind === 'divorce' && life.character.bank < policyForCity(life.character.city).family.divorceFee) return 'Your balance does not cover the divorce filing fee.';
  else if (kind === 'breakup' && romance.status === 'married') return 'Use Divorce to end a marriage.';
  if (isPaidRomanticActivity(kind) || kind === 'propose') {
    const distance = inPersonIssue(life, person, 'local');
    if (distance) return distance;
  }
  if ('tier' in action && action.tier !== undefined && !dateTiers.includes(action.tier)) return 'Choose a valid option.';
  const film = 'film' in action ? action.film : undefined;
  if (film !== undefined && (kind !== 'movie' || (cinemaListing(film)?.year ?? Infinity) > life.year)) return 'Choose a film from the current listings.';
  if (kind === 'movie') {
    const issue = entertainmentLocationIssue(life, 4) ?? leisureBudgetIssue(life) ??
      cinemaParticipationIssue(life) ?? medicalMobilityIssue(life, 4, person.id);
    if (issue) return issue;
    if (life.usedActions.includes(`partner-screening:${person.id}:${film ?? unspecifiedScreening}`)) {
      return 'You’ve already planned this screening together this year.';
    }
  }
  if (checkPartnerPrice && isPaidRomanticActivity(kind) &&
    life.character.bank < partnerDatePrice(life, person, kind, 'tier' in action ? action.tier : undefined, film)) {
    return 'Your balance does not cover this activity.';
  }
  return null;
}

function partnerConversationStory(life: Life, person: Contact, action: 'support' | 'future' | 'apologize') {
  const { name } = person;
  const stories = {
    support: [`I listened to ${name} after a difficult day and asked what would help.`, `I offered to handle an errand so ${name} could have a quieter evening.`, `I checked in with ${name} about something that had been worrying them.`],
    future: [`I asked ${name} what they hoped life would look like in a few years.`, `I talked with ${name} about which plans we could work on together.`, `I compared my priorities with ${name} and found a goal we both wanted.`],
    apologize: [`I apologized to ${name} for not listening closely enough.`, `I told ${name} what I regretted saying and gave them time to respond.`, `I acknowledged how I had upset ${name} and asked how I could make it right.`],
  };
  return pickStory(life, `${person.id}:romance:${action}`, stories[action]);
}

export function applyLove(life: Life, action: Extract<LoveAction, { type: 'romance' | 'wedding' }> |
  { type: 'meet'; source: 'hobbies' | 'neighborhood' }, flirtStory?: (person: Contact, welcomed: boolean) => string) {
  const issue = loveIssue(life, action.type === 'romance' && action.action === 'ask' ? { ...action, venue: action.venue ?? 'park' } : action);
  if (issue) return issue;
  if (action.type === 'meet') return startMeeting(life, action.source);
  const person = findContact(life, action.person)!;
  const profile = ensureNpc(life, person);
  const previous = person.bond.affection;
  const before = relationshipSnapshot(life, person);
  let title: string;
  let story: string;
  let effect: Effect = {};
  let experience: { label: string; quality: number } | undefined;
  let movie: { receipt: EntertainmentReceipt; outcome: EntertainmentOutcome; topics: string[] } | undefined;
  if (action.type === 'wedding') {
    const plan = weddingPlans[action.plan];
    title = 'Wedding Day';
    story = `I married ${person.name} at our ${plan.label.toLowerCase()}.`;
    changeRomance(life, person.id, 'married', story);
    meetInLaws(life, person);
    householdFor(life, person);
    person.bond.affection = clamp(previous + 6);
    effect = { bank: -weddingCost(life, action.plan), happiness: 8 };
  } else if (action.action === 'interest') {
    title = 'Romantic Interest';
    story = `I told ${person.name} I was interested in getting to know them romantically. I gave them room to decide how they felt.`;
    changeRomance(life, person.id, 'interest', story);
  } else if (action.action === 'flirt') {
    const interest = attraction(life, person);
    const intention = datingIntent(life, person, 'date');
    const chance = Math.min(90, interest + intention.adjustment);
    const welcomed = intention.allowed && interest > 0 && npcRandom(life, `flirt:${person.id}`, life.year).next() * 100 < chance;
    life.usedActions.push(`flirt:${person.id}`);
    trackConnection(life, person.id, 'flirt');
    title = 'Flirt';
    story = flirtStory?.(person, welcomed) ?? (welcomed ? `I flirted with ${person.name}, and they flirted back.` :
      `${person.name} didn’t reciprocate. I respected their response and changed the subject.`);
    if (welcomed) {
      person.bond.affection = clamp(previous + 3);
      successfulContact(life, person);
      effect = { happiness: 1 };
    }
  } else if (action.action === 'ask' || action.action === 'propose') {
    const proposing = action.action === 'propose';
    const venue = action.action === 'ask' ? action.venue ?? 'park' : 'park';
    const mutualInterest = attraction(life, person);
    const intention = datingIntent(life, person, proposing ? 'engage' : 'date');
    const history = Math.min(10, profile.conflicts * 2);
    const chance = Math.max(5, Math.min(88, mutualInterest * .64 + person.bond.trust * .19 + profile.traits.confidence * .16 -
      person.bond.resentment * .25 - history - (proposing ? 16 : 0) + intention.adjustment));
    const accepted = intention.allowed && mutualInterest > 0 && npcRandom(life, `advance:${person.id}`, life.year).next() * 100 < chance;
    trackConnection(life, person.id, action.action);
    title = accepted ? proposing ? 'Engaged' : 'A First Date' : proposing ? 'Proposal Declined' : 'Date Declined';
    if (accepted && !proposing) {
      const date = firstDateOutcome(life, person, venue);
      experience = { label: 'Date Quality', quality: date.quality };
      story = date.story;
      if (date.outcome !== 'disappointing') changeRomance(life, person.id, 'dating', story);
      else {
        if (romanceFor(life, person.id)) romanceHistory(life, person.id, story);
        else changeRomance(life, person.id, 'interest', story);
        relationshipMemory(life, person.id, 'date', -4);
        boundaryEvidence(life, [person.id], 'date');
      }
      const warmth = date.outcome === 'positive' ? 5 : date.outcome === 'neutral' ? 1 : -3;
      person.bond.affection = clamp(previous + warmth);
      person.bond.trust = clamp(person.bond.trust + (date.outcome === 'positive' ? 3 : 0));
      person.bond.familiarity = clamp(person.bond.familiarity + 3);
      successfulContact(life, person);
      if (date.outcome === 'positive') meaningfulTime(life, person, 'time', 0, 'first-date');
      effect = { bank: -firstDatePrice(life, person, venue), happiness: warmth };
    } else if (accepted) {
      story = `${person.name} accepted my proposal.`;
      changeRomance(life, person.id, 'engaged', story);
      person.bond.affection = clamp(previous + 4);
      effect = { happiness: 4 };
    } else {
      story = proposing ? `${person.name} said they were not ready to get engaged.` :
        !intention.allowed ? `${person.name} said they aren’t looking to date right now. I respected their answer.` :
          `${person.name} declined my invitation. I respected their answer.`;
      if (!romanceFor(life, person.id)) changeRomance(life, person.id, 'interest', story);
      else romanceHistory(life, person.id, story);
      effect = { happiness: -2 };
    }
  } else if (action.action === 'breakup' || action.action === 'divorce') {
    const divorce = action.action === 'divorce';
    title = divorce ? 'Divorce' : 'Breakup';
    story = divorce ? `${person.name} and I divorced and finalized our household arrangements.` : `I ended my relationship with ${person.name}.`;
    endRomance(life, person, story);
    effect = { happiness: -5, ...(divorce && { bank: -policyForCity(life.character.city).family.divorceFee }) };
  } else if (isPaidRomanticActivity(action.action)) {
    const { action: activity } = action;
    const tier = 'tier' in action ? action.tier : undefined;
    const film = 'film' in action ? action.film : undefined;
    const socialKey = activity === 'movie' ? 'shared-recreation' : activity;
    const unavailable = activity === 'movie' && availability(life, person, { key: socialKey, location: 'local', demanding: true });
    if (activity === 'movie') life.usedActions.push(`partner-screening:${person.id}:${film ?? unspecifiedScreening}`);
    if (unavailable) {
      trackConnection(life, person.id, socialKey);
      recordNotice(life, 'community', 'Plans Fell Through', `I invited ${person.name} to the cinema. ${unavailable.reason}`);
      return null;
    }
    const outing = partnerDateOutcome(life, person, activity, tier, film);
    const returns = activity === 'movie' ? Math.min(socialReturn(life, person.id, socialKey), socialReturn(life, person.id, 'movie')) :
      socialReturn(life, person.id, activity);
    const warmth = Math.round((outing.quality >= 80 ? 6 : outing.quality >= 62 ? 3 : outing.quality >= 42 ? 0 : -3) * returns);
    title = dateActivities[activity].label;
    story = outing.story;
    const label = { date: 'Date Enjoyment', dinner: 'Dinner Enjoyment', movie: 'Movie Enjoyment' }[activity];
    experience = { label, quality: outing.quality };
    trackConnection(life, person.id, socialKey);
    successfulContact(life, person);
    person.bond.affection = clamp(previous + warmth);
    person.bond.trust = clamp(person.bond.trust + (warmth === 6 ? 2 : 0));
    if (outing.quality >= 70 && returns >= .6) meaningfulTime(life, person, 'time', 4, activity);
    if (activity === 'date') boundaryEvidence(life, [person.id], 'date');
    const cost = partnerDatePrice(life, person, activity, tier, film);
    if (activity === 'movie') {
      const { sequence, benefit } = useLeisureAllowance(life, cost);
      const { health, happiness, stress } = life.character.attributes;
      const topics = film ? cinemaInterests(film) : [];
      const outcome = recreationOutcome(53 + interestModifier(life, topics) + (happiness - 50) / 8 -
        (100 - health) / 15 - stress / 12 + npcRandom(life, `partner-film:${person.id}:${sequence}`, life.year).integer(-25, 28));
      movie = { receipt: { kind: 'entertainment', activity: 'cinema', ref: film ?? unspecifiedScreening,
        city: person.city, sequence, party: { mode: 'partner', guests: [recreationGuest(person)], cost } }, outcome, topics };
      story += outcome === 'disappointed' ? 'The screening itself wasn’t to my taste.' :
        outcome === 'favorite' ? 'I was still thinking about the film on the way home.' : '';
      effect = { happiness: outcome === 'favorite' ? Math.ceil(3 * benefit) : outcome === 'enjoyed' ? 2 * benefit : outcome === 'disappointed' ? -1 : 0 };
    } else effect = { bank: -cost, happiness: Math.sign(warmth) * 2 };
    romanceHistory(life, person.id, story);
  } else {
    const item = dateActivities[action.action];
    title = item.label;
    story = partnerConversationStory(life, person, action.action);
    const { accepted, impact: resistance } = responseScale(life, person, action.action);
    if (action.action === 'future' && profile.datingGoal) {
      story = `${person.name} told me their priority was ${datingGoals[profile.datingGoal].label.toLowerCase()}. We talked about what that could mean for us.`;
    }
    if (!accepted) story += ' It didn’t land as I’d hoped. They needed space to think.';
    person.bond.affection = clamp(previous + Math.round(item.affection * resistance));
    person.bond.trust = clamp(person.bond.trust + Math.round(item.trust * resistance));
    if (resistance >= .4) {
      const support = action.action === 'support';
      if (support) meaningfulTime(life, person, 'support', Math.round(7 * resistance), action.action);
      if (action.action === 'apologize') {
        repairRelationship(life, person, Math.round(8 * resistance), 'apology');
        person.bond.resentment = clamp(person.bond.resentment - Math.round(7 * resistance));
      }
    } else if (action.action === 'future' && Math.abs(profile.traits.ambition - life.character.attributes.discipline) >= 45) {
      openConcern(life, person.id, 'goals', 38);
    }
    romanceHistory(life, person.id, story);
    effect = { happiness: Math.round(3 * resistance) };
  }
  remember(life, person, story);
  const notice = movie ? recordEntertainment(life, 'community', title, story, movie.receipt, movie.outcome, movie.receipt.party!.cost, effect) :
    recordNotice(life, 'community', title, story, effect, 'relationships');
  if (movie) {
    for (const topic of movie.topics) discoverInterest(life, topic, movie.outcome, movie.receipt.ref);
    learnNpcPreference(life, person, movie.topics, (experience?.quality ?? 50) / 50 - 1);
  }
  if (action.type === 'wedding') notice.details = { kind: 'wedding-names', person: person.id };
  else if (experience) notice.meter = resultMeter(experience.label, experience.quality, experience.quality);
  else notice.meter = resultMeter('Affection', previous, person.bond.affection);
  if (action.type !== 'wedding' && action.action !== 'interest' && action.action !== 'breakup' && action.action !== 'divorce') {
    notice.relationships = [relationshipResult(life, person, before)];
  }
  return null;
}
