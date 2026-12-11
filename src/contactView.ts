import { genderLabels } from './data/veyra.ts';
import { countries, countryOf } from './data/geography.ts';
import { venueById } from './data/localVenues.ts';
import { migrantResidence, npcCitizenships } from './engine/residency.ts';
import { migrationPathLabels } from './engine/migrationTypes.ts';
import { employerById } from './data/employers.ts';
import { jobById } from './data/jobs.ts';
import { specialties } from './data/professions.ts';
import { programById } from './data/academics.ts';
import { isSkillId, skills } from './data/skills.ts';
import { canShareHobby, sharedHobbies, sharedHobbyIssue } from './engine/hobbies.ts';
import { canStudyWith, contactGroup, relationshipActivities, relationshipIssue } from './engine/interactions.ts';
import type { RelationshipActivity } from './engine/interactions.ts';
import { befriendIssue, talkIssue } from './engine/simulation.ts';
import { canMakeFriend, isCurrentCoworker, isWorkContact, workplaceEmployer } from './engine/workplace.ts';
import { assignedWorkInteractions, workInteractionRows, workplaceInteractionIssue } from './engine/workplaceInteractions.ts';
import type { Action, Contact, Life } from './engine/types.ts';
import { profileHealthRows } from './healthView.ts';
import { isParent, npcProfile } from './engine/npcs.ts';
import { vehicleGiftAge } from './engine/property.ts';
import { askForCarIssue, askForMotorcycleIssue, ownedCars, ownedMotorcycles } from './engine/vehicles.ts';
import { introductionIssue, possibleIntroduction, socialCircle } from './engine/socialGraph.ts';
import { romanceFor } from './engine/love.ts';
import { casualConnection, communicationEnded, counselingFee, earlyConnection, relationshipCondition, relationshipSatisfaction,
  relationshipState, sharedMeetingPlace, togetherInPerson, visitFee } from './engine/relationships.ts';
import { connectionControls, contactContexts, familySupportAmount, friendshipContexts, parentTendency, perceivedConnection } from './engine/connectionActions.ts';
import { parenting } from './engine/familyLife.ts';
import { friendshipStage } from './engine/friendships.ts';
import { childStaysWithPlayer, householdVacationFee } from './engine/household.ts';
import { childEducationSupport } from './engine/npcEducation.ts';
import { familyRelation } from './engine/kinship.ts';
import { lastNameOf } from './engine/familyNames.ts';
import { findContact } from './engine/school.ts';
import { childParents, contactRomanceControls, personalityLabels, relationshipCareMenu, relationshipControls, relationshipOverview, socialRole } from './socialView.ts';
import type { RelationshipDialogKind } from './socialView.ts';
import type { Emoji } from './theme/tokens.ts';
import { money } from './i18n/en.ts';

const presentation: Record<RelationshipActivity, { label: string; icon: Emoji; detail: string }> = {
  'ask-allowance': { label: 'Ask for Pocket Money', icon: 'bank', detail: 'Receive pocket money from this parent up to twice a year.' },
  'thank-parent': { label: 'Say Thank You', icon: 'thanks', detail: 'Show appreciation for their care.' },
  'family-time': { label: 'Spend Time Together', icon: 'together', detail: 'Share an afternoon and unwind together.' },
  'ask-advice': { label: 'Ask for Advice', icon: 'guidance', detail: 'Get their perspective on something on your mind.' },
  compliment: { label: 'Give a Compliment', icon: 'compliment', detail: 'Tell them something you appreciate about them.' },
  'hang-out': { label: 'Hang Out', icon: 'together', detail: 'Have fun together and get to know each other better.' },
  'study-together': { label: 'Study Together', icon: 'study', detail: 'Review classwork and improve your grades.' },
  'academic-help': { label: 'Ask for Academic Help', icon: 'study', detail: 'Get feedback to improve your coursework.' },
  'mentor-guidance': { label: 'Ask for Guidance', icon: 'guidance', detail: 'Talk through your study goals and next steps.' },
  'thank-educator': { label: 'Say Thank You', icon: 'thanks', detail: 'Thank them for the support they give you.' },
  'work-break': { label: 'Spend Time Together', icon: 'coffee', detail: 'Catch up over a break.' },
  'discuss-work': { label: 'Discuss Work', icon: 'work', detail: 'Talk through a task and improve your performance.' },
  insult: { label: 'Insult', icon: 'insult', detail: 'Make a rude remark that harms trust and respect.' },
  'mess-with': { label: 'Mess With', icon: 'prank', detail: 'Play a prank that may strain the relationship.' },
};

