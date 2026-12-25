import { eventById } from './data/events.ts';
import { adultMinimumAge, fwbCohabitScenes } from './data/adultLife.ts';
import { activeCohabitingFwb, activeFwbFor } from './engine/adultLife.ts';
import { crisisPrCost } from './engine/fame.ts';
import { petBreedDisplayName, petBreedFor } from './data/petBreeds.ts';
import { professionalSports, sportsOrganization } from './data/professionalSports.ts';
import { basketballLeague, basketballPositionLabel, basketballTeam } from './data/basketballWorld.ts';
import { footballClub, footballLeague, footballPositionLabel } from './data/footballWorld.ts';
import { basketballContractPosition } from './engine/basketballCareer.ts';
import { basketballContractDurations, basketballOfferRevision } from './engine/basketballContracts.ts';
import { basketballYouthOfferIssue } from './engine/basketballDevelopment.ts';
import { relocationQuote } from './engine/relocation.ts';
import { sportsOfferIssue } from './engine/sportsCareer.ts';
import { footballContractDurations, footballOfferRevision } from './engine/footballContracts.ts';
import { footballContractPosition } from './engine/footballPerformance.ts';
import { nationalFootballTeam, competitionName } from './data/footballCompetitions.ts';
import { basketballCompetitionName, nationalBasketballTeam } from './data/basketballCompetitions.ts';
import { nationalFootballIssue } from './engine/footballNational.ts';
import { nationalBasketballIssue } from './engine/basketballNational.ts';
import { basketballOfferId, footballOfferId } from './engine/sportsTypes.ts';
import { academyOfferIssue } from './engine/footballDevelopment.ts';
import type { PetBreedId, PetCoatVariant, PetSpecies } from './data/petBreeds.ts';
import { isSkillId, skills } from './data/skills.ts';
import { assetById } from './data/shops.ts';
import { travelEvent, vacationStopId } from './engine/travelTypes.ts';
import { vacationDecision } from './engine/vacationExperience.ts';
import { characterName } from './engine/personNames.ts';
import { workplaceEventCatalog } from './data/workplaceEvents.ts';
import { libraryFriendEvent } from './data/libraryEvents.ts';
import { afterpartyInvitation, isIntimacyEvent } from './engine/intimacy.ts';
import { genderLabels } from './data/veyra.ts';
import { contractedWorkHours, currentRecruitment, vacancyIssue } from './engine/career.ts';
import { employmentLabels, jobIcon } from './careerView.ts';
import { interviewEvent, jobOfferEvent, professionalEvent } from './engine/careerTypes.ts';
import { professionalChoices } from './data/professionalEvents.ts';
import { professionalDecisionContext, professionalDecisionText } from './engine/professionalDecisions.ts';
import { interviewQuestion } from './engine/interview.ts';
import { eventTitle } from './engine/eventNotices.ts';
import { caseId, playerPatient } from './engine/healthTypes.ts';
import { recommendedCare } from './engine/medicalCare.ts';
import { careCostRows, illnessName, illnessSeverity, illnessStatus } from './healthView.ts';
import { drivingIssue } from './engine/familyDriving.ts';
import { currentEventEntry } from './engine/journal.ts';
import { trainingActivities } from './engine/lifestyleState.ts';
import { petLifeStage } from './engine/petCare.ts';
import { petInteractionIcons } from './engine/petInteractions.ts';
import { petForId } from './engine/petOwnership.ts';
import { birthParents, surname } from './engine/familyNames.ts';
import { eventStory, libraryGuest } from './engine/library.ts';
import { pendingMeeting } from './engine/meetings.ts';
import { matchesDeclaredLoveInterest } from './engine/identity.ts';
import { datingGoals, npcLooks, npcNetWorth } from './engine/dating.ts';
import { discoveryEvent, pendingDatingProfile } from './engine/datingDiscovery.ts';
import { candidateNetWorth } from './engine/datingPool.ts';
import { isFamily, npcProfile } from './engine/npcs.ts';
import { barrierFee, birthControlActive, protectionEvent } from './engine/reproductiveHealth.ts';
import { isSocialEvent, socialEventText } from './engine/socialEvents.ts';
import { visibleConcerns } from './engine/relationships.ts';
import { findContact, isSchoolStage } from './engine/school.ts';
import type { Action, CasualResponse, Category, Contact, Effect, FamilyResponse, JournalEntry, Life, LifeNotice, ResultMeter, Stat } from './engine/types.ts';
import type { Emoji } from './theme/tokens.ts';
import { en, money, statLabels } from './i18n/en.ts';
import { nightlife } from './engine/nightlife.ts';
import { academicDecisionText, academicDecisionTitles, isAcademicDecision } from './engine/academicDecisions.ts';
import { isWorkplaceEvent, workplaceDecisionPeople, workplaceDecisionText } from './engine/workplaceEvents.ts';

const categories: Record<Category, { label: string; icon: Emoji }> = {
  life: { label: 'Life Event', icon: 'life' }, family: { label: 'Family', icon: 'family' },
  school: { label: 'Education', icon: 'school' }, health: { label: 'Health', icon: 'medical' },
  community: { label: 'Community', icon: 'world' }, decision: { label: 'Consequences', icon: 'history' },
  career: { label: 'Career', icon: 'career' }, finance: { label: 'Finances', icon: 'bank' },
};

const loveCategory: { label: string; icon: Emoji } = { label: 'Love', icon: 'rose' };
const loveEvents = new Set<string>([
  'social-dating-match', 'social-casual-match', 'social-hookup', 'social-contact-hookup',
  'social-make-love', 'social-threesome', 'social-proposal', 'social-affair',
  'social-expectations', 'social-space',
]);
const pronounObject = (gender: Contact['gender']) => gender === 'woman' ? 'Her' : gender === 'man' ? 'Him' : 'Them';
const formatInterest = (interest: string) => isSkillId(interest) ? skills[interest].name : interest;

type EventPortrait = Pick<Contact, 'appearance' | 'name' | 'age' | 'gender'> & { role: string };

export type ActivityResultBarKind = 'score' | 'attribute';

export type ActivityResultBar = {
  key: string;
  label: string;
  kind: ActivityResultBarKind;
  value: number;
  tone: 'high' | 'mid' | 'low';
  delta?: number;
  deltaTone?: 'positive' | 'negative' | 'neutral';
};

export type ActivityResultContext =
  | { kind: 'money'; amount: string; label: string; tone: 'positive' | 'negative' }
  | { kind: 'note'; text: string };

const invertedBarTerms = /\b(stress|fatigue|strain|pain|resentment)\b/i;
const absoluteScoreTerms = /\b(enjoyment|appreciation|quality|satisfaction|performance|progress|condition|grades)\b/i;
const showcaseNoticeTitles = new Set(['Amateur Champion', 'Local Recognition', 'A Public Performance']);
const resultStatOrder = ['health', 'happiness', 'smarts', 'looks', 'athleticism', 'discipline', 'stress', 'creativity', 'charisma', 'reputation'] as const;
const bodyResultTitles = new Set(['A Walk Outside', 'Time to Rest', 'Meditate', 'Exercise', 'Yoga', ...Object.values(trainingActivities).map(({ label }) => label)]);
const bondKeySet = new Set(['affection', 'trust', 'resentment', 'respect', 'familiarity', 'compatibility']);

function resultBarTone(value: number, inverted = false): 'high' | 'mid' | 'low' {
  if (inverted) return value <= 35 ? 'high' : value <= 65 ? 'mid' : 'low';
  return value >= 65 ? 'high' : value >= 35 ? 'mid' : 'low';
}

function makeResultBar(
  key: string,
  label: string,
  value: number,
  options?: { kind?: ActivityResultBarKind; inverted?: boolean; delta?: number },
): ActivityResultBar {
  const kind: ActivityResultBarKind = options?.kind ?? (absoluteScoreTerms.test(label) ? 'score' : 'attribute');
  const inverted = options?.inverted ?? invertedBarTerms.test(label);
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const rawDelta = options?.delta !== undefined ? Math.round(options.delta) : undefined;
  const delta = rawDelta !== undefined && rawDelta !== 0 ? rawDelta : undefined;
  const deltaTone = delta === undefined
    ? undefined
    : (inverted ? delta < 0 : delta > 0)
      ? 'positive'
      : 'negative';
  return {
    key,
    label,
    kind,
    value: clamped,
    tone: resultBarTone(clamped, inverted),
    ...(delta !== undefined ? { delta, deltaTone } : {}),
  };
}

export function statResultBars(life: Life, changes?: Effect, limit = 3): ActivityResultBar[] {
  if (!changes) return [];
  const bars: ActivityResultBar[] = [];
  for (const stat of resultStatOrder) {
    if (bars.length >= limit) break;
    const delta = changes[stat];
    if (typeof delta !== 'number' || delta === 0) continue;
    const actual = life.character.attributes[stat];
    if (typeof actual !== 'number') continue;
    bars.push(makeResultBar(`stat-${stat}`, statLabels[stat], actual, { kind: 'attribute', inverted: stat === 'stress', delta }));
  }
  return bars;
}

