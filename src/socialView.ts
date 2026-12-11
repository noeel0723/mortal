import { cinemaRotation } from './engine/cinema.ts';
import { acquaintanceOrigins, acquaintanceSources } from './acquaintanceView.ts';
import type { AcquaintanceGroup, AcquaintanceSource } from './acquaintanceView.ts';
import { familyIssue, parenting, parentingAgeIssue } from './engine/familyLife.ts';
import { dateActivities, datingCompatibility, isActiveRomance, isPaidRomanticActivity, loveIssue, partnerDateOptions, partnerDatePrice,
  romanceFor, romanceLabels, weddingCost, weddingPlans } from './engine/love.ts';
import { datingGoals } from './engine/dating.ts';
import { matchesDeclaredLoveInterest } from './engine/identity.ts';
import { contactContexts } from './engine/connectionActions.ts';
import { firstDateLocation, firstDatePrice, firstDateVenues } from './engine/firstDates.ts';
import { venueFor } from './data/localVenues.ts';
import { countries, countryOf } from './data/geography.ts';
import type { FirstDateVenue } from './engine/firstDates.ts';
import { friendshipLabel, lostContact, relationshipGroups } from './engine/relationshipDirectory.ts';
import { familyRelation, familyRole } from './engine/kinship.ts';
import { allContacts, isFamily, npcProfile } from './engine/npcs.ts';
import { intimacyIssue, isIntimacyContact } from './engine/intimacy.ts';
import { annualLoveSearches, loveSearchCount } from './engine/loveSearch.ts';
import { activeFor, agreementFor, agreementLabels, canMeetRecreationally, careIssue, casualConnection, communicationEnded, concernLabels, counselingFee, earlyConnection, knownRelationship, relationshipCondition,
  relationshipSatisfaction, relationshipState, togetherInPerson, visibleConcerns, visitFee } from './engine/relationships.ts';