export function contactRole(person: Contact, life?: Life) {
  if (life) return socialRole(life, person);
  return 'friend' in person && person.friend ? 'Friend' : person.role;
}

export function contactProfileRows(life: Life, person: Contact) {
  const profile = npcProfile(life, person);
  const residence = migrantResidence(life, person);
  const parents = childParents(life, person);
  const child = life.social.children[person.id];
  const overview = relationshipOverview(life, person);
  const relative = familyRelation(life, person.id);
  const state = relationshipState(life, person.id);
  const impression = perceivedConnection(life, person);
  const contexts = [...contactContexts(life, person), ...friendshipContexts(life, person)];
  const recent = profile.memories.filter(({ year }) => year >= life.year - 2).at(-1);
  const venue = sharedMeetingPlace(life, person);
  const currentProgram = person.alive && profile.familyStudies && programById.get(profile.familyStudies.program);
  const funding = currentProgram && profile.familyStudies?.funding;
  const work = isWorkContact(person) ? person : undefined;
  const employer = employerById.get((work ? workplaceEmployer(life, work) : profile.currentEmployerId) ?? '');
  const qualifications = [...new Set([...(profile.educationHistory ?? []).map(({ program }) => program), profile.educationProgram])]
    .flatMap((id) => id && programById.get(id) ? [programById.get(id)!.qualification] : []);
  return [
    { label: 'Relationship', value: contactRole(person, life) },
    ...(person.alive ? [{ label: 'Relationship condition', value: relationshipCondition(life, person) },
      { label: 'Relationship quality', value: `${relationshipSatisfaction(life, person)}%` }] : []),
    { label: 'Connection', value: contexts.join(' · ') },
    ...(impression ? [{ label: 'Your impression', value: impression }] : []),
    ...(state?.contact?.attempt !== undefined ? [{ label: 'Last contact attempt', value: state.contact.attempt }] : []),
    ...(state?.contact?.success !== undefined ? [{ label: 'Last successful interaction', value: state.contact.success }] : []),
    ...(state?.lastMeaningful !== undefined ? [{ label: 'Last meaningful interaction', value: state.lastMeaningful }] : []),
    ...(relative === 'parent' || relative === 'step-parent' ? [{ label: 'Parenting tendency', value: parentTendency(life, person) }] : []),
    ...(state?.grief ? [{ label: 'Remembering them', value: state.grief.intensity >= 50 ? 'Their loss still feels very recent.' :
      state.grief.intensity >= 20 ? 'I’m finding my footing again.' : 'I can remember them with some peace.' }] : []),
    ...(recent ? [{ label: 'Recent update', value: recent.text }] : []),
    ...(overview?.years !== undefined ? [{ label: 'Years together', value: overview.years }] : []),
    ...(overview?.agreement ? [{ label: 'Agreement', value: overview.agreement }] : []),
    { label: person.alive ? 'Age' : 'Age at death', value: person.age },
    { label: 'Gender identity', value: genderLabels[person.gender] },
    ...(person.birthSurname && person.birthSurname !== lastNameOf(person) ? [{ label: 'Birth surname', value: person.birthSurname }] : []),
    { label: venue ? 'Home city' : 'Current city', value: person.city },
    ...(venue ? [{ label: `${venue.kind} city`, value: venue.city }] : []),
    { label: 'Current country', value: countries[countryOf(person.city)].name },
    ...(residence ? [{ label: 'Residency status', value: residence.status }, { label: 'Years in current country', value: residence.years },
      { label: 'Arrival year', value: residence.entry.arrived },
      { label: 'Immigration pathway', value: migrationPathLabels[residence.entry.pathway] },
      ...(residence.expiry === undefined ? [] : [{ label: 'Permit expires', value: residence.expiry }]),
      { label: 'Citizenships', value: [...npcCitizenships(life, person)].map((country) => countries[country].name).join(' · ') || 'Recorded locally' },
    ] : []),
    ...(profile.relocationJobs ?? []).slice().reverse().map((position) => ({
      label: `Job before relocating · ${position.year}`, value: `${jobById.get(position.job)?.title ?? position.job} · ${position.city}`,
    })),
    ...(person.birthCity ? [{ label: 'Birth city', value: person.birthCity },
      { label: 'Birth country', value: person.birthCountry ?? countries[countryOf(person.birthCity)].name }] : []),
    ...(person.nationality ? [{ label: 'Nationality', value: countries[person.nationality].name }] : []),
    { label: 'Occupation', value: person.occupation },
    ...(person.alive && employer ? [{ label: 'Employer', value: employer.name }] : []),
    ...(work && person.alive && employer ? [{ label: 'Workplace role', value: work.role }] : []),
    ...(person.alive && profile.professionalSpecialty ? [{ label: 'Specialization', value: specialties[profile.professionalSpecialty]!.title }] : []),
    ...(work?.departure && !work.positions?.length ? [{ label: 'Previous workplace', value: employerById.get(work.employerId)!.name },
      { label: 'Departure', value: `${work.departure.reason} · ${work.departure.year}` }] : []),
    ...(work?.positions ?? []).slice().reverse().map((position) => ({ label: `Work history · ${position.endedYear}`,
      value: `${jobById.get(position.jobId)!.title} · ${employerById.get(position.employerId)!.name} · ${position.reason}${position.specialty ?
        ` · ${specialties[position.specialty]!.title}` : ''}` })),
    { label: 'Education', value: profile.education },
    ...(currentProgram ? [{ label: 'Current program', value: currentProgram.title }] : []),
    ...(funding ? [{ label: 'Education funding', value: [
      funding.scholarship ? `${money(funding.scholarship)} scholarship` : '',
      funding.savings ? `${money(funding.savings)} personal savings` : '',
      ...funding.family.map(({ person: payer, amount }) => `${money(amount)} from ${payer === 'self' ? 'you' : findContact(life, payer)?.name ?? 'family'}`),
    ].filter(Boolean).join(' · ') }] : []),
    ...(qualifications.length ? [{ label: 'Qualifications', value: qualifications.join(' · ') }] : []),
    { label: 'Personality', value: personalityLabels(life, person) },
    { label: 'Interests', value: profile.interests.map((interest) => isSkillId(interest) ? skills[interest].name : interest).join(', ') },
    ...(life.skills.children[person.id] ?? []).map(({ skill, proficiency }) => ({ label: skills[skill].name, value: `${proficiency}%` })),
    { label: 'Years known', value: life.year - (profile.firstMeeting?.year ?? profile.met) },
    ...(profile.firstMeeting ? [
      { label: 'Met at age', value: profile.firstMeeting.year - life.character.birthYear },
      { label: 'First met', value: profile.firstMeeting.source },
      ...(profile.firstMeeting.place && 'venueId' in profile.firstMeeting.place && profile.firstMeeting.place.venueId ?
        [{ label: 'First meeting venue', value: venueById.get(profile.firstMeeting.place.venueId)!.name }] : []),
      { label: 'First meeting', value: profile.firstMeeting.year },
    ] : []),
    ...(profile.friendsSince !== null ? [{ label: 'Friends since', value: profile.friendsSince }] : []),
    ...(parents ? [{ label: 'Parents', value: parents }] : []),
    ...(child ? [{ label: child.adopted ? 'Adopted' : 'Born', value: child.year }] : []),
    ...(child?.atHome !== undefined && person.alive ? [{ label: 'Home', value: child.atHome ? 'Lives with you' : 'Lives independently' }] : []),
    ...(child ? [{ label: 'Learning', value: `${child.learning}%` }, { label: 'Wellbeing', value: `${child.wellbeing}%` },
      { label: 'Confidence', value: `${child.confidence}%` }] : []),
    ...('hobby' in person ? [{ label: 'Shared hobby', value: person.hobby }] : []),
    ...socialCircle(life, person),
    { label: 'Health', value: `${person.health}%` },
    ...profileHealthRows(life, person.id),
  ];
}

