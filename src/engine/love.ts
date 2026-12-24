import { worldForCity } from './internationalWorld.ts';
import { contextualStyle } from './personalStyle.ts';
import { venueFor } from '../data/localVenues.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { relationshipResult, relationshipSnapshot, socialMood } from './activityEffects.ts';
import { cinemaInterests, cinemaListing, cinemaMinAge, cinemaParticipationIssue, screeningPrice } from './cinema.ts';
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
import { assetPrestigeBonusForNpc } from './assetPrestige.ts';
import { prenupAcceptChance, queueDivorceSettlement } from './divorceSettlement.ts';
import { estate } from './wealth.ts';
import { firstDateIssue, firstDateOutcome, firstDatePrice } from './firstDates.ts';
import { interestsMatch, sharedHobbies } from './hobbies.ts';
import { clamp } from './journal.ts';
import { loveSearchIssue } from './loveSearch.ts';
import { meetingIssue, startMeeting } from './meetings.ts';
import { ensureNpc, hasPeopleRoom, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { findContact } from './school.ts';
import { hasMetPlayer } from './introductions.ts';
import { agreementFor, attraction, boundaryEvidence, communicationEnded, inPersonIssue, meaningfulTime, openConcern, recentConnections, relationshipEnded, relationshipEpisode, relationshipMemory,
  repairRelationship, restartRelationship, responseScale, sharesChildWith, socialReturn, successfulContact, takingSpace, trackConnection, visibleConcerns } from './relationships.ts';
import type { RelationshipState } from './relationshipTypes.ts';
import { pickStory, pickStoryTemplate } from './stories.ts';
import type { StoryTemplate } from './stories.ts';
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
  const place = activity === 'dinner' ? venueFor(person.city, 'restaurant').name : undefined;
  const opener = listing
    ? pickStory(life, `outing-open:${person.id}:movie:${listing.id}:${life.journal.length}`, [
        `${person.name} and I went to the cinema to see ${listing.title}.`,
        `I took ${person.name} to a ${listing.showing.toLowerCase()} of ${listing.title}.`,
        `${person.name} and I caught ${listing.title} together at the theater.`,
      ], {})
    : activity === 'dinner' && place
      ? pickStory(life, `outing-open:${person.id}:dinner:${tier}:${life.journal.length}`, [
          `${person.name} and I ${option.scene} at ${place}.`,
          `I met ${person.name} for dinner at ${place}, where we ${option.scene}.`,
          `${person.name} and I spent the evening at ${place} and ${option.scene}.`,
        ], {})
      : pickStory(life, `outing-open:${person.id}:${activity}:${tier}:${life.journal.length}`, [
          `${person.name} and I ${option.scene}.`,
          `I took ${person.name} out and we ${option.scene}.`,
          `${person.name} and I made time to go out and ${option.scene}.`,
        ], {});
  const tierBand = quality >= 80 ? 'great' : quality >= 62 ? 'good' : quality >= 42 ? 'mixed' : 'awkward';
  const receptionPool = listing
    ? {
        great: [
          `We talked about ${listing.title} all the way home and neither of us wanted the night to end.`,
          `We traded favorite scenes after the credits rolled and lingered outside the theater.`,
          `We both got completely absorbed in the film and kept talking about it afterward.`,
        ],
        good: [
          `We swapped reactions to ${listing.title} on the walk out and agreed it was a fun night.`,
          `It put us both in a good mood, and we stayed to talk over the ending.`,
          `We enjoyed the screening together and said we should do another movie night soon.`,
        ],
        mixed: [
          `We had different takes on ${listing.title}, though it was still nice getting out together.`,
          `The film was hit-or-miss for us, so we mostly just caught up afterward.`,
          `It was an okay evening, even if we’d probably pick something different next time.`,
        ],
        awkward: [
          `Neither of us could really get into ${listing.title}, and the ride home felt quiet.`,
          `The outing felt a little strained, and we wrapped up the night early after the credits.`,
          `It wasn’t really their kind of screening, and we were both ready to head home by the end.`,
        ],
      }[tierBand]
    : activity === 'dinner'
      ? {
          great: [
            'The food was great, and we got so caught up talking that we closed the place down.',
            'Conversation flowed effortlessly over every course, and neither of us checked the time.',
            'We shared bites across the table and laughed through most of the evening.',
          ],
          good: [
            'The meal hit the spot, and it put us both in an easy, warm mood.',
            'We enjoyed the food and talked about coming back again sometime.',
            'It felt good to slow down over a proper dinner and really catch up.',
          ],
          mixed: [
            'Dinner was pleasant enough, though the conversation dipped a few times.',
            'There were a few warm moments over the meal, even if the night never quite took off.',
            'We had an okay meal, though we’d probably choose another spot next time.',
          ],
          awkward: [
            'The table felt quiet between courses, and we asked for the check early.',
            'Things felt stiff over dinner, and we were both ready to call it a night.',
            'It wasn’t their kind of restaurant, and the evening ended sooner than I hoped.',
          ],
        }[tierBand]
      : {
          great: [
            'We got so caught up in each other’s company that neither of us checked the time.',
            'We kept talking about our favorite parts long after we left.',
            'The whole outing felt effortless, and it brought us even closer.',
          ],
          good: [
            'We enjoyed ourselves and said we’d do it again sometime.',
            'It put us both in a good mood and gave us plenty to talk about.',
            'It felt easy spending the time together away from our usual routine.',
          ],
          mixed: [
            'We had an okay time, though we’d probably pick something different next time.',
            'There were a few good moments, even if the date didn’t completely click.',
            'It was pleasant enough, though the energy stayed a little muted.',
          ],
          awkward: [
            'It wasn’t their kind of outing, and we called it a night early.',
            'Things felt awkward, and we were both ready to go home by the end.',
            'Conversation stalled more than once, leaving the outing feeling flat.',
          ],
        }[tierBand];
  const reception = pickStory(life, `outing-end:${person.id}:${activity}:${tierBand}:${life.journal.length}`, receptionPool, {});
  return { quality, story: `${opener} ${reception}` };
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
  const existing = romanceFor(life, person.id);
  const divorce = existing?.status === 'married';
  const snapshot = existing ? { ...existing, ...(existing.prenup ? { prenup: { ...existing.prenup } } : {}) } : undefined;
  const profile = ensureNpc(life, person);
  if (divorce) settleHousehold(life, person);
  if (profile.datingGoal && (reason === 'betrayal' || reason === 'conflict')) profile.datingGoal = 'not-looking';
  changeRomance(life, person.id, divorce ? 'divorced' : 'broken-up', text);
  if (divorce) relationshipMemory(life, person.id, 'divorce', -12, true, { text, source: 'experienced' });
  relationshipEpisode(life, person.id, divorce ? 'divorce' : 'breakup', -12, text);
  person.bond.affection = clamp(person.bond.affection - 12);
  if ('friend' in person && person.friend && !profile.formerFriend) {
    profile.formerFriend = true;
    profile.friendship = { stage: 'former', changed: life.year, experiences: profile.friendship?.experiences ?? 0,
      reason: reason === 'betrayal' || reason === 'conflict' ? 'conflict' : 'player' };
  }
  relationshipEnded(life, person.id, reason);
  if (divorce) queueDivorceSettlement(life, person, reason === 'betrayal' ? 'betrayal' : 'mutual', snapshot);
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
    if (!hasPeopleRoom(life, 2)) return 'Your social circle is full.';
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
  const filmListing = film !== undefined ? cinemaListing(film) : undefined;
  if (film !== undefined && (kind !== 'movie' || !filmListing || filmListing.year > life.year ||
    Math.min(life.character.age, person.age) < cinemaMinAge(film))) return 'Choose a film from the current listings.';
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
  const current = romanceFor(life, person.id);
  const married = current?.status === 'married';
  const engaged = current?.status === 'engaged';
  const committed = current?.status === 'committed';
  const tpl = (id: string, text: string): StoryTemplate => ({ id, text });
  const stories: Record<typeof action, StoryTemplate[]> = {
    support: [
      tpl('love.support.01', `I listened to ${name} after a draining day and asked what would actually take pressure off.`),
      tpl('love.support.02', `I stepped in to handle a few errands so ${name} could have a calmer evening.`),
      tpl('love.support.03', `I checked in with ${name} about what had been weighing on them and stayed present while they talked it out.`),
      ...(married ? [tpl('love.support.married.01', `Being married to ${name} means noticing when a week is quietly wearing them down, so I cleared the evening for them.`)]
        : engaged || committed ? [tpl('love.support.committed.01', `I reminded ${name} that we were in this together and helped take a few things off their plate.`)] : []),
    ],
    future: [
      tpl('love.future.01', `I asked ${name} what they hoped life would look like a few years from now, and we compared notes honestly.`),
      tpl('love.future.02', `${name} and I talked through which plans we wanted to prioritize over the coming years.`),
      tpl('love.future.03', `Talking openly with ${name} helped us line up our expectations and spot a goal we both cared about.`),
      ...(married ? [tpl('love.future.married.01', `${name} and I sat down over a quiet evening to talk about the next chapter of our married life.`)]
        : engaged ? [tpl('love.future.engaged.01', `${name} and I talked through how we pictured life together after the wedding.`)]
          : committed ? [tpl('love.future.committed.01', `${name} and I checked in on where we saw our relationship heading over the next few years.`)] : []),
    ],
    apologize: [
      tpl('love.apologize.01', `I apologized to ${name} for not listening closely enough and gave them space to say how it felt.`),
      tpl('love.apologize.02', `I told ${name} directly what I regretted saying without trying to make excuses for it.`),
      tpl('love.apologize.03', `I acknowledged how I had hurt ${name}. It wasn’t an instant fix, though owning up to it was a real start.`),
    ],
  };
  return pickStoryTemplate(life, `${person.id}:romance:${action}`, stories[action], { embedded: true });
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
    if (action.requirePrenup) {
      const chance = prenupAcceptChance(life, person);
      const accepted = npcRandom(life, `prenup:${person.id}:${life.year}`, life.year).next() * 100 < chance;
      if (!accepted) {
        person.bond.affection = clamp(previous - 10);
        person.bond.trust = clamp(person.bond.trust - 6);
        person.bond.resentment = clamp(person.bond.resentment + 8);
        const refusedText = `${person.name} felt insulted by my request for a prenuptial agreement and called off the wedding for now.`;
        remember(life, person, refusedText);
        recordNotice(life, 'community', 'Prenup Rejected', refusedText, { happiness: -6, stress: 5 });
        return null;
      }
    }
    const plan = weddingPlans[action.plan];
    const premaritalNetWorth = Math.max(0, estate(life).total);
    title = 'Wedding Day';
    const weddingStories: Record<keyof typeof weddingPlans, readonly string[]> = {
      civil: [
        `I married ${person.name} in a quiet civil ceremony, exchanging vows with just the essentials around us.`,
        `${person.name} and I made it official at our ${plan.label.toLowerCase()}, then celebrated together afterward.`,
      ],
      gathering: [
        `I married ${person.name} at our ${plan.label.toLowerCase()}, surrounded by the people closest to us.`,
        `${person.name} and I exchanged vows at a warm ${plan.label.toLowerCase()} and lingered late into the evening.`,
      ],
      celebration: [
        `I married ${person.name} at our ${plan.label.toLowerCase()}, with music, toasts, and a full room of well-wishers.`,
        `${person.name} and I celebrated our marriage at a lively ${plan.label.toLowerCase()} we’ll remember for years.`,
      ],
    };
    const baseStory = pickStory(life, `wedding:${person.id}:${action.plan}`, weddingStories[action.plan], {});
    story = action.requirePrenup ? `${baseStory} We signed a prenuptial agreement before the ceremony.` : baseStory;
    changeRomance(life, person.id, 'married', story);
    const marriedEntry = romanceFor(life, person.id);
    if (marriedEntry && action.requirePrenup) {
      marriedEntry.prenup = { signed: true, premaritalNetWorth, year: life.year };
    }
    meetInLaws(life, person);
    householdFor(life, person);
    person.bond.affection = clamp(previous + 6);
    effect = { bank: -weddingCost(life, action.plan), happiness: 8 };
  } else if (action.action === 'interest') {
    title = 'Romantic Interest';
    story = pickStory(life, `interest:${person.id}`, [
      `I told ${person.name} I was interested in getting to know them romantically and gave them room to decide how they felt.`,
      `I let ${person.name} know I’d like to see where things could go between us, without rushing them.`,
    ], {});
    changeRomance(life, person.id, 'interest', story);
  } else if (action.action === 'flirt') {
    const interest = attraction(life, person);
    const intention = datingIntent(life, person, 'date');
    const coparent = sharesChildWith(life, person.id);
    const chance = Math.min(90, interest + intention.adjustment + (coparent ? 14 : 0));
    const returns = socialReturn(life, person.id, 'flirt');
    const unavailable = availability(life, person, { key: 'flirt', location: 'local' });
    if (unavailable) {
      trackConnection(life, person.id, 'flirt');
      recordNotice(life, 'community', 'Maybe Another Time', `I approached ${person.name}. ${unavailable.reason}`);
      return null;
    }
    const welcomed = intention.allowed && interest > 0 && npcRandom(life, `flirt:${person.id}`, life.year).next() * 100 < chance;
    life.usedActions.push(`flirt:${person.id}`);
    trackConnection(life, person.id, 'flirt');
    title = 'Flirt';
    story = flirtStory?.(person, welcomed) ?? pickStory(life, `flirt:${person.id}:${welcomed ? 'yes' : 'no'}`, welcomed ? [
      `I flirted with ${person.name}, and they smiled and flirted right back.`,
      `I dropped a playful compliment to ${person.name}, and the warm look I got back said plenty.`,
      `I tested the waters with a bit of flirting, and ${person.name} matched my energy effortlessly.`,
    ] : [
      `${person.name} didn’t reciprocate. I respected their response and steered the conversation back.`,
      `My flirting didn’t quite land with ${person.name}, so I took the hint and kept things friendly.`,
      `${person.name} politely brushed off my flirting. I respected the boundary and moved on.`,
    ], {});
    if (welcomed) {
      person.bond.affection = clamp(previous + Math.round(3 * returns));
      successfulContact(life, person);
      effect = socialMood(life, returns);
    }
  } else if (action.action === 'ask' || action.action === 'propose') {
    const proposing = action.action === 'propose';
    const venue = action.action === 'ask' ? action.venue ?? 'park' : 'park';
    const unavailable = availability(life, person, { key: action.action, location: 'local', demanding: !proposing });
    if (unavailable) {
      trackConnection(life, person.id, action.action);
      recordNotice(life, 'community', 'Maybe Another Time', `I reached out to ${person.name}. ${unavailable.reason}`);
      return null;
    }
    const mutualInterest = attraction(life, person);
    const intention = datingIntent(life, person, proposing ? 'engage' : 'date');
    const coparent = sharesChildWith(life, person.id);
    const history = Math.min(10, profile.conflicts * 2);
    const prestigeBonus = assetPrestigeBonusForNpc(life, person);
    const chance = Math.max(5, Math.min(92, mutualInterest * .64 + person.bond.trust * .19 + profile.traits.confidence * .16 -
      person.bond.resentment * .25 - history - (proposing ? 16 : 0) + intention.adjustment + (!proposing && coparent ? 14 : 0) + prestigeBonus));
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
      effect = { bank: -firstDatePrice(life, person, venue), ...socialMood(life, warmth) };
    } else if (accepted) {
      story = pickStory(life, `proposal-accepted:${person.id}`, [
        `I asked ${person.name} to marry me, and they said yes with a bright smile.`,
        `${person.name} accepted my proposal, and we celebrated the start of our engagement together.`,
        `When I proposed to ${person.name}, they didn’t hesitate before saying yes.`,
      ], {});
      changeRomance(life, person.id, 'engaged', story);
      person.bond.affection = clamp(previous + 4);
      effect = { happiness: 4 };
    } else {
      story = proposing ? pickStory(life, `proposal-declined:${person.id}`, [
        `${person.name} listened gently, then told me they weren’t ready to get engaged yet.`,
        `${person.name} said they cared about me, but needed more time before saying yes to marriage.`,
        `I asked ${person.name} to marry me, and they quietly turned me down. The moment hung heavy between us.`,
      ], {}) : !intention.allowed ? pickStory(life, `date-not-looking:${person.id}`, [
        `${person.name} told me they aren’t looking to date right now. I respected their honesty.`,
        `${person.name} said they weren’t in a place to date at the moment, so I left it there.`,
      ], {}) : pickStory(life, `date-declined:${person.id}`, [
        `${person.name} politely turned down my invitation for a date. I respected their answer.`,
        `I asked ${person.name} out, but they said they’d rather keep things as they were.`,
        `${person.name} declined my date invitation. It stung a little, though I respected where they stood.`,
      ], {});
      if (!romanceFor(life, person.id)) changeRomance(life, person.id, 'interest', story);
      else romanceHistory(life, person.id, story);
      effect = { happiness: -2 };
    }
  } else if (action.action === 'breakup' || action.action === 'divorce') {
    const divorce = action.action === 'divorce';
    title = divorce ? 'Divorce' : 'Breakup';
    story = divorce ? pickStory(life, `divorce:${person.id}`, [
      `${person.name} and I finalized our divorce and settled our shared household arrangements.`,
      `I filed for divorce from ${person.name}. Once the paperwork was settled, we went our separate ways.`,
      `${person.name} and I signed the divorce papers and divided our household responsibilities.`,
    ], {}) : pickStory(life, `breakup:${person.id}`, [
      `I sat down with ${person.name} and told them I needed to end our relationship.`,
      `I ended my relationship with ${person.name}. It wasn’t an easy conversation, though it felt honest.`,
      `I told ${person.name} that we shouldn’t keep seeing each other, and we said our goodbyes.`,
    ], {});
    endRomance(life, person, story);
    effect = { happiness: -5, ...(divorce && { bank: -policyForCity(life.character.city).family.divorceFee }) };
  } else if (isPaidRomanticActivity(action.action)) {
    const { action: activity } = action;
    const tier = 'tier' in action ? action.tier : undefined;
    const film = 'film' in action ? action.film : undefined;
    const socialKey = activity === 'movie' ? 'shared-recreation' : activity;
    const unavailable = availability(life, person, { key: socialKey, location: 'local', demanding: true });
    if (unavailable) {
      trackConnection(life, person.id, socialKey);
      recordNotice(life, 'community', 'Plans Fell Through', `I invited ${person.name} to spend time together. ${unavailable.reason}`);
      return null;
    }
    if (activity === 'movie') life.usedActions.push(`partner-screening:${person.id}:${film ?? unspecifiedScreening}`);
    const outing = partnerDateOutcome(life, person, activity, tier, film);
    const returns = activity === 'movie' ? Math.min(socialReturn(life, person.id, socialKey), socialReturn(life, person.id, 'movie')) :
      socialReturn(life, person.id, activity);
    const warmth = Math.round(outing.quality >= 80 ? 6 * returns : outing.quality >= 62 ? 3 * returns : outing.quality >= 42 ? 0 : -3);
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
      story += outcome === 'disappointed' ? ' The screening itself wasn’t to my taste.' :
        outcome === 'favorite' ? ' I was still thinking about the film on the way home.' : '';
      effect = socialMood(life, outcome === 'favorite' ? Math.ceil(3 * benefit) : outcome === 'enjoyed' ? 2 * benefit : outcome === 'disappointed' ? -1 : 0);
    } else effect = { bank: -cost, ...socialMood(life, Math.sign(warmth) * 2) };
    romanceHistory(life, person.id, story);
  } else {
    const item = dateActivities[action.action];
    title = item.label;
    story = partnerConversationStory(life, person, action.action);
    const { accepted, impact: resistance, reason } = responseScale(life, person, action.action);
    if (accepted && action.action === 'future' && profile.datingGoal) {
      const goal = datingGoals[profile.datingGoal].label.toLowerCase();
      story = pickStory(life, `future-goal:${person.id}:${profile.datingGoal}`, [
        `${person.name} told me their priority was ${goal}. We talked openly about what that could mean for us.`,
        `I asked ${person.name} where they saw things heading, and they said they were focused on ${goal}.`,
        `${person.name} and I compared what we wanted long-term, and they shared that ${goal} mattered most to them.`,
      ], {});
    }
    if (!accepted) story = `I reached out to ${person.name}. ${reason ?? 'They needed time to think.'}`;
    person.bond.affection = clamp(previous + Math.round(item.affection * resistance));
    person.bond.trust = clamp(person.bond.trust + Math.round(item.trust * resistance));
    if (resistance >= .4) {
      const support = action.action === 'support';
      if (support) meaningfulTime(life, person, 'support', Math.round(7 * resistance), action.action);
      if (action.action === 'apologize') {
        repairRelationship(life, person, Math.round(8 * resistance), 'apology');
        person.bond.resentment = clamp(person.bond.resentment - Math.round(7 * resistance));
      }
    } else if (!accepted && !reason && action.action === 'future' && Math.abs(profile.traits.ambition - life.character.attributes.discipline) >= 45) {
      openConcern(life, person.id, 'goals', 38);
    }
    romanceHistory(life, person.id, story);
    effect = socialMood(life, 3 * resistance);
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
  else if (person.bond.affection !== previous) notice.meter = resultMeter('Affection', previous, person.bond.affection);
  if (action.type !== 'wedding' && action.action !== 'interest' && action.action !== 'breakup' && action.action !== 'divorce') {
    notice.relationships = [relationshipResult(life, person, before)];
  }
  return null;
}