function financialResultLabel(notice: LifeNotice, entry: JournalEntry, amount: number): string {
  const title = notice.title;
  const category = entry.category;
  if (amount > 0) {
    if (/donat/i.test(title)) return 'Compensation received';
    if (/scholarship|grant|stipend/i.test(title)) return 'Scholarship received';
    if (/bonus/i.test(title)) return 'Bonus received';
    if (/sold|sale/i.test(title)) return 'Sale proceeds';
    if (/refund/i.test(title)) return 'Refund received';
    if (/loan/i.test(title)) return 'Loan received';
    if (/withdrawal/i.test(title)) return 'Funds withdrawn';
    return 'Money received';
  }
  if (/gift/i.test(title)) return 'Gift purchased';
  if (/cinema|movie|concert|museum|local event|shared entertainment|family recreation/i.test(title)) return 'Ticket purchased';
  if (/give money|financial support|support university|help.*housing|child support|contribute/i.test(title)) return 'Money given';
  if (category === 'health' || /doctor|emergency|eye care|psychiatry|clinic|hospital|treatment|procedure|diagnosis|referral|checkup|exam|vaccine|prenatal|therapy|rehab|surgery|care/i.test(title)) {
    return 'Treatment cost';
  }
  if (/repair/i.test(title)) return 'Repair cost';
  if (/renovat/i.test(title)) return 'Renovation cost';
  if (/maintain|maintenance/i.test(title)) return 'Maintenance cost';
  if (/service|salon|hair|body art|tattoo|piercing|massage|spa|counseling/i.test(title) || /counseling/i.test(entry.text)) return 'Service cost';
  if (/tuition/i.test(title)) return 'Tuition paid';
  if (/training|course|lesson|class|coach/i.test(title)) return 'Training fee';
  if (/visit|travel|trip|vacation|passport|visa|relocat|emigrat|residency|citizenship/i.test(title)) return 'Travel cost';
  if (/pet|vet|adopt/i.test(title)) return 'Pet care cost';
  if (/rent|home|housing|move/i.test(title)) return 'Housing cost';
  if (/date|dinner|nightclub|bar|lounge|party/i.test(title)) return 'Activity cost';
  if (/purchase|bought|shopping/i.test(title)) return 'Purchase cost';
  if (notice.relationships?.length) return 'Money given';
  return 'Amount spent';
}

function resolveResultContext(notice: LifeNotice, entry: JournalEntry): ActivityResultContext | undefined {
  const explicitMoney = notice.context?.money;
  if (explicitMoney && explicitMoney.amount !== 0) {
    const amount = explicitMoney.amount;
    return {
      kind: 'money',
      amount: `${amount > 0 ? '+' : '-'}${money(Math.abs(amount))}`,
      label: explicitMoney.label,
      tone: amount > 0 ? 'positive' : 'negative',
    };
  }
  const bankDelta = entry.changes?.bank;
  if (typeof bankDelta === 'number' && bankDelta !== 0) {
    return {
      kind: 'money',
      amount: `${bankDelta > 0 ? '+' : '-'}${money(Math.abs(bankDelta))}`,
      label: financialResultLabel(notice, entry, bankDelta),
      tone: bankDelta > 0 ? 'positive' : 'negative',
    };
  }
  if (notice.context?.coveredBy) {
    return { kind: 'note', text: notice.context.coveredBy };
  }
  return undefined;
}

type EventPopup = {
  key: string;
  title: string;
  titleIcon?: Emoji;
  text: string;
  category: { label: string; icon: Emoji };
  actions: { label: string; icon: Emoji; action: Action; disabled?: boolean; tone?: 'primary' | 'quiet';
    destination?: 'summary' | 'journal' | 'programs' | 'jobs' | 'career' | 'football-career' | 'football-academy' | 'basketball-career' | 'basketball-youth' }[];
  resultContext?: ActivityResultContext;
  resultBars?: ActivityResultBar[];
  meter?: ResultMeter;
  relationships?: { id: string; name: string; before: number; after: number; bond: { label: string; value: string }[] }[];
  playerChanges?: { label: string; value: string }[];
  special?: 'enjoyment' | 'death' | 'match' | 'family' | 'friendship';
  enjoyment?: { key: string; label: string; value: number }[];
  portrait?: EventPortrait;
  otherPortraits?: EventPortrait[];
  cause?: string;
  match?: { looks?: number; netWorth?: string };
  profileMeters?: { label: string; value: number }[];
  profileRows?: { label: string; value: string }[];
  vehicleGift?: { listingId: string; name: string; value: string; condition: number; giver: string };
  petIdentity?: { id: string; name: string; role: string; species: PetSpecies; breedId: PetBreedId; sex: 'Female' | 'Male'; variant?: PetCoatVariant };
  petResult?: { relationship: { before: number; after: number }; rows: { label: string; value: string }[] };
} & ({ presentation: 'outcome'; dismiss: Extract<Action, { type: 'acknowledge-event' }> } | {
  presentation: 'decision' | 'notice'; dismiss?: Action;
});

function eventParticipants(life: Life, ...ids: (string | null | undefined)[]) {
  const [portrait, ...otherPortraits] = [...new Set(ids)].flatMap((id) => {
    const person = findContact(life, id ?? undefined);
    if (!person) return [];
    const { appearance, name, age, gender, role } = person;
    return [{ appearance, name, age, gender, role }];
  });
  return portrait ? { portrait, ...(otherPortraits.length > 0 && { otherPortraits }) } : {};
}