export function contactConnectionGroups(life: Life, person: Contact, existing: string[]) {
  const rows = connectionControls(life, person).filter(({ label }) => !existing.includes(label));
  return [...new Set(rows.map(({ group }) => group))].map((title) => ({ title, rows: rows.filter(({ group }) => group === title) }));
}

export function contactHistory(life: Life, person: Contact) {
  const profile = npcProfile(life, person);
  const romance = romanceFor(life, person.id);
  const state = relationshipState(life, person.id);
  const labels = { meeting: 'First meeting', date: 'First date', commitment: 'Commitment', engagement: 'Engagement', marriage: 'Marriage',
    reconciliation: 'Reconciliation', breakup: 'Relationship ended', divorce: 'Divorce', separation: 'Separation', adoption: 'Adoption', birth: 'Birth', bereavement: 'Bereavement',
    support: 'Support', conflict: 'Conflict', promise: 'Promise', boundary: 'Relationship boundary', experience: 'Shared experience', achievement: 'Achievement' };
  const detailed = [...Object.values(state?.milestones ?? {}), ...(state?.memories ?? []).filter(({ significance, text }) => significance === 'major' || !!text)]
    .map(({ kind, year, text, source, witness }) => ({ year, text: `${text ?? labels[kind]}${
      source === 'reported' && witness ? ` (Told to me by ${findContact(life, witness)?.name ?? 'a contact'}.)` : ''}` }));
  const episodes = (state?.episodes ?? []).map(({ year, kind, text }) => ({ year, text: text ?? labels[kind] }));
  const archive = Object.entries(state?.episodeArchive ?? {}).map(([kind, entry]) => ({ year: entry.last,
    text: `${labels[kind as keyof typeof labels]} · ${entry.count} earlier ${entry.count === 1 ? 'episode' : 'episodes'} (${entry.first}–${entry.last})` }));
  return [...profile.memories, ...(romance?.history ?? []), ...detailed, ...episodes, ...archive]
    .filter((item, index, all) => all.findIndex((other) => other.year === item.year && other.text === item.text) === index)
    .sort((a, b) => b.year - a.year);
}

