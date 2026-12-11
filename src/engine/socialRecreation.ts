import { homeEntertainment, venueEntertainment } from '../data/entertainment.ts';
import { entertainmentInterest, readingInterest } from '../data/interests.ts';
import { books } from '../data/localSocial.ts';
import { money } from '../i18n/en.ts';
import { relationshipResult, relationshipSnapshot, socialMood } from './activityEffects.ts';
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
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom, npcTiers, remember } from './npcs.ts';
import { personalProjects } from './personalHobbies.ts';
import type { PersonalProject } from './personalHobbyTypes.ts';
import { activePrison } from './prisonState.ts';
import { activeFor, inPersonIssue, recordSocialExperience, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { groupSocialLinks } from './socialGraph.ts';
import { projectAudienceLimit } from './socialRecreationTypes.ts';
import type { InvitationPayer, RecreationInvitation, SharedContent, SharedPlan, SocialRecreationAction } from './socialRecreationTypes.ts';
import type { Contact, Life } from './types.ts';
import { wellbeingActivities } from './wellbeing.ts';

export const sharedCategories: readonly SharedContent[] = ['cinema', 'movie', 'series', 'documentary', 'sports', 'games', 'music', 'concert', 'museum', 'local-event', 'books'];
const inviteKey = (id: string) => `recreation-invite:${id}`;
const annualOpportunity = 'recreation-opportunity';
const recreationKey = 'shared-recreation';
type SharedChoice = { ref: string; title: string; age: number; price: number; topics: string[]; venue?: string; effort?: number; issue?: string | null };
type NpcCharge = { person: Contact; amount: number; role: 'self' | 'host' | 'parent' };
export type SharedPayment = {
  unitPrice: number;
  playerCost: number;
  npcCharges: NpcCharge[];
  payer: InvitationPayer;
  summary: string;
  issue: string | null;
};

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

export function yearlyInviteLimit(life: Life, person: Contact) {
  if (activeFor(life, person.id) || isFamily(life, person.id)) return 4;
  if ('friend' in person && person.friend) return person.bond.affection >= 65 ? 3 : 2;
  return 1;
}

function inviteCount(life: Life, id: string) {
  return life.usedActions.filter((key) => key === inviteKey(id)).length;
}

function sharedCountThisYear(life: Life, id: string) {
  return (life.entertainment ?? []).filter((entry) =>
    entry.year === life.year && entry.activity !== 'shared-hobby' && entry.party?.guests.some((guest) => guest.id === id)).length;
}

function npcCanAfford(life: Life, person: Contact, amount: number) {
  if (amount <= 0) return true;
  const { savings, income, expenses, commitments } = npcProfile(life, person);
  const reserve = Math.round(Math.max(0, expenses + commitments - income) / 4);
  return savings - reserve >= amount;
}

const needsCaregiver = (life: Life, option: SharedChoice) => !!option.venue && life.character.age < 12;
const canAccompanyChild = (life: Life, person: Contact) =>
  caregiverAvailable(life, person) && legalCaregivers(life).includes(person.id);

function availableParentFunder(life: Life, amount: number, preferGuests: readonly Contact[] = [], excludeIds?: ReadonlySet<string>) {
  if (amount <= 0) return undefined;
  const inParty = preferGuests.find((guest) => !excludeIds?.has(guest.id) && canAccompanyChild(life, guest) && npcCanAfford(life, guest, amount));
  if (inParty) return inParty;
  if (life.character.age >= 18) return undefined;
  const parents = legalCaregivers(life).flatMap((id) => {
    if (excludeIds?.has(id)) return [];
    const parent = findContact(life, id);
    return caregiverAvailable(life, parent) && npcCanAfford(life, parent, amount) ? [parent] : [];
  });
  const ranked = parents.map((parent) => {
    const { traits, savings } = npcProfile(life, parent);
    const { trust, affection } = parent.bond;
    const willingness = .55 * traits.empathy + .20 * traits.loyalty + .15 * trust + .10 * affection -
      .20 * traits.materialism - 18 * amount / Math.max(1, savings);
    return { parent, willingness };
  }).sort((a, b) => b.willingness - a.willingness);
  return ranked[0] && ranked[0].willingness >= 40 ? ranked[0].parent : undefined;
}

const chargePriority: Record<NpcCharge['role'], number> = { host: 3, parent: 2, self: 1 };

function aggregateNpcCharges(raw: readonly NpcCharge[]) {
  const byId = new Map<string, NpcCharge>();
  for (const entry of raw) {
    if (entry.amount <= 0) continue;
    const existing = byId.get(entry.person.id);
    if (existing) {
      existing.amount += entry.amount;
      if (chargePriority[entry.role] > chargePriority[existing.role]) existing.role = entry.role;
    } else {
      byId.set(entry.person.id, { ...entry });
    }
  }
  const charges = [...byId.values()];
  const totalNpcCost = charges.reduce((sum, entry) => sum + entry.amount, 0);
  return { charges, totalNpcCost };
}

function finalizePayment(
  life: Life,
  guests: readonly Contact[],
  unitPrice: number,
  playerCost: number,
  rawCharges: readonly NpcCharge[],
  payer: InvitationPayer,
  summary: string,
  existingIssue: string | null = null,
): SharedPayment {
  const { charges, totalNpcCost } = aggregateNpcCharges(rawCharges);
  const expectedTotal = unitPrice * (1 + guests.length);
  let issue = existingIssue;
  if (!issue && playerCost + totalNpcCost !== expectedTotal) {
    issue = 'Ticket costs could not be covered for everyone.';
  }
  if (!issue && playerCost > 0 && life.character.bank < playerCost) {
    issue = `You need ${money(playerCost)} for your share of the tickets.`;
  }
  if (!issue) {
    const unable = charges.find(({ person, amount }) => !npcCanAfford(life, person, amount));
    if (unable) issue = `${unable.person.name} cannot fit the ticket cost into their budget right now.`;
  }
  return { unitPrice, playerCost, npcCharges: charges, payer, summary, issue };
}

function resolvePayment(life: Life, guests: readonly Contact[], unitPrice: number, initiated: boolean, requestedPayer?: InvitationPayer,
  oneOnOne = guests.length === 1): SharedPayment {
  if (unitPrice <= 0) {
    return { unitPrice: 0, playerCost: 0, npcCharges: [], payer: 'split', summary: 'Free', issue: null };
  }

  if (initiated && guests.length === 1) {
    const host = guests[0]!;
    if (requestedPayer === 'player') {
      const playerCost = unitPrice * 2;
      return finalizePayment(life, guests, unitPrice, playerCost, [], 'player', 'You cover both tickets.',
        life.character.bank < playerCost ? `You need ${money(playerCost)} to cover both tickets.` : null);
    }
    if (requestedPayer === 'host') {
      const amount = unitPrice * 2;
      return finalizePayment(life, guests, unitPrice, 0, [{ person: host, amount, role: 'host' }], 'host',
        `${host.name} offered to treat you (${money(amount)}).`,
        npcCanAfford(life, host, amount) ? null : `${host.name} can no longer cover both tickets right now.`);
    }
    if (life.character.age >= 18 && host.age < 18) {
      const playerCost = unitPrice * 2;
      return finalizePayment(life, guests, unitPrice, playerCost, [], 'player',
        `You cover tickets for yourself and ${host.name} (${money(playerCost)}).`,
        life.character.bank < playerCost ? `You need ${money(playerCost)} to cover both tickets.` : null);
    }
    if (life.character.age < 18 && canAccompanyChild(life, host) && npcCanAfford(life, host, unitPrice * 2)) {
      return finalizePayment(life, guests, unitPrice, 0, [{ person: host, amount: unitPrice * 2, role: 'parent' }], 'parent',
        `${host.name} will cover both tickets (${money(unitPrice * 2)}).`);
    }

    // Both player and host are minors: check shared parent funding for family minor, host paying own, or player covering both.
    if (host.age < 18) {
      if (isFamily(life, host.id)) {
        const sharedParent = availableParentFunder(life, unitPrice * 2, guests);
        if (sharedParent) {
          return finalizePayment(life, guests, unitPrice, 0, [{ person: sharedParent, amount: unitPrice * 2, role: 'parent' }], 'parent',
            `${sharedParent.name} will cover both tickets (${money(unitPrice * 2)}).`);
        }
      }
      if (!npcCanAfford(life, host, unitPrice)) {
        if (requestedPayer !== 'parent' && life.character.bank >= unitPrice * 2) {
          return finalizePayment(life, guests, unitPrice, unitPrice * 2, [], 'player',
            `You cover tickets for yourself and ${host.name} (${money(unitPrice * 2)}).`);
        }
        return finalizePayment(life, guests, unitPrice, unitPrice, [], 'split',
          `${host.name} cannot cover their ticket right now.`, `${host.name} cannot fit the ticket into their budget right now.`);
      }
    }

    const hostCharge: NpcCharge = { person: host, amount: unitPrice, role: 'self' };
    if (requestedPayer === 'parent' || (life.character.age < 18 && life.character.bank < unitPrice)) {
      const parent = availableParentFunder(life, unitPrice, guests);
      if (parent) {
        const charges = [hostCharge, { person: parent, amount: unitPrice, role: 'parent' as const }];
        const samePerson = parent.id === host.id;
        return finalizePayment(life, guests, unitPrice, 0, charges, 'parent',
          samePerson ? `${host.name} will cover both tickets (${money(unitPrice * 2)}).` :
            `${parent.name} will cover your ticket (${money(unitPrice)}); ${host.name} pays their own.`);
      }
      if (requestedPayer === 'parent') {
        return finalizePayment(life, guests, unitPrice, 0, [hostCharge], 'parent',
          'Requires parental funding for your ticket.', 'Your family cannot cover this ticket right now.');
      }
    }
    return finalizePayment(life, guests, unitPrice, unitPrice, [hostCharge], 'split',
      'Each person pays their own ticket.',
      life.character.bank < unitPrice ? `You need ${money(unitPrice)} for your ticket.` : null);
  }

  // Player-initiated outing for a minor player
  if (life.character.age < 18) {
    const parentInParty = guests.find((guest) => canAccompanyChild(life, guest));
    const otherAdults = guests.filter((guest) => guest.id !== parentInParty?.id && guest.age >= 18);
    const familyMinors = guests.filter((guest) => guest.id !== parentInParty?.id && guest.age < 18 && isFamily(life, guest.id));
    const nonFamilyMinors = guests.filter((guest) => guest.id !== parentInParty?.id && guest.age < 18 && !isFamily(life, guest.id));
    const adultCharges: NpcCharge[] = otherAdults.map((person) => ({ person, amount: unitPrice, role: 'self' }));
    const selfPayingNonFamilyMinors: NpcCharge[] = [];
    const uncoveredNonFamilyMinors: Contact[] = [];
    for (const minor of nonFamilyMinors) {
      if (npcCanAfford(life, minor, unitPrice)) selfPayingNonFamilyMinors.push({ person: minor, amount: unitPrice, role: 'self' });
      else uncoveredNonFamilyMinors.push(minor);
    }

    if (parentInParty) {
      const familySeats = 2 + familyMinors.length;
      const allMinorSeats = familySeats + uncoveredNonFamilyMinors.length;
      if (npcCanAfford(life, parentInParty, unitPrice * allMinorSeats)) {
        const charges: NpcCharge[] = [
          { person: parentInParty, amount: unitPrice * allMinorSeats, role: 'parent' },
          ...adultCharges,
          ...selfPayingNonFamilyMinors,
        ];
        const summary = adultCharges.length || selfPayingNonFamilyMinors.length ?
          `${parentInParty.name} covers your tickets (${money(unitPrice * allMinorSeats)}); others pay their own.` :
          `${parentInParty.name} covers the tickets (${money(unitPrice * allMinorSeats)}).`;
        return finalizePayment(life, guests, unitPrice, 0, charges, 'parent', summary);
      }
      if (uncoveredNonFamilyMinors.length > 0 && npcCanAfford(life, parentInParty, unitPrice * familySeats) &&
        life.character.bank >= unitPrice * uncoveredNonFamilyMinors.length) {
        const playerCost = unitPrice * uncoveredNonFamilyMinors.length;
        const charges: NpcCharge[] = [
          { person: parentInParty, amount: unitPrice * familySeats, role: 'parent' },
          ...adultCharges,
          ...selfPayingNonFamilyMinors,
        ];
        return finalizePayment(life, guests, unitPrice, playerCost, charges, 'parent',
          `${parentInParty.name} covers family tickets; you cover ${uncoveredNonFamilyMinors.map(({ name }) => name).join(', ')}.`);
      }
    }

    // No parent in party (or parent in party cannot cover family tickets): resolve each minor guest explicitly.
    const selfPayingMinors: NpcCharge[] = [...selfPayingNonFamilyMinors];
    const uncoveredFamilyMinors: Contact[] = [];
    for (const minor of familyMinors) {
      if (npcCanAfford(life, minor, unitPrice)) selfPayingMinors.push({ person: minor, amount: unitPrice, role: 'self' });
      else uncoveredFamilyMinors.push(minor);
    }
    const partyAdultCharges: NpcCharge[] = [
      ...(parentInParty ? [{ person: parentInParty, amount: unitPrice, role: 'self' as const }] : []),
      ...adultCharges,
    ];
    const totalUncoveredMinors = uncoveredFamilyMinors.length + uncoveredNonFamilyMinors.length;
    const playerNeeded = unitPrice * (1 + totalUncoveredMinors);

    if (life.character.bank >= playerNeeded) {
      const summary = totalUncoveredMinors > 0 ?
        `You cover tickets for yourself and ${totalUncoveredMinors === 1 ? (uncoveredFamilyMinors[0] ?? uncoveredNonFamilyMinors[0])!.name : `${totalUncoveredMinors} minors`}.` :
        'Each person pays their own ticket.';
      return finalizePayment(life, guests, unitPrice, playerNeeded, [...partyAdultCharges, ...selfPayingMinors],
        totalUncoveredMinors > 0 && !partyAdultCharges.length && !selfPayingMinors.length ? 'player' : 'split', summary);
    }

    // Try off-party parental funding for player + uncovered family minors (plus any uncovered non-family minors if affordable).
    const excludePartyIds = new Set(guests.map(({ id }) => id));
    const parentSeats = 1 + uncoveredFamilyMinors.length;
    const offPartyParent = availableParentFunder(life, unitPrice * parentSeats, [], excludePartyIds);
    if (offPartyParent) {
      if (uncoveredNonFamilyMinors.length === 0) {
        const charges: NpcCharge[] = [
          { person: offPartyParent, amount: unitPrice * parentSeats, role: 'parent' },
          ...partyAdultCharges,
          ...selfPayingMinors,
        ];
        return finalizePayment(life, guests, unitPrice, 0, charges, 'parent',
          `${offPartyParent.name} will cover ${parentSeats > 1 ? 'family tickets' : 'your ticket'} (${money(unitPrice * parentSeats)}).`);
      }
      if (npcCanAfford(life, offPartyParent, unitPrice * (parentSeats + uncoveredNonFamilyMinors.length))) {
        const amount = unitPrice * (parentSeats + uncoveredNonFamilyMinors.length);
        const charges: NpcCharge[] = [
          { person: offPartyParent, amount, role: 'parent' },
          ...partyAdultCharges,
          ...selfPayingMinors,
        ];
        return finalizePayment(life, guests, unitPrice, 0, charges, 'parent',
          `${offPartyParent.name} will cover the tickets (${money(amount)}).`);
      }
      if (life.character.bank >= unitPrice * uncoveredNonFamilyMinors.length) {
        const playerCost = unitPrice * uncoveredNonFamilyMinors.length;
        const charges: NpcCharge[] = [
          { person: offPartyParent, amount: unitPrice * parentSeats, role: 'parent' },
          ...partyAdultCharges,
          ...selfPayingMinors,
        ];
        return finalizePayment(life, guests, unitPrice, playerCost, charges, 'parent',
          `${offPartyParent.name} covers your ticket; you cover ${uncoveredNonFamilyMinors.map(({ name }) => name).join(', ')}.`);
      }
    }

    return finalizePayment(life, guests, unitPrice, playerNeeded, [...partyAdultCharges, ...selfPayingMinors], 'split',
      totalUncoveredMinors > 0 ? 'Some guests cannot cover their own tickets.' : 'Each person pays their own ticket.',
      `You need ${money(playerNeeded)} for the uncovered tickets.`);
  }

  // Adult player-initiated outing
  if (oneOnOne && guests.length === 1 && activeFor(life, guests[0]!.id)) {
    const partner = guests[0]!;
    if (partner.age < 18 || life.character.bank >= unitPrice * 2) {
      const playerCost = unitPrice * 2;
      return finalizePayment(life, guests, unitPrice, playerCost, [], 'player',
        `You treat ${partner.name} to both tickets (${money(playerCost)}).`,
        life.character.bank < playerCost ? `You need ${money(playerCost)} to cover both tickets.` : null);
    }
    if (npcCanAfford(life, partner, unitPrice)) {
      return finalizePayment(life, guests, unitPrice, unitPrice, [{ person: partner, amount: unitPrice, role: 'self' }], 'split',
        `You and ${partner.name} each pay your own ticket.`,
        life.character.bank < unitPrice ? `You need ${money(unitPrice)} for your ticket.` : null);
    }
    return finalizePayment(life, guests, unitPrice, unitPrice * 2, [], 'player',
      `${partner.name} can’t cover their ticket right now.`,
      `You need ${money(unitPrice * 2)} to cover both tickets.`);
  }

  const minorGuests = guests.filter((guest) => guest.age < 18);
  const adultGuests = guests.filter((guest) => guest.age >= 18);
  const playerCost = unitPrice * (1 + minorGuests.length);
  const summary = minorGuests.length && adultGuests.length ?
    'You cover yourself and minors; other adults pay their own ticket.' :
    minorGuests.length ?
      `You cover tickets for yourself and ${minorGuests.length === 1 ? minorGuests[0]!.name : `${minorGuests.length} minors`}.` :
      'Each person pays their own ticket.';
  return finalizePayment(life, guests, unitPrice, playerCost,
    adultGuests.map((person) => ({ person, amount: unitPrice, role: 'self' as const })),
    minorGuests.length && !adultGuests.length ? 'player' : 'split', summary);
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

export function sharedPaymentPreview(life: Life, plan: SharedPlan, options?: { initiated?: boolean; payer?: InvitationPayer }): SharedPayment | undefined {
  const option = sharedChoice(life, plan.activity, plan.ref);
  if (!option) return undefined;
  const guests = plan.guests.map((id) => typeof id === 'string' ? findContact(life, id) : undefined).filter((person): person is Contact => !!person);
  if (!guests.length) return { unitPrice: option.price, playerCost: option.price, npcCharges: [], payer: 'split', summary: option.price ? 'Select guests to see your cost.' : 'Free', issue: null };
  const eligible = guests.filter((person) => !guestIssue(life, person, plan.mode, option, !!options?.initiated));
  return resolvePayment(life, eligible.length ? eligible : guests, option.price, !!options?.initiated, options?.payer, plan.guests.length === 1);
}

export function invitationPaymentPreview(life: Life, invitation: RecreationInvitation) {
  return sharedPaymentPreview(life, invitation.plan, { initiated: true, payer: invitationPayerFor(life, invitation) });
}

export function sharedQuote(life: Life, plan: SharedPlan, options?: { initiated?: boolean; payer?: InvitationPayer }) {
  return sharedPaymentPreview(life, plan, options)?.playerCost;
}

function guestIssue(life: Life, person: Contact, mode: SharedPlan['mode'], option: SharedChoice, initiated: boolean) {
  return recreationContactIssue(life, person, mode) ??
    (person.age < option.age ? `They must be at least ${option.age}.` : null) ??
    (option.effort === undefined ? null : medicalMobilityIssue(life, option.effort, person.id)) ??
    (!initiated && inviteCount(life, person.id) >= yearlyInviteLimit(life, person) ? 'You’ve invited them enough times this year.' : null);
}

export function sharedPlanIssue(life: Life, plan: SharedPlan, initiated = false, payer?: InvitationPayer) {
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
  const eligibleGuests = guests.filter((person, i): person is Contact => !!person && !eligibility[i]);
  const payment = resolvePayment(life, eligibleGuests, option.price, initiated, payer, plan.guests.length === 1);
  return payment.issue;
}

function sharedOpening(plan: SharedPlan, option: SharedChoice, names: string, random: ReturnType<typeof npcRandom>) {
  const venue = option.venue ? ` at ${option.venue}` : '';
  if (plan.activity === 'books') {
    return random.pick([
      `I discussed “${option.title}” with ${names}.`,
      `${names} and I traded notes on “${option.title}.”`,
      `I met up with ${names} to talk through “${option.title}.”`,
    ]);
  }
  if (plan.activity === 'games') {
    const title = option.title.toLowerCase();
    return random.pick([
      `I played ${title} games with ${names}.`,
      `${names} and I spent a few rounds playing ${title} games.`,
      `I set up a ${title} session with ${names}.`,
    ]);
  }
  if (plan.activity === 'music') {
    const title = option.title.toLowerCase();
    return random.pick([
      `I listened to ${title} with ${names}.`,
      `${names} and I put on some ${title} and relaxed.`,
      `I shared a few ${title} tracks with ${names}.`,
    ]);
  }
  if (plan.activity === 'cinema' || plan.activity === 'movie' || plan.activity === 'series') {
    return random.pick([
      `I watched ${option.title} with ${names}${venue}.`,
      `${names} and I caught ${option.title}${venue}.`,
      `I spent time watching ${option.title} alongside ${names}${venue}.`,
    ]);
  }
  return random.pick([
    `I got together with ${names} for ${option.title}${venue}.`,
    `${names} and I went to ${option.title}${venue}.`,
    `I met up with ${names} to take in ${option.title}${venue}.`,
  ]);
}

function guestReactionLine(person: Contact, weight: number, fit: number, random: ReturnType<typeof npcRandom>) {
  if (weight >= .60) {
    if (fit < -1) {
      return random.pick([
        `It wasn’t usually ${person.name}’s kind of thing, yet we still had a warm, easy time together.`,
        `Even with different tastes, catching up with ${person.name} made the outing worthwhile.`,
        `${person.name} came mainly for the company, and we got along smoothly.`,
      ]);
    }
    return random.pick([
      `${person.name} and I had a great time together.`,
      `Conversation came easily with ${person.name} afterward.`,
      `Spending time with ${person.name} made the outing feel memorable.`,
    ]);
  }
  if (weight < 0) {
    if (fit >= 2) {
      return random.pick([
        `Even though ${person.name} usually likes this sort of thing, the mood never quite clicked.`,
        `${person.name} seemed distracted despite the shared interest, and things felt a bit off.`,
      ]);
    }
    return random.pick([
      `Things felt a little awkward with ${person.name}.`,
      `The outing felt tense at points with ${person.name}.`,
    ]);
  }
  if (fit >= 2) {
    return random.pick([
      `${person.name} and I both usually enjoy this, though today stayed fairly low-key.`,
      `It was a calm visit with ${person.name}, even if neither of us got too swept up in it.`,
    ]);
  }
  return random.pick([
    `It was a low-key visit with ${person.name}.`,
    `${person.name} and I kept things relaxed and unhurried.`,
    `It was an easygoing way to catch up with ${person.name}.`,
  ]);
}

function settleShared(life: Life, plan: SharedPlan, initiated: boolean, approvedQuote: number, requestedPayer?: InvitationPayer) {
  const option = sharedChoice(life, plan.activity, plan.ref)!;
  const preliminaryGuests = plan.guests
    .map((id) => findContact(life, id))
    .filter((person): person is Contact => !!person && !guestIssue(life, person, plan.mode, option, initiated));
  const previewPayment = resolvePayment(life, preliminaryGuests, option.price, initiated, requestedPayer, plan.guests.length === 1);
  const chargeByPerson = new Map(previewPayment.npcCharges.map((entry) => [entry.person.id, entry.amount]));

  const accepted: { person: Contact; quality: ReturnType<typeof contextualOutcome>; fit: number }[] = [];
  const declined: string[] = [];
  for (const id of plan.guests) {
    const person = findContact(life, id)!;
    const disqualified = guestIssue(life, person, plan.mode, option, initiated);
    if (disqualified) {
      declined.push(`${person.name} couldn’t join. ${disqualified}`);
      continue;
    }
    const attempt = inviteCount(life, id);
    const npcOwnCost = chargeByPerson.get(id) ?? 0;
    const occasion = {
      key: recreationKey, location: 'local', demanding: requiresTime(plan.activity, option),
      group: plan.guests, topic: `${option.ref}:${attempt}`, cost: npcOwnCost,
    } as const;
    const absent = availability(life, person, occasion) ??
      (npcOwnCost > 0 && !npcCanAfford(life, person, npcOwnCost) ? { reason: 'They couldn’t fit the ticket into their budget right now.' } : null);
    const fit = sharedInterestFit(life, person, option.topics);
    const profile = npcProfile(life, person);
    const healthPenalty = person.health < 55 ? Math.round((55 - person.health) * .5) : 0;
    const busyPenalty = requiresTime(plan.activity, option) && (profile.status === 'employed' || profile.status === 'student') ? 6 : 0;
    const repeatPenalty = attempt * 11;
    const chance = Math.max(12, Math.min(88,
      56 + person.bond.affection * .20 + person.bond.familiarity * .14 + fit * 1.8 -
      person.bond.resentment * .35 - healthPenalty - busyPenalty - repeatPenalty));
    const accepts = initiated || npcRandom(life, `recreation-response:${id}:${option.ref}:${attempt}`, life.year).integer(1, 100) <= chance;
    if (!initiated) life.usedActions.push(inviteKey(id));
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

  const acceptedPeople = accepted.map(({ person }) => person);
  const finalPayment = resolvePayment(life, acceptedPeople, option.price, initiated, requestedPayer, plan.guests.length === 1);
  if (finalPayment.playerCost > approvedQuote) {
    recordNotice(life, 'community', 'Plans Fell Through', [
      `With the change in attendance, your share would increase from ${money(approvedQuote)} to ${money(finalPayment.playerCost)}, so I held off on booking.`,
      ...declined,
    ].join(' '));
    return undefined;
  }
  if (finalPayment.issue) {
    recordNotice(life, 'community', 'Plans Fell Through', [finalPayment.issue, ...declined].join(' '));
    return undefined;
  }

  // Deduct each aggregated NPC charge once for actual attendees/funders only; player share is deducted once inside recordEntertainment.
  for (const { person, amount } of finalPayment.npcCharges) {
    if (amount > 0) ensureNpc(life, person).savings = Math.max(0, ensureNpc(life, person).savings - amount);
  }
  const cost = finalPayment.playerCost;
  const { benefit, sequence } = useLeisureAllowance(life, cost);
  const city = entertainmentCity(life);
  const random = npcRandom(life, `shared-recreation:${option.ref}:${sequence}`, life.year);
  const { health, happiness, stress } = life.character.attributes;
  const outcome = recreationOutcome(51 + interestModifier(life, option.topics) + (happiness - 50) / 8 -
    (100 - health) / 13 - stress / 11 + random.integer(-26, 29));
  const names = introductionsList(acceptedPeople);
  const opening = sharedOpening(plan, option, names, random);
  const reactions = {
    favorite: ['I kept thinking about it afterward.', 'It turned out to be one of the highlights of my year.', 'I was glad we picked it.'],
    enjoyed: ['I enjoyed what we picked.', 'It was a good choice for the day.', 'I came away in a lighter mood.'],
    quiet: ['It was an easy way to spend some time.', 'Nothing stood out dramatically, yet it felt restful.', 'We kept the pace relaxed.'],
    disappointed: ['I would have picked something different next time.', 'It didn’t quite live up to what I expected.', 'I found myself losing focus partway through.'],
  }[outcome];
  const reaction = random.pick(reactions);
  const hostTreated = finalPayment.npcCharges.find(({ role }) => role === 'host');
  const parentFunded = finalPayment.npcCharges.find(({ role }) => role === 'parent');
  const paymentNote = hostTreated ? `${hostTreated.person.name} treated me to the tickets.` :
    parentFunded ? `${parentFunded.person.name} covered the tickets.` : undefined;

  const story = [opening, reaction, paymentNote, ...accepted.map(({ person, quality, fit }) =>
    guestReactionLine(person, quality.weight, fit, random)), ...declined].filter(Boolean).join(' ');

  const relationships = accepted.map(({ person, quality, fit }) => {
    const before = relationshipSnapshot(life, person);
    const prior = sharedCountThisYear(life, person.id);
    const bondScale = prior === 0 ? 1 : prior === 1 ? .6 : prior === 2 ? .3 : 0;
    const effective = quality.weight > 0 ? quality.weight * bondScale : quality.weight;
    trackConnection(life, person.id, recreationKey);
    person.bond.affection = clamp(person.bond.affection + Math.round(3 * effective));
    person.bond.trust = clamp(person.bond.trust + Number(effective >= .75));
    person.bond.familiarity = clamp(person.bond.familiarity + Math.round(2 * Math.max(0, effective)));
    recordSocialExperience(life, person, recreationKey, effective, story);
    remember(life, person, story);
    friendshipExperience(life, person, effective);
    learnNpcPreference(life, person, option.topics, quality.weight + fit / 20);
    return relationshipResult(life, person, before);
  });

  const party = { mode: plan.mode, guests: acceptedPeople.map((person) => recreationGuest(person)), cost, unitPrice: option.price };
  groupSocialLinks(life, acceptedPeople, option.venue ? `at ${option.venue}` : 'during a shared activity');
  const notice = recordEntertainment(life, 'community', plan.mode === 'family' ? 'Family Recreation' : 'Shared Entertainment', story,
    { kind: 'entertainment', activity: plan.activity, ref: plan.ref, city, sequence, party }, outcome, cost,
    socialMood(life, outcome === 'favorite' ? Math.ceil(3 * benefit) : outcome === 'enjoyed' ? Math.ceil(2 * benefit) :
      outcome === 'disappointed' && benefit > 0 ? -1 : 0, outcome === 'favorite' || outcome === 'enjoyed' ? -Math.ceil(2 * benefit) : 0));
  notice.relationships = relationships;
  if (cost === 0) {
    const sponsor = hostTreated ?? parentFunded;
    if (sponsor) {
      const label = sponsor.person.role === 'Mother' || sponsor.person.role === 'Father' ? sponsor.person.role : sponsor.person.name;
      notice.context = { coveredBy: `${hostTreated ? 'Paid by' : 'Covered by'} ${label}` };
    }
  }
  for (const topic of option.topics) discoverInterest(life, topic, outcome, option.ref);
  return sequence;
}

function invitationPayerFor(life: Life, invitation: RecreationInvitation): InvitationPayer {
  if (invitation.payer) return invitation.payer;
  const option = sharedChoice(life, invitation.plan.activity, invitation.plan.ref);
  return option && option.price > 0 && invitation.quote === option.price * 2 ? 'player' : 'split';
}

export function invitationIssue(life: Life, invitation: RecreationInvitation) {
  if (invitation.status !== 'pending' || invitation.year !== life.year || invitation.city !== entertainmentCity(life)) return 'This invitation has expired.';
  const payer = invitationPayerFor(life, invitation);
  const issue = sharedPlanIssue(life, invitation.plan, true, payer);
  if (issue) return issue;
  const person = findContact(life, invitation.initiator.id)!;
  const option = sharedChoice(life, invitation.plan.activity, invitation.plan.ref)!;
  const payment = sharedPaymentPreview(life, invitation.plan, { initiated: true, payer });
  if (!payment || payment.playerCost !== invitation.quote) return 'The original price is no longer available.';
  const hostCharge = payment.npcCharges.find(({ person: charged }) => charged.id === person.id)?.amount ?? 0;
  return availability(life, person, { key: recreationKey, location: 'local', demanding: requiresTime(invitation.plan.activity, option), cost: hostCharge })?.reason ?? null;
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
  const candidates = people.flatMap(({ person }) => options.map(({ activity, option }) => {
    const plan: SharedPlan = { activity, ref: option.ref, guests: [person.id], mode: isFamily(life, person.id) ? 'family' : 'social' };
    let payer: InvitationPayer = 'split';
    if (option.price > 0) {
      if (life.character.age >= 18 && person.age < 18) {
        payer = 'player';
      } else if (life.character.age < 18 && canAccompanyChild(life, person) && npcCanAfford(life, person, option.price * 2)) {
        payer = 'parent';
      } else if (person.age >= 18 && npcCanAfford(life, person, option.price * 3)) {
        const treatChance = activeFor(life, person.id) ? .35 : isFamily(life, person.id) ? .30 : .22;
        if (npcRandom(life, `recreation-treat:${person.id}:${option.ref}`, life.year).next() < treatChance) payer = 'host';
      }
      if (payer === 'split' && life.character.age < 18 && life.character.bank < option.price && availableParentFunder(life, option.price, [person])) {
        payer = 'parent';
      }
    }
    return { person, option, payer, weight: sharedInterestFit(life, person, option.topics) + random.integer(0, 15), plan };
  }));
  const selected = candidates.sort((a, b) => b.weight - a.weight).find(({ plan, person, option, payer }) => {
    if (sharedPlanIssue(life, plan, true, payer)) return false;
    const payment = sharedPaymentPreview(life, plan, { initiated: true, payer });
    if (!payment || payment.issue) return false;
    const hostCost = payment.npcCharges.find(({ person: charged }) => charged.id === person.id)?.amount ?? 0;
    return !availability(life, person, { key: recreationKey, location: 'local', demanding: requiresTime(plan.activity, option), cost: hostCost });
  });
  if (!selected) return;
  const payment = sharedPaymentPreview(life, selected.plan, { initiated: true, payer: selected.payer })!;
  const resolvedPayer = payment.payer;
  const verb = selected.plan.activity === 'books' ? 'discuss' : selected.plan.activity === 'games' ? 'play' : 'join them for';
  const inviteText = resolvedPayer === 'host' ? random.pick([
    `${selected.person.name} invited me to ${verb} ${selected.option.title} and offered to cover the tickets.`,
    `${selected.person.name} asked if I wanted to ${verb} ${selected.option.title} — their treat.`,
  ]) : random.pick([
    `${selected.person.name} invited me to ${verb} ${selected.option.title}.`,
    `${selected.person.name} reached out to see if I’d like to ${verb} ${selected.option.title}.`,
    `${selected.person.name} suggested getting together to ${verb} ${selected.option.title}.`,
  ]);
  const notice = recordNotice(life, 'community', 'Recreation Invitation', inviteText);
  recreationSocialState(life).invitation = {
    id: `recreation-${life.year}`, city: entertainmentCity(life), year: life.year,
    initiator: recreationGuest(selected.person), plan: selected.plan, title: selected.option.title,
    quote: payment.playerCost, payer: resolvedPayer, status: 'pending', entry: notice.entry,
  };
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
  const random = npcRandom(life, `project-audience:${project.id}:${person.id}`, life.year);
  const score = project.quality! * .56 + (npcRecreationAffinity(life, person, topic) ?? 50) * .18 + quality.weight * 14 +
    random.integer(-19, 24);
  const reaction = score >= 76 ? 'admired' : score >= 60 ? 'encouraging' : score >= 45 ? 'constructive' : score >= 30 ? 'polite' : 'limited';
  const responses = {
    admired: ['They wanted to hear how I had made it.', 'They lingered over the details and asked about my process.', 'They seemed genuinely impressed by how it turned out.'],
    encouraging: ['They encouraged me to keep going.', 'They pointed out a part they liked and urged me to make another.', 'They seemed glad I’d stuck with it.'],
    constructive: ['They offered a thoughtful suggestion.', 'They shared a helpful idea for how I might build on it next time.', 'They gave candid, practical feedback.'],
    polite: ['They thanked me for sharing it.', 'They smiled and asked how long it had taken me.', 'They gave it a friendly look before we moved on to other topics.'],
    limited: ['They took a quick look and changed the subject.', 'It didn’t seem to catch their interest, and we talked about something else.', 'They nodded briefly without much to add.'],
  }[reaction];
  const story = `I shared “${project.title}” with ${person.name}. ${random.pick(responses)}`;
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
    settleShared(life, action.plan, false, action.quote);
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
  const sequence = settleShared(life, invitation.plan, true, invitation.quote, invitationPayerFor(life, invitation));
  state.invitation = { ...invitation, status: sequence === undefined ? 'expired' : 'accepted', ...(sequence !== undefined && { sequence }) };
  return null;
}