export function eventPopup(life: Life): EventPopup | undefined {
  if (life.pending === travelEvent) {
    const decision = vacationDecision(life);
    if (!decision) return undefined;
    const { trip, item, resident, detail, canEngage } = decision;
    const stop = vacationStopId(trip);
    const progress = trip.itinerary && trip.itinerary.length > 1 ? `Experience ${(trip.experiences?.length ?? 0) + 1} of ${trip.itinerary.length}.` : '';
    return {
      presentation: 'decision',
      key: stop, title: item.title, text: [progress, item.text, detail].filter(Boolean).join(' '),
      category: { label: 'Vacation', icon: 'vacation' }, ...eventParticipants(life, resident?.id, ...trip.companions.map(({ id }) => id)),
      actions: [
        { label: item.engage, icon: item.icon, action: { type: 'choose', event: travelEvent, choice: 'engage', stop }, disabled: !canEngage },
        { label: item.alternate, icon: 'decline', action: { type: 'choose', event: travelEvent, choice: 'alternate', stop } },
      ],
    };
  }
  if (life.pending === professionalEvent) {
    const context = professionalDecisionContext(life);
    if (!context) return undefined;
    return {
      presentation: 'decision',
      key: `professional-${context.decision.scenario}-${life.year}`, title: context.scenario.title, category: categories.career,
      text: currentEventEntry(life, professionalEvent)?.text ?? professionalDecisionText(life, context), ...eventParticipants(life, context.colleague?.id),
      actions: professionalChoices.map((choice, index) => ({ label: context.scenario.choices[index]!,
        icon: choice === 'consult' ? 'support' : choice === 'refer' ? 'decline' : 'career',
        action: { type: 'choose', event: professionalEvent, choice } })),
    };
  }
  if (life.pending === interviewEvent || life.pending === jobOfferEvent) {
    const recruitment = currentRecruitment(life);
    if (!recruitment) return undefined;
    const { vacancy } = recruitment;
    const { job, employer, salary } = vacancy;
    const profileRows = [
      { label: 'Position', value: job.title }, { label: 'Company', value: employer.name }, { label: 'Location', value: employer.city },
      { label: 'Employment type', value: employmentLabels[job.type] },
      { label: 'Annual salary', value: money(salary) }, { label: 'Working hours', value: `${contractedWorkHours(life, job, employer.city)} hours/week` },
    ];
    if (life.pending === interviewEvent) {
      const question = interviewQuestion(life, vacancy.id, job, employer);
      return { presentation: 'decision', key: `interview-${vacancy.id}`, title: 'Job Interview', titleIcon: jobIcon(job), category: categories.career, text: question.prompt,
        profileRows: profileRows.slice(0, 4), actions: question.options.map(({ id, label }) => ({ label, icon: 'talk',
          action: { type: 'choose', event: interviewEvent, choice: id } })) };
    }
    const issue = vacancyIssue(life, vacancy);
    const commute = employer.city !== life.character.city ? ` The contract is based in ${employer.city} and includes an intercity commute from ${life.character.city}.` : '';
    const decline: Action = { type: 'choose', event: jobOfferEvent, choice: 'decline' };
    return { presentation: 'decision', key: `offer-${vacancy.id}`, title: 'Job Offer', titleIcon: jobIcon(job), category: categories.career,
      text: `${employer.name} offered me the position.${commute}${issue ? ` ${issue}` : ''}${life.career.current ? ' Accepting ends my current contract.' : ''}`,
      profileRows, dismiss: decline, actions: [
        { label: 'Accept Offer', icon: 'accept', tone: 'primary', destination: 'career', disabled: !!issue,
          action: { type: 'choose', event: jobOfferEvent, choice: 'accept' } },
        { label: 'Decline Offer', icon: 'decline', action: decline },
      ] };
  }
  const event = life.pending ? eventById.get(life.pending) : undefined;
  if (event?.choices?.length) {
    const introduction = currentEventEntry(life, event.id);
    if (isWorkplaceEvent(event.id)) {
      const context = workplaceDecisionPeople(life);
      if (!context) return undefined;
      const { person, supportingPerson } = context;
      return {
        presentation: 'decision',
        key: `decision-${event.id}-${person.id}`, title: workplaceEventCatalog[event.id].title, category: categories.career,
        text: introduction?.text ?? workplaceDecisionText(event.id, person, supportingPerson),
        ...(event.id === 'workplace-outing' && { dismiss: { type: 'choose' as const, event: event.id, choice: 'decline' } }),
        ...eventParticipants(life, person.id, supportingPerson?.id),
        actions: event.choices.map(({ id, label, emoji }) => ({ label, icon: emoji, action: { type: 'choose', event: event.id, choice: id } })),
      };
    }
    if (isAcademicDecision(event.id)) {
      const decision = life.academic.decision;
      return {
        presentation: 'decision',
        key: `decision-${event.id}`,
        title: event.id === 'academic-attendance' && isSchoolStage(life.academic.enrollment?.level) ? 'Principal’s Office' : academicDecisionTitles[event.id],
        category: categories.school, text: introduction?.text ?? academicDecisionText(life, event.id),
        ...(event.id === 'academic-competition' && { dismiss: { type: 'choose' as const, event: event.id, choice: 'decline' } }),
        ...eventParticipants(life, decision?.teacher, decision?.peer),
        actions: event.choices.filter(({ id }) => id !== 'parents' || !!decision?.parent).map(({ id, label, emoji }) =>
          ({ label, icon: emoji, action: { type: 'choose', event: event.id, choice: id } })),
      };
    }
    if (event.id === protectionEvent) {
      const quote = barrierFee(life);
      const canPay = life.character.bank >= quote;
      const guest = life.usedActions.includes(afterpartyInvitation) ? findContact(life, life.social.pendingPerson ?? undefined) : undefined;
      const afterpartyContext = guest ? (life.social.pendingEncounter === 'social-hookup' ?
        `I’m open to ${guest.name}’s invitation. We still have to agree on protection before anything happens. ` :
        `I’m ready to ask ${guest.name} about going further. We both have to agree, including on protection. `) : '';
      return {
        presentation: 'decision',
        key: `decision-${event.id}`, title: 'Choose Protection', titleIcon: 'medical', category: loveCategory,
        dismiss: { type: 'choose', event: protectionEvent, choice: 'pass' },
        ...eventParticipants(life, life.social.pendingPerson, life.social.pendingGuest),
        text: afterpartyContext + (guest ? '' : 'Everyone must agree before continuing. ') + 'Barrier protection reduces STI and pregnancy risk.' +
          (birthControlActive(life) ? ' My birth control plan reduces pregnancy risk only.' : '') +
          (canPay ? '' : ' My balance does not cover barrier protection.'),
        actions: event.choices.map(({ id, label, emoji }) => ({
          label: id === 'barrier' ? `${label} · ${money(quote)}` : label, icon: emoji,
          tone: id === 'barrier' ? 'primary' : undefined, disabled: id === 'barrier' && !canPay,
          action: { type: 'choose', event: protectionEvent, choice: id },
        })),
      };
    }
    const discovery = event.id === discoveryEvent ? pendingDatingProfile(life) : undefined;
    if (discovery) {
      const { person, profile, intro } = discovery;
      const objectPronoun = pronounObject(person.gender);
      return {
        presentation: 'decision',
        key: `decision-${event.id}-${person.id}`, title: 'A Potential Date', titleIcon: 'rose', text: intro, special: 'match',
        category: loveCategory,
        dismiss: { type: 'choose', event: event.id, choice: 'pass' },
        portrait: { gender: person.gender, appearance: person.appearance, name: person.name, age: person.age,
          role: `${en.age(person.age)} · ${genderLabels[person.gender]} · ${person.occupation}` },
        profileRows: [
          { label: 'Goal', value: datingGoals[profile.datingGoal].label },
          { label: 'Location', value: person.city },
          { label: 'Education', value: profile.education },
          { label: 'Interests', value: profile.interests.map(formatInterest).join(', ') },
          { label: 'Net Worth', value: money(candidateNetWorth(discovery)) },
        ],
        profileMeters: [
          { label: 'Looks', value: npcLooks(life, person) },
          { label: 'Compatibility', value: person.bond.compatibility },
        ],
        actions: event.choices.map((choice) => ({
          label: choice.id === 'like' ? `Ask ${objectPronoun} Out` : 'Not Interested',
          icon: choice.id === 'like' ? 'rose' : 'decline',
          tone: choice.id === 'like' ? 'primary' : undefined,
          action: { type: 'choose', event: event.id, choice: choice.id },
        })),
      };
    }
    const inviter = event.id === 'social-friendship' ? findContact(life, life.social.pendingPerson ?? undefined) : undefined;
    if (inviter?.alive) {
      return {
        presentation: 'decision',
        key: `decision-${event.id}-${inviter.id}`, title: 'Friendship Invitation', titleIcon: 'relationships', special: 'friendship',
        text: introduction?.text ?? `${inviter.name} would like to become your friend.`, category: { label: 'Relationships', icon: 'relationships' },
        dismiss: { type: 'choose', event: event.id, choice: 'pass' },
        portrait: { gender: inviter.gender, appearance: inviter.appearance, name: inviter.name, age: inviter.age, role: inviter.role },
        profileRows: [
          { label: 'Name', value: inviter.name },
          { label: 'Gender', value: genderLabels[inviter.gender] },
          { label: 'Age', value: String(inviter.age) },
        ],
        profileMeters: [
          { label: 'Looks', value: npcLooks(life, inviter) },
          { label: 'Sociability', value: npcProfile(life, inviter).traits.sociability },
          { label: 'Compatibility', value: inviter.bond.compatibility },
        ],
        actions: event.choices.map(({ id, label, emoji }) => ({
          label, icon: emoji, tone: id === 'accept' ? 'primary' : id === 'surprise' ? 'quiet' : undefined,
          action: { type: 'choose', event: event.id, choice: id },
        })),
      };
    }
    const contactHookup = event.id === 'social-contact-hookup';
    const hookup = event.id === 'social-hookup' || contactHookup;
    const isLoveEvent = loveEvents.has(event.id);
    const social = isSocialEvent(event.id);
    const meeting = event.id === 'social-meeting' ? pendingMeeting(life) : undefined;
    const guest = meeting?.person ?? (event.id === libraryFriendEvent ? libraryGuest(life) : undefined);
    const person = (hookup || event.id === 'social-dating-match' || event.id === 'social-casual-match') ?
      findContact(life, life.social.pendingPerson ?? undefined) : undefined;
    const loveTitleIcon: Emoji | undefined = event.id === 'social-proposal' ? 'ring' :
      event.id === 'social-affair' ? 'brokenHeart' :
      event.id === 'social-make-love' ? 'loveLetter' :
      hookup || event.id === 'social-threesome' ? 'blackHeart' :
      event.id === 'social-space' ? 'walk' :
      isLoveEvent ? 'rose' : undefined;
    const decline = event.decline ?? (social && event.id !== 'social-space' && event.id !== 'social-expectations' &&
      event.choices.some(({ id }) => id === 'pass') ? 'pass' : undefined);
    return {
      presentation: 'decision',
      key: `decision-${event.id}`, title: meeting?.title ?? (event.id === 'social-affair' ? 'Caught Dating' :
        event.id === 'social-dating-match' ? 'A Potential Date' :
        event.id === 'social-casual-match' ? 'A Casual Date' :
        event.id === 'social-proposal' ? 'Marriage Proposal' :
        event.id === 'social-make-love' ? 'Make Love' :
        event.id === 'social-threesome' ? 'Threesome' :
        event.id === 'social-expectations' ? 'Relationship Expectations' : event.id === 'social-friend-aid' ? 'A Friend Offers Help' :
          event.id === 'social-celebrate-promotion' ? 'An Invitation to Celebrate' : hookup ? 'Hook Up' : eventTitle(event.id.replace(/^social-/, ''))),
      ...(loveTitleIcon ? { titleIcon: loveTitleIcon } : {}),
      ...(decline ? { dismiss: { type: 'choose' as const, event: event.id, choice: decline } } : {}),
      text: introduction?.text ?? meeting?.intro ?? (person && !contactHookup && !(isIntimacyEvent(event.id) && life.usedActions.includes(afterpartyInvitation)) ?
        `${person.name} ${event.text}` : social ? socialEventText(life, event) : eventStory(life, event)),
      category: isLoveEvent ? loveCategory : social ? { label: 'Relationships', icon: 'relationships' } : categories[event.category],
      ...(!social && eventParticipants(life, introduction?.participant)),
      ...(social && !person && !guest && eventParticipants(life, life.social.pendingPerson,
        event.id === 'social-threesome' ? life.social.pendingGuest : undefined)),
      ...(person && {
        special: 'match',
        portrait: { gender: person.gender, appearance: person.appearance, name: person.name, age: person.age,
          role: `${en.age(person.age)} · ${genderLabels[person.gender]} · ${person.occupation}` },
        ...(hookup
          ? { profileMeters: [{ label: 'Looks', value: npcLooks(life, person) }, { label: 'Compatibility', value: person.bond.compatibility }] }
          : {
              profileRows: [
                { label: 'Location', value: person.city },
                { label: 'Net Worth', value: money(npcNetWorth(life, person)) },
              ],
              profileMeters: [
                { label: 'Looks', value: npcLooks(life, person) },
                { label: 'Compatibility', value: person.bond.compatibility },
              ],
            }),
      }),
      ...(guest && {
        special: 'match',
        portrait: { gender: guest.gender, appearance: guest.appearance, name: guest.name, age: guest.age, role: `${en.age(guest.age)} · ${genderLabels[guest.gender]}` },
        profileMeters: [{ label: 'Health', value: guest.health }, { label: 'Looks', value: npcLooks(life, guest) },
          { label: 'Compatibility', value: guest.bond.compatibility }],
      }),
      actions: event.choices.filter((choice) => event.id !== 'social-affair' || choice.id !== 'space' ||
        visibleConcerns(life, life.social.pendingPerson ?? '').some((entry) => entry.breach?.discovered)).map((choice) => ({
        label: event.id === 'social-dating-match' && person && choice.id === 'slow' ? `Get to Know ${pronounObject(person.gender)}` : choice.label,
        icon: choice.emoji, tone: (person || guest) && choice.id === 'accept' ? 'primary' : undefined,
        disabled: (choice.effects.bank ?? 0) < -life.character.bank ||
          event.id === 'social-support' && choice.id === 'accept' && life.character.bank < 1200,
        destination: event.id === 'graduation-plan' ? choice.id === 'university' ? 'programs' : choice.id === 'workforce' ? 'jobs' : undefined : undefined,
        action: { type: 'choose', event: event.id, choice: choice.id },
      })),
    };
  }

  const notice = life.notices[0];
  const academyOffer = life.sports?.football?.academyOffer;
  if (!notice && !life.pending && academyOffer?.year === life.year) {
    const club = footballClub(academyOffer.club)!;
    const issue = academyOfferIssue(life);
    const respond = (accept: boolean): Action => ({
      type: 'football-academy-offer', club: club.id, year: academyOffer.year, accept,
    });
    return {
      presentation: 'decision', key: `football-academy-offer-${academyOffer.year}-${club.id}`, title: 'Youth Academy Offer',
      category: { label: 'Professional Sports', icon: professionalSports.football.icon },
      text: `${club.name} offered you a place in its youth academy in ${club.city}. You can train alongside school and continue your studies.`,
      profileRows: [{ label: 'Academy', value: `${club.name} Youth Academy` },
        ...(issue ? [{ label: 'Availability', value: issue }] : [])],
      actions: [
        { label: 'Join Academy', icon: 'accept', action: respond(true), disabled: !!issue, destination: 'football-academy' },
        { label: 'Decline Place', icon: 'decline', tone: 'quiet', action: respond(false) },
      ],
    };
  }
  const basketballYouthOffer = life.sports?.basketball?.youthOffer;
  if (!notice && !life.pending && basketballYouthOffer?.year === life.year) {
    const team = basketballTeam(basketballYouthOffer.team)!;
    const issue = basketballYouthOfferIssue(life);
    const respond = (accept: boolean): Action => ({
      type: 'basketball-youth-offer', team: team.id, year: basketballYouthOffer.year, accept,
    });
    return {
      presentation: 'decision', key: `basketball-youth-offer-${basketballYouthOffer.year}-${team.id}`, title: 'Youth Basketball Offer',
      category: { label: 'Professional Sports', icon: professionalSports.basketball.icon },
      text: `${team.name} offered you a place in its youth basketball program in ${team.city}. You can train alongside school and continue your studies.`,
      profileRows: [
        { label: 'Program', value: `${team.name} Youth Program` },
        { label: 'Location', value: team.city },
        { label: 'Development quality', value: `${team.youth}/100` },
        ...(issue ? [{ label: 'Eligibility', value: issue }] : []),
      ],
      actions: [
        { label: 'Join Program', icon: 'accept', action: respond(true), disabled: !!issue, destination: 'basketball-youth' },
        { label: 'Decline Place', icon: 'decline', tone: 'quiet', action: respond(false) },
      ],
    };
  }
  const offer = life.sports?.offer;
  if (!notice && !life.pending && offer && offer.start === life.year) {
    const sport = professionalSports[offer.sport];
    const issue = sportsOfferIssue(life, offer);
    if (offer.sport === 'basketball') {
      const team = basketballTeam(offer.organization)!;
      const league = basketballLeague(team.league)!;
      const revision = basketballOfferRevision(offer);
      const id = basketballOfferId(offer.organization, offer.start);
      const moving = team.city !== life.character.city;
      const offerAction = (accept: boolean): Action => ({ type: 'sports-offer', start: offer.start, revision, accept });
      const negotiate = (years?: number): Action => years === undefined
        ? { type: 'basketball-negotiate', offer: id, revision: 0, request: 'salary' }
        : { type: 'basketball-negotiate', offer: id, revision: 0, request: 'duration', years };
      return {
        presentation: 'decision', key: `${id}:${revision}`,
        title: offer.draftRound ? 'Draft Rookie Contract' : offer.renewal ? 'Contract Renewal' : 'Professional Contract Offer',
        category: { label: 'Professional Sports', icon: sport.icon },
        text: offer.draftRound
          ? `${team.name} selected you in the ${offer.draftRound} round and offered you a professional contract in ${team.city}.` +
            (moving ? ' Accepting moves you to rented housing in the destination city.' : '')
          : offer.renewal ? `${team.name} offered to keep you for another term.` :
            `${team.name} offered you a full-time professional basketball contract in ${team.city}.` +
            (life.career.current ? ' Accepting ends your current job. Its record and any final pay stay in your career history.' : ''),
        profileRows: [
          { label: 'Team', value: `${team.name} · ${team.city}` },
          { label: 'League', value: `${league.name} · ${league.division}` },
          ...(offer.draftRound ? [{ label: 'Draft selection', value: offer.draftRound === 'first' ? 'First Round' : 'Second Round' }] : []),
          { label: 'Position', value: basketballPositionLabel(basketballContractPosition(life, offer)) },
          { label: 'Annual salary', value: money(offer.salary) },
          { label: 'Term', value: `${offer.end - offer.start} ${offer.end - offer.start === 1 ? 'year' : 'years'} · ${offer.start}–${offer.end}` },
          { label: 'Weekly commitment', value: `${sport.contract.weeklyHours} hours` },
          ...(moving ? [{ label: 'Relocation cost', value: money(relocationQuote(life, team.city)) }] : []),
          { label: 'Payment', value: 'Paid after each season. Medical leave reduces pay.' },
          ...(issue ? [{ label: 'Availability', value: issue }] : []),
        ],
        actions: [
          { label: 'Accept Offer', icon: 'accept', action: offerAction(true), disabled: !!issue, destination: 'basketball-career' },
          ...(!revision && !issue ? [
            { label: 'Request Higher Salary', icon: 'bank' as const, action: negotiate() },
            ...basketballContractDurations.filter((length) => length !== offer.end - offer.start).map((length) => ({
              label: `Request ${length}-Year Term`, icon: 'calendar' as const, action: negotiate(length),
            })),
          ] : []),
          { label: 'Decline Offer', icon: 'decline', tone: 'quiet', action: offerAction(false) },
        ],
      };
    }
    const club = footballClub(offer.organization)!;
    const league = footballLeague(club.league)!;
    const revision = footballOfferRevision(offer);
    const id = footballOfferId(offer.organization, offer.start);
    const offerAction = (accept: boolean): Action => ({ type: 'sports-offer', start: offer.start, revision, accept });
    const negotiate = (years?: number): Action => years === undefined ?
      { type: 'sports-negotiate', offer: id, revision: 0, request: 'salary' } :
      { type: 'sports-negotiate', offer: id, revision: 0, request: 'duration', years };
    return {
      presentation: 'decision', key: `${id}:${revision}`, title: offer.renewal ? 'Contract Renewal' : 'Professional Contract Offer',
      category: { label: 'Professional Sports', icon: sport.icon },
      text: offer.renewal ? `${club.name} offered to keep you for another term.` :
        `${club.name} offered you a full-time professional contract in ${club.city}.` +
        (life.career.current ? ' Accepting ends your current job. Its record and any final pay stay in your career history.' : ''),
      profileRows: [
        { label: 'Club', value: `${club.name} · ${club.city}` },
        { label: 'League', value: `${league.name} · ${league.division}` },
        { label: 'Position', value: footballPositionLabel(footballContractPosition(life, offer)) },
        { label: 'Annual salary', value: money(offer.salary) },
        { label: 'Term', value: `${offer.end - offer.start} years · ${offer.start}–${offer.end}` },
        { label: 'Weekly commitment', value: `${sport.contract.weeklyHours} hours` },
        { label: 'Payment', value: 'Paid after each season. Medical leave reduces pay.' },
        ...(issue ? [{ label: 'Availability', value: issue }] : []),
      ],
      actions: [
        { label: 'Accept Offer', icon: 'accept', action: offerAction(true),
          disabled: !!issue, destination: 'football-career' },
        ...(!revision && !issue ? [
          { label: 'Request Higher Salary', icon: 'bank' as const, action: negotiate() },
          ...footballContractDurations.filter((length) => length !== offer.end - offer.start).map((length) => ({
            label: `Request ${length}-Year Term`, icon: 'calendar' as const, action: negotiate(length),
          })),
        ] : []),
        { label: 'Decline Offer', icon: 'decline', tone: 'quiet', action: offerAction(false) },
      ],
    };
  }
  const call = life.sports?.national?.call;
  if (!notice && !life.pending && call?.year === life.year && !call.accepted) {
    const team = nationalFootballTeam(call.country);
    const issue = nationalFootballIssue(life, team.country);
    const answer = (accept: boolean): Action => ({ type: 'football-call-up', country: team.country, year: call.year, accept });
    return {
      presentation: 'decision', key: `football-call:${team.id}:${call.year}`, title: 'National Team Call-Up',
      category: { label: 'Professional Sports', icon: professionalSports.football.icon },
      text: `${team.name} called you up for senior duty at ${footballPositionLabel(call.position)}. ` +
        (life.sports?.national?.represented
          ? 'Participation is resolved with your season.'
          : call.calendar.some(({ qualified }) => qualified)
            ? 'A competitive tournament appearance permanently commits your senior representation; friendly fixtures alone do not.'
            : 'Friendly fixtures earn senior caps without permanently committing your representation.'),
      profileRows: [
        ...call.calendar.map(({ kind, qualified }) => ({ label: competitionName(kind, team.country), value: qualified ? 'Qualified' : 'Did not qualify' })),
        ...(issue ? [{ label: 'Availability', value: issue }] : []),
      ],
      actions: [{ label: 'Accept Call-Up', icon: 'accept', action: answer(true), disabled: !!issue },
        { label: 'Decline Call-Up', icon: 'decline', action: answer(false) }],
    };
  }
  const basketCall = life.sports?.basketball?.national?.call;
  if (!notice && !life.pending && basketCall?.year === life.year && !basketCall.accepted) {
    const team = nationalBasketballTeam(basketCall.country);
    const issue = nationalBasketballIssue(life, team.country);
    const answer = (accept: boolean): Action => ({ type: 'basketball-call-up', country: team.country, year: basketCall.year, accept });
    return {
      presentation: 'decision', key: `basketball-call:${team.id}:${basketCall.year}`, title: 'National Basketball Call-Up',
      category: { label: 'Professional Sports', icon: professionalSports.basketball.icon },
      text: `${team.name} called you up for senior basketball duty at ${basketballPositionLabel(basketCall.position)}. ` +
        (life.sports?.basketball?.national?.represented
          ? 'Participation is resolved with your season.'
          : basketCall.calendar.some(({ qualified }) => qualified)
            ? 'A competitive tournament appearance permanently commits your senior basketball representation; international windows alone do not.'
            : 'International windows earn senior appearances without permanently committing your representation.'),
      profileRows: [
        ...basketCall.calendar.map(({ kind, qualified }) => ({
          label: basketballCompetitionName(kind, team.country),
          value: qualified ? 'Qualified' : 'Did not qualify',
        })),
        ...(issue ? [{ label: 'Availability', value: issue }] : []),
      ],
      actions: [
        { label: 'Accept Call-Up', icon: 'accept', action: answer(true), disabled: !!issue },
        { label: 'Decline Call-Up', icon: 'decline', action: answer(false) },
      ],
    };
  }
  if (!notice) return;
  const entry = life.journal[notice.entry]!;
  const dismiss = { type: 'acknowledge-event', entry: notice.entry } as const;
  const detail = notice.details;
  if (detail?.kind === 'medical-care') {
    const condition = life.illnesses.find((item) => item.patient === playerPatient && caseId(item) === detail.caseId);
    const care = condition && !life.character.causeOfDeath ? recommendedCare(life, condition) : undefined;
    const option = care?.option;
    const alternative = care?.alternative;
    const choice = option?.action.type === 'medical' && option.action.visit.service === 'plan' ? undefined : option;
    const reply = (response: Extract<Action, { type: 'respond-medical' }>['response']): Action =>
      ({ type: 'respond-medical', entry: notice.entry, response });
    const profileRows = condition ? [
      { label: condition.diagnosis === 'diagnosed' ? 'Diagnosis' : 'Symptoms', value: illnessName(condition) },
      { label: 'Severity', value: illnessSeverity(condition) },
      { label: 'Current status', value: illnessStatus(condition) },
      ...(entry.changes.bank ? [{ label: 'Paid for this visit', value: money(-entry.changes.bank) }] : []),
      ...(option ? careCostRows(option) : []),
      ...(alternative ? careCostRows(alternative, 'Therapy · ') : []),
    ] : undefined;
    return {
      key: `notice-${notice.entry}`, title: notice.title, category: { ...categories.health, label: 'Healthcare' }, profileRows,
      text: [entry.text, care?.summary, option?.issue, alternative?.issue && `Therapy: ${alternative.issue}`].filter(Boolean).join(' '),
      ...(choice ? { presentation: 'decision' as const, dismiss: reply('later') }
        : { presentation: 'outcome' as const, dismiss, resultBars: statResultBars(life, entry.changes) }),
      actions: choice ? [
        { label: choice.label, icon: 'medical', action: reply('accept'), disabled: !!choice.issue, tone: 'primary' },
        ...(alternative ? [{ label: alternative.label, icon: 'thoughts' as const, action: reply('alternative'), disabled: !!alternative.issue }] : []),
        { label: 'Decide Later', icon: 'calendar', action: reply('later'), tone: 'quiet' },
        { label: 'Decline', icon: 'decline', action: reply('decline'), tone: 'quiet' },
      ] : [{ label: 'Continue', icon: 'next', action: dismiss }],
    };
  }
  if (detail?.kind === 'casual-followup') {
    const person = findContact(life, detail.person);
    const answer = (response: CasualResponse): Action => ({ type: 'respond-casual', entry: notice.entry, response });
    return {
      key: `notice-${notice.entry}`, title: notice.title, titleIcon: 'rose', text: entry.text, category: loveCategory,
      ...(person && { special: 'match', portrait: { gender: person.gender, appearance: person.appearance, name: person.name,
        age: person.age, role: `${en.age(person.age)} · ${genderLabels[person.gender]} · ${person.occupation}` } }),
      ...(life.character.causeOfDeath || !person?.alive
        ? { presentation: 'outcome' as const, dismiss } : { presentation: 'decision' as const }),
      actions: life.character.causeOfDeath || !person?.alive ? [{ label: 'Continue', icon: 'next', action: dismiss }] : [
        { label: 'Stay in Touch', icon: 'phone', action: answer('keep-in-touch'), tone: 'primary' },
        { label: 'Remain Acquaintances', icon: 'person', action: answer('acquaintances') },
        { label: 'Express Romantic Interest', icon: 'rose', action: answer('romantic-interest'),
          disabled: !matchesDeclaredLoveInterest(life, person.gender) },
        ...(life.character.age >= adultMinimumAge && person.age >= adultMinimumAge &&
            !isFamily(life, person.id) && !activeFwbFor(life, person.id)
          ? [{
              label: 'Suggest FWB (21+)',
              icon: 'fire' as const,
              action: answer('fwb'),
              disabled: !matchesDeclaredLoveInterest(life, person.gender),
            }]
          : []),
        { label: 'End Communication', icon: 'exit', action: answer('end-contact') },
      ],
    };
  }
  if (detail?.kind === 'adult-drama') {
    const person = detail.person ? findContact(life, detail.person) : undefined;
    const reply = (choice: 'primary' | 'secondary' | 'dismiss'): Action => ({
      type: 'respond-adult-drama',
      entry: notice.entry,
      choice,
    });
    if (detail.drama === 'fwb-feelings') {
      return {
        key: `notice-${notice.entry}`,
        title: notice.title,
        titleIcon: 'fire',
        text: entry.text,
        category: { label: 'After Dark (21+)', icon: 'cocktail' as const },
        ...(person && {
          special: 'match' as const,
          portrait: {
            gender: person.gender,
            appearance: person.appearance,
            name: person.name,
            age: person.age,
            role: `${en.age(person.age)} · FWB Partner`,
          },
        }),
        ...(life.character.causeOfDeath || !person?.alive
          ? { presentation: 'outcome' as const, dismiss }
          : { presentation: 'decision' as const }),
        actions: life.character.causeOfDeath || !person?.alive
          ? [{ label: 'Continue', icon: 'next', action: dismiss }]
          : [
              { label: 'Date Officially', icon: 'rose', action: reply('primary'), tone: 'primary' },
              { label: 'Keep It Casual', icon: 'fire', action: reply('secondary') },
              { label: 'End FWB', icon: 'exit', action: reply('dismiss'), tone: 'quiet' },
            ],
      };
    }
    if (detail.drama === 'fwb-cohabit-invite') {
      const fwb = detail.person ? activeFwbFor(life, detail.person) : undefined;
      const alreadyLivingTogether = Boolean(fwb?.livingTogether || activeCohabitingFwb(life));
      const unavailable = Boolean(life.character.causeOfDeath || !person?.alive || !fwb || alreadyLivingTogether);
      return {
        key: `notice-${notice.entry}`,
        title: notice.title,
        titleIcon: 'home',
        text: alreadyLivingTogether && person
          ? `You are already living together with ${person.name}.`
          : entry.text,
        category: { label: 'After Dark (21+)', icon: 'cocktail' as const },
        ...(person && {
          special: 'match' as const,
          portrait: {
            gender: person.gender,
            appearance: person.appearance,
            name: person.name,
            age: person.age,
            role: `${en.age(person.age)} · FWB Partner`,
          },
        }),
        ...(unavailable
          ? { presentation: 'outcome' as const, dismiss }
          : { presentation: 'decision' as const }),
        actions: unavailable
          ? [{ label: 'Continue', icon: 'next', action: dismiss }]
          : [
              { label: 'Move in (they cover all costs)', icon: 'home', action: reply('primary'), tone: 'primary' },
              { label: 'Host them at my place instead', icon: 'key', action: reply('secondary') },
              { label: 'Keep separate places', icon: 'decline', action: reply('dismiss'), tone: 'quiet' },
            ],
      };
    }
    if (detail.drama === 'after-hours-party') {
      const unavailable = Boolean(life.character.causeOfDeath);
      return {
        key: `notice-${notice.entry}`,
        title: notice.title,
        titleIcon: 'cocktail',
        text: entry.text,
        category: { label: 'After Dark (21+)', icon: 'cocktail' as const },
        ...(unavailable
          ? { presentation: 'outcome' as const, dismiss }
          : { presentation: 'decision' as const }),
        actions: unavailable
          ? [{ label: 'Continue', icon: 'next', action: dismiss }]
          : [
              { label: 'Midnight Skinny-Dipping', icon: 'fire', action: reply('primary'), tone: 'primary' },
              { label: 'Slip Away to VIP Suite', icon: 'rose', action: reply('secondary') },
              { label: 'Keep Champagne Flowing', icon: 'cocktail', action: reply('dismiss'), tone: 'quiet' },
            ],
      };
    }
    if (detail.drama === 'fwb-cohabit-night') {
      const scene = fwbCohabitScenes[(detail.scene ?? 0) % fwbCohabitScenes.length]!;
      return {
        key: `notice-${notice.entry}`,
        title: notice.title,
        titleIcon: 'fire',
        text: entry.text,
        category: { label: 'After Dark (21+)', icon: 'cocktail' as const },
        ...(person && {
          special: 'match' as const,
          portrait: {
            gender: person.gender,
            appearance: person.appearance,
            name: person.name,
            age: person.age,
            role: `${en.age(person.age)} · Living Together (FWB)`,
          },
        }),
        ...(life.character.causeOfDeath || !person?.alive
          ? { presentation: 'outcome' as const, dismiss }
          : { presentation: 'decision' as const }),
        actions: life.character.causeOfDeath || !person?.alive
          ? [{ label: 'Continue', icon: 'next', action: dismiss }]
          : [
              { label: scene.primaryLabel, icon: 'fire', action: reply('primary'), tone: 'primary' },
              { label: scene.secondaryLabel, icon: 'rose', action: reply('secondary') },
              { label: scene.dismissLabel, icon: 'rest', action: reply('dismiss'), tone: 'quiet' },
            ],
      };
    }
    return {
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: 'sparkle',
      text: entry.text,
      category: { label: 'After Dark (21+)', icon: 'cocktail' as const },
      ...(life.character.causeOfDeath
        ? { presentation: 'outcome' as const, dismiss }
        : { presentation: 'decision' as const }),
      actions: life.character.causeOfDeath
        ? [{ label: 'Continue', icon: 'next', action: dismiss }]
        : [
            { label: 'Own It (+Allure)', icon: 'sparkle', action: reply('primary'), tone: 'primary' },
            { label: 'Go Low-Key (-Stigma)', icon: 'key', action: reply('secondary') },
            { label: 'Ignore It', icon: 'next', action: reply('dismiss'), tone: 'quiet' },
          ],
    };
  }
  if (detail?.kind === 'fame-crisis') {
    const fixerFee = crisisPrCost(life);
    const reply = (choice: 'apology' | 'clap-back' | 'pr-fixer'): Action => ({
      type: 'respond-fame-crisis',
      entry: notice.entry,
      choice,
    });
    return {
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: 'megaphone',
      text: entry.text,
      category: { label: 'Entertainment', icon: 'star' as const },
      ...(life.character.causeOfDeath || !life.fame
        ? { presentation: 'outcome' as const, dismiss }
        : { presentation: 'decision' as const }),
      actions: life.character.causeOfDeath || !life.fame
        ? [{ label: 'Continue', icon: 'next', action: dismiss }]
        : [
            { label: 'Issue Apology (-Scandal)', icon: 'thanks', action: reply('apology'), tone: 'primary' },
            { label: 'Clap Back (+Hype)', icon: 'fire', action: reply('clap-back') },
            {
              label: `Hire PR Fixer (${money(fixerFee)})`,
              icon: 'bank',
              action: reply('pr-fixer'),
              disabled: life.character.bank < fixerFee,
            },
          ],
    };
  }
  const death = detail?.kind === 'death' ? detail : notice.title === 'End of Life' && life.character.causeOfDeath ?
    { person: 'self', age: life.character.age, role: 'Your Character', cause: life.character.causeOfDeath } : undefined;
  if (death) {
    const player = death.person === 'self';
    const person = player ? life.character : findContact(life, death.person);
    if (person) {
      const name = 'name' in person ? person.name : characterName(person);
      const response = (response: 'honor' | 'skip' | 'surprise'): Action => ({ type: 'respond-death', entry: notice.entry, response });
      return {
        presentation: player || life.character.causeOfDeath ? 'notice' : 'decision',
        key: `notice-${notice.entry}`, title: notice.title, special: 'death', category: categories[entry.category], cause: death.cause,
        portrait: { gender: person.gender, appearance: person.appearance, name, age: death.age, role: death.role },
        text: player ? `Your life ended at age ${death.age}.` : `${name} passed away at age ${death.age}.`,
        actions: player ? [
          { label: 'View Life Summary', icon: 'history', tone: 'primary', action: dismiss, destination: 'summary' },
          { label: 'Review Life Journal', icon: 'life', action: dismiss, destination: 'journal' },
        ] : life.character.causeOfDeath ? [{ label: 'Continue', icon: 'next', tone: 'primary', action: dismiss }] : [
          { label: person.city === life.character.city ? 'Attend Funeral' : 'Send Condolences', icon: 'remembrance', tone: 'primary', action: response('honor') },
          { label: 'Skip Funeral', icon: 'decline', action: response('skip') },
          { label: 'Surprise Me', icon: 'random', tone: 'quiet', action: response('surprise') },
        ],
      };
    }
  }
  if (detail?.kind === 'divorce-settlement') {
    const pending = life.social.pendingDivorce;
    const person = findContact(life, detail.person);
    const unavailable = Boolean(life.character.causeOfDeath || !pending || pending.person !== detail.person);
    const retainer = pending ? Math.max(150_000, Math.round(pending.claim * 0.06)) : 0;
    return {
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: 'court',
      text: entry.text,
      category: { label: 'Divorce Settlement', icon: 'court' as const },
      ...(person && {
        special: 'match' as const,
        portrait: {
          gender: person.gender,
          appearance: person.appearance,
          name: person.name,
          age: person.age,
          role: `${en.age(person.age)} · Former Spouse`,
        },
      }),
      ...(unavailable
        ? { presentation: 'outcome' as const, dismiss }
        : { presentation: 'decision' as const }),
      actions: unavailable
        ? [{ label: 'Continue', icon: 'next', action: dismiss }]
        : [
            { label: `Settle (${money(pending!.claim)})`, icon: 'bank', action: { type: 'divorce-settlement', choice: 'settle' }, tone: 'primary' },
            { label: `Hire Elite Lawyer (${money(retainer)})`, icon: 'court', action: { type: 'divorce-settlement', choice: 'lawyer' } },
            { label: 'Fight in Court', icon: 'warning', action: { type: 'divorce-settlement', choice: 'fight' }, tone: 'quiet' },
          ],
    };
  }
  if (detail?.kind === 'space-dilemma') {
    const unavailable = Boolean(life.character.causeOfDeath || !life.space?.active);
    const reply = (choice: 'primary' | 'secondary' | 'dismiss'): Action => ({
      type: 'space-dilemma',
      dilemma: detail.dilemma,
      choice,
    });
    const labels: Record<typeof detail.dilemma, readonly [string, string, string]> = {
      'solar-flare': ['Manual Power Override (High Risk)', 'Engage Shielded Backup', 'Abort & Early De-Orbit'],
      'oxygen-leak': ['EVA Bulkhead Patch (High Risk)', 'Seal Sector & Reroute Air', 'Emergency Capsule Return'],
      'orbital-signal': ['Publish Global Telemetry', 'Deliver Classified Report to HQ', 'Log & Continue Monitoring'],
    };
    const [p, s, d] = labels[detail.dilemma];
    return {
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: 'rocket',
      text: entry.text,
      category: { label: 'Space Agency', icon: 'rocket' as const },
      ...(unavailable
        ? { presentation: 'outcome' as const, dismiss }
        : { presentation: 'decision' as const }),
      actions: unavailable
        ? [{ label: 'Continue', icon: 'next', action: dismiss }]
        : [
            { label: p, icon: 'trophy', action: reply('primary'), tone: 'primary' },
            { label: s, icon: 'shield', action: reply('secondary') },
            { label: d, icon: 'decline', action: reply('dismiss'), tone: 'quiet' },
          ],
    };
  }
  if (detail?.kind === 'paparazzi-encounter') {
    const unavailable = Boolean(life.character.causeOfDeath || !life.fame);
    return {
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: 'star',
      text: entry.text,
      category: { label: 'Celebrity Press', icon: 'star' as const },
      ...(unavailable
        ? { presentation: 'outcome' as const, dismiss }
        : { presentation: 'decision' as const }),
      actions: unavailable
        ? [{ label: 'Continue', icon: 'next', action: dismiss }]
        : [
            { label: 'Smile & Wave', icon: 'star', action: { type: 'brand-paparazzi', choice: 'smile' }, tone: 'primary' },
            { label: 'Drop a Spicy Quote', icon: 'fire', action: { type: 'brand-paparazzi', choice: 'spicy-quote' } },
            { label: 'Snap at Paparazzi', icon: 'warning', action: { type: 'brand-paparazzi', choice: 'snap' }, tone: 'quiet' },
          ],
    };
  }
  if (detail?.kind === 'enjoyment') {
    const scores = detail.scores.map(({ person, value }) => ({
      key: person,
      value,
      label: person === 'self' ? 'Your Enjoyment' : `${findContact(life, person)?.name ?? 'Guest'}’s Enjoyment`,
    }));
    const resultBars = detail.scores.map(({ person, value }) => {
      const shortLabel = detail.scores.length === 1 && person === 'self'
        ? 'Enjoyment'
        : person === 'self'
          ? 'Your Enjoyment'
          : `${findContact(life, person)?.name.split(' ')[0] ?? 'Guest'}’s Enjoyment`;
      return makeResultBar(person, shortLabel, value, { kind: 'score' });
    });
    const resultContext = resolveResultContext(notice, entry);
    return {
      presentation: 'outcome', key: `notice-${notice.entry}`, title: notice.title, special: 'enjoyment', text: entry.text, category: categories[entry.category],
      enjoyment: scores,
      ...(resultContext ? { resultContext } : {}),
      resultBars,
      dismiss, actions: [{ label: 'Continue', icon: 'next', tone: 'primary', action: dismiss }],
    };
  }
  if (detail?.kind === 'pet-interaction') {
    const pet = petForId(life, detail.pet);
    const breed = pet ? petBreedFor(pet.breedId) : undefined;
    const petIdentity = pet && breed ? {
      id: pet.id,
      name: pet.name,
      role: `${petBreedDisplayName(breed, pet.variant)} · ${petLifeStage(life, pet)}`,
      species: pet.species,
      breedId: pet.breedId,
      sex: pet.sex,
      variant: pet.variant,
    } : undefined;
    const rows: { label: string; value: string }[] = [];
    if (detail.happiness && detail.happiness.after !== detail.happiness.before) {
      rows.push({
        label: 'Happiness',
        value: `${detail.happiness.before}% → ${detail.happiness.after}% (${resultChange(detail.happiness.after - detail.happiness.before)})`,
      });
    }
    if (detail.training && detail.training.after !== detail.training.before) {
      rows.push({
        label: `Training · ${detail.training.behavior}`,
        value: `${detail.training.before}% → ${detail.training.after}% (${resultChange(detail.training.after - detail.training.before)})`,
      });
    }
    const playerChanges = Object.entries(entry.changes)
      .filter(([, amount]) => amount !== 0)
      .map(([key, amount]) => key === 'bank'
        ? { label: 'Bank balance', value: `${amount > 0 ? '+' : ''}${money(amount)}` }
        : { label: statLabels[key as Stat], value: resultChange(amount) });
    const resultBars: ActivityResultBar[] = [];
    const seenPetLabels = new Set<string>();
    const pushPetBar = (
      key: string,
      label: string,
      value: number,
      options?: { kind?: ActivityResultBarKind; inverted?: boolean; delta?: number },
    ) => {
      const normalized = label.toLowerCase();
      if (seenPetLabels.has(normalized)) return;
      seenPetLabels.add(normalized);
      resultBars.push(makeResultBar(key, label, value, options));
    };
    if (detail.training && detail.training.after !== detail.training.before) {
      pushPetBar('training', 'Training', detail.training.after, { kind: 'attribute', delta: detail.training.after - detail.training.before });
    }
    if (detail.relationship.after !== detail.relationship.before || resultBars.length === 0) {
      pushPetBar('relationship', 'Relationship', detail.relationship.after, { kind: 'score', delta: detail.relationship.after - detail.relationship.before });
    }
    if (detail.happiness && detail.happiness.after !== detail.happiness.before && resultBars.length < 3) {
      pushPetBar('happiness', 'Happiness', detail.happiness.after, { kind: 'attribute', delta: detail.happiness.after - detail.happiness.before });
    }
    for (const stat of resultStatOrder) {
      if (resultBars.length >= 3) break;
      const delta = entry.changes[stat];
      if (typeof delta !== 'number' || delta === 0) continue;
      const actual = life.character.attributes[stat];
      if (typeof actual !== 'number') continue;
      pushPetBar(`stat-${stat}`, statLabels[stat], actual, { kind: 'attribute', inverted: stat === 'stress', delta });
    }
    const resultContext = resolveResultContext(notice, entry);
    return {
      presentation: 'outcome', key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: petInteractionIcons[detail.interaction],
      text: entry.text,
      category: { label: 'Pets', icon: 'pet' },
      ...(petIdentity ? { petIdentity } : {}),
      petResult: { relationship: detail.relationship, rows },
      ...(playerChanges.length ? { playerChanges } : {}),
      ...(resultContext ? { resultContext } : {}),
      resultBars,
      dismiss,
      actions: [{ label: 'Continue', icon: 'next', tone: 'primary', action: dismiss }],
    };
  }
  if (detail?.kind === 'birth' || detail?.kind === 'wedding-names' || detail?.kind === 'driving-lesson' || detail?.kind === 'car-gift' || detail?.kind === 'motorcycle-gift') {
    const person = findContact(life, detail.person);
    if (person) {
      const select = (label: string, icon: Emoji, response: FamilyResponse, tone?: 'primary' | 'quiet') =>
        ({ label, icon, action: { type: 'respond-family', entry: notice.entry, response } as const, tone });
      const actions: EventPopup['actions'] = [];
      let text = entry.text;
      let role = en.age(person.age);
      let icon: Emoji = 'car';
      let vehicleGift: EventPopup['vehicleGift'];
      if (detail.kind === 'car-gift' || detail.kind === 'motorcycle-gift') {
        const motorcycle = detail.kind === 'motorcycle-gift';
        const listing = assetById.get(detail.vehicle);
        icon = motorcycle ? 'motorcycle' : 'car';
        role = person.role;
        if (listing) {
          vehicleGift = {
            listingId: listing.id,
            name: listing.name,
            value: money(detail.price),
            condition: 100,
            giver: person.name,
          };
        }
        actions.push(select(motorcycle ? 'Accept the motorcycle' : 'Accept the car', icon, motorcycle ? 'accept-motorcycle' : 'accept-car', 'primary'));
        actions.push(select('Politely decline', 'decline', motorcycle ? 'decline-motorcycle' : 'decline-car', 'quiet'));
      } else if (detail.kind === 'birth') {
        icon = 'baby';
        role = `Newborn · ${genderLabels[person.gender]}`;
        const parents = birthParents(life, person.id);
        text = parents.length === 1 ? `${entry.text} Confirm the baby’s surname.` : 'Choose which parent’s surname the baby will take.';
        for (const [index, parent] of parents.entries()) {
          const lastName = surname(life, parent.id);
          if (!lastName) continue;
          const owner = parent.label === 'You' ? 'Your' : `${parent.label}’s`;
          actions.push(select(`${owner} Surname · ${lastName}`, 'custom', index === 0 ? 'first' : 'second', actions.length ? undefined : 'primary'));
        }
        if (!actions.length) {
          text = entry.text;
          actions.push({ label: 'Continue', icon: 'next', action: dismiss, tone: 'primary' });
        }
      } else if (detail.kind === 'wedding-names') {
        icon = 'ring';
        role = 'Spouse';
        text += ' What surnames will we use after the wedding?';
        const spouseSurname = surname(life, person.id);
        if (spouseSurname !== life.character.lastName) {
          if (spouseSurname) actions.push(select(`Take Their Surname · ${spouseSurname}`, 'ring', 'first', 'primary'));
          if (life.character.lastName) actions.push(select(`They Take My Surname · ${life.character.lastName}`, 'custom', 'second'));
        }
        actions.push(select('Keep Our Names', 'accept', 'keep', actions.length ? 'quiet' : 'primary'));
      } else {
        const lessonAsset = life.property.owned.find(({ ownershipId }) => ownershipId === detail.asset);
        const lessonMotorcycle = lessonAsset ? assetById.get(lessonAsset.id)?.kind === 'motorcycles' : false;
        icon = lessonMotorcycle ? 'motorcycle' : 'car';
        const issue = drivingIssue(life, { type: 'family-driving', mode: 'teach', person: person.id, asset: detail.asset }, true);
        if (issue) text += ` ${issue}`;
        else actions.push(select(lessonMotorcycle ? 'Teach to Ride' : 'Teach Them', icon, 'teach', 'primary'));
        actions.push(select('Maybe Later', 'decline', 'later', 'quiet'));
      }
      return {
        presentation: !life.character.causeOfDeath && actions.some(({ action }) => action.type === 'respond-family') ? 'decision' : 'notice',
        key: `notice-${notice.entry}`, title: notice.title, text, special: 'family',
        category: detail.kind === 'wedding-names' ? { label: 'Love', icon } : { label: 'Family', icon },
        portrait: { gender: person.gender, appearance: person.appearance, name: person.name, age: detail.kind === 'birth' ? 0 : person.age, role },
        ...(vehicleGift ? { vehicleGift } : {}),
        actions: life.character.causeOfDeath ? [{ label: 'Continue', icon: 'next', action: dismiss, tone: 'primary' }] : actions };
    }
  }
  if (notice.details?.kind === 'sports-award') {
    const detail = notice.details;
    return {
      presentation: 'decision',
      key: `notice-${notice.entry}`,
      title: detail.award,
      titleIcon: 'trophy',
      text: entry.text,
      category: { label: 'Sports', icon: 'trophy' },
      actions: [
        { label: 'Pawn the trophy', icon: 'bank', action: { type: 'respond-sports-award', entry: notice.entry, choice: 'pawn' } },
        { label: 'Accept it graciously', icon: 'accept', action: { type: 'respond-sports-award', entry: notice.entry, choice: 'accept' } },
        { label: 'Refuse the award', icon: 'decline', action: { type: 'respond-sports-award', entry: notice.entry, choice: 'refuse' } },
      ],
    };
  }
  if (notice.details?.kind === 'politics-dilemma') {
    const { dilemma } = notice.details;
    const actions: EventPopup['actions'] = dilemma === 'bribe'
      ? [
        { label: 'Pocket the bribe quietly', icon: 'bank', action: { type: 'politics-dilemma', dilemma, choice: 'primary' } },
        { label: 'Report to authorities', icon: 'court', action: { type: 'politics-dilemma', dilemma, choice: 'secondary' } },
        { label: 'Refuse and walk away', icon: 'decline', action: { type: 'politics-dilemma', dilemma, choice: 'tertiary' } },
      ]
      : dilemma === 'conflict-of-interest'
        ? [
          { label: 'Recuse from related tenders', icon: 'accept', action: { type: 'politics-dilemma', dilemma, choice: 'primary' } },
          { label: 'Quietly steer contract to my firm', icon: 'bank', action: { type: 'politics-dilemma', dilemma, choice: 'secondary' } },
          { label: 'Defend my dual role on TV', icon: 'megaphone', action: { type: 'politics-dilemma', dilemma, choice: 'tertiary' } },
        ]
        : dilemma === 'crisis'
          ? [
            { label: 'Approve emergency relief', icon: 'health', action: { type: 'politics-dilemma', dilemma, choice: 'primary' } },
            { label: 'Form an economic committee', icon: 'work', action: { type: 'politics-dilemma', dilemma, choice: 'secondary' } },
            { label: 'Blame the opposition', icon: 'megaphone', action: { type: 'politics-dilemma', dilemma, choice: 'tertiary' } },
          ]
          : [
            { label: 'Fight the removal vote', icon: 'court', action: { type: 'politics-dilemma', dilemma, choice: 'primary' } },
            { label: 'Resign before the vote', icon: 'exit', action: { type: 'politics-dilemma', dilemma, choice: 'secondary' } },
          ];
    return {
      presentation: 'decision',
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: dilemma === 'bribe' ? 'bank' : dilemma === 'impeachment' ? 'court' : 'leadership',
      text: entry.text,
      category: { label: 'Politics', icon: 'court' },
      actions,
    };
  }
  if (notice.details?.kind === 'syndicate-dilemma') {
    const { dilemma } = notice.details;
    const actions: EventPopup['actions'] = dilemma === 'turf-war'
      ? [
        { label: 'Fight back head-on', icon: 'fist', action: { type: 'syndicate-dilemma', dilemma, choice: 'primary' } },
        { label: 'Broker a paid truce', icon: 'bank', action: { type: 'syndicate-dilemma', dilemma, choice: 'secondary' } },
        { label: 'Retreat & slip away', icon: 'exit', action: { type: 'syndicate-dilemma', dilemma, choice: 'tertiary' } },
      ]
      : dilemma === 'suspected-rat'
        ? [
          { label: 'Prove my loyalty', icon: 'accept', action: { type: 'syndicate-dilemma', dilemma, choice: 'primary' } },
          { label: 'Pin suspicion on a rival', icon: 'fire', action: { type: 'syndicate-dilemma', dilemma, choice: 'secondary' } },
          { label: 'Stay silent', icon: 'next', action: { type: 'syndicate-dilemma', dilemma, choice: 'tertiary' } },
        ]
        : [
          { label: 'Hire elite defense & payoffs', icon: 'bank', action: { type: 'syndicate-dilemma', dilemma, choice: 'primary' } },
          { label: 'Flip for witness protection', icon: 'court', action: { type: 'syndicate-dilemma', dilemma, choice: 'secondary' } },
          { label: 'Lay low & absorb seizure', icon: 'exit', action: { type: 'syndicate-dilemma', dilemma, choice: 'tertiary' } },
        ];
    return {
      presentation: 'decision',
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: dilemma === 'police-raid' ? 'court' : 'fist',
      text: entry.text,
      category: { label: 'Syndicate', icon: 'fist' },
      actions,
    };
  }
  if (notice.details?.kind === 'service-dilemma') {
    const { dilemma } = notice.details;
    const isAgency = dilemma === 'double-agent' || dilemma === 'blown-cover';
    const actions: EventPopup['actions'] = dilemma === 'deployment-crisis'
      ? [
        { label: 'Lead the charge', icon: 'medal', action: { type: 'service-dilemma', dilemma, choice: 'primary' } },
        { label: 'Hold formation', icon: 'shield', action: { type: 'service-dilemma', dilemma, choice: 'secondary' } },
        { label: 'Call air support', icon: 'vacation', action: { type: 'service-dilemma', dilemma, choice: 'tertiary' } },
      ]
      : dilemma === 'command-order'
        ? [
          { label: 'Obey orders', icon: 'accept', action: { type: 'service-dilemma', dilemma, choice: 'primary' } },
          { label: 'Question quietly', icon: 'talk', action: { type: 'service-dilemma', dilemma, choice: 'secondary' } },
          { label: 'Report to inspector', icon: 'court', action: { type: 'service-dilemma', dilemma, choice: 'tertiary' } },
        ]
        : dilemma === 'agency-recruit'
          ? [
            { label: 'Accept covert transfer', icon: 'spy', action: { type: 'service-dilemma', dilemma, choice: 'primary' } },
            { label: 'Stay with my unit', icon: 'shield', action: { type: 'service-dilemma', dilemma, choice: 'secondary' } },
          ]
          : dilemma === 'double-agent'
            ? [
              { label: 'Accept bribe & leak file', icon: 'bank', action: { type: 'service-dilemma', dilemma, choice: 'primary' } },
              { label: 'Feed forged intel (double-cross)', icon: 'spy', action: { type: 'service-dilemma', dilemma, choice: 'secondary' } },
              { label: 'Report handler to HQ', icon: 'accept', action: { type: 'service-dilemma', dilemma, choice: 'tertiary' } },
            ]
            : [
              { label: 'Slip away silently', icon: 'exit', action: { type: 'service-dilemma', dilemma, choice: 'primary' } },
              { label: 'Neutralize the threat', icon: 'fist', action: { type: 'service-dilemma', dilemma, choice: 'secondary' } },
              { label: 'Request HQ extraction', icon: 'vacation', action: { type: 'service-dilemma', dilemma, choice: 'tertiary' } },
            ];
    return {
      presentation: 'decision',
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: isAgency ? 'spy' : 'medal',
      text: entry.text,
      category: isAgency ? { label: 'Secret Agency', icon: 'spy' } : { label: 'Military', icon: 'medal' },
      actions,
    };
  }
  if (notice.details?.kind === 'royal-dilemma') {
    const { dilemma } = notice.details;
    const actions: EventPopup['actions'] = dilemma === 'royal-scandal'
      ? [
        { label: 'Issue formal apology', icon: 'accept', action: { type: 'royalty-dilemma', dilemma, choice: 'primary' } },
        { label: 'Deny & sue tabloids', icon: 'court', action: { type: 'royalty-dilemma', dilemma, choice: 'secondary' } },
        { label: 'Laugh it off boldly', icon: 'sparkle', action: { type: 'royalty-dilemma', dilemma, choice: 'tertiary' } },
      ]
      : dilemma === 'palace-intrigue'
        ? [
          { label: 'Outmaneuver diplomatically', icon: 'thoughts', action: { type: 'royalty-dilemma', dilemma, choice: 'primary' } },
          { label: 'Strip court privileges', icon: 'crown', action: { type: 'royalty-dilemma', dilemma, choice: 'secondary' } },
          { label: 'Host a unity summit', icon: 'support', action: { type: 'royalty-dilemma', dilemma, choice: 'tertiary' } },
        ]
        : dilemma === 'public-protest'
          ? [
            { label: 'Donate stipend to charity', icon: 'gift', action: { type: 'royalty-dilemma', dilemma, choice: 'primary' } },
            { label: 'Address the nation live', icon: 'megaphone', action: { type: 'royalty-dilemma', dilemma, choice: 'secondary' } },
            { label: 'Ignore the crowd', icon: 'decline', action: { type: 'royalty-dilemma', dilemma, choice: 'tertiary' } },
          ]
          : [
            { label: 'Accept the Crown', icon: 'crown', action: { type: 'royalty-dilemma', dilemma, choice: 'primary' } },
            { label: 'Remain Royal Heir', icon: 'decline', action: { type: 'royalty-dilemma', dilemma, choice: 'secondary' } },
          ];
    return {
      presentation: 'decision',
      key: `notice-${notice.entry}`,
      title: notice.title,
      titleIcon: 'crown',
      text: entry.text,
      category: { label: 'Royalty', icon: 'crown' },
      actions,
    };
  }
  if (notice.title === 'Famous') {
    const fameValue = notice.meter?.value ?? life.fame?.fame ?? 25;
    return {
      presentation: 'notice',
      key: `notice-${notice.entry}`,
      title: 'Famous',
      titleIcon: 'star',
      text: entry.text,
      category: { label: 'Fame', icon: 'star' },
      resultBars: [makeResultBar('fame', 'Fame', fameValue, { kind: 'score' })],
      dismiss,
      actions: [{ label: 'OK', icon: 'accept', tone: 'primary', action: dismiss }],
    };
  }
  if (notice.title === 'Pregnancy') {
    return { presentation: 'outcome', key: `notice-${notice.entry}`, title: notice.title, text: entry.text, special: 'family',
      category: { label: 'Family', icon: 'pregnancy' }, dismiss, actions: [{ label: 'Continue', icon: 'next', tone: 'primary', action: dismiss }] };
  }
  const nightlifeResult = entry.category === 'community' && Object.values(nightlife).some(({ title }) => title === notice.title);
  const fatigueRecovery = notice.title === 'Time to Rest' && !!entry.changes.energy;
  const bodyResult = entry.category === 'life' && bodyResultTitles.has(notice.title);
  const resultBars: ActivityResultBar[] = [];
  const seenLabels = new Set<string>();
  const pushBar = (
    key: string,
    label: string,
    value: number,
    options?: { kind?: ActivityResultBarKind; inverted?: boolean; delta?: number },
  ) => {
    const normalized = label.toLowerCase();
    if (seenLabels.has(normalized)) return;
    seenLabels.add(normalized);
    resultBars.push(makeResultBar(key, label, value, options));
  };
  const rawMeter = notice.meter && notice.meter.label !== 'Energy' && (!bodyResult || notice.meter.change !== 0) ? notice.meter : undefined;
  const meterKind: ActivityResultBarKind | undefined = rawMeter
    ? (absoluteScoreTerms.test(rawMeter.label) || showcaseNoticeTitles.has(notice.title) ? 'score' : 'attribute')
    : undefined;
  const activeMeter = rawMeter && (meterKind === 'score' || rawMeter.change !== 0) ? rawMeter : undefined;
  const meterKey = activeMeter?.label.toLowerCase();
  if (notice.title === 'Time With Everyone') {
    for (const rel of notice.relationships ?? []) {
      const label = findContact(life, rel.person)?.name ?? 'Relationship';
      resultBars.push(makeResultBar(rel.person, label, rel.after, { kind: 'score', delta: rel.after - rel.before || undefined }));
    }
  } else if (notice.relationships?.length === 1) {
    const rel = notice.relationships[0]!;
    if (activeMeter && !bondKeySet.has(meterKey!)) {
      pushBar('meter', activeMeter.label, activeMeter.value, { kind: meterKind, delta: activeMeter.change });
    }
    pushBar(rel.person, 'Relationship', rel.after, { kind: 'score', delta: rel.after - rel.before });
  } else if (notice.relationships && notice.relationships.length > 1) {
    if (activeMeter) {
      pushBar('meter', activeMeter.label, activeMeter.value, { kind: meterKind, delta: activeMeter.change });
    }
    const ordered = [...notice.relationships].sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before));
    for (const rel of ordered.slice(0, 2)) {
      if (resultBars.length >= 3) break;
      const contact = findContact(life, rel.person);
      const firstName = contact?.name.split(' ')[0] ?? 'Relationship';
      const label = seenLabels.has(firstName.toLowerCase()) && contact ? contact.name : firstName;
      pushBar(rel.person, label, rel.after, { kind: 'score', delta: rel.after - rel.before });
    }
  } else if (activeMeter) {
    pushBar('meter', activeMeter.label, activeMeter.value, { kind: meterKind, delta: activeMeter.change });
  }
  if (resultBars.length < 3) {
    for (const stat of bodyResult ? [...resultStatOrder, 'energy'] as const : resultStatOrder) {
      if (resultBars.length >= 3) break;
      const delta = entry.changes[stat];
      if (typeof delta !== 'number' || delta === 0) continue;
      const actual = life.character.attributes[stat];
      if (typeof actual !== 'number') continue;
      pushBar(`stat-${stat}`, statLabels[stat], actual, { kind: 'attribute', inverted: stat === 'stress', delta });
    }
  }
  const resultContext = resolveResultContext(notice, entry);
  return { presentation: 'outcome', key: `notice-${notice.entry}`, title: notice.title, text: entry.text, category: categories[entry.category],
    titleIcon: entry.category === 'life' && notice.title === 'Block Tower' ? 'build' : undefined,
    ...((notice.relationships?.length === 1 || (entry.category === 'career' && notice.relationships?.length)) &&
      eventParticipants(life, ...(notice.relationships ?? []).map(({ person }) => person))),
    relationships: notice.relationships?.map(({ person, before, after, bond }) => ({
      id: person, name: findContact(life, person)?.name ?? 'Contact', before, after,
      bond: Object.entries(bond).map(([key, { before, after }]) => ({
        label: eventTitle(key), value: `${before} → ${after} (${resultChange(after - before)})`,
      })),
    })),
    playerChanges: (notice.relationships || nightlifeResult || fatigueRecovery)
      ? Object.entries(entry.changes)
        .filter(([, amount]) => typeof amount === 'number' && amount !== 0)
        .map(([key, amount]) => key === 'bank'
          ? { label: 'Bank balance', value: `${amount > 0 ? '+' : '−'}${money(Math.abs(amount))}` }
          : { label: statLabels[key as Stat], value: resultChange(amount) })
      : undefined,
    meter: notice.meter?.label === 'Energy' ? undefined : notice.meter,
    ...(resultContext ? { resultContext } : {}),
    resultBars,
    dismiss, actions: [{ label: 'Continue', icon: 'next', action: dismiss }] };
}

export function resultChange(change: number) {
  if (!change) return '0 pts';
  return `${change > 0 ? '+' : '−'}${Math.abs(change)} pts`;
}