export function contactBondRows(person: Contact) {
  return Object.entries(person.bond).map(([key, value]) => ({ label: key.charAt(0).toUpperCase() + key.slice(1), value }));
}

export type InteractionRow = { label: string; icon: Emoji; detail?: string; issue: string | null; action: Action; dialog?: RelationshipDialogKind };

export function relationshipPayment(life: Life, person: Contact, action: Action) {
  if (action.type === 'relationship-care') {
    if (action.action === 'visit') return visitFee(life, person);
    if (action.action === 'counseling') return counselingFee;
  }
  if (action.type === 'parent-child' && parenting[action.action].cost) return parenting[action.action].cost;
  if (action.type === 'connection') {
    if (action.action === 'money') return familySupportAmount;
    if (action.action === 'support-university') return childEducationSupport(life, person)?.gap || undefined;
  }
  if (action.type === 'household') {
    if (action.action === 'vacation') return householdVacationFee;
    if (action.action === 'deposit') return action.amount;
    if (action.action === 'custody-visit') {
      const child = findContact(life, action.child);
      if (child && !childStaysWithPlayer(life, child.id)) return visitFee(life, child);
    }
  }
  return undefined;
}

export function isSpendTimeAction(action: Action) {
  return action.type === 'talk' || action.type === 'share-hobby' ||
    (action.type === 'interact' && (action.activity === 'family-time' || action.activity === 'hang-out')) ||
    (action.type === 'workplace-interact' && (action.activity === 'conversation' || action.activity === 'time')) ||
    (action.type === 'relationship-care' && (action.action === 'conversation' || action.action === 'interests')) ||
    (action.type === 'connection' && ['play', 'child-play', 'visit', 'invite', 'gather'].includes(action.action));
}

export function isRelationshipConflictAction(action: Action) {
  return action.type === 'relationship-care' && ['discuss', 'promise-time', 'promise-support', 'space', 'reconcile', 'counseling'].includes(action.action);
}

export function contactSpendTimeOptions(life: Life, person: Contact, interactions: InteractionRow[]) {
  const youngest = Math.min(life.character.age, person.age);
  const relevant = [...interactions, ...connectionControls(life, person)].filter(({ action, issue }) => isSpendTimeAction(action) && !issue);
  return relevant.map((item) => {
    const { action } = item;
    if (action.type === 'interact') return { ...item, label: youngest < 12 ? 'Play Together' : 'Relax Together' };
    if (action.type === 'talk' || (action.type === 'workplace-interact' && action.activity === 'conversation') ||
        (action.type === 'relationship-care' && action.action === 'conversation')) return { ...item, label: 'Talk' };
    if (action.type === 'workplace-interact') return { ...item, label: 'Take a Break Together' };
    return item;
  }).filter((item, index, options) => options.findIndex(({ label }) => label === item.label) === index);
}

export function contactMenus(life: Life, person: Contact) {
  const { remote, local } = relationshipCareMenu(life, person);
  const interactions: InteractionRow[] = [...contactInteractions(life, person), ...contactRomanceControls(life, person), ...local];
  return { interactions, remote, relationship: relationshipControls(life, person) };
}

