import { worldForCity } from './internationalWorld.ts';
import { recordNotice } from './eventNotices.ts';
import { countryOf, residenceLocation } from '../data/geography.ts';
import { relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { datingIntent } from './dating.ts';
import { playerGender } from './identity.ts';
import { outstandingLiving } from './finance.ts';
import { friendshipExperience, friendshipStage } from './friendships.ts';
import { sharedHobbies } from './hobbies.ts';
import { employerById } from '../data/employers.ts';
import { skills } from '../data/skills.ts';
import { clamp } from './journal.ts';
import { activeNpcCustody, caregiverAvailable, childPlacement, knownNpcCustody, legalCaregivers } from './legalStatus.ts';
import { familyRelation } from './kinship.ts';
import { activePrison } from './prisonState.ts';
import { hasMetPlayer } from './introductions.ts';
import { ensureNpc, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { activeClubMembership, enrollmentCity, findContact, isCurrentClassContact, schoolClubMemberIds } from './school.ts';
import { isCurrentCoworker, isWorkContact } from './workplace.ts';
import { activeRomanceStatuses } from './socialTypes.ts';
import { availability } from './socialContext.ts';
import type { Romance } from './socialTypes.ts';
import { careActions, episodeLimit, milestoneKinds } from './relationshipTypes.ts';
import type { Agreement, BreachKind, Concern, EpisodeKind, MemoryKind, RelationshipCareAction, RelationshipState } from './relationshipTypes.ts';
import type { City, Contact, Life } from './types.ts';

export const concernLabels: Record<Concern, string> = { neglect: 'Too little time together', money: 'Financial pressure', workload: 'Work-life imbalance',
  jealousy: 'Uncertainty about other partners', promise: 'A broken promise', goals: 'Different plans for the future', distance: 'Living in different cities',
  parenting: 'Parenting disagreements', argument: 'A hurtful disagreement', boundary: 'A broken relationship agreement' };
export const agreementLabels: Record<Agreement, string> = {
  legacy: 'Expectations not recorded', casual: 'Casual dating', exclusive: 'Exclusive', 'non-exclusive': 'Mutually non-exclusive',
};
export const agreementPhrase = (agreement: 'exclusive' | 'non-exclusive') =>
  agreement === 'exclusive' ? 'an exclusive relationship' : 'a non-exclusive relationship';
export const relationshipState = (life: Life, id: string) => life.social.relationships[id];
export const activeFor = (life: Life, id: string) => life.social.romances.some((entry) => entry.person === id &&
  activeRomanceStatuses.some((status) => entry.status === status));
export const agreementFor = (life: Life, id: string): Agreement => relationshipState(life, id)?.agreement ?? 'legacy';
const earlyStatus = (status: Romance['status']) => status === 'getting-to-know' || status === 'interest';
export const earlyConnection = (life: Life, id: string) => life.social.romances.some((entry) => entry.person === id && earlyStatus(entry.status));
export const sharesChildWith = (life: Life, id: string) =>
  Object.values(life.social.parents).some((parents) => parents.includes('self') && parents.includes(id)) ||
  !!life.social.pregnancies?.some(({ mother, father }) => (mother === 'self' && father === id) || (father === 'self' && mother === id));
export const communicationEnded = (life: Life, id: string) => !sharesChildWith(life, id) &&
  (life.social.profiles[id]?.casualContact === 'closed' ||
    life.social.romances.some((entry) => entry.person === id && entry.status === 'contact-ended'));
export const casualConnection = (life: Life, id: string) => life.social.profiles[id]?.casualContact === 'connected';
export const knownRelationship = (life: Life, person: Contact) => hasMetPlayer(life, person.id) && !communicationEnded(life, person.id) &&
  (isFamily(life, person.id) || activeFor(life, person.id) || earlyConnection(life, person.id) || casualConnection(life, person.id) ||
    sharesChildWith(life, person.id) || ('friend' in person && person.friend && friendshipStage(life, person) !== 'former'));

export function stateFor(life: Life, id: string): RelationshipState {
  return life.social.relationships[id] ??= { agreement: 'legacy', conflicts: [], memories: [], milestones: {} };
}

export function relationshipEpisode(life: Life, id: string, kind: EpisodeKind, impact: number, text?: string, occurrence?: string) {
  const state = stateFor(life, id);
  const reference = occurrence ?? `episode-${1 + (state.episodeArchive?.[kind]?.count ?? 0) +
    (state.episodes?.filter((episode) => episode.kind === kind).length ?? 0)}`;
  const episodeId = `${id}:${life.year}:${kind}:${reference}`;
  if (state.episodes?.some((episode) => episode.id === episodeId)) return;
  const episodes = [...(state.episodes ?? []), { id: episodeId, kind, year: life.year, impact, reference,
    ...(text ? { text: text.slice(0, 360) } : {}) }];
  if (episodes.length > episodeLimit) {
    const support = episodes.findIndex((episode) => episode.kind === 'support');
    const old = episodes.splice(support >= 0 ? support : 0, 1)[0]!;
    const archived = state.episodeArchive?.[old.kind];
    state.episodeArchive = { ...state.episodeArchive, [old.kind]: { count: (archived?.count ?? 0) + 1,
      first: Math.min(archived?.first ?? old.year, old.year), last: Math.max(archived?.last ?? old.year, old.year) } };
  }
  state.episodes = episodes;
}

export function relationshipMemory(life: Life, id: string, kind: MemoryKind, impact: number, significant = false,
  context: Pick<RelationshipState['memories'][number], 'text' | 'activity' | 'source' | 'witness'> = {}) {
  const state = stateFor(life, id);
  const memory = { kind, year: life.year, significance: significant ? 'major' as const : 'meaningful' as const, impact,
    id: `${id}:${life.year}:${kind}`, ...context, ...(context.text ? { text: context.text.slice(0, 360) } : {}) };
  const match = state.memories.find((entry) => entry.kind === kind && entry.year === life.year);
  if (!match || (!match.text && context.text)) {
    const candidates = [...state.memories.filter((entry) => entry !== match), memory];
    const major = candidates.filter(({ significance }) => significance === 'major');
    const ordinary = candidates.filter(({ significance }) => significance !== 'major');
    state.memories = [...major.slice(-12), ...ordinary.slice(-8)].sort((a, b) => a.year - b.year);
  }
  const milestone = milestoneKinds.find((entry) => entry === kind);
  if (milestone && (!state.milestones[milestone] || (state.milestones[milestone]?.year === life.year && !state.milestones[milestone]?.text && context.text))) {
    state.milestones[milestone] = memory;
  }
  if (significant && (kind === 'birth' || kind === 'adoption' || kind === 'bereavement' || kind === 'support' && impact >= 10)) {
    relationshipEpisode(life, id, kind, impact, context.text, kind === 'support' ? undefined : 'annual');
  }
}

export function setAgreement(life: Life, id: string, agreement: Agreement) {
  stateFor(life, id).agreement = agreement;
}

export function noteAgreementTalk(life: Life, id: string) {
  stateFor(life, id).lastAgreementTalk = life.year;
}

export function relationshipEnded(life: Life, id: string, reason: NonNullable<RelationshipState['endedBecause']>) {
  const state = stateFor(life, id);
  state.endedBecause = reason;
  delete state.apartUntil;
  delete state.move;
  delete state.visit;
  delete state.promise;
  relationshipMemory(life, id, 'breakup', -12, true);
}

export function restartRelationship(life: Life, id: string) {
  const state = stateFor(life, id);
  if (state.endedBecause) {
    delete state.endedBecause;
    state.conflicts = state.conflicts.map((conflict) => ({ ...conflict, state: 'resolved' }));
  }
  state.agreement = 'casual';
  state.lastMeaningful = life.year;
}

export function visibleConcerns(life: Life, person: string) {
  return (relationshipState(life, person)?.conflicts ?? [])
    .filter((entry) => entry.state !== 'resolved' && (!entry.breach || entry.breach.discovered))
    .sort((a, b) => b.severity - a.severity);
}

export function openConcern(life: Life, id: string, kind: Concern, severity: number) {
  const state = stateFor(life, id);
  const active = state.conflicts.find((entry) => entry.kind === kind && entry.state !== 'resolved');
  if (active) {
    if (active.updated < life.year || severity > active.severity) active.severity = clamp(Math.max(active.severity, severity));
    active.peak = Math.max(active.peak, active.severity);
    active.updated = life.year;
    return active;
  }
  // Each category keeps its latest episode. Meaningful earlier events remain in the journal.
  state.conflicts = state.conflicts.filter((entry) => entry.kind !== kind);
  const conflict = { id: `concern:${id}:${kind}:${life.year}`, participants: ['self', id] as ['self', string],
    kind, severity, peak: severity, year: life.year, updated: life.year, state: 'open' as const };
  state.conflicts.push(conflict);
  relationshipMemory(life, id, 'conflict', -severity, severity >= 55);
  return state.conflicts.at(-1)!;
}

export function boundaryEvidence(life: Life, participants: readonly string[], kind: BreachKind) {
  for (const romance of life.social.romances) {
    const id = romance.person;
    if (!activeFor(life, id) || agreementFor(life, id) !== 'exclusive') continue;
    const [who, ...others] = [...new Set(participants)].filter((participant) => participant !== id && findContact(life, participant)?.alive).sort();
    if (!who) continue;
    if (relationshipState(life, id)?.conflicts.some((entry) => entry.kind === 'boundary' &&
      entry.breach?.evidence.some((evidence) => evidence.who === who && evidence.kind === kind && evidence.year === life.year &&
        (evidence.others ?? []).join('|') === others.join('|')))) continue;
    const earlier = relationshipState(life, id)?.conflicts.find((entry) => entry.kind === 'boundary')?.breach?.count ?? 0;
    const conflict = openConcern(life, id, 'boundary', kind === 'intimacy' ? 72 : kind === 'commitment' ? 66 : 52);
    const previous = conflict.breach;
    conflict.breach = { count: earlier + 1, discovered: previous?.discovered ?? false, unseen: true,
      evidence: [...(previous?.evidence.slice(-3) ?? []), { who, ...(others.length ? { others } : {}), kind, year: life.year }] };
    conflict.severity = clamp(conflict.severity + (previous ? 8 : 0));
    conflict.peak = Math.max(conflict.peak, conflict.severity);
    relationshipMemory(life, id, 'boundary', -conflict.severity, true);
  }
}

export function attraction(life: Life, person: Contact) {
  const profile = npcProfile(life, person);
  if (!profile.preferences.includes(playerGender(life.character)) || profile.localPartner || !person.alive || person.age < 18) return 0;
  const interests = person.bond.compatibility * .21 + Math.min(15, profile.interests.filter((item) => (life.skills.hobbies as readonly string[]).includes(item)).length * 6);
  const values = 12 - Math.abs(profile.traits.ambition - life.character.attributes.discipline) * .12;
  const recency = Math.min(14, Math.max(0, life.year - profile.lastInteraction - 1) * 4);
  return clamp(Math.round(12 + interests + values + person.bond.familiarity * .17 + person.bond.trust * .24 +
    person.bond.affection * .16 + profile.traits.empathy * .08 - person.bond.resentment * .38 - recency));
}

export function relationshipGrace(life: Life, person: Contact) {
  const romance = life.social.romances.find(({ person: id, ended }) => id === person.id && ended === null);
  const profile = npcProfile(life, person);
  const years = life.year - (romance?.started ?? profile.friendsSince ?? profile.met);
  if (visibleConcerns(life, person.id).length || person.bond.trust < 50 || person.bond.resentment >= 34) return 1;
  if (years >= 4 && person.bond.trust >= 65) return 4;
  return isFamily(life, person.id) ? 3 : 2;
}

export function sharesRelationshipHome(life: Life, person: Contact) {
  if (!person.alive || person.city !== life.character.city || activePrison(life) || activeNpcCustody(life, person.id)) return false;
  const house = life.social.household;
  if (house?.spouse === person.id && house.living === 'together' && activeFor(life, person.id)) return true;
  const child = life.social.children[person.id];
  if (child) return person.age < 18 ? !childPlacement(life, person.id) && life.social.custody?.[person.id]?.residence !== 'other' : child.atHome === true;
  if (life.property.residence !== 'family') return false;
  const caregivers = legalCaregivers(life).filter((id) => {
    const carer = findContact(life, id);
    return caregiverAvailable(life, carer) && carer.city === life.character.city;
  });
  if (caregivers.includes(person.id)) return true;
  const relation = familyRelation(life, person.id);
  if (relation === 'step-parent') return !!life.social.unions?.some(({ people, married, ended }) => married !== undefined && !ended &&
    people.includes(person.id) && people.some((id) => caregivers.includes(id)));
  return person.age < 18 && ['sibling', 'half-sibling', 'step-sibling'].some((kind) => kind === relation) &&
    legalCaregivers(life, person.id).some((id) => caregivers.includes(id));
}

function householdMaintenance(life: Life, person: Contact) {
  return person.bond.trust >= 45 && person.bond.resentment < 34 && !communicationEnded(life, person.id) && !takingSpace(life, person.id) &&
    !visibleConcerns(life, person.id).some(({ severity, kind }) => severity >= 45 && kind !== 'neglect' && kind !== 'distance') &&
    sharesRelationshipHome(life, person);
}

export function relationshipIdleYears(life: Life, person: Contact) {
  if (householdMaintenance(life, person)) return 0;
  const state = relationshipState(life, person.id);
  return Math.max(0, life.year - Math.max(lastSuccessfulContact(life, person), state?.lastMeaningful ?? 0));
}

const relationshipWeights = {
  family: [.32, .29, .16, .19, .04], romance: [.28, .27, .12, .10, .23], friendship: [.24, .32, .17, .20, .07],
  coworker: [.08, .25, .35, .23, .09], acquaintance: [.08, .24, .22, .39, .07],
} as const;

export function relationshipSatisfaction(life: Life, person: Contact) {
  const { affection, trust, respect, compatibility, resentment, familiarity } = person.bond;
  const state = relationshipState(life, person.id);
  const [primary, secondary] = visibleConcerns(life, person.id);
  const romance = life.social.romances.find(({ person: id, status }) => id === person.id && activeRomanceStatuses.some((active) => active === status));
  const kind = romance ? 'romance' : isFamily(life, person.id) ? 'family' :
    'friend' in person && person.friend && friendshipStage(life, person) !== 'former' ? 'friendship' :
    isWorkContact(person) && isCurrentCoworker(life, person) ? 'coworker' : 'acquaintance';
  const [a, t, r, f, c] = relationshipWeights[kind];
  const affinity = affection * a + trust * t + respect * r + familiarity * f + compatibility * c;
  const recency = relationshipIdleYears(life, person);
  const sharedHistory = Math.min(6, (state?.memories.filter(({ impact, source }) => impact > 0 && source !== 'reported').length ?? 0));
  const commitment = romance && romance.status !== 'dating' ? Math.min(4, 1 + life.year - romance.started) : 0;
  const conduct = kind === 'coworker' ? Math.max(0, ...(life.career.workplaceIssues ?? []).filter((issue) => issue.person === person.id &&
    issue.employerId === life.career.current?.employerId && issue.resolvedYear === undefined && life.year - issue.year <= 3)
    .map(({ severity }) => severity * .14)) : 0;
  const perspective = state?.perspective;
  const attachment = perspective ? (perspective.npc - 50) * .09 : 0;
  const imbalance = perspective?.player === undefined ? 0 : Math.abs(perspective.player - perspective.npc) * .07;
  return clamp(Math.round(affinity - resentment * .28 - (primary?.severity ?? 0) * .25 - (secondary?.severity ?? 0) * .08 +
    sharedHistory + commitment + attachment - imbalance - conduct -
    Math.min(12, Math.max(0, recency - relationshipGrace(life, person)) * 2)));
}

export function recordConnectionPerspective(life: Life, person: Contact, impact: number, playerInitiated = false) {
  const state = stateFor(life, person.id);
  const { traits } = npcProfile(life, person);
  const { affection, trust, resentment } = person.bond;
  const view = state.perspective ?? { npc: Math.round(affection * .48 + trust * .32 + traits.loyalty * .20), willingness: trust, updated: life.year };
  const npcChange = Math.round(impact * (impact > 0 ? (.55 + traits.empathy / 180) : (1.4 - traits.temperament / 160)));
  state.perspective = { ...view, npc: clamp(view.npc + npcChange), updated: life.year,
    willingness: clamp(Math.round(view.willingness * .72 + trust * .21 + traits.loyalty * .07 - resentment * .08 + npcChange)),
    ...(playerInitiated ? { player: clamp((view.player ?? 45) + Math.max(1, Math.round(Math.max(0, impact) / 2))) } : {}) };
}

export function relationshipCondition(life: Life, person: Contact) {
  const state = relationshipState(life, person.id);
  const visible = visibleConcerns(life, person.id);
  const severity = visible[0]?.severity ?? 0;
  const score = relationshipSatisfaction(life, person);
  if (communicationEnded(life, person.id) || friendshipStage(life, person) === 'former' ||
    (isFamily(life, person.id) && person.bond.resentment >= 75 && person.bond.trust < 22)) return 'Estranged';
  if ((visible.some((entry) => entry.breach && entry.severity >= 45) && person.bond.trust < 62) ||
    (person.bond.resentment >= 52 && person.bond.trust < 25)) return 'Broken Trust';
  if (score < 36 && (knownRelationship(life, person) || person.bond.resentment >= 25 || severity >= 25) ||
      (state?.apartUntil ?? 0) > life.year) return 'Unstable';
  if (severity >= 35 || person.bond.resentment >= 34) return 'Strained';
  const perspective = state?.perspective;
  if ((perspective?.player !== undefined && Math.abs(perspective.player - perspective.npc) >= 32) ||
    ((activeFor(life, person.id) || earlyConnection(life, person.id)) && attraction(life, person) < 30)) return 'One-Sided';
  if (relationshipIdleYears(life, person) > relationshipGrace(life, person)) return 'Distant';
  if (score >= 82 && person.bond.trust >= 78 && person.bond.familiarity >= 70) return 'Deeply Connected';
  return score >= 66 ? 'Healthy' : 'Stable';
}

export function relationshipStatus(life: Life, person: Contact) {
  const condition = relationshipCondition(life, person);
  if (condition === 'Deeply Connected' || condition === 'Healthy') return 'Healthy';
  if (condition === 'Distant' || condition === 'Estranged') return 'Distant';
  return condition === 'Stable' ? 'Stable' : 'Strained';
}

export function sharedMeetingPlace(life: Life, person: Contact): { kind: 'Campus' | 'Workplace'; city: City } | undefined {
  if (activeNpcCustody(life, person.id)) return;
  if (!person.alive || life.travel?.active || countryOf(person.city) !== countryOf(life.character.city)) return;
  if (isWorkContact(person) && isCurrentCoworker(life, person)) {
    const employer = employerById.get(life.career.current!.employerId);
    if (employer) return { kind: 'Workplace', city: employer.city };
  }
  const enrollment = life.academic.enrollment;
  if (!enrollment) return;
  const classmate = 'stage' in person && isCurrentClassContact(life, person);
  const membership = activeClubMembership(life, enrollment);
  const clubMember = membership ? membership.members.includes(person.id) || membership.adviser === person.id :
    enrollment.extracurricular && schoolClubMemberIds(enrollment, enrollment.extracurricular).includes(person.id);
  const city = enrollmentCity(life, enrollment);
  if (classmate || (clubMember && person.city === city)) return { kind: 'Campus', city };
}

export function canMeetRecreationally(life: Life, person: Contact) {
  if (activeNpcCustody(life, person.id)) return false;
  const trip = life.travel?.active;
  if (trip) return person.city === trip.destination.city || trip.companions.some(({ id }) => id === person.id);
  if (person.city === life.character.city) return true;
  if (countryOf(person.city) !== countryOf(life.character.city)) return false;
  const visit = relationshipState(life, person.id)?.visit;
  return visit?.year === life.year && visit.city === person.city;
}

export function togetherInPerson(life: Life, person: Contact) {
  return canMeetRecreationally(life, person) || !!sharedMeetingPlace(life, person);
}

export function inPersonIssue(life: Life, person: Contact, location: 'shared' | 'local' = 'shared') {
  if (activeNpcCustody(life, person.id)) return knownNpcCustody(life, person.id) ?
    'They are in custody. Use the facility contact options.' : 'They are unavailable for in-person activities.';
  if (takingSpace(life, person.id)) return 'They’ve asked for time apart.';
  if (location === 'local' ? canMeetRecreationally(life, person) : togetherInPerson(life, person)) return null;
  if (countryOf(person.city) !== countryOf(life.character.city)) return 'Plan an international vacation to see them in person.';
  return 'You live in different cities. Arrange a visit first.';
}

export const takingSpace = (life: Life, id: string) => (relationshipState(life, id)?.apartUntil ?? 0) > life.year;

export function meaningfulTime(life: Life, person: Contact, act: 'time' | 'support', repair = 0, activity: string = act) {
  const state = stateFor(life, person.id);
  if (state.contact?.success !== life.year) successfulContact(life, person);
  state.lastMeaningful = life.year;
  if (!knownRelationship(life, person) && !(activity === 'discuss' && friendshipStage(life, person) === 'former')) return;
  // Persistence records choices and observed reactions without rewriting the six established bond values.
  if (repair > 0 && state.perspective?.updated !== life.year) recordConnectionPerspective(life, person, Math.min(7, repair), true);
  if (act === 'support') relationshipMemory(life, person.id, 'support', 4, false, { activity, source: 'experienced' });
  if (state.promise?.status === 'pending' && state.promise.kind === act) {
    state.promise.status = 'kept';
    relationshipMemory(life, person.id, 'promise', 6);
  }
  repairRelationship(life, person, repair, activity);
}

export function repairRelationship(life: Life, person: Contact, repair: number, activity: string) {
  const conflict = visibleConcerns(life, person.id)[0];
  if (!conflict || repair <= 0) return;
  const state = stateFor(life, person.id);
  const serious = conflict.breach || conflict.peak >= 48;
  const efforts = state.repair?.year === life.year ? state.repair : { year: life.year, attempts: 0, activities: [] };
  if (efforts.attempts >= 4 || efforts.activities.includes(activity) && serious) return;
  state.repair = { ...efforts, attempts: efforts.attempts + 1, activities: [...new Set([...efforts.activities, activity])] };
  const threshold = serious && (conflict.repairYear === undefined || conflict.repairYear === life.year) ? 24 : 0;
  conflict.repairYear ??= life.year;
  conflict.severity = Math.min(conflict.severity, Math.max(threshold, conflict.severity - repair));
  conflict.state = conflict.severity === 0 ? 'resolved' : 'repairing';
  if (conflict.state === 'resolved' && serious) {
    relationshipMemory(life, person.id, 'reconciliation', 5, true);
    relationshipEpisode(life, person.id, 'reconciliation', 5, `We resolved our disagreement about ${concernLabels[conflict.kind].toLowerCase()}.`, conflict.id);
  }
  conflict.updated = life.year;
}

export function recentConnections(life: Life, id: string) {
  const contact = relationshipState(life, id)?.contact;
  return contact?.year === life.year ? contact.count : Math.min(8, life.usedActions.filter((key) => key === `connection:${id}`).length);
}

export function trackConnection(life: Life, id: string, activity = 'contact') {
  const state = stateFor(life, id);
  const previous = state.contact;
  const count = recentConnections(life, id);
  const activities = previous?.year === life.year ? previous.activities : {};
  const keepActivity = Object.hasOwn(activities, activity) || Object.keys(activities).length < 24;
  state.contact = { ...previous, attempt: life.year, year: life.year, count: Math.min(64, count + 1),
    activities: keepActivity ? { ...activities, [activity]: Math.min(64, (activities[activity] ?? 0) + 1) } : activities };
}

export function successfulContact(life: Life, person: Contact) {
  const state = stateFor(life, person.id);
  state.contact = { ...(state.contact ?? { year: life.year, count: 0, activities: {} }), success: life.year };
  ensureNpc(life, person).lastInteraction = life.year;
}

export function lastSuccessfulContact(life: Life, person: Contact) {
  return relationshipState(life, person.id)?.contact?.success ?? npcProfile(life, person).lastInteraction;
}

export function socialReturn(life: Life, id: string, activity: string) {
  const contact = relationshipState(life, id)?.contact;
  const sharedTime = ['family-time', 'connection:family-time', 'connection:play', 'connection:child-play', 'parenting:read',
    'hang-out', 'spend-time-all', 'shared-recreation', 'connection:visit', 'connection:invite', 'connection:gather', 'connection:birthday',
    'connection:grandchildren', 'visit', 'work:time', 'shared-hobby', 'movie', 'date', 'dinner', 'social-time', 'social-dinner', 'workplace-outing'];
  const conversation = ['phone', 'video', 'message', 'conversation', 'interests', 'work:conversation', 'connection:deep', 'connection:reminisce'];
  const equivalent = sharedTime.includes(activity) ? sharedTime : conversation.includes(activity) ? conversation : [activity];
  const repeated = contact?.year === life.year ? equivalent.reduce((count, key) => count + (contact.activities[key] ?? 0), 0) : 0;
  return Math.max(0, 1 - repeated * .20 - Math.max(0, recentConnections(life, id) - 3) * .13);
}

export function recordSocialExperience(life: Life, person: Contact, activity: string, weight: number, text: string,
  kind: 'time' | 'support' = 'time', repair = 4) {
  if (weight >= .6) meaningfulTime(life, person, kind, repair, activity);
  else if (weight >= 0) successfulContact(life, person);
  if (Math.abs(weight) >= .6) relationshipMemory(life, person.id, 'experience', Math.round(weight * 18), Math.abs(weight) >= .95,
    { text, activity, source: 'experienced' });
}

export function responseScale(life: Life, person: Contact, action: string) {
  const conflict = visibleConcerns(life, person.id)[0]?.severity ?? 0;
  const used = recentConnections(life, person.id);
  const contact = relationshipState(life, person.id)?.contact;
  const sameAction = contact?.year === life.year ? contact.activities[action] ?? 0 : 0;
  const returns = socialReturn(life, person.id, action);
  const demanding = ['visit', 'counseling', 'movie', 'dinner', 'vacation'].includes(action);
  const unavailable = availability(life, person, { key: action, location: action === 'conversation' || action === 'counseling' ? 'shared' : 'remote', demanding });
  trackConnection(life, person.id, action);
  if (unavailable) return { accepted: false, impact: 0, reason: unavailable.reason };
  const age = Math.min(life.character.age, person.age);
  const familiarChild = age < 13 && isFamily(life, person.id);
  const { trust, affection } = person.bond;
  const interest = npcProfile(life, person).traits.empathy;
  const chance = Math.min(96, 40 + trust * .29 + affection * .18 + interest * .15 + (familiarChild ? 14 : 0) -
    conflict * (familiarChild ? .13 : .27) - life.character.attributes.stress * (familiarChild ? .05 : .12));
  const occasion = Math.min(8, Math.max(0, used - sameAction));
  if (npcRandom(life, `bond:${person.id}:${action}:${occasion}`, life.year).next() * 100 > chance) return { accepted: false, impact: 0 };
  successfulContact(life, person);
  return { accepted: true, impact: Math.max(.35, 1 - conflict * .006) * returns };
}

export const counselingFee = 1750;
export const visitFee = (life: Life, person: Contact) => localExpense(worldForCity(life, person.city), person.city, 1700);
const earlyActions = ['phone', 'message', 'conversation', 'interests', 'visit', 'end-contact'] as const;
type EarlyAction = typeof earlyActions[number];
const isEarlyAction = (action: RelationshipCareAction['action']): action is EarlyAction => earlyActions.some((kind) => kind === action);

export function careIssue(life: Life, person: Contact, action: RelationshipCareAction['action']) {
  if (!careActions.includes(action) || life.character.causeOfDeath || !person.alive) return 'This relationship action is unavailable.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (communicationEnded(life, person.id)) return 'Communication with this person has ended.';
  if (!hasMetPlayer(life, person.id) || activeNpcCustody(life, person.id)) return 'This contact is unavailable.';
  const age = Math.min(life.character.age, person.age);
  const simpleRemote = action === 'phone' || action === 'message' || action === 'video';
  const repairing = action === 'discuss' || action === 'reconcile';
  const repairContact = repairing && friendshipStage(life, person) === 'former';
  if (simpleRemote ? age < 6 : repairing ? age < 13 : age < 18) return `Available from age ${simpleRemote ? 6 : repairing ? 13 : 18}.`;
  if (!simpleRemote && !knownRelationship(life, person) && !repairContact) return 'Available with existing relationships.';
  const early = earlyConnection(life, person.id) || (casualConnection(life, person.id) && !activeFor(life, person.id));
  if (early && !isEarlyAction(action) && !simpleRemote) return 'Available after you get to know each other better.';
  if (!early && (action === 'conversation' || action === 'interests' || action === 'end-contact')) return 'Available with an early romantic connection.';
  const state = relationshipState(life, person.id);
  const apart = (state?.apartUntil ?? 0) > life.year;
  const concern = visibleConcerns(life, person.id)[0];
  if (apart && action !== 'space' && action !== 'end-contact') return 'They’ve asked for time apart. Give them until next year.';
  if (early && action === 'conversation') return inPersonIssue(life, person);
  if ((action === 'phone' || action === 'video') && activeFor(life, person.id) && togetherInPerson(life, person)) {
    return 'Call a partner when you’re apart.';
  }
  if ((action === 'exclusive' || action === 'non-exclusive' || action === 'counseling' || action === 'relocation') && !activeFor(life, person.id)) {
    return 'Discuss this with a current partner.';
  }
  if (action === 'exclusive' || action === 'non-exclusive') {
    if (agreementFor(life, person.id) === action) return 'You already have this agreement.';
    if (action === 'exclusive' && life.social.romances.some((entry) => entry.person !== person.id && activeFor(life, entry.person))) {
      return 'Resolve your other active relationships before agreeing to exclusivity.';
    }
  }
  if ((action === 'discuss' || action === 'counseling' || action === 'reconcile' || action.startsWith('promise-')) && !concern) return 'No unresolved concern to address.';
  if (action.startsWith('promise-') && state?.promise?.status === 'pending') return 'You already made a promise about this relationship.';
  if (action === 'reconcile' && concern && (concern.repairYear === undefined || concern.severity > 50 ||
      (concern.breach || concern.peak >= 48) && concern.repairYear >= life.year)) {
    return 'Make progress on the concern before asking to reconcile.';
  }
  if (action === 'space' && apart) return 'You are already taking time apart.';
  if (action === 'visit' && countryOf(person.city) !== countryOf(life.character.city)) return 'Plan an international vacation to visit them.';
  if (action === 'relocation' && countryOf(person.city) !== countryOf(life.character.city)) return 'Moving countries is unavailable.';
  if (action === 'visit' && person.city === life.character.city) return 'You already live in the same city.';
  if (action === 'visit' && state?.visit?.year === life.year && state.visit.city === person.city) return 'A visit is already arranged this year.';
  if (action === 'visit' && life.character.bank < visitFee(life, person)) return 'Your balance does not cover the visit.';
  if (action === 'counseling' && (inPersonIssue(life, person) || life.character.bank < counselingFee)) {
    return inPersonIssue(life, person) ?? 'Your balance does not cover counseling.';
  }
  return null;
}

export function negotiateAgreement(life: Life, person: Contact, agreement: 'exclusive' | 'non-exclusive', initiated = false) {
  if (initiated && careIssue(life, person, agreement)) return false;
  const profile = npcProfile(life, person);
  const intent = datingIntent(life, person, 'commit');
  const preference = agreement === 'exclusive' ? profile.traits.loyalty * .26 : profile.traits.riskTolerance * .29 + profile.traits.empathy * .10;
  const chance = Math.min(94, 12 + attraction(life, person) * .30 + person.bond.trust * .27 + preference -
    person.bond.resentment * .35 + intent.adjustment);
  if (!activeFor(life, person.id) || !intent.allowed || !attraction(life, person) ||
    (!initiated && npcRandom(life, `agreement:${person.id}:${agreement}`, life.year).next() * 100 >= chance)) return false;
  const previous = agreementFor(life, person.id);
  setAgreement(life, person.id, agreement);
  const romance = life.social.romances.find((entry) => entry.person === person.id);
  if (romance?.status === 'dating') romance.status = 'committed';
  relationshipMemory(life, person.id, 'commitment', 10, true);
  meaningfulTime(life, person, 'time', 4);
  if (previous !== agreement) boundaryEvidence(life, [person.id], 'commitment');
  return true;
}

function rememberConnection(life: Life, person: Contact, story: string) {
  const romance = life.social.romances.find(({ person: id }) => id === person.id);
  if (romance && romance.ended === null) romance.history = [...romance.history.slice(-29), { year: life.year, text: story }];
  remember(life, person, story);
}

export function closeConnection(life: Life, person: Contact, story: string) {
  rememberConnection(life, person, story);
  const romance = life.social.romances.find(({ person: id, status }) => id === person.id && earlyStatus(status));
  if (romance) {
    romance.status = 'contact-ended';
    romance.ended = life.year;
  } else ensureNpc(life, person).casualContact = 'closed';
  const state = relationshipState(life, person.id);
  if (state) delete state.visit;
  recordNotice(life, 'community', 'Communication Ended', story);
}

function earlyCare(life: Life, person: Contact, action: EarlyAction) {
  if (action === 'end-contact') {
    closeConnection(life, person, `I told ${person.name} I didn’t want to keep talking romantically. I thanked them for the time we’d spent getting to know each other.`);
    return;
  }
  const { name } = person;
  const before = relationshipSnapshot(life, person);
  const profile = npcProfile(life, person);
  const shared = sharedHobbies(life, person).map((id) => skills[id].name);
  const opener = {
    phone: `I called ${name} to see how their week was going.`,
    message: `I sent ${name} a message about something that reminded me of our first conversation.`,
    conversation: `${name} and I stopped to talk about our plans for the weekend.`,
    interests: shared.length ? `I brought up our shared interest in ${shared.join(' and ')} with ${name}.` :
      `I asked ${name} what they enjoyed about ${profile.interests[0]} and told them about something I like doing.`,
    visit: `I asked ${name} if I could visit them in ${person.city} this year.`,
  }[action];
  const available = !earlyConnection(life, person.id) || (profile.datingGoal !== 'not-looking' && !profile.localPartner);
  if (!available) trackConnection(life, person.id, action);
  const { accepted, impact: strength, reason } = available ? responseScale(life, person, action) : { accepted: false, impact: 0, reason: undefined };
  if (accepted && action === 'visit') stateFor(life, person.id).visit = { year: life.year, city: person.city };
  if (accepted) {
    person.bond.familiarity = clamp(person.bond.familiarity + Math.round((action === 'interests' && shared.length ? 5 : 3) * strength));
    person.bond.trust = clamp(person.bond.trust + Math.round(2 * strength));
    if (strength >= .6 && action !== 'message') meaningfulTime(life, person, 'time', 0, action);
  }
  const story = `${opener} ${accepted ? action === 'visit' ? 'They confirmed a time for us to meet.' :
    strength > 0 ? 'They replied and we got to know each other a little better.' : 'They replied and we had a short chat.' :
    reason ?? 'They didn’t feel up to it, so I left it there.'}`;
  rememberConnection(life, person, story);
  recordNotice(life, 'community', accepted ? action === 'visit' ? 'A Visit' : 'Getting to Know Each Other' : 'Maybe Another Time', story,
    accepted && action === 'visit' ? { bank: -visitFee(life, person) } : undefined, 'relationships').relationships =
    [relationshipResult(life, person, before)];
}

export function advanceEarlyConnections(life: Life) {
  if (life.character.age < 18) return;
  for (const romance of life.social.romances) {
    const person = findContact(life, romance.person);
    if (!person?.alive) continue;
    const profile = npcProfile(life, person);
    const chance = npcRandom(life, `evolving-goal:${person.id}`, life.year).next();
    if (profile.datingGoal === 'not-looking' && romance.ended !== null && life.year - romance.ended >= 2 && chance < .28) {
      profile.datingGoal = 'undecided';
    } else if (profile.datingGoal === 'long-term' && romance.status === 'committed' && life.year - romance.started >= 3 &&
      relationshipSatisfaction(life, person) >= 78 && person.bond.trust >= 80 && !visibleConcerns(life, person.id).length &&
      chance < profile.traits.loyalty / 420) {
      profile.datingGoal = 'marriage';
      const story = `${person.name} said that building trust over the last few years had made them more open to marriage.`;
      rememberConnection(life, person, story);
      recordNotice(life, 'community', 'A Change of Heart', story);
    }
  }
  if (life.pending) return;
  for (const romance of life.social.romances) {
    if (!earlyStatus(romance.status)) continue;
    const person = findContact(life, romance.person);
    if (!person?.alive || takingSpace(life, person.id)) continue;
    const profile = npcProfile(life, person);
    const inactive = life.year - (relationshipState(life, person.id)?.lastMeaningful ?? romance.started);
    const roll = npcRandom(life, `early-connection:${person.id}`, life.year).next();
    if (profile.datingGoal === 'not-looking' || profile.localPartner || person.bond.resentment >= 65 ||
      (inactive >= 3 && roll < .18 + (100 - person.bond.familiarity) / 250)) {
      closeConnection(life, person, `${person.name} told me they didn’t want to stay in touch romantically. I respected their decision.`);
      return;
    }
    if (inactive <= 2 && roll < profile.traits.sociability / 340) {
      const story = `${person.name} messaged me first to catch up and ask how I was doing.`;
      person.bond.familiarity = clamp(person.bond.familiarity + 2);
      successfulContact(life, person);
      rememberConnection(life, person, story);
      recordNotice(life, 'community', 'A Message From Them', story);
      return;
    }
  }
}

export function applyRelationshipCare(life: Life, action: RelationshipCareAction) {
  const person = findContact(life, action.person);
  if (!person) return 'This person is unavailable.';
  const problem = careIssue(life, person, action.action);
  if (problem) return problem;
  const id = person.id;
  const state = stateFor(life, id);
  const concern = visibleConcerns(life, id)[0];
  const { name } = person;
  const kind = action.action;
  const before = relationshipSnapshot(life, person);
  const key = `care:${id}:${kind}`;
  if (!life.usedActions.includes(key)) life.usedActions.push(key);
  if ((earlyConnection(life, id) || (casualConnection(life, id) && !activeFor(life, id))) && isEarlyAction(kind)) {
    earlyCare(life, person, kind);
    return null;
  }
  if (kind === 'conversation' || kind === 'interests' || kind === 'end-contact') return 'This connection is no longer available.';
  let story: string;
  let title: string;
  let cost = 0;
  if (kind === 'exclusive' || kind === 'non-exclusive') {
    const accepted = negotiateAgreement(life, person, kind);
    title = accepted ? 'An Agreement' : 'Different Expectations';
    story = accepted ? `${name} and I talked openly and agreed to ${agreementPhrase(kind)}.` :
      `${name} heard me out, but said the agreement I suggested wasn’t right for them. We kept our existing expectations.`;
  } else if (kind === 'space') {
    state.apartUntil = life.year + 1;
    title = 'Taking Time Apart';
    story = `I asked ${name} for some breathing room. I’ll give us time apart until next year.`;
  } else if (kind === 'promise-time' || kind === 'promise-support') {
    const promise = kind === 'promise-time' ? 'time' : 'support';
    state.promise = { year: life.year, due: life.year + 1, kind: promise, status: 'pending' };
    title = 'A Promise to Keep';
    story = `I promised ${name} I would ${promise === 'time' ? 'make time for us' : 'show up when they need support'} by the end of next year.`;
  } else if (kind === 'relocation') {
    const profile = npcProfile(life, person);
    const readiness = person.bond.trust * .45 + profile.traits.riskTolerance * .32 + relationshipSatisfaction(life, person) * .24 -
      (profile.status === 'employed' ? 24 : profile.status === 'student' ? 30 : 0) - Math.min(18, profile.commitments / 650) -
      (life.property.residence === 'family' ? 10 : 0);
    const accepts = readiness >= 30 && npcRandom(life, `relocation-talk:${id}`, life.year).next() * 100 < readiness;
    title = 'A Conversation About Moving';
    if (accepts) {
      state.move = person.city === life.character.city ? { year: life.year } : { year: life.year + 1, city: life.character.city };
      story = `${name} agreed to ${state.move.city ? `consider a move to ${state.move.city} next year` : 'move with me if I relocate this year'}, after thinking about work and family.`;
    } else story = `${name} said their commitments make moving difficult right now. We agreed to keep talking about it.`;
  } else if (kind === 'reconcile') {
    const { accepted, impact } = responseScale(life, person, kind);
    const accepts = accepted && impact >= .35 && person.bond.trust >= 40;
    title = accepts ? 'Reconciliation' : 'More Time to Heal';
    if (accepts) {
      concern!.state = 'resolved';
      concern!.severity = 0;
      concern!.updated = life.year;
      person.bond.trust = clamp(person.bond.trust + 7);
      person.bond.resentment = clamp(person.bond.resentment - 9);
      story = `${name} recognized the effort I’d made over time. We agreed to put the issue behind us and keep following through.`;
      relationshipMemory(life, id, 'reconciliation', 9, true, { text: story, source: 'experienced' });
      relationshipEpisode(life, id, 'reconciliation', 9, story);
    } else story = `${name} said they could see the effort, but weren’t ready to put the conflict behind us yet.`;
  } else {
    const channel = { phone: 'called', message: 'messaged', video: 'video called', visit: 'visited', counseling: 'went to counseling with',
      discuss: 'talked through the issue with', support: 'checked in and offered some help to' }[kind];
    const { accepted, impact: response, reason } = responseScale(life, person, kind);
    if (kind === 'visit' && accepted) {
      state.visit = { year: life.year, city: person.city };
      cost = visitFee(life, person);
    }
    if (kind === 'counseling' && accepted) cost = counselingFee;
    if (accepted) {
      const repair = kind === 'counseling' ? 16 : kind === 'discuss' ? 10 : kind === 'support' ? 7 : 4;
      person.bond.trust = clamp(person.bond.trust + Math.round(3 * response));
      person.bond.resentment = clamp(person.bond.resentment - Math.round(repair * response / 2));
      if (response >= (kind === 'discuss' || kind === 'counseling' ? .35 : .6) && kind !== 'message') {
        meaningfulTime(life, person, kind === 'support' ? 'support' : 'time', Math.round(repair * response), kind);
      }
      if (!activeFor(life, id) && (kind === 'phone' || kind === 'video' || kind === 'discuss' || kind === 'support')) friendshipExperience(life, person, response);
    }
    title = accepted ? kind === 'visit' ? 'A Visit' : 'Making Time' : 'Maybe Another Time';
    story = accepted ? `I ${channel} ${name}. ${response >= .6 ? 'We made space to listen to what had been on each other’s minds.' :
      'We kept the conversation brief.'}` : `I reached out to ${name}. ${reason ?? 'They weren’t ready to talk, so I gave them room.'}`;
  }
  remember(life, person, story);
  const notice = recordNotice(life, 'community', title, story, { bank: -cost }, 'relationships');
  if (kind === 'reconcile' || kind === 'phone' || kind === 'message' || kind === 'video' || kind === 'visit' ||
    kind === 'counseling' || kind === 'discuss' || kind === 'support') {
    notice.relationships = [relationshipResult(life, person, before)];
  }
  return null;
}

export function advanceRelationships(life: Life) {
  if (!activePrison(life)) for (const person of [...life.schoolContacts, ...life.career.contacts]) {
    if (person.bond.familiarity >= 50 || person.bond.resentment >= 34 || takingSpace(life, person.id) ||
        communicationEnded(life, person.id) || !hasMetPlayer(life, person.id) || !sharedMeetingPlace(life, person) ||
        visibleConcerns(life, person.id).length) continue;
    person.bond.familiarity += 1;
  }
  for (const [id, state] of Object.entries(life.social.relationships)) {
    const person = findContact(life, id);
    if (!person?.alive || !knownRelationship(life, person)) continue;
    if (state.visit && state.visit.year < life.year) delete state.visit;
    if (state.move && state.move.year <= life.year) {
      const city: City | undefined = state.move.city;
      if (city && city === life.character.city && person.city !== city && activeFor(life, id) && !inConflict(life, id)) {
        life.social.profiles[id]!.movedFrom = person.city;
        Object.assign(person, residenceLocation(city));
        if (life.social.household?.spouse === id) life.social.household.living = 'together';
        recordNotice(life, 'community', 'A Move Together', `${person.name} followed through on our conversation and moved to ${city}.`);
      }
      delete state.move;
    }
    if (state.promise?.status === 'pending' && life.year > state.promise.due) {
      state.promise.status = 'broken';
      person.bond.trust = clamp(person.bond.trust - 10);
      openConcern(life, id, 'promise', 45);
      relationshipMemory(life, id, 'promise', -10, true);
      recordNotice(life, 'community', 'A Broken Promise', `I failed to follow through on my promise to ${person.name}. They noticed.`);
    }
  }
  for (const romance of life.social.romances) {
    const person = findContact(life, romance.person);
    if (!person?.alive || !activeFor(life, person.id)) continue;
    const profile = npcProfile(life, person);
    const years = Math.min(life.year - romance.started, relationshipIdleYears(life, person));
    const age = life.year - romance.started;
    const grace = relationshipGrace(life, person);
    const arrears = outstandingLiving(life);
    const rates: Partial<Record<Concern, number>> = {};
    if (years > grace + 1) rates.neglect = Math.min(72, 22 + (years - grace) * 6);
    if (age >= 2 && sharesRelationshipHome(life, person) && arrears >= 4000 && life.character.bank < arrears) {
      rates.money = 27 + Math.min(22, Math.floor(arrears / 4000));
    }
    if (age >= 2 && years >= Math.max(2, grace) && person.city !== life.character.city && !canMeetRecreationally(life, person)) rates.distance = 32;
    if (years >= 2 && (life.career.current?.hours ?? 0) > 45 && life.character.attributes.stress >= 60) rates.workload = 35;
    if (sharesRelationshipHome(life, person) && life.character.attributes.stress >= 65 &&
      Object.entries(life.social.children).some(([child, record]) => !record.supportEnded && record.wellbeing < 55 &&
        life.social.parents[child]?.includes(person.id))) rates.parenting = 34;
    if (age >= 3 && person.bond.compatibility < 50 && Math.abs(profile.traits.ambition - life.character.attributes.discipline) >= 58) rates.goals = 34;
    if (age >= 2 && agreementFor(life, person.id) === 'casual' && profile.traits.loyalty >= 72 &&
      life.social.romances.some((other) => other.person !== person.id && activeFor(life, other.person))) rates.jealousy = 32;
    const ambient: Concern[] = ['neglect', 'money', 'distance', 'workload', 'parenting'];
    const existing = visibleConcerns(life, person.id);
    for (const concern of existing) {
      if (!ambient.includes(concern.kind) || rates[concern.kind] !== undefined || concern.breach || concern.peak >= 48 ||
          concern.updated >= life.year) continue;
      concern.severity = Math.max(0, concern.severity - 9);
      concern.updated = life.year;
      if (!concern.severity) concern.state = 'resolved';
    }
    const issue = (Object.entries(rates) as [Concern, number][]).find(([kind, intensity]) => {
      const previous = relationshipState(life, person.id)?.conflicts.find((entry) => entry.kind === kind);
      if (!previous) return true;
      if (previous.state === 'open') return intensity > previous.severity;
      return previous.state === 'resolved' && life.year - previous.updated >= 2 &&
        (intensity > previous.peak || ambient.includes(kind) && previous.repairYear === undefined);
    });
    if (issue) openConcern(life, person.id, ...issue);
  }
}

function inConflict(life: Life, id: string) {
  return visibleConcerns(life, id).some((entry) => entry.severity >= 55);
}
