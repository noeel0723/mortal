import { homeEntertainment, venueEntertainment } from '../data/entertainment.ts';
import { entertainmentInterest, readingInterest } from '../data/interests.ts';
import { books } from '../data/localSocial.ts';
import { relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { cinemaInterests, cinemaListing, cinemaParticipationIssue, cinemaRotation, screeningPrice } from './cinema.ts';
import { cinemaVenue, entertainmentCity, entertainmentIssue, entertainmentLocationIssue, entertainmentOptions, recordEntertainment, recreationOutcome } from './entertainment.ts';
import { recordNotice } from './eventNotices.ts';
import { friendshipExperience } from './friendships.ts';
import { introductionsList } from './introductions.ts';
import { contactIssue } from './interactions.ts';
import { discoverInterest, interestModifier } from './interests.ts';
import { clamp } from './journal.ts';
import { caregiverAvailable, legalCaregivers } from './legalStatus.ts';
import { leisureBudgetIssue, recreationSequence, useLeisureAllowance } from './lifestyleProgress.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { familyRecreationIssue, learnNpcPreference, npcRecreationAffinity, recreationGuest, recreationSocialState, sharedInterestFit } from './npcRecreation.ts';
import { allContacts, isFamily, npcRandom, npcTiers, remember } from './npcs.ts';
import { personalProjects } from './personalHobbies.ts';
import type { PersonalProject } from './personalHobbyTypes.ts';
import { activePrison } from './prisonState.ts';
import { activeFor, inPersonIssue, recordSocialExperience, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { groupSocialLinks } from './socialGraph.ts';
import { projectAudienceLimit } from './socialRecreationTypes.ts';
import type { RecreationInvitation, SharedContent, SharedPlan, SocialRecreationAction } from './socialRecreationTypes.ts';
import type { Contact, Life } from './types.ts';
import { wellbeingActivities } from './wellbeing.ts';

export const sharedCategories: readonly SharedContent[] = ['cinema', 'movie', 'series', 'documentary', 'sports', 'games', 'music', 'concert', 'museum', 'local-event', 'books'];
const inviteKey = (id: string) => `recreation-invite:${id}`;
const annualOpportunity = 'recreation-opportunity';
const recreationKey = 'shared-recreation';
type SharedChoice = { ref: string; title: string; age: number; price: number; topics: string[]; venue?: string; effort?: number; issue?: string | null };
const requiresTime = (activity: SharedContent, option: SharedChoice) => !!option.effort || activity === 'movie' || activity === 'series';

const screeningChoice = (life: Life, film: NonNullable<ReturnType<typeof cinemaListing>>): SharedChoice => ({
  ref: film.id, title: film.title, age: wellbeingActivities.movie.age, price: screeningPrice(life, film.id),
  topics: cinemaInterests(film.id), venue: cinemaVenue(life.character.city), effort: 4,
});

export function sharedChoices(life: Life, activity: SharedContent, requested?: string): SharedChoice[] {
  if (activity === 'cinema') {
    const chosen = requested ? cinemaListing(requested) : undefined;
    const rotation = cinemaRotation(life, 0, 'shared');
    const films = chosen && chosen.year <= life.year && !rotation.some(({ id }) => id === chosen.id) ? [chosen, ...rotation] : rotation;
    return films.map((film) => screeningChoice(life, film));
  }
  if (activity === 'books') return Object.entries(books).map(([ref, book]) => ({
    ref, title: book.title, age: 5, price: 0, topics: [readingInterest(book.genre)],
  }));
  if (!Object.hasOwn(homeEntertainment, activity) && !Object.hasOwn(venueEntertainment, activity)) return [];
  return entertainmentOptions(life, activity).map((option) => {
    const topic = entertainmentInterest(activity, option.ref);
    return { ref: option.ref, title: option.title, age: option.age, price: option.price, topics: topic ? [topic] : [],
      venue: option.venue, effort: option.venue ? activity === 'concert' || activity === 'local-event' ? 12 : 5 : undefined,
      issue: entertainmentIssue(life, activity, option, false) };
  });
}

function sharedChoice(life: Life, activity: SharedContent, ref: string) {
  if (activity !== 'cinema') return sharedChoices(life, activity).find((item) => item.ref === ref);
  const film = cinemaListing(ref);
  return film && film.year <= life.year ? screeningChoice(life, film) : undefined;
}

export function recreationContactIssue(life: Life, person: Contact, mode: SharedPlan['mode'] = 'social') {
  const blocked = entertainmentLocationIssue(life) ?? contactIssue(life, person) ?? inPersonIssue(life, person, 'local');
  if (blocked) return blocked;
  const family = isFamily(life, person.id);
  if (mode === 'family' && !family && !activeFor(life, person.id)) return 'Choose a family member or partner.';
  if (!family && !activeFor(life, person.id) && !('friend' in person && person.friend) && person.bond.familiarity < 32) {
    return 'Get to know them before inviting them.';
  }
  const accompaniesTrip = life.travel?.active?.companions.some(({ id }) => id === person.id);
  if (!accompaniesTrip && person.city !== entertainmentCity(life)) return 'You need to be in the same city.';
  return familyRecreationIssue(life, person);
}

export function recreationContacts(life: Life, mode: SharedPlan['mode'] = 'social') {
  return [...new Map(allContacts(life).map((person) => [person.id, person])).values()]
    .filter((person) => !recreationContactIssue(life, person, mode))
    .sort((a, b) => b.bond.familiarity - a.bond.familiarity || a.name.localeCompare(b.name)).slice(0, 24);
}

export function sharedQuote(life: Life, plan: SharedPlan) {
  const option = sharedChoice(life, plan.activity, plan.ref);
  return option === undefined ? undefined : option.price * (plan.guests.length + 1);
}

function guestIssue(life: Life, person: Contact, mode: SharedPlan['mode'], option: SharedChoice, initiated: boolean) {
  return recreationContactIssue(life, person, mode) ??
    (person.age < option.age ? `They must be at least ${option.age}.` : null) ??
    (option.effort === undefined ? null : medicalMobilityIssue(life, option.effort, person.id)) ??
    (!initiated && life.usedActions.includes(inviteKey(person.id)) ? 'You’ve already invited them this year.' : null);
}

const needsCaregiver = (life: Life, option: SharedChoice) => !!option.venue && life.character.age < 12;
const canAccompanyChild = (life: Life, person: Contact) =>
  caregiverAvailable(life, person) && legalCaregivers(life).includes(person.id);

export function sharedPlanIssue(life: Life, plan: SharedPlan, initiated = false) {
  if (!plan || !sharedCategories.includes(plan.activity) || plan.mode !== 'social' && plan.mode !== 'family' ||
    !Array.isArray(plan.guests) || plan.guests.length < 1 || plan.guests.length > 3 || new Set(plan.guests).size !== plan.guests.length) {
    return 'Choose an activity and one to three different guests.';
  }
  const option = sharedChoice(life, plan.activity, plan.ref);
  if (!option) return 'Choose a current listing.';
  const issue = entertainmentLocationIssue(life, option.effort) ?? leisureBudgetIssue(life) ?? option.issue ??
    (plan.activity === 'cinema' ? cinemaParticipationIssue(life) : null);
  if (issue) return issue;
  if (life.character.age < option.age) return `Available from age ${option.age}.`;
  const guests = plan.guests.map((id) => typeof id === 'string' ? findContact(life, id) : undefined);
  if (guests.some((person) => !person)) return 'One of those contacts is unavailable.';
  const eligibility = guests.map((person) => guestIssue(life, person!, plan.mode, option, initiated));
  if (eligibility.every(Boolean)) return eligibility[0] ?? 'No guest can attend.';
  if (needsCaregiver(life, option) && !guests.some((person, i) => !eligibility[i] && canAccompanyChild(life, person!))) {
    return 'Bring an available caregiver on this outing.';
  }
  if (life.character.bank < option.price * (plan.guests.length + 1)) return 'Your balance does not cover tickets for the group.';
  return null;
}

function settleShared(life: Life, plan: SharedPlan, initiated: boolean) {
  const option = sharedChoice(life, plan.activity, plan.ref)!;
  const accepted: { person: Contact; quality: ReturnType<typeof contextualOutcome>; fit: number }[] = [];
  const declined: string[] = [];
  for (const id of plan.guests) {
    const person = findContact(life, id)!;
    const disqualified = guestIssue(life, person, plan.mode, option, initiated);
    if (disqualified) {
      declined.push(`${person.name} couldn’t join. ${disqualified}`);
      continue;
    }
    const occasion = { key: recreationKey, location: 'local', demanding: requiresTime(plan.activity, option), group: plan.guests, topic: option.ref } as const;
    const absent = availability(life, person, occasion);
    const fit = sharedInterestFit(life, person, option.topics);
    const chance = 54 + person.bond.affection * .22 + person.bond.familiarity * .15 + fit * 2 - person.bond.resentment * .35;
    const accepts = initiated || npcRandom(life, `recreation-response:${id}`, life.year).integer(1, 100) <= chance;
    if (!life.usedActions.includes(inviteKey(id))) life.usedActions.push(inviteKey(id));
    if (absent || !accepts) {
      trackConnection(life, id, recreationKey);
      declined.push(`${person.name} passed. ${absent?.reason ?? 'They weren’t up for it this time.'}`);
    } else accepted.push({ person, quality: contextualOutcome(life, person, { ...occasion, affinity: fit }), fit });
  }
  const missingCaregiver = needsCaregiver(life, option) && !accepted.some(({ person }) => canAccompanyChild(life, person));
  if (!accepted.length || missingCaregiver) {
    recordNotice(life, 'community', 'Plans Fell Through', [missingCaregiver ? 'I needed a caregiver to come along, so I called off the outing.' :
      'We didn’t end up getting together.', ...declined].join(' '));
    return undefined;
  }
  const cost = option.price * (accepted.length + 1);
  const { benefit, sequence } = useLeisureAllowance(life, cost);
  const city = entertainmentCity(life);
  const random = npcRandom(life, `shared-recreation:${option.ref}:${sequence}`, life.year);
  const { health, happiness, stress } = life.character.attributes;
  const outcome = recreationOutcome(51 + interestModifier(life, option.topics) + (happiness - 50) / 8 -
    (100 - health) / 13 - stress / 11 + random.integer(-26, 29));
  const names = introductionsList(accepted.map(({ person }) => person));
  const opening = plan.activity === 'books' ? `I discussed “${option.title}” with ${names}.` :
    plan.activity === 'games' ? `I played ${option.title.toLowerCase()} games with ${names}.` :
    plan.activity === 'music' ? `I listened to ${option.title.toLowerCase()} with ${names}.` :
    plan.activity === 'cinema' || plan.activity === 'movie' || plan.activity === 'series' ? `I watched ${option.title} with ${names}${option.venue ? ` at ${option.venue}` : ''}.` :
      `I got together with ${names} for ${option.title}${option.venue ? ` at ${option.venue}` : ''}.`;
  const reaction = { favorite: 'I kept thinking about it afterward.', enjoyed: 'I enjoyed what we picked.',
    quiet: 'It was an easy way to spend some time.', disappointed: 'I would have picked something different next time.' }[outcome];
  const story = [opening, reaction, ...accepted.map(({ person, quality }) =>
    quality.weight >= .60 ? `${person.name} and I had a good time together.` :
      quality.weight < 0 ? `Things felt a little awkward with ${person.name}.` : `It was a low-key visit with ${person.name}.`), ...declined].join(' ');
  const relationships = accepted.map(({ person, quality, fit }) => {
    const before = relationshipSnapshot(life, person);
    trackConnection(life, person.id, recreationKey);
    person.bond.affection = clamp(person.bond.affection + Math.round(3 * quality.weight));
    person.bond.trust = clamp(person.bond.trust + Number(quality.weight >= .75));
    person.bond.familiarity = clamp(person.bond.familiarity + Math.round(2 * Math.max(0, quality.weight)));
    recordSocialExperience(life, person, recreationKey, quality.weight, story);
    remember(life, person, story);
    friendshipExperience(life, person, quality.weight);
    learnNpcPreference(life, person, option.topics, quality.weight + fit / 20);
    return relationshipResult(life, person, before);
  });
  const party = { mode: plan.mode, guests: accepted.map(({ person }) => recreationGuest(person)), cost, unitPrice: option.price };
  groupSocialLinks(life, accepted.map(({ person }) => person), option.venue ? `at ${option.venue}` : 'during a shared activity');
  const notice = recordEntertainment(life, 'community', plan.mode === 'family' ? 'Family Recreation' : 'Shared Entertainment', story,
    { kind: 'entertainment', activity: plan.activity, ref: plan.ref, city, sequence, party }, outcome, cost,
    { happiness: outcome === 'favorite' ? Math.ceil(3 * benefit) : outcome === 'enjoyed' ? Math.ceil(2 * benefit) : outcome === 'disappointed' ? -1 : 0,
      stress: outcome === 'favorite' || outcome === 'enjoyed' ? -Math.ceil(2 * benefit) : 0 });
  notice.relationships = relationships;
  for (const topic of option.topics) discoverInterest(life, topic, outcome, option.ref);
  return sequence;
}

export function invitationIssue(life: Life, invitation: RecreationInvitation) {
  if (invitation.status !== 'pending' || invitation.year !== life.year || invitation.city !== entertainmentCity(life)) return 'This invitation has expired.';
  const issue = sharedPlanIssue(life, invitation.plan, true);
  if (issue) return issue;
  const person = findContact(life, invitation.initiator.id)!;
  const option = sharedChoice(life, invitation.plan.activity, invitation.plan.ref)!;
  if (sharedQuote(life, invitation.plan) !== invitation.quote) return 'The original price is no longer available.';
  return availability(life, person, { key: recreationKey, location: 'local', demanding: requiresTime(invitation.plan.activity, option) })?.reason ?? null;
}

export function expireRecreationInvitation(life: Life) {
  const state = life.socialRecreation;
  const invitation = state?.invitation;
  if (!state || !invitation || invitation.status !== 'pending') return;
  const person = findContact(life, invitation.initiator.id);
  if (invitation.year !== life.year || invitation.city !== entertainmentCity(life) || life.character.causeOfDeath ||
    activePrison(life) || !person || !person.alive || inPersonIssue(life, person, 'local')) state.invitation = { ...invitation, status: 'expired' };
}

export function offerRecreationInvitation(life: Life) {
  expireRecreationInvitation(life);
  if (life.pending || life.character.age < 5 || life.character.causeOfDeath || activePrison(life) ||
    life.usedActions.includes(annualOpportunity) || life.socialRecreation?.invitation?.status === 'pending') return;
  life.usedActions.push(annualOpportunity);
  const random = npcRandom(life, annualOpportunity, life.year);
  if (random.next() >= .32) return;
  const people = npcTiers(life).filter(({ tier, person }) => tier <= 2 && !recreationContactIssue(life, person))
    .sort((a, b) => a.tier - b.tier || b.person.bond.familiarity - a.person.bond.familiarity).slice(0, 8);
  const options = (['cinema', 'movie', 'games', 'music', 'museum', 'books', 'concert'] as const)
    .flatMap((activity) => sharedChoices(life, activity).slice(0, 3).map((option) => ({ activity, option })));
  const candidates = people.flatMap(({ person }) => options.map(({ activity, option }) => ({
      person, option, weight: sharedInterestFit(life, person, option.topics) + random.integer(0, 15),
      plan: { activity, ref: option.ref, guests: [person.id], mode: isFamily(life, person.id) ? 'family' : 'social' } satisfies SharedPlan,
    })));
  const selected = candidates.sort((a, b) => b.weight - a.weight).find(({ plan, person, option }) => !sharedPlanIssue(life, plan, true) &&
    !availability(life, person, { key: recreationKey, location: 'local', demanding: requiresTime(plan.activity, option) }));
  if (!selected) return;
  const notice = recordNotice(life, 'community', 'Recreation Invitation',
    `${selected.person.name} invited me to ${selected.plan.activity === 'books' ? 'discuss' : 'join them for'} ${selected.option.title}.`);
  recreationSocialState(life).invitation = { id: `recreation-${life.year}`, city: entertainmentCity(life), year: life.year,
    initiator: recreationGuest(selected.person), plan: selected.plan, title: selected.option.title,
    quote: selected.option.price * 2, status: 'pending', entry: notice.entry };
  learnNpcPreference(life, selected.person, selected.option.topics);
}

export function projectSharingIssue(life: Life, project: PersonalProject, person: Contact) {
  const issue = recreationContactIssue(life, person);
  if (issue) return issue;
  if (project.status !== 'completed' || project.quality === undefined) return 'Finish the project before sharing it.';
  const records = life.socialRecreation?.presentations.filter((item) => item.project === project.id) ?? [];
  if (records.some(({ guest }) => guest.id === person.id)) return 'You already shared this project with them.';
  if (records.length >= projectAudienceLimit) return 'This project has reached its personal audience limit.';
  if (life.usedActions.includes(`project-presentation:${person.id}`)) return 'You’ve already shown them a project this year.';
  return null;
}

function shareProject(life: Life, projectId: string, personId: string) {
  const project = personalProjects(life).find(({ id }) => id === projectId);
  const person = findContact(life, personId);
  if (!project || !person) return 'Choose a finished project and an available contact.';
  const issue = projectSharingIssue(life, project, person);
  if (issue) return issue;
  const topic = `hobby:${project.skill}`;
  const occasion = { key: recreationKey, location: 'local', topic } as const;
  const absent = availability(life, person, occasion);
  life.usedActions.push(`project-presentation:${person.id}`);
  const fit = sharedInterestFit(life, person, [topic]);
  const quality = contextualOutcome(life, person, { ...occasion, affinity: fit });
  trackConnection(life, person.id, recreationKey);
  if (absent) {
    recordNotice(life, 'community', 'Maybe Another Time', `I offered to show ${person.name} “${project.title}.” ${absent.reason}`);
    return null;
  }
  const score = project.quality! * .56 + (npcRecreationAffinity(life, person, topic) ?? 50) * .18 + quality.weight * 14 +
    npcRandom(life, `project-audience:${project.id}:${person.id}`, life.year).integer(-19, 24);
  const reaction = score >= 76 ? 'admired' : score >= 60 ? 'encouraging' : score >= 45 ? 'constructive' : score >= 30 ? 'polite' : 'limited';
  const response = { admired: 'They wanted to hear how I had made it.', encouraging: 'They encouraged me to keep going.',
    constructive: 'They offered a thoughtful suggestion.', polite: 'They thanked me for sharing it.',
    limited: 'They took a quick look and changed the subject.' }[reaction];
  const story = `I shared “${project.title}” with ${person.name}. ${response}`;
  const before = relationshipSnapshot(life, person);
  const change = Math.max(0, quality.weight) * (score >= 60 ? 1 : .35);
  person.bond.affection = clamp(person.bond.affection + Math.round(change * 2));
  recordSocialExperience(life, person, recreationKey, change, story);
  recreationSocialState(life).presentations.push({ project: project.id, guest: recreationGuest(person), year: life.year, reaction });
  learnNpcPreference(life, person, [topic]);
  recordNotice(life, 'community', 'Shared a Creative Project', story).relationships = [relationshipResult(life, person, before)];
  return null;
}

export function performSocialRecreation(life: Life, action: SocialRecreationAction) {
  if (action.type === 'share-project') return shareProject(life, action.project, action.person);
  if (action.type === 'share-entertainment') {
    const issue = sharedPlanIssue(life, action.plan);
    if (issue) return issue;
    if (action.quote !== sharedQuote(life, action.plan) || action.sequence !== recreationSequence(life)) return 'Review the outing and its price again.';
    settleShared(life, action.plan, false);
    return null;
  }
  const state = life.socialRecreation;
  const invitation = state?.invitation;
  if (!state || !invitation || invitation.id !== action.id || invitation.status !== 'pending' || typeof action.accept !== 'boolean') {
    return 'This invitation is no longer available.';
  }
  if (!action.accept) {
    state.invitation = { ...invitation, status: 'declined' };
    recordNotice(life, 'community', 'Invitation Declined', `I let ${invitation.initiator.name} know I’d sit this one out.`);
    return null;
  }
  const issue = invitationIssue(life, invitation);
  if (issue) return issue;
  if (action.quote !== invitation.quote || action.sequence !== recreationSequence(life)) return 'Review the invitation again.';
  const sequence = settleShared(life, invitation.plan, true);
  state.invitation = { ...invitation, status: sequence === undefined ? 'expired' : 'accepted', ...(sequence !== undefined && { sequence }) };
  return null;
}