import type { MemoryKind, RelationshipCareAction } from './engine/relationshipTypes.ts';
import { findContact } from './engine/school.ts';
import { hasMetPlayer } from './engine/introductions.ts';
import { isWorkAcquaintance } from './engine/workplace.ts';
import type { DatingAppSource } from './engine/dating.ts';
import { dateTiers } from './engine/socialTypes.ts';
import type { DatingSource, IntimacyAction, PaidRomanticActivity, SocialAction } from './engine/socialTypes.ts';
import type { Contact, Life } from './engine/types.ts';
import { en, money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

export { friendshipLabel, relationshipGroups };

export const directorySorts = ['closeness', 'name', 'recent'] as const;
export const directoryCategories = ['All', 'Family', 'Neighborhood', 'School', 'University', 'Workplace', 'Community', 'Library', 'Nightlife', 'Travel', 'Mutual Connections', 'Dating', 'Other Encounters', 'Archived'] as const;
export type DirectorySort = typeof directorySorts[number];
export type DirectoryCategory = typeof directoryCategories[number];

function directoryPeople(life: Life, people: Contact[], query: string, category: DirectoryCategory, sort: DirectorySort) {
  const term = query.trim().toLocaleLowerCase();
  return people.filter((person) => {
    if (category !== 'All' && category !== 'Archived' && !contactContexts(life, person).includes(category)) return false;
    if (person.name.toLocaleLowerCase().includes(term)) return true;
    const place = life.social.profiles[person.id]?.firstMeeting?.place;
    return place?.kind === 'travel' && (place.city.toLocaleLowerCase().includes(term) || countries[place.countryId].name.toLocaleLowerCase().includes(term));
  })
    .sort((a, b) => sort === 'recent' ? npcProfile(life, b).lastInteraction - npcProfile(life, a).lastInteraction :
      sort === 'closeness' ? relationshipSatisfaction(life, b) - relationshipSatisfaction(life, a) : a.name.localeCompare(b.name));
}

export function relationshipSections(life: Life, query = '', category: DirectoryCategory = 'All', sort: DirectorySort = 'closeness', includePassive = false):
  { title: string; people: Contact[]; loveLife?: boolean }[] {
  const groups = relationshipGroups(life, includePassive);
  const sections = [
    { title: 'Parents', people: groups.parents },
    { title: 'Family', people: groups.family },
    { title: 'Siblings', people: groups.relatives.filter(({ id }) => familyRelation(life, id) !== 'grandparent') },
    { title: 'Grandparents', people: groups.relatives.filter(({ id }) => familyRelation(life, id) === 'grandparent') },
    { title: 'Extended Family', people: groups.extended },
    ...(life.character.age >= 18 ? [{ title: 'Love Life', people: groups.partners, loveLife: true }] : []),
    { title: 'Friends', people: groups.friends },
    { title: 'Acquaintances', people: [...groups.acquaintances, ...groups.former.filter(({ alive }) => alive)] },
    { title: 'Remembered Loved Ones', people: groups.remembered },
  ];
  const filter = (people: Contact[]) => directoryPeople(life, people, query, category, sort);
  if (category === 'Archived') return [{ title: 'Archived Contacts', people: filter(groups.archived) }].filter(({ people }) => people.length);
  if (includePassive) {
    const order = ['Parents', 'Siblings', 'Grandparents', 'Family', 'Extended Family', 'Friends', 'Acquaintances',
      'Love Life', 'Remembered Loved Ones'];
    sections.sort((a, b) => order.indexOf(a.title) - order.indexOf(b.title));
  }
  return sections.map((group) => ({ ...group, loveLife: group.loveLife && !query && category === 'All',
    people: filter(group.people.filter((person) => group.title === 'Remembered Loved Ones' || person.alive)) }))
    .filter(({ people, loveLife }) => people.length || loveLife);
}

type AcquaintanceCatalog = { people: Contact[]; groups: Map<string, AcquaintanceGroup> };

export function acquaintanceCatalog(life: Life, query = '', sort: DirectorySort = 'closeness') {
  const { acquaintances, former } = relationshipGroups(life, true);
  const people = directoryPeople(life, acquaintances, query, 'All', sort);
  const formerPeople = directoryPeople(life, former.filter(({ alive }) => alive), query, 'All', sort);
  const originFor = acquaintanceOrigins(life);
  const catalogs = new Map<AcquaintanceSource, AcquaintanceCatalog>();
  for (const person of people) {
    const origin = originFor(person);
    const { source, id } = origin;
    const catalog: AcquaintanceCatalog = catalogs.get(source) ?? { people: [], groups: new Map() };
    catalogs.set(source, catalog);
    catalog.people.push(person);
    if (source === 'other') continue;
    const group = catalog.groups.get(id);
    if (group) group.people.push(person);
    else catalog.groups.set(id, { ...origin, people: [person] });
  }
  if (formerPeople.length) {
    catalogs.set('former', { people: formerPeople, groups: new Map() });
  }
  return (Object.keys(acquaintanceSources) as AcquaintanceSource[]).flatMap((source) => {
    const catalog = catalogs.get(source);
    return catalog ? [{ source, ...acquaintanceSources[source], people: catalog.people, groups: [...catalog.groups.values()] }] : [];
  });
}

export function acquaintanceGroupTitle(life: Life, source: AcquaintanceSource, groupId: string) {
  const originFor = acquaintanceOrigins(life);
  for (const person of allContacts(life)) {
    if (!hasMetPlayer(life, person.id)) continue;
    const origin = originFor(person);
    if (origin.source === source && origin.id === groupId) return origin.title;
  }
  return undefined;
}

export function socialRole(life: Life, person: Contact) {
  const relationship = romanceFor(life, person.id);
  if (relationship?.status === 'married') return { woman: 'Wife', man: 'Husband', nonbinary: 'Spouse' }[person.gender];
  if (relationship && relationship.ended === null) return romanceLabels[relationship.status];
  if (relationship && (life.social.relationships[person.id]?.endedBecause === 'death' ||
    relationship.status === 'widowed' && !person.alive)) {
    return relationship.status === 'widowed' && relationship.wedding !== null ? 'Late Spouse' : 'Relationship Ended by Death';
  }
  const relative = familyRole(life, person);
  if (relative) return relative;
  if (communicationEnded(life, person.id)) return 'Communication Ended';
  const status = friendshipLabel(life, person);
  if (status !== 'Former Friend' && 'friend' in person && person.friend && !npcProfile(life, person).formerFriend) return status;
  if (relationship) return romanceLabels[relationship.status];
  if (casualConnection(life, person.id)) return 'Keeping in Touch';
  if (lostContact(life, person)) return 'Lost Contact';
  return status === 'Acquaintance' && !isWorkAcquaintance(person) ? person.role : status;
}

export function personalityLabels(life: Life, person: Contact) {
  const { traits } = npcProfile(life, person);
  const labels = [
    [traits.ambition, 'Ambitious'], [traits.loyalty, 'Loyal'], [traits.empathy, 'Empathetic'],
    [traits.sociability, 'Outgoing'], [traits.discipline, 'Disciplined'], [traits.confidence, 'Confident'],
    [traits.temperament, 'Patient'], [traits.materialism, 'Material-minded'], [traits.riskTolerance, 'Adventurous'],
  ] as const;
  return [...labels].sort(([a], [b]) => b - a).slice(0, 3).map(([, label]) => label).join(', ');
}

export function familyTreeGroups(life: Life) {
  const groups = relationshipGroups(life, false, true);
  const pastInLaws = new Set(life.social.romances.filter(({ status, person, wedding }) => status !== 'married' &&
    (wedding !== null || relationshipState(life, person)?.milestones.marriage)).flatMap(({ person }) => life.social.parents[person] ?? []));
  return [
    { label: 'Grandparents', people: groups.relatives.filter(({ id }) => familyRelation(life, id) === 'grandparent') },
    { label: 'Parents', people: groups.parents },
    { label: 'Siblings', people: groups.relatives.filter(({ id }) => familyRelation(life, id) !== 'grandparent') },
    { label: 'Extended Family', people: groups.extended },
    { label: 'Spouse and former spouses', people: allContacts(life).filter((person) => {
      const entry = romanceFor(life, person.id);
      return entry?.wedding != null || !!relationshipState(life, person.id)?.milestones.marriage;
    }) },
    { label: 'Former in-laws', people: allContacts(life).filter(({ id }) => hasMetPlayer(life, id) && pastInLaws.has(id) && !familyRelation(life, id)) },
    { label: 'Children', people: groups.family.filter(({ role }) => role === 'Child') },
  ].filter(({ people }) => people.length);
}

export function childParents(life: Life, person: Contact) {
  const ids = life.social.parents[person.id];
  if (!ids?.length) return undefined;
  return ids.map((id) => id === 'self' ? 'You' : findContact(life, id)?.name).filter(Boolean).join(' and ');
}

export function datingCandidates(life: Life) {
  if (life.character.age < 18) return [];
  return allContacts(life).filter((person) => hasMetPlayer(life, person.id) && person.alive && person.age >= 18 &&
    matchesDeclaredLoveInterest(life, person.gender) &&
    (canMeetRecreationally(life, person) || earlyConnection(life, person.id)) && !communicationEnded(life, person.id) &&
    !isFamily(life, person.id) && !isActiveRomance(romanceFor(life, person.id)) && !npcProfile(life, person).localPartner &&
    (person.role === 'Acquaintance' || ('friend' in person && person.friend)));
}

export function datingSummary(life: Life, person: Contact) {
  const profile = npcProfile(life, person);
  return [`Age ${person.age} · ${person.occupation} · ${person.city}`, personalityLabels(life, person),
    profile.interests.join(' and '), `${datingCompatibility(life, person)}% compatibility`].join(' · ');
}

export type RelationshipDialogKind = 'first-date' | 'conversation' | 'commitment' | PaidRomanticActivity;
type Control = { label: string; icon: Emoji; action: SocialAction; detail?: string; issue: string | null; dialog?: RelationshipDialogKind };
const love = (life: Life, action: Parameters<typeof loveIssue>[1], label: string, icon: Emoji, detail?: string): Control =>
  ({ action, label, icon, detail, issue: loveIssue(life, action) });
const family = (life: Life, action: Parameters<typeof familyIssue>[1], label: string, icon: Emoji, detail?: string): Control =>
  ({ action, label, icon, detail, issue: familyIssue(life, action) });
const intimacy = (life: Life, action: IntimacyAction, label: string, icon: Emoji, detail: string): Control =>
  ({ action, label, icon, detail, issue: intimacyIssue(life, action) });
const care = (life: Life, person: Contact, kind: RelationshipCareAction['action'], label: string, icon: Emoji, detail?: string): Control =>
  ({ label, icon, detail, issue: careIssue(life, person, kind), action: { type: 'relationship-care', person: person.id, action: kind } });

function conversationOptions(life: Life, person: Contact) {
  return [care(life, person, 'phone', 'Phone Call', 'phone'), care(life, person, 'video', 'Video Call', 'camera')] as const;
}

const memories: Record<MemoryKind, string> = { meeting: 'First Meeting', date: 'First Date', commitment: 'Commitment', engagement: 'Engagement',
  marriage: 'Marriage', support: 'Meaningful Support', conflict: 'Conflict', promise: 'A Promise', boundary: 'Boundary Violation',
  reconciliation: 'Reconciliation', breakup: 'Relationship Ended', divorce: 'Divorce', separation: 'Separation', adoption: 'Adoption', birth: 'Birth', bereavement: 'Bereavement',
  experience: 'Shared Experience', achievement: 'Achievement' };

export function relationshipOverview(life: Life, person: Contact) {
  const romance = romanceFor(life, person.id);
  const state = relationshipState(life, person.id);
  const active = activeFor(life, person.id);
  if (!romance && !knownRelationship(life, person)) return null;
  const years = active ? life.year - romance!.started : undefined;
  const condition = person.alive && (active || knownRelationship(life, person)) ? relationshipCondition(life, person) : undefined;
  const agreement = active ? agreementLabels[agreementFor(life, person.id)] : undefined;
  const summary = [socialRole(life, person), person.alive ? en.age(person.age) : 'Deceased',
    active ? `${years} ${years === 1 ? 'year' : 'years'} together` : undefined,
    condition, person.alive && !togetherInPerson(life, person) ? 'Long-distance' : undefined].filter(Boolean).join(' · ');
  const concerns = visibleConcerns(life, person.id).map((entry) => ({ label: concernLabels[entry.kind],
    value: `${entry.state === 'repairing' ? 'Working on it' : 'Open'} · Since ${entry.year}` }));
  if (state?.promise && state.promise.status !== 'kept') concerns.push({ label: state.promise.kind === 'time' ? 'Promise to make time' : 'Promise to offer support',
    value: state.promise.status === 'pending' ? `Due by ${state.promise.due}` : 'Broken' });
  if ((state?.apartUntil ?? 0) > life.year) concerns.push({ label: 'Taking time apart', value: `Until ${state!.apartUntil}` });
  const milestones = Object.values(state?.milestones ?? {}).sort((a, b) => a.year - b.year)
    .map((entry) => ({ label: memories[entry.kind], value: String(entry.year) }));
  const goal = npcProfile(life, person).datingGoal;
  return { summary, years, condition, agreement, concerns, milestones, goal: goal && datingGoals[goal].label };
}

export function relationshipCareControls(life: Life, person: Contact): Control[] {
  const age = Math.min(life.character.age, person.age);
  if (!person.alive || age < 6 || communicationEnded(life, person.id)) return [];
  const known = knownRelationship(life, person);
  const repair = age >= 13 && visibleConcerns(life, person.id).length > 0 && (known || friendshipLabel(life, person) === 'Former Friend');
  if (age < 18 || !known) return [
    ...(!togetherInPerson(life, person) ? [care(life, person, 'phone', 'Call', 'phone'), care(life, person, 'video', 'Video Call', 'camera'),
      care(life, person, 'message', 'Send a Message', 'loveLetter')] : []),
    ...(repair ? [care(life, person, 'discuss', 'Discuss Concerns', 'thoughts'), care(life, person, 'reconcile', 'Try to Reconcile', 'thanks')] : []),
  ];
  const active = activeFor(life, person.id);
  const early = earlyConnection(life, person.id) || (casualConnection(life, person.id) && !active);
  const hasConcern = visibleConcerns(life, person.id).length > 0;
  const rows: Control[] = [];
  const add = (action: RelationshipCareAction['action'], label: string, icon: Emoji, detail?: string) => {
    rows.push(care(life, person, action, label, icon, detail));
  };
  if (!active) add('phone', 'Call', 'phone', 'Make time for a phone call.');
  else if (!togetherInPerson(life, person)) {
    const [phone, video] = conversationOptions(life, person);
    rows.push({ ...phone, label: 'Have a Conversation', icon: 'talk', detail: 'Catch up from a distance.',
      issue: phone.issue && video.issue, dialog: 'conversation' });
  }
  add('message', 'Send a Message', 'loveLetter', 'Check in from wherever you are.');
  if (early) {
    add('conversation', 'Have a Conversation', 'talk', 'Get to know each other in person.');
    add('interests', 'Discuss Shared Interests', 'art', 'Talk about the things you both enjoy.');
  } else if (!active) {
    add('video', 'Video Call', 'camera', 'Talk face-to-face from a distance.');
    add('support', 'Check In and Offer Support', 'support', 'Show up for a friend who needs you.');
  }
  const sameCountry = countryOf(person.city) === countryOf(life.character.city);
  if (sameCountry && person.city !== life.character.city) add('visit', 'Plan a Visit', 'train', `Visit ${person.city} this year · ${money(visitFee(life, person))}`);
  if (early) {
    add('end-contact', 'End Communication', 'exit', 'Close the connection and keep your shared history.');
    return rows;
  }
  if (active && sameCountry) add('relocation', 'Discuss Relocation', 'location', 'Talk about living in the same city.');
  if (hasConcern) {
    add('discuss', 'Discuss Concerns', 'thoughts', 'Hear how they feel about the most urgent issue.');
    add('promise-time', 'Promise to Make Time', 'calendar');
    add('promise-support', 'Promise to Offer Support', 'support');
    add('space', 'Take Time Apart', 'walk');
    add('reconcile', 'Try to Reconcile', 'thanks');
    if (active) add('counseling', 'Relationship Counseling', 'medical', money(counselingFee));
  }
  return rows;
}

export function relationshipCareMenu(life: Life, person: Contact) {
  const rows = relationshipCareControls(life, person);
  if (!togetherInPerson(life, person)) return { remote: rows, local: [] };
  const local = rows.filter(({ action }) => action.type === 'relationship-care' &&
    (action.action === 'visit' ? !canMeetRecreationally(life, person) :
      !['phone', 'message', 'video', 'relocation'].includes(action.action)));
  return { remote: [], local };
}

export const datingApps: Record<DatingAppSource, { label: string; icon: Emoji }> = {
  app: { label: 'Dating App', icon: 'datingPhone' },
  lgbtq: { label: 'LGBTQ+ Dating', icon: 'pride' },
};

function searchDetail(life: Life, source: DatingSource | 'hookup', detail: string) {
  return `${detail} · ${Math.max(0, annualLoveSearches - loveSearchCount(life, source))} left this year`;
}

function datingAppControls(life: Life) {
  return (['app', 'lgbtq'] as const).map((source) => {
    const { label, icon } = datingApps[source];
    return love(life, { type: 'dating-match', source }, label, icon, searchDetail(life, source, 'Search by age and net worth'));
  });
}

export function datingControls(life: Life) {
  return [
    love(life, { type: 'dating-match', source: 'date' }, 'Find a Date', 'health', searchDetail(life, 'date', 'Meet someone at a singles event')),
    ...datingAppControls(life),
  ];
}

export function hookupControl(life: Life) {
  return intimacy(life, { type: 'intimacy', encounter: 'hookup' }, 'Hook Up', 'blackHeart', searchDetail(life, 'hookup', 'Find a one-night match'));
}

export function firstDateControls(life: Life, person: Contact) {
  return (Object.keys(firstDateVenues) as FirstDateVenue[]).map((venue) => {
    const { label, icon } = firstDateVenues[venue];
    const price = firstDatePrice(life, person, venue);
    const place = firstDateLocation(person.city, venue);
    return love(life, { type: 'romance', person: person.id, action: 'ask', venue }, label, icon,
      [place?.name, price ? money(price) : 'Free'].filter(Boolean).join(' · '));
  });
}

const romanceIcons = { date: 'rose', dinner: 'restaurant', movie: 'cinema', support: 'support', future: 'talk', apologize: 'thanks' } as const;
const parentingIcons = { care: 'bottle', read: 'library', school: 'study', hobby: 'art', lesson: 'classroom', support: 'support', future: 'talk' } as const;

export function relationshipDialog(life: Life, person: Contact, kind: RelationshipDialogKind, round = 0) {
  if (kind === 'first-date') return { title: 'Choose a Date Venue', options: firstDateControls(life, person) };
  if (kind === 'conversation') return { title: 'Have a Conversation', options: conversationOptions(life, person) };
  if (kind === 'commitment') return {
    title: 'Discuss Commitment',
    options: [
      care(life, person, 'exclusive', 'Become Exclusive', 'rose', 'Agree to date only each other.'),
      care(life, person, 'non-exclusive', 'Keep Things Open', 'talk', 'Agree to remain non-exclusive.'),
    ],
  };
  if (kind === 'movie') return { title: dateActivities.movie.label, options: cinemaRotation(life, round, person.id)
    .map(({ id, title, year, showing }) => love(life, { type: 'romance', person: person.id, action: 'movie', film: id }, title, 'cinema',
      `${year} · ${showing} · ${money(partnerDatePrice(life, person, 'movie', undefined, id))} for two`)) };
  return { title: dateActivities[kind].label, options: dateTiers.map((tier) =>
    love(life, { type: 'romance', person: person.id, action: kind, tier }, partnerDateOptions[kind][tier].label, romanceIcons[kind],
      [kind === 'dinner' ? venueFor(person.city, 'restaurant').name : undefined, money(partnerDatePrice(life, person, kind, tier))].filter(Boolean).join(' · '))) };
}

export function relationshipControls(life: Life, person: Contact) {
  const { id } = person;
  if (life.social.parents[id]?.includes('self')) return (person.alive ? (Object.keys(parenting) as (keyof typeof parenting)[]) : [])
    .filter((action) => !parentingAgeIssue(person, action)).map((action) =>
    family(life, { type: 'parent-child', person: id, action }, parenting[action].label, parentingIcons[action],
      parenting[action].cost ? money(parenting[action].cost) : undefined));

  const romance = romanceFor(life, id);
  const status = romance?.status;
  if (isActiveRomance(romance)) {
    const privateEvening = isIntimacyContact(life, person) ?
      [intimacy(life, { type: 'intimacy', encounter: 'make-love', person: id }, 'Make Love', 'loveLetter', 'Invite them to spend a private evening together.')] : [];
    const dates = (Object.keys(romanceIcons) as (keyof typeof romanceIcons)[])
      .filter((action) => action !== 'apologize' || visibleConcerns(life, id).length > 0).map((action) => {
      const request = { type: 'romance', person: id, action } as const;
      const item = love(life, request, dateActivities[action].label, romanceIcons[action]);
      return isPaidRomanticActivity(action) ? { ...item, issue: loveIssue(life, request, false), dialog: action } : item;
    });
    const rows = [...privateEvening, ...dates];
    if (status === 'married' && life.social.household?.familyPlan?.answer === 'ready') {
      rows.push(family(life, { type: 'plan-child', person: id, method: 'family' }, 'Try for a Child', 'baby'));
    }
    if (status === 'dating' || status === 'committed') {
      const exclusiveIssue = careIssue(life, person, 'exclusive');
      const openIssue = careIssue(life, person, 'non-exclusive');
      const agreement = agreementLabels[agreementFor(life, id)];
      rows.push({
        label: 'Discuss Commitment',
        icon: 'loveLetter',
        detail: `Current agreement: ${agreement}`,
        issue: exclusiveIssue && openIssue,
        action: { type: 'relationship-care', person: id, action: exclusiveIssue ? 'non-exclusive' : 'exclusive' },
        dialog: 'commitment',
      });
      rows.push(love(life, { type: 'romance', person: id, action: 'propose' }, 'Propose Marriage', 'ring'));
    }
    if (status === 'engaged') for (const plan of Object.keys(weddingPlans) as (keyof typeof weddingPlans)[]) {
      rows.push(love(life, { type: 'wedding', person: id, plan }, weddingPlans[plan].label, 'ring', money(weddingCost(life, plan))));
    }
    rows.push(love(life, { type: 'romance', person: id, action: status === 'married' ? 'divorce' : 'breakup' },
      status === 'married' ? 'Divorce' : 'Break Up', 'brokenHeart',
      status === 'married' ? 'Settle joint savings and arrange care for dependent children.' : undefined));
    return rows;
  }
  return [];
}

export function contactRomanceControls(life: Life, person: Contact): Control[] {
  const { id } = person;
  if (activeFor(life, id) || communicationEnded(life, id) || life.character.age < 18 || person.age < 18 || isFamily(life, id) || !person.alive ||
    !(person.role === 'Acquaintance' || ('friend' in person && person.friend))) return [];
  return [
    intimacy(life, { type: 'intimacy', encounter: 'contact-hookup', person: id }, 'Hook Up', 'blackHeart', 'Invite them to spend a casual evening together.'),
    { ...love(life, { type: 'romance', person: id, action: 'ask' }, 'Ask on a Date', 'rose', 'Choose a venue for a first date.'), dialog: 'first-date' },
    love(life, { type: 'romance', person: id, action: 'flirt' }, 'Flirt', 'loveLetter', 'See if they return your interest.'),
  ];
}