export function contactInteractions(life: Life, person: Contact) {
  if (!person.alive || communicationEnded(life, person.id)) return [];
  const group = contactGroup(person);
  const blocked = life.character.causeOfDeath ? 'This life has already ended.' :
    life.pending ? 'Resolve the pending decision first.' : null;
  const rows: InteractionRow[] = [];
  const reconnect = friendshipStage(life, person) === 'former';
  if (isWorkContact(person) && isCurrentCoworker(life, person)) {
    for (const activity of assignedWorkInteractions(person)) {
      if (activity === 'time' && (!person.friend || reconnect)) rows.push({
        label: reconnect ? 'Reconnect' : 'Befriend', icon: 'relationships', detail: 'Ask how they feel about becoming friends.',
        issue: blocked ?? befriendIssue(life, person.id), action: { type: 'befriend', person: person.id },
      });
      rows.push({ ...workInteractionRows[activity], issue: workplaceInteractionIssue(life, person, activity),
        action: { type: 'workplace-interact', person: person.id, activity } });
    }
    if (isParent(life, person.id) && person.alive && life.character.age >= vehicleGiftAge) {
      if (ownedCars(life).length === 0) {
        rows.push({
          label: 'Ask for a Car',
          icon: 'car',
          detail: 'Ask if they are willing to help buy you a car.',
          issue: blocked ?? askForCarIssue(life, person.id),
          action: { type: 'ask-for-car', parent: person.id },
        });
      }
      if (ownedMotorcycles(life).length === 0) {
        rows.push({
          label: 'Ask for a Motorcycle',
          icon: 'motorcycle',
          detail: 'Ask if they are willing to help buy you a motorcycle.',
          issue: blocked ?? askForMotorcycleIssue(life, person.id),
          action: { type: 'ask-for-motorcycle', parent: person.id },
        });
      }
    }
    return rows;
  }
  if (possibleIntroduction(life, person)) rows.push({ label: 'Ask for an Introduction', icon: 'relationships',
    detail: 'Meet someone from their social circle.', issue: introductionIssue(life, person),
    action: { type: 'social-introduction', person: person.id } });
  if ('friend' in person && canMakeFriend(person) && (!person.friend || reconnect)) {
    rows.push({ label: reconnect ? 'Reconnect' : 'Become Friends', icon: 'relationships', detail: 'Ask how they feel about becoming friends.',
      issue: blocked ?? befriendIssue(life, person.id), action: { type: 'befriend', person: person.id } });
  }
  if (person.age >= 3 && !earlyConnection(life, person.id) && !casualConnection(life, person.id) &&
      (togetherInPerson(life, person) || Math.min(life.character.age, person.age) < 6)) rows.push({ label: 'Have a Conversation', icon: 'talk', detail: 'Catch up and get to know each other.',
    issue: blocked ?? talkIssue(life, person.id), action: { type: 'talk', person: person.id } });
  if (canShareHobby(life, person)) for (const id of sharedHobbies(life, person)) {
    rows.push({ label: `Practice ${skills[id].name} Together`, icon: skills[id].icon, detail: 'Develop a shared interest.',
      issue: sharedHobbyIssue(life, person, id), action: { type: 'share-hobby', person: person.id, skill: id } });
  }

  for (const activity of Object.keys(relationshipActivities) as RelationshipActivity[]) {
    if (life.social.children[person.id]) continue;
    const rule = relationshipActivities[activity];
    if (!rule.groups.some((allowed) => allowed === group)) continue;
    if (activity === 'study-together' && !canStudyWith(life, person)) continue;
    if (activity === 'ask-allowance' && life.character.age >= 18) continue;
    if (activity === 'discuss-work' || activity === 'work-break') continue;
    const item = presentation[activity];
    const label = activity === 'hang-out' && life.character.age < 12 ? 'Play Together' : item.label;
    rows.push({ ...item, label,
      issue: blocked ?? relationshipIssue(life, person, activity), action: { type: 'interact', person: person.id, activity } });
  }
  if (isParent(life, person.id) && person.alive && life.character.age >= vehicleGiftAge) {
    if (ownedCars(life).length === 0) {
      rows.push({
        label: 'Ask for a Car',
        icon: 'car',
        detail: 'Ask if they are willing to help buy you a car.',
        issue: blocked ?? askForCarIssue(life, person.id),
        action: { type: 'ask-for-car', parent: person.id },
      });
    }
    if (ownedMotorcycles(life).length === 0) {
      rows.push({
        label: 'Ask for a Motorcycle',
        icon: 'motorcycle',
        detail: 'Ask if they are willing to help buy you a motorcycle.',
        issue: blocked ?? askForMotorcycleIssue(life, person.id),
        action: { type: 'ask-for-motorcycle', parent: person.id },
      });
    }
  }
  return rows;
}
