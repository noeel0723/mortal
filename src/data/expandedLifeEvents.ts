import { employerById } from './employers.ts';
import { jobById } from './jobs.ts';
import { fullyRetired } from './careerEvents.ts';
import { yearsEmployed } from '../engine/career.ts';
import { outstanding } from '../engine/finance.ts';
import { hasMetPlayer } from '../engine/introductions.ts';
import { familyRelation } from '../engine/kinship.ts';
import { trainingFatigueIssue } from '../engine/lifestyleState.ts';
import { medicalMobilityIssue, physicalIllnessSeverity } from '../engine/medicalFunction.ts';
import { familyRoleNoun, yearsKnown } from '../engine/narrativeContext.ts';
import { allContacts, isFamily, npcProfile, npcRandom } from '../engine/npcs.ts';
import { activeFor, relationshipIdleYears, sharesRelationshipHome } from '../engine/relationships.ts';
import { currentClass, findContact, isPeer, isSchoolStage } from '../engine/school.ts';
import { availability } from '../engine/socialContext.ts';
import { pickStoryTemplate } from '../engine/stories.ts';
import type { Contact, JournalEntry, Life, LifeEvent } from '../engine/types.ts';

const eventStory = (life: Life, id: string, lines: readonly string[]) =>
  pickStoryTemplate(life, `life-event:${id}`, lines.map((text, index) => ({
    id: `event.${id}.${String(index + 1).padStart(2, '0')}`,
    text,
  })));

const mobile = (life: Life, effort: number) =>
  life.character.attributes.health >= 35 && physicalIllnessSeverity(life) < 3 &&
  !medicalMobilityIssue(life, effort) && (effort < 9 || !trainingFatigueIssue(life));

function canReach(life: Life, person: Contact, event: string, location: 'local' | 'shared' | 'remote') {
  return person.alive && hasMetPlayer(life, person.id) && !availability(life, person, { key: event, location });
}

function pickParticipant(candidatesFor: (life: Life, event: string) => readonly Contact[]): NonNullable<LifeEvent['participant']> {
  return (life, event, recent: readonly JournalEntry[]) => {
    const candidates = [...new Map(candidatesFor(life, event).map((person) => [person.id, person])).values()]
      .sort((a, b) => a.id.localeCompare(b.id, 'en'));
    if (!candidates.length) return undefined;
    const weighted = candidates.map((person) => {
      const { affection, trust, familiarity, resentment } = person.bond;
      const idle = relationshipIdleYears(life, person);
      const previous = recent.find((entry) => entry.participant === person.id);
      const yearsSince = previous ? life.character.age - previous.age : Infinity;
      const repetition = yearsSince <= 1 ? .35 : yearsSince <= 3 ? .65 : 1;
      const connection = 30 + (affection + trust + familiarity - resentment) / 4 + person.health / 6;
      const household = sharesRelationshipHome(life, person) ? 1.25 : 1;
      const nearby = person.city === life.character.city ? 1.15 : 1;
      return { person, weight: Math.max(1, connection) * household * nearby * repetition / (1 + idle * .12) };
    });
    let draw = npcRandom(life, `life-event-participant:${event}`, life.year).next() *
      weighted.reduce((total, { weight }) => total + weight, 0);
    return weighted.find(({ weight }) => (draw -= weight) < 0)?.person ?? weighted[0]!.person;
  };
}

const isFriend = (person: Contact) => 'friend' in person && person.friend;

const livingParents = (life: Life, event: string, location: 'local' | 'remote') =>
  (life.social.parents.self ?? [])
    .map((id) => findContact(life, id))
    .filter((person): person is Contact => !!person && (location === 'remote' || person.city === life.character.city) && canReach(life, person, event, location));

const localParent = pickParticipant((life, event) => livingParents(life, event, 'local'));
const anyParent = pickParticipant((life, event) => livingParents(life, event, 'remote'));
const agingParent = pickParticipant((life, event) =>
  livingParents(life, event, 'remote').filter((person) => person.age >= 58 || person.health < 68));

const livingChildren = (life: Life, event: string, minAge = 0) =>
  life.social.people.filter((person) => person.age >= minAge &&
    life.social.parents[person.id]?.includes('self') && canReach(life, person, event, 'remote'));

const childAny = pickParticipant((life, event) => livingChildren(life, event, 3));
const childSchoolOrOlder = pickParticipant((life, event) => livingChildren(life, event, 8));
const adultChild = pickParticipant((life, event) => livingChildren(life, event, 16));
const movedOutChild = pickParticipant((life, event) =>
  livingChildren(life, event, 18).filter((person) => !sharesRelationshipHome(life, person) &&
    npcProfile(life, person).memories.some((m) => /moved into a place of their own/i.test(m.text))));

const livingSiblings = (life: Life, event: string) =>
  allContacts(life).filter((person) => {
    const rel = familyRelation(life, person.id);
    return (rel === 'sibling' || rel === 'half-sibling' || rel === 'step-sibling') && canReach(life, person, event, 'remote');
  });
const siblingContact = pickParticipant(livingSiblings);

const livingGrandparent = pickParticipant((life, event) =>
  allContacts(life).filter((person) => familyRelation(life, person.id) === 'grandparent' && canReach(life, person, event, 'remote')));

const livingGrandchildren = (life: Life) => {
  const childIds = new Set(life.social.people.filter((p) => life.social.parents[p.id]?.includes('self')).map((p) => p.id));
  return life.social.people.filter((person) => person.alive &&
    (life.social.parents[person.id] ?? []).some((parentId) => childIds.has(parentId)));
};
const grandchildContact = pickParticipant((life, event) =>
  livingGrandchildren(life).filter((person) => canReach(life, person, event, 'remote')));

const localFamily = pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFamily(life, person.id) && person.city === life.character.city &&
    person.age >= 8 && canReach(life, person, event, 'local')));

const anyFamily = pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFamily(life, person.id) && person.age >= 10 && canReach(life, person, event, 'remote')));

const youngerRelative = pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFamily(life, person.id) && person.age >= 12 &&
    life.character.age - person.age >= 15 && canReach(life, person, event, 'remote')));

const localFriend = pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFriend(person) && person.city === life.character.city &&
    person.bond.affection >= 45 && canReach(life, person, event, 'local')));

const anyFriend = pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFriend(person) && canReach(life, person, event, 'remote')));

const distantLocalFriend = pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFriend(person) && person.city === life.character.city &&
    relationshipIdleYears(life, person) >= 2 && canReach(life, person, event, 'local')));

const longFriend = (minYears: number) => pickParticipant((life, event) =>
  allContacts(life).filter((person) => isFriend(person) && (yearsKnown(life, person) ?? 0) >= minYears &&
    canReach(life, person, event, 'remote')));

const longFriend15 = longFriend(15);
const longFriend25 = longFriend(25);

const classTeacher = pickParticipant((life, event) =>
  currentClass(life).filter((person) => (person.role === 'Teacher' || person.role === 'Professor') && canReach(life, person, event, 'shared')));

const classPeer = pickParticipant((life, event) =>
  currentClass(life).filter((person) => isPeer(person) && canReach(life, person, event, 'shared')));

const activePartner = pickParticipant((life, event) =>
  allContacts(life).filter((person) => activeFor(life, person.id) && canReach(life, person, event, 'remote')));

const inSchool = (life: Life) => !!life.academic.enrollment && isSchoolStage(life.academic.enrollment.level);
const isWorking = (life: Life) => !!life.career.current;
const activeLoanCount = (life: Life) => life.wealth.loans.filter((loan) => loan.status !== 'paid').length;
const paidLoanCount = (life: Life) => life.wealth.loans.filter((loan) => loan.status === 'paid').length;
const hasInvestments = (life: Life) => Object.values(life.wealth.portfolio).some((holding) => (holding?.units ?? 0) > 0);
const currentJobTitle = (life: Life) => (life.career.current ? jobById.get(life.career.current.jobId)?.title : undefined) ?? 'my role';
const currentEmployerName = (life: Life) => (life.career.current ? employerById.get(life.career.current.employerId)?.name : undefined) ?? 'work';

const rawExpandedLifeEvents: readonly LifeEvent[] = [
  // ============================================================================
  // 1. CHILDHOOD (10 events)
  // ============================================================================
  {
    id: 'favorite-teacher', ages: [6, 12], category: 'school', probability: .28,
    eligible: inSchool, participant: classTeacher,
    text: 'A teacher’s encouragement stuck with me long after class ended.',
    narrative: (_, person) => `${person?.name} took a moment after class to praise how patiently I had worked through a tricky problem. I felt proud all the way home.`,
    effects: { happiness: 2, smarts: 1 },
  },
  {
    id: 'childhood-promise', ages: [6, 11], category: 'community', probability: .24,
    eligible: inSchool, participant: classPeer,
    text: 'A classmate and I made a small promise before heading home.',
    narrative: (_, person) => `${person?.name} and I promised we would still sit near each other next term no matter how the seating chart changed.`,
    effects: { happiness: 2 },
  },
  {
    id: 'rainy-afternoon', ages: [4, 11], category: 'life', probability: .28, cooldown: 5,
    text: 'Rain kept me indoors all afternoon, so I invented my own game on the living room floor.',
    narrative: (life) => eventStory(life, 'rainy-afternoon', [
      'Rain kept me indoors all afternoon, so I invented my own game on the living room floor.',
      'A steady downpour canceled my plans outside, so I spent the afternoon building an elaborate obstacle course out of cushions.',
      'With rain tapping against the window, I spread my sketchpad across the rug and lost track of time.',
    ]),
    effects: { creativity: 2, stress: -1 },
  },
  {
    id: 'small-achievement', ages: [5, 11], category: 'life', probability: .26,
    text: 'I finally figured out how to do something on my own without asking anyone for help.',
    effects: { discipline: 2, happiness: 2 },
  },
  {
    id: 'family-tradition-child', ages: [5, 12], category: 'family', probability: .28,
    participant: localParent,
    text: 'My family kept up a small weekend tradition that I looked forward to all week.',
    narrative: (life, person) => `I spent a cozy weekend morning keeping up a little family tradition with my ${person ? familyRoleNoun(life, person) : 'parent'}, ${person?.name}.`,
    effects: { happiness: 2 },
  },
  {
    id: 'new-interest-child', ages: [6, 12], category: 'life', probability: .25,
    text: 'I stumbled across a topic that caught my curiosity and spent days asking everyone questions about it.',
    effects: { smarts: 1, creativity: 1 },
  },
  {
    id: 'difficult-school-day', ages: [6, 12], category: 'school', probability: .24, cooldown: 5,
    eligible: inSchool,
    text: 'Nothing seemed to go smoothly at school today, and I was relieved when the final bell finally rang.',
    effects: { stress: 2, happiness: -1 },
  },
  {
    id: 'unexpected-friendship', ages: [6, 12], category: 'community', probability: .24,
    eligible: inSchool, participant: classPeer,
    text: 'I ended up partnered with someone I rarely talked to, and we got along better than I expected.',
    narrative: (_, person) => `I got paired with ${person?.name} for a classroom activity. We barely knew each other at the start, yet we spent half the afternoon laughing.`,
    effects: { charisma: 2, happiness: 1 },
  },
  {
    id: 'favorite-story', ages: [4, 10], category: 'family', probability: .28,
    participant: localParent, allowWithoutParticipant: true,
    text: 'I found a story I liked so much that I kept rereading my favorite chapter.',
    narrative: (_, person) => person
      ? `I asked ${person.name} to read my favorite chapter aloud again, even though I already knew how every scene ended.`
      : 'I reread my favorite storybook chapter twice just to picture the ending again.',
    effects: { smarts: 1, happiness: 1 },
  },
  {
    id: 'growing-curiosity', ages: [5, 11], category: 'life', probability: .25,
    text: 'I took apart an old wind-up toy just to see how the gears inside actually moved.',
    effects: { smarts: 2 },
  },

  // ============================================================================
  // 2. SCHOOL (10 events)
  // ============================================================================
  {
    id: 'group-project-choice', ages: [9, 17], category: 'school', probability: .28, decline: 'split',
    eligible: inSchool, participant: classPeer, allowWithoutParticipant: true,
    text: 'Our class group project was falling behind schedule with the deadline two days away.',
    narrative: (_, person) => person
      ? `My group project with ${person.name} was still half-finished two days before it was due.`
      : 'My class group project was still half-finished two days before it was due.',
    choices: [
      { id: 'carry', label: 'Take charge of finishing it', emoji: 'study', outcome: 'I stayed up organizing the remaining slides and got the project over the line.', effects: { discipline: 2, stress: 3 } },
      { id: 'split', label: 'Divide the work evenly and check in', emoji: 'support', outcome: 'We split the leftover tasks clearly and each turned in our part on time.', effects: { charisma: 1, discipline: 1 } },
      { id: 'coast', label: 'Do only my own section', emoji: 'decline', outcome: 'I finished my portion neatly and left the rest of the group to handle theirs.', effects: { stress: -1 } },
    ],
  },
  {
    id: 'library-quiet-corner', ages: [8, 17], category: 'school', probability: .24, cooldown: 5,
    eligible: inSchool,
    text: 'I claimed a quiet corner in the school library during a free period and finished my notes without a single distraction.',
    effects: { smarts: 1, stress: -1 },
  },
  {
    id: 'science-demo-spark', ages: [9, 16], category: 'school', probability: .24,
    eligible: inSchool,
    text: 'A classroom science demonstration went sideways in the funniest way, yet the explanation afterward finally made the concept click.',
    effects: { smarts: 2, happiness: 1 },
  },
  {
    id: 'school-assembly-speech', ages: [10, 17], category: 'school', probability: .22, decline: 'decline',
    eligible: inSchool,
    text: 'A teacher asked if I wanted to read a short announcement at the morning school assembly.',
    choices: [
      { id: 'speak', label: 'Read the announcement', emoji: 'talk', outcome: 'My voice shook on the first line, then steadied once I saw classmates listening.', effects: { charisma: 2, stress: 2 } },
      { id: 'decline', label: 'Pass it to someone else', emoji: 'decline', outcome: 'I politely passed and listened from my seat in the hall instead.', effects: {} },
    ],
  },
  {
    id: 'lost-notebook', ages: [8, 16], category: 'school', probability: .22, cooldown: 6,
    eligible: inSchool,
    text: 'I misplaced my main class notebook before a quiz and had to piece the chapter back together from memory.',
    effects: { stress: 2, discipline: 1 },
  },
  {
    id: 'gym-class-effort', ages: [8, 17], category: 'school', probability: .24, cooldown: 5,
    eligible: (life) => inSchool(life) && mobile(life, 8),
    text: 'I pushed through a demanding physical education class without cutting corners on the final lap.',
    effects: { athleticism: 2, energy: -2 },
  },
  {
    id: 'art-wall-display', ages: [7, 15], category: 'school', probability: .24,
    eligible: (life) => inSchool(life) && life.character.attributes.creativity >= 40,
    text: 'One of my classroom drawings was pinned up on the hallway board for the rest of the term.',
    effects: { creativity: 2, happiness: 2 },
  },
  {
    id: 'study-group-prep', ages: [12, 17], category: 'school', probability: .26, cooldown: 4,
    eligible: inSchool, participant: classPeer,
    text: 'A small study session before exams turned out to be more productive than I expected.',
    narrative: (_, person) => `I met up with ${person?.name} before exams to quiz each other. Talking the questions out loud caught two mistakes I would have missed alone.`,
    effects: { smarts: 2, stress: -1 },
  },
  {
    id: 'exam-relief', ages: [12, 17], category: 'school', probability: .26, cooldown: 4,
    eligible: inSchool,
    text: 'Walking out of the last exam of the term felt like setting down a backpack I had been carrying for weeks.',
    effects: { stress: -3, happiness: 2 },
  },
  {
    id: 'graduation-memories', ages: [16, 18], category: 'school', probability: .32,
    eligible: (life) => life.academic.enrollment?.level === 'high' && (life.academic.enrollment.yearsCompleted >= 2),
    text: 'Seeing younger students walk the same hallways made me realize how close I was to finishing school.',
    effects: { happiness: 1 },
  },

  // ============================================================================
  // 3. TEEN LIFE (12 events)
  // ============================================================================
  {
    id: 'different-paths-teen', ages: [15, 17], category: 'community', probability: .28,
    participant: localFriend,
    text: 'A friend and I realized we were starting to picture very different futures after school.',
    narrative: (_, person) => `${person?.name} and I talked about what we wanted after high school and realized our plans were pointing in completely different directions.`,
    effects: { smarts: 1 },
  },
  {
    id: 'under-pressure-teen', ages: [14, 17], category: 'life', probability: .28, cooldown: 4,
    eligible: (life) => life.character.attributes.stress >= 35 || (life.academic.enrollment?.stress ?? 0) >= 35,
    text: 'Between expectations at school and home, the week felt heavier than usual until I took an evening to slow down.',
    effects: { stress: 1, discipline: 1 },
  },
  {
    id: 'difficult-conversation-teen', ages: [13, 17], category: 'family', probability: .26, decline: 'postpone',
    participant: localParent,
    text: 'My parent wanted to sit down and talk honestly about my routine and plans.',
    narrative: (life, person) => `My ${person ? familyRoleNoun(life, person) : 'parent'}, ${person?.name}, asked to talk honestly about how I was balancing my responsibilities.`,
    choices: [
      { id: 'listen', label: 'Hear them out and share my view', emoji: 'talk', outcome: 'The conversation was tense in places, yet we both walked away understanding each other better.', effects: { discipline: 2, stress: 1 } },
      { id: 'postpone', label: 'Keep it brief for now', emoji: 'decline', outcome: 'I gave short answers and promised we would revisit it later.', effects: {} },
    ],
  },
  {
    id: 'changing-friendship-teen', ages: [14, 17], category: 'community', probability: .25,
    participant: localFriend,
    text: 'I noticed a friendship shifting subtly as both of us picked up new habits and routines.',
    narrative: (_, person) => `Talking with ${person?.name} reminded me how much we had both changed over the last couple of years, even while staying friends.`,
  },
  {
    id: 'future-plans-teen', ages: [15, 17], category: 'life', probability: .28,
    text: 'I spent an evening sketching out what I wanted my twenties to look like, even though half of it was still guesswork.',
    effects: { discipline: 1 },
  },
  {
    id: 'finding-own-interests', ages: [13, 17], category: 'life', probability: .28,
    text: 'I realized I was finally picking books, music, and hobbies for myself instead of just copying everyone around me.',
    effects: { creativity: 2, happiness: 1 },
  },
  {
    id: 'family-expectations-teen', ages: [14, 17], category: 'family', probability: .24,
    participant: localParent,
    text: 'A passing remark at dinner reminded me how strongly my family hoped I would make steady choices.',
    narrative: (_, person) => `A quiet comment from ${person?.name} at dinner made me think harder about the path they hoped I would take.`,
    effects: { stress: 1, discipline: 1 },
  },
  {
    id: 'moment-of-confidence', ages: [13, 17], category: 'life', probability: .26,
    text: 'I spoke up during a discussion when I would normally have stayed quiet, and people actually nodded along.',
    effects: { charisma: 2, happiness: 2 },
  },
  {
    id: 'disappointing-result-teen', ages: [13, 17], category: 'life', probability: .22, cooldown: 5,
    text: 'Something I had put real hope into didn’t turn out the way I pictured. It stung for a few days before I let it go.',
    effects: { happiness: -2, discipline: 1 },
  },
  {
    id: 'growing-independence', ages: [15, 17], category: 'family', probability: .28,
    text: 'Handling a string of small errands across town on my own made adulthood feel a little less abstract.',
    effects: { discipline: 2 },
  },
  {
    id: 'weekend-part-time-thought', ages: [15, 17], category: 'career', probability: .24,
    eligible: (life) => !life.career.current,
    text: 'Watching older students earn their own pocket money got me thinking about what my first real paycheck would feel like.',
    effects: { discipline: 1 },
  },
  {
    id: 'late-night-music-teen', ages: [13, 17], category: 'life', probability: .26, cooldown: 5,
    text: 'I stayed up a little too late listening to music with headphones on while the rest of the street went quiet.',
    effects: { happiness: 2, stress: -2 },
  },

  // ============================================================================
  // 4. ADULT LIFE (15 events)
  // ============================================================================
  {
    id: 'unexpected-reunion', ages: [22, 48], category: 'community', probability: .24,
    participant: anyFriend,
    text: 'I ran into someone I hadn’t expected to see and ended up talking far longer than planned.',
    narrative: (_, person) => `I crossed paths with ${person?.name} completely by chance. Ten minutes of small talk turned into a proper catch-up.`,
    effects: { happiness: 2 },
  },
  {
    id: 'old-friend-reaches-out', ages: [22, 62], category: 'community', probability: .28, cooldown: 7, decline: 'decline',
    participant: distantLocalFriend,
    text: 'A friend I hadn’t spoken to in a couple of years reached out to ask if we could catch up.',
    narrative: (_, person) => `${person?.name}, whom I hadn’t caught up with properly in a while, sent a message asking if I had time to reconnect.`,
    choices: [
      { id: 'meet', label: 'Meet them in person', emoji: 'coffee', outcome: 'We met for coffee and picked up more easily than I expected after the quiet stretch.', effects: { happiness: 3, energy: -1 } },
      { id: 'call', label: 'Give them a phone call', emoji: 'phone', outcome: 'We caught up over the phone for half an hour and promised not to let so much time pass again.', effects: { happiness: 2 } },
      { id: 'decline', label: 'Politely decline for now', emoji: 'decline', outcome: 'I thanked them for reaching out and let them know my week was too packed right now.', effects: {} },
    ],
  },
  {
    id: 'new-responsibility-adult', ages: [20, 44], category: 'life', probability: .24,
    text: 'Handling a sudden stack of adult paperwork without panicking made me realize how much steadier I had become.',
    effects: { discipline: 2 },
  },
  {
    id: 'quiet-weekend-adult', ages: [20, 50], category: 'life', probability: .26, cooldown: 6,
    text: 'I had an entire weekend with zero obligations on the calendar and enjoyed every ordinary hour of it.',
    narrative: (life) => eventStory(life, 'quiet-weekend-adult', [
      'I had an entire weekend with zero obligations on the calendar and enjoyed every ordinary hour of it.',
      'For once, Saturday and Sunday stayed completely open, and taking the whole weekend slowly felt restorative.',
      'No errands, no alarms — just a quiet weekend that left me feeling far steadier by Monday.',
    ]),
    effects: { stress: -3, happiness: 2 },
  },
  {
    id: 'helping-hand-neighbor', ages: [20, 58], category: 'community', probability: .24, cooldown: 7, decline: 'skip',
    eligible: (life) => life.property.residence !== 'family' && mobile(life, 6),
    text: 'A neighbor down the hall was struggling with a heavy delivery outside the entrance.',
    choices: [
      { id: 'help', label: 'Lend a hand', emoji: 'support', outcome: 'I helped carry the parcel up to their door, and they thanked me warmly.', effects: { reputation: 2, energy: -1 } },
      { id: 'skip', label: 'Keep walking', emoji: 'decline', outcome: 'I was in a hurry and kept moving toward my own errands.', effects: {} },
    ],
  },
  {
    id: 'familiar-face-street', ages: [22, 55], category: 'community', probability: .22, cooldown: 6,
    text: 'I spotted a familiar face from years ago across a busy street before they disappeared into the crowd.',
  },
  {
    id: 'changing-priorities-adult', ages: [26, 44], category: 'life', probability: .24,
    text: 'Something that used to feel urgent a few years ago barely registered on my radar anymore.',
    effects: { stress: -2 },
  },
  {
    id: 'starting-over-city', ages: [19, 55], category: 'life', probability: .32,
    eligible: (life) => life.character.city !== life.character.birthCity,
    text: 'Walking through a neighborhood far from where I grew up, it hit me that this city had quietly started feeling like home.',
    narrative: (life) => `Walking through ${life.character.city}, far from ${life.character.birthCity}, I realized these streets had quietly started feeling like home.`,
    effects: { happiness: 2 },
  },
  {
    id: 'cooking-from-scratch', ages: [19, 48], category: 'life', probability: .25, cooldown: 6,
    text: 'I took my time cooking a proper meal from scratch instead of rushing through dinner, and it actually turned out great.',
    effects: { creativity: 1, happiness: 1 },
  },
  {
    id: 'late-commute-reflection', ages: [20, 55], category: 'life', probability: .22, cooldown: 6,
    eligible: isWorking,
    text: 'Heading home after a long day, I watched the streetlamps flicker on and felt grateful for small routines.',
    effects: { stress: -1 },
  },
  {
    id: 'local-bookshop-find', ages: [19, 60], category: 'community', probability: .23, cooldown: 7,
    text: 'I ducked into a small neighborhood bookshop to escape a rain shower and left with a book I hadn’t planned on buying.',
    effects: { smarts: 1, happiness: 1 },
  },
  {
    id: 'sunday-market-morning', ages: [20, 58], category: 'community', probability: .24, cooldown: 6,
    eligible: (life) => mobile(life, 4),
    text: 'An early walk through the local weekend market left the whole morning feeling slower and brighter.',
    narrative: (life) => eventStory(life, 'sunday-market-morning', [
      'An early walk through the local weekend market left the whole morning feeling slower and brighter.',
      'I wandered past the produce stalls at the weekend market and came home with fresh fruit and an easier mood.',
      'Starting the morning at the neighborhood market gave the whole weekend a pleasant rhythm.',
    ]),
    effects: { happiness: 2, stress: -1 },
  },
  {
    id: 'community-cleanup-choice', ages: [20, 55], category: 'community', probability: .24, cooldown: 8, decline: 'decline',
    eligible: (life) => mobile(life, 8),
    text: 'Residents in my neighborhood organized a Saturday morning clean-up along the local park paths.',
    choices: [
      { id: 'join', label: 'Join for the morning', emoji: 'park', outcome: 'My arms were tired by noon, yet seeing the paths clear made the morning worthwhile.', effects: { reputation: 2, happiness: 1, energy: -2 } },
      { id: 'decline', label: 'Sit this one out', emoji: 'decline', outcome: 'I wished the organizers luck and kept my Saturday quiet.', effects: {} },
    ],
  },
  {
    id: 'rainy-commute-patience', ages: [19, 55], category: 'life', probability: .20, cooldown: 6,
    text: 'A sudden downpour snarled traffic across town, forcing everyone to slow down and wait it out.',
    effects: { stress: 1 },
  },
  {
    id: 'hosting-small-dinner', ages: [22, 55], category: 'community', probability: .25, cooldown: 6,
    eligible: (life) => life.property.residence !== 'family',
    participant: localFriend,
    text: 'I invited a friend over for a simple home-cooked meal.',
    narrative: (_, person) => `I cooked a simple dinner at my place and invited ${person?.name} over. Nothing fancy, just good food and unhurried talk.`,
    effects: { happiness: 2, charisma: 1 },
  },

  // ============================================================================
  // 5. FRIENDSHIP (10 events)
  // ============================================================================
  {
    id: 'friend-birthday-toast', ages: [16, 80], category: 'community', probability: .26, cooldown: 5,
    participant: localFriend,
    text: 'I celebrated a friend’s birthday over a relaxed evening.',
    narrative: (_, person) => `I raised a glass with ${person?.name} for their birthday and realized how glad I was to still have them in my corner.`,
    effects: { happiness: 2 },
  },
  {
    id: 'friend-asks-favor', ages: [18, 70], category: 'community', probability: .26, cooldown: 6, decline: 'decline',
    participant: localFriend,
    text: 'A friend asked if I could spare an afternoon to help them sort out a tricky errand.',
    narrative: (_, person) => `${person?.name} called to ask if I could spare a couple of hours to help them with an urgent errand across town.`,
    choices: [
      { id: 'help', label: 'Help them out', emoji: 'support', outcome: 'It ate up most of my afternoon, though they were genuinely relieved not to tackle it alone.', effects: { reputation: 2, energy: -2 } },
      { id: 'decline', label: 'Explain I can’t make it', emoji: 'decline', outcome: 'I let them know I couldn’t rearrange my schedule today, and they understood.', effects: {} },
    ],
  },
  {
    id: 'friend-shares-good-news', ages: [16, 80], category: 'community', probability: .26, cooldown: 5,
    participant: anyFriend,
    text: 'A friend reached out with good news they couldn’t wait to share.',
    narrative: (_, person) => `${person?.name} shared some good news they had been waiting months to hear, and their excitement was contagious.`,
    effects: { happiness: 2 },
  },
  {
    id: 'friend-distance-checkin', ages: [20, 82], category: 'community', probability: .24, cooldown: 7,
    participant: anyFriend,
    text: 'A short check-in message from a friend arrived right when my week felt noisy.',
    narrative: (_, person) => `A brief message from ${person?.name} just asking how my week was going caught me at the exact right moment.`,
    effects: { stress: -2, happiness: 1 },
  },
  {
    id: 'spontaneous-coffee-friend', ages: [18, 78], category: 'community', probability: .25, cooldown: 5,
    participant: localFriend,
    text: 'A quick coffee stop with a friend turned into a two-hour conversation.',
    narrative: (life, person) => eventStory(life, 'spontaneous-coffee-friend', [
      `I met ${person?.name} for what was supposed to be a twenty-minute coffee and ended up talking until our cups went cold.`,
      `A quick message from ${person?.name} turned into an unplanned afternoon at a corner café.`,
      `${person?.name} and I grabbed a quiet table for coffee and somehow talked straight through the afternoon.`,
    ]),
    effects: { happiness: 2, stress: -1 },
  },
  {
    id: 'old-joke-resurfaces', ages: [16, 85], category: 'community', probability: .24, cooldown: 6,
    participant: anyFriend,
    text: 'An old running joke popped back up in conversation and still landed just as well.',
    narrative: (_, person) => `${person?.name} referenced an old joke between us out of nowhere, and neither of us could keep a straight face.`,
    effects: { happiness: 2 },
  },
  {
    id: 'friend-honest-advice', ages: [18, 75], category: 'community', probability: .24, cooldown: 7,
    participant: anyFriend,
    text: 'A friend gave me a blunt piece of advice I hadn’t wanted to hear at first, though they turned out to be right.',
    narrative: (_, person) => `${person?.name} gave me an unusually honest perspective on a choice I was overthinking. It stung for a second, then cleared the fog.`,
    effects: { smarts: 1, discipline: 1 },
  },
  {
    id: 'long-walk-with-friend', ages: [14, 80], category: 'community', probability: .24, cooldown: 6,
    eligible: (life) => mobile(life, 5), participant: localFriend,
    text: 'I went for a long walk with a friend with nowhere in particular to be.',
    narrative: (_, person) => `${person?.name} and I wandered across half the neighborhood talking about everything and nothing.`,
    effects: { stress: -2, happiness: 1 },
  },
  {
    id: 'friend-life-update', ages: [20, 82], category: 'community', probability: .23, cooldown: 6,
    participant: anyFriend,
    text: 'Hearing about the new chapter a friend was starting made me pause and reflect on my own pace.',
    narrative: (_, person) => `Hearing ${person?.name} describe the changes happening in their life made me step back and think about my own year.`,
  },
  {
    id: 'helping-friend-move', ages: [19, 55], category: 'community', probability: .22, cooldown: 8, decline: 'pass',
    eligible: (life) => mobile(life, 12), participant: localFriend,
    text: 'A friend asked if I could help load boxes on moving day.',
    narrative: (_, person) => `${person?.name} asked if I had a spare morning to help move boxes into their new place.`,
    choices: [
      { id: 'help', label: 'Show up and haul boxes', emoji: 'package', outcome: 'My back felt it afterward, though sharing takeout on the floor of the new place made it fun.', effects: { happiness: 2, reputation: 1, energy: -3 } },
      { id: 'pass', label: 'Send apologies', emoji: 'decline', outcome: 'I wished them a smooth move and offered to visit once they unpacked.', effects: {} },
    ],
  },

  // ============================================================================
  // 6. FAMILY (12 events)
  // ============================================================================
  {
    id: 'growing-up-too-fast', ages: [26, 75], category: 'family', probability: .28, cooldown: 7,
    participant: childSchoolOrOlder,
    text: 'Watching my child handle something effortlessly made me realize how quickly the years had slipped past.',
    narrative: (life, person) => `Watching my ${person ? familyRoleNoun(life, person) : 'child'}, ${person?.name}, handle a situation with calm confidence made me realize how quickly they were growing up.`,
    effects: { happiness: 2 },
  },
  {
    id: 'proud-parent-moment', ages: [22, 85], category: 'family', probability: .28, cooldown: 6,
    participant: childAny,
    text: 'Something my child did this year left me quietly proud.',
    narrative: (life, person) => `I watched my ${person ? familyRoleNoun(life, person) : 'child'}, ${person?.name}, stick with something difficult until they got it right, and I couldn’t hide my smile.`,
    effects: { happiness: 3 },
  },
  {
    id: 'family-disagreement-choice', ages: [18, 82], category: 'family', probability: .24, cooldown: 7, decline: 'cool-off',
    participant: localFamily,
    text: 'A small misunderstanding within the family threatened to linger if nobody spoke up.',
    narrative: (_, person) => `A minor disagreement with ${person?.name} left the air a little stiff between us.`,
    choices: [
      { id: 'clear-air', label: 'Clear the air calmly', emoji: 'talk', outcome: 'We sat down and talked it through before it grew bigger than it needed to be.', effects: { stress: -1, charisma: 1 } },
      { id: 'cool-off', label: 'Give it a few days', emoji: 'rest', outcome: 'I let tempers settle on their own before picking up normal conversation again.', effects: {} },
    ],
  },
  {
    id: 'child-important-decision', ages: [36, 90], category: 'family', probability: .28, cooldown: 7, decline: 'step-back',
    participant: adultChild,
    text: 'My child asked what I thought about a major decision they were weighing.',
    narrative: (life, person) => `My ${person ? familyRoleNoun(life, person) : 'child'}, ${person?.name}, asked for my thoughts on a major decision they were weighing.`,
    choices: [
      { id: 'advise', label: 'Share candid advice from experience', emoji: 'guidance', outcome: 'I shared what I had learned from my own detours while reminding them the final choice was theirs.', effects: { happiness: 2 } },
      { id: 'step-back', label: 'Encourage them to trust their own judgment', emoji: 'support', outcome: 'I listened closely and told them I trusted how carefully they had thought it through.', effects: { happiness: 1, stress: -1 } },
    ],
  },
  {
    id: 'family-reunion-gathering', ages: [18, 95], category: 'family', probability: .24, cooldown: 7,
    eligible: (life) => allContacts(life).filter((p) => p.alive && isFamily(life, p.id)).length >= 2,
    participant: anyFamily,
    text: 'Several relatives managed to gather in the same room for the first time in a while.',
    narrative: (_, person) => `The family managed to get together this year, and I spent a lively stretch catching up with ${person?.name} and the rest of the table.`,
    effects: { happiness: 2 },
  },
  {
    id: 'parent-needs-support', ages: [24, 78], category: 'family', probability: .26, cooldown: 7, decline: 'call-only',
    participant: agingParent,
    text: 'An aging parent needed a little extra help keeping up with errands and appointments.',
    narrative: (life, person) => `My ${person ? familyRoleNoun(life, person) : 'parent'}, ${person?.name}, seemed stretched thin trying to keep up with errands and household chores.`,
    choices: [
      { id: 'step-in', label: 'Make time to help regularly', emoji: 'family', outcome: 'I rearranged part of my week to pitch in. It took extra energy, though seeing them relieved meant a lot.', effects: { happiness: 2, stress: 2, energy: -2 } },
      { id: 'call-only', label: 'Check in by phone when I can', emoji: 'phone', outcome: 'I couldn’t overhaul my schedule right now, so I checked in regularly over the phone instead.', effects: { stress: 1 } },
    ],
  },
  {
    id: 'another-generation-joy', ages: [45, 105], category: 'family', probability: .30, cooldown: 6,
    participant: grandchildContact,
    text: 'Spending time with the youngest generation in the family brought a fresh spark to the week.',
    narrative: (_, person) => `Watching my grandchild, ${person?.name}, explore the world with fresh eyes reminded me how much joy sits in the smallest moments.`,
    effects: { happiness: 3 },
  },
  {
    id: 'empty-house-quiet', ages: [40, 88], category: 'family', probability: .32,
    participant: movedOutChild,
    text: 'With my child settled into a place of their own, the quiet evenings at home took a little getting used to.',
    narrative: (life, person) => `Now that my ${person ? familyRoleNoun(life, person) : 'child'}, ${person?.name}, had a place of their own, the quietness of the house felt bittersweet at first, then peaceful.`,
  },
  {
    id: 'shared-family-tradition', ages: [20, 95], category: 'family', probability: .24, cooldown: 7,
    participant: localFamily,
    text: 'We kept up a small seasonal family habit without even needing to plan it in advance.',
    narrative: (_, person) => `${person?.name} and I kept up an old family habit this year, laughing at how naturally it still fell into place.`,
    effects: { happiness: 2 },
  },
  {
    id: 'changing-family-roles', ages: [30, 75], category: 'family', probability: .24,
    participant: anyParent,
    text: 'I noticed the quiet shift from being the one asking for advice to being the one offering a steadying hand.',
    narrative: (life, person) => `Talking with my ${person ? familyRoleNoun(life, person) : 'parent'}, ${person?.name}, I noticed how naturally our roles had started balancing out over the years.`,
    effects: { discipline: 1 },
  },
  {
    id: 'sibling-catchup-memory', ages: [18, 92], category: 'family', probability: .25, cooldown: 6,
    participant: siblingContact,
    text: 'A conversation with a sibling drifted back to a childhood memory we each remembered slightly differently.',
    narrative: (life, person) => `My ${person ? familyRoleNoun(life, person) : 'sibling'}, ${person?.name}, and I spent twenty minutes laughing over a childhood story we still couldn’t agree on.`,
    effects: { happiness: 2 },
  },
  {
    id: 'grandparent-keepsake', ages: [12, 55], category: 'family', probability: .26,
    participant: livingGrandparent,
    text: 'A grandparent showed me an old keepsake and told me the story behind it.',
    narrative: (life, person) => `My ${person ? familyRoleNoun(life, person) : 'grandparent'}, ${person?.name}, showed me a small keepsake they had held onto for decades and told me where it came from.`,
    effects: { happiness: 2 },
  },

  // ============================================================================
  // 7. CAREER (10 events)
  // ============================================================================
  {
    id: 'questioning-my-career', ages: [25, 55], category: 'career', probability: .24, cooldown: 8,
    eligible: (life) => isWorking(life) && (life.career.current?.satisfaction ?? 100) < 62,
    text: 'I caught myself wondering whether I wanted to stay on this exact career track for another ten years.',
    narrative: (life) => `After a long week as ${currentJobTitle(life)} at ${currentEmployerName(life)}, I wondered whether this track still matched what I wanted long-term.`,
    effects: { stress: 1 },
  },
  {
    id: 'mentoring-new-hire', ages: [23, 64], category: 'career', probability: .26, cooldown: 6, decline: 'brief',
    eligible: (life) => isWorking(life) && yearsEmployed(life, life.career.current!) >= 2,
    text: 'A new teammate at work was struggling to get their bearings during their first week.',
    choices: [
      { id: 'mentor', label: 'Walk them through the ropes', emoji: 'guidance', outcome: 'I spent an hour showing them the shortcuts I wished someone had taught me early on.', effects: { charisma: 1, stress: 1 }, careerEffects: { reputation: 3 } },
      { id: 'brief', label: 'Point them to the handbook', emoji: 'files', outcome: 'I shared our reference notes and went back to my own deadlines.', effects: {} },
    ],
  },
  {
    id: 'office-milestone-cake', ages: [19, 66], category: 'career', probability: .24, cooldown: 6,
    eligible: isWorking,
    text: 'The team gathered briefly in the break room to mark a colleague’s work anniversary with cake.',
    narrative: (life) => eventStory(life, 'office-milestone-cake', [
      `Everyone at ${currentEmployerName(life)} paused for fifteen minutes in the break room to share cake and laugh together before heading back to work.`,
      `A colleague brought pastries into ${currentEmployerName(life)} to celebrate a milestone, lifting the mood across the whole floor.`,
      `We took a rare unhurried break at ${currentEmployerName(life)} to mark a teammate’s work anniversary together.`,
    ]),
    careerEffects: { satisfaction: 2 },
  },
  {
    id: 'tough-client-choice', ages: [20, 64], category: 'career', probability: .25, cooldown: 6, decline: 'escalate',
    eligible: isWorking,
    text: 'An impatient request landed on my desk right before the end of the workday.',
    choices: [
      { id: 'resolve', label: 'Stay calm and resolve it myself', emoji: 'work', outcome: 'It kept me late by half an hour, though handling it smoothly earned quiet respect.', effects: { stress: 2 }, careerEffects: { performance: 3, reputation: 2 } },
      { id: 'escalate', label: 'Log it for tomorrow’s queue', emoji: 'calendar', outcome: 'I documented the details clearly and left it for the morning shift.', effects: { stress: -1 } },
    ],
  },
  {
    id: 'career-networking-invite', ages: [21, 60], category: 'career', probability: .24, cooldown: 7, decline: 'skip',
    eligible: isWorking,
    text: 'I was invited to an evening industry mixer with people from other workplaces in my field.',
    choices: [
      { id: 'attend', label: 'Attend the mixer', emoji: 'talk', outcome: 'Small talk was tiring at first, yet I walked away with two genuinely useful contacts.', effects: { charisma: 2, energy: -2 }, careerEffects: { reputation: 2 } },
      { id: 'skip', label: 'Head straight home', emoji: 'rest', outcome: 'I skipped the evening crowd and enjoyed a quiet night at home instead.', effects: { stress: -2 } },
    ],
  },
  {
    id: 'workplace-quiet-pride', ages: [20, 65], category: 'career', probability: .25, cooldown: 6,
    eligible: (life) => isWorking(life) && (life.career.current?.performance ?? 0) >= 65,
    text: 'Looking back at a project I had finished cleanly gave me a quiet sense of pride in my craft.',
    narrative: (life) => `Wrapping up a steady stretch as ${currentJobTitle(life)} at ${currentEmployerName(life)} left me quietly proud of how capable I had become.`,
    effects: { happiness: 2 }, careerEffects: { satisfaction: 2 },
  },
  {
    id: 'industry-conference-talk', ages: [23, 62], category: 'career', probability: .22, cooldown: 7,
    eligible: (life) => isWorking(life) && life.career.experience >= 2,
    text: 'I sat in on a talk about how work in my industry was evolving and came away with a few sharp ideas.',
    effects: { smarts: 2 }, careerEffects: { performance: 2 },
  },
  {
    id: 'unexpected-commendation', ages: [20, 66], category: 'career', probability: .22, cooldown: 7,
    eligible: (life) => isWorking(life) && (life.career.current?.performance ?? 0) >= 70,
    text: 'Someone from another department sent a quick note thanking me for saving them hours of trouble.',
    effects: { happiness: 2 }, careerEffects: { reputation: 3 },
  },
  {
    id: 'commute-routine-thought', ages: [20, 65], category: 'career', probability: .22, cooldown: 6,
    eligible: (life) => isWorking(life) && employerById.get(life.career.current!.employerId)?.city !== life.character.city,
    text: 'The intercity commute ate into my evenings, though the train ride gave me uninterrupted time to read.',
    effects: { smarts: 1, energy: -1 },
  },
  {
    id: 'long-tenure-reflection', ages: [28, 68], category: 'career', probability: .28,
    eligible: (life) => isWorking(life) && yearsEmployed(life, life.career.current!) >= 5,
    text: 'Realizing how many years I had spent at the same workplace made me appreciate the trust I had built there.',
    narrative: (life) => `After ${yearsEmployed(life, life.career.current!)} years at ${currentEmployerName(life)}, it struck me how much institutional memory I carried without even noticing.`,
    effects: { happiness: 1 }, careerEffects: { security: 2 },
  },

  // ============================================================================
  // 8. FINANCIAL LIFE (8 events)
  // ============================================================================
  {
    id: 'difficult-financial-year', ages: [20, 75], category: 'finance', probability: .28, cooldown: 6,
    eligible: (life) => outstanding(life) > 0 || (life.character.bank < 600 && life.wealth.savings < 600),
    text: 'Stretching every dollar this year forced me to separate what I truly needed from what could wait.',
    effects: { stress: 2, discipline: 2 },
  },
  {
    id: 'first-savings-milestone', ages: [19, 65], category: 'finance', probability: .32,
    eligible: (life) => life.wealth.savings >= 5000,
    text: 'Checking my savings balance gave me a quiet sense of relief — for the first time, I had a real cushion to fall back on.',
    effects: { happiness: 2, stress: -2 },
  },
  {
    id: 'budget-review-evening', ages: [20, 70], category: 'finance', probability: .24, cooldown: 6,
    text: 'I sat down for an hour to review my expenses and spotted two small recurring costs I could easily trim.',
    narrative: (life) => eventStory(life, 'budget-review-evening', [
      'I sat down for an hour to review my expenses and spotted two small recurring costs I could easily trim.',
      'Going line by line through my recent spending gave me a much clearer handle on where my money was actually going.',
      'A quiet evening spent organizing my budget left me feeling more in control of the year ahead.',
    ]),
    effects: { discipline: 2 },
  },
  {
    id: 'unexpected-bill-choice', ages: [21, 70], category: 'finance', probability: .22, cooldown: 8, decline: 'delay',
    eligible: (life) => life.property.residence !== 'family' && life.character.bank >= 400,
    text: 'A noisy household appliance started rattling and clearly needed attention before it gave out completely.',
    choices: [
      { id: 'fix-now', label: 'Sort out the repair right away', emoji: 'repair', outcome: 'I handled the repair immediately and avoided a bigger headache later.', effects: { bank: -250, stress: -1, discipline: 1 } },
      { id: 'diy', label: 'Try tightening it myself', emoji: 'work', outcome: 'It took a patient evening with a screwdriver, and the rattling finally quieted down.', effects: { smarts: 1, energy: -1 } },
      { id: 'delay', label: 'Put it off for now', emoji: 'decline', outcome: 'I decided to live with the noise a little longer before spending money on it.', effects: { stress: 1 } },
    ],
  },
  {
    id: 'generous-tip-moment', ages: [22, 75], category: 'finance', probability: .22, cooldown: 7,
    eligible: (life) => life.character.bank >= 3000,
    text: 'Having a little breathing room in my budget let me leave an extra generous tip for someone working a hectic shift.',
    effects: { happiness: 2 },
  },
  {
    id: 'debt-free-relief', ages: [22, 75], category: 'finance', probability: .32,
    eligible: (life) => paidLoanCount(life) > 0 && activeLoanCount(life) === 0 && outstanding(life) === 0,
    text: 'Looking at my accounts with zero active loans left felt lighter than I had imagined.',
    effects: { happiness: 3, stress: -3 },
  },
  {
    id: 'investment-patience', ages: [22, 75], category: 'finance', probability: .24, cooldown: 7,
    eligible: hasInvestments,
    text: 'Watching market swings without reacting impulsively taught me how much of investing is simply patience.',
    effects: { discipline: 2 },
  },
  {
    id: 'steady-financial-footing', ages: [28, 75], category: 'finance', probability: .24, cooldown: 8,
    eligible: (life) => outstanding(life) === 0 && life.character.bank + life.wealth.savings >= 15000,
    text: 'Paying my regular bills without worrying about the calendar was a quiet milestone I didn’t take for granted.',
    effects: { stress: -2, happiness: 1 },
  },

  // ============================================================================
  // 9. MATURE LIFE (10 events)
  // ============================================================================
  {
    id: 'looking-back-mature', ages: [45, 64], category: 'life', probability: .26,
    text: 'Looking back across the last twenty years, I was surprised by how many detours had ended up pointing me somewhere good.',
    effects: { happiness: 2 },
  },
  {
    id: 'different-priorities-mature', ages: [45, 64], category: 'life', probability: .25, cooldown: 7,
    text: 'I noticed how much easier it had become to turn down commitments that didn’t genuinely matter to me.',
    effects: { stress: -2, discipline: 1 },
  },
  {
    id: 'long-friendship-mature', ages: [45, 64], category: 'community', probability: .28,
    participant: longFriend15,
    text: 'Catching up with a friend I had known for decades felt grounding.',
    narrative: (life, person) => `Spending time with ${person?.name} after ${yearsKnown(life, person!) ?? 15} years of friendship reminded me how rare it is to know someone across so many chapters.`,
    effects: { happiness: 3 },
  },
  {
    id: 'unexpected-opportunity-mature', ages: [45, 63], category: 'community', probability: .24, decline: 'pass',
    text: 'A local community board asked if I would share my practical experience on a short advisory panel.',
    choices: [
      { id: 'accept', label: 'Join the panel', emoji: 'leadership', outcome: 'It meant a few busy evenings, yet seeing my advice put to good use felt genuinely rewarding.', effects: { reputation: 3, stress: 2 } },
      { id: 'pass', label: 'Decline politely', emoji: 'decline', outcome: 'I thanked them for thinking of me and kept my evenings free.', effects: {} },
    ],
  },
  {
    id: 'revisiting-old-interest', ages: [45, 64], category: 'life', probability: .26, cooldown: 7,
    text: 'I picked up an interest I hadn’t touched in years and was surprised by how quickly the muscle memory came back.',
    effects: { creativity: 2, happiness: 2 },
  },
  {
    id: 'career-reflection-mature', ages: [46, 64], category: 'career', probability: .26,
    eligible: (life) => isWorking(life) && life.career.experience >= 10,
    text: 'Thinking back to my very first job made me smile at how much steadier my judgment had grown over the decades.',
    effects: { happiness: 1 }, careerEffects: { satisfaction: 2 },
  },
  {
    id: 'familiar-neighborhood-change', ages: [45, 64], category: 'community', probability: .24, cooldown: 7,
    text: 'An old storefront I remembered from years back was replaced by something new, marking another quiet turn of the calendar.',
  },
  {
    id: 'moment-of-gratitude-mature', ages: [45, 64], category: 'life', probability: .25, cooldown: 7,
    participant: activePartner, allowWithoutParticipant: true,
    text: 'An ordinary evening felt unexpectedly full when I stopped to appreciate the life I had built.',
    narrative: (_, person) => person
      ? `Sitting across from ${person.name} during an ordinary evening, I felt a quiet wave of gratitude for everything we had built together.`
      : 'During an ordinary evening at home, I paused for a moment and felt genuinely grateful for how far I had come.',
    effects: { happiness: 2, stress: -2 },
  },
  {
    id: 'mentoring-younger-relative', ages: [45, 64], category: 'family', probability: .26, cooldown: 7,
    participant: youngerRelative,
    text: 'A younger relative asked how I had navigated a crossroads earlier in life.',
    narrative: (_, person) => `${person?.name} asked how I had handled a tough decision back when I was their age. Talking it through brought back memories I hadn’t dusted off in years.`,
    effects: { happiness: 2 },
  },
  {
    id: 'health-check-perspective', ages: [46, 64], category: 'health', probability: .24, cooldown: 7,
    text: 'A small reminder from my body pushed me to pay closer attention to sleep, hydration, and daily pace.',
    effects: { discipline: 1, stress: -1 },
  },

  // ============================================================================
  // 10. ELDER LIFE (13 events)
  // ============================================================================
  {
    id: 'lifetime-of-friendship', ages: [65, 110], category: 'community', probability: .30,
    participant: longFriend25,
    text: 'Talking with a friend I had known for most of my life felt effortless.',
    narrative: (life, person) => `Talking with ${person?.name} after ${yearsKnown(life, person!) ?? 25} years of friendship reminded me how much history we could share with just a few words.`,
    effects: { happiness: 3 },
  },
  {
    id: 'familiar-place-elder', ages: [65, 108], category: 'community', probability: .25, cooldown: 7,
    eligible: (life) => mobile(life, 4),
    text: 'I revisited a quiet spot in town that I had walked past in almost every decade of my adult life.',
    effects: { happiness: 2, stress: -1 },
  },
  {
    id: 'new-generation-elder', ages: [65, 110], category: 'family', probability: .28, cooldown: 6,
    participant: grandchildContact,
    text: 'Hearing the latest story from a grandchild filled the afternoon with energy.',
    narrative: (_, person) => `${person?.name} told me all about what they had been up to lately, and listening to the next generation’s plans left me smiling all evening.`,
    effects: { happiness: 3 },
  },
  {
    id: 'quiet-morning-elder', ages: [65, 110], category: 'life', probability: .26, cooldown: 6,
    text: 'I drank my morning tea by the window while the neighborhood slowly woke up, with no reason to hurry.',
    narrative: (life) => eventStory(life, 'quiet-morning-elder', [
      'I drank my morning tea by the window while the neighborhood slowly woke up, with no reason to hurry.',
      'The house stayed still in the early light while I took my time over breakfast and the morning paper.',
      'An unhurried start to the morning, listening to the street come alive outside, suited me well.',
    ]),
    effects: { stress: -2, happiness: 1 },
  },
  {
    id: 'old-photograph-elder', ages: [65, 110], category: 'life', probability: .25, cooldown: 8,
    text: 'I came across an old photograph tucked inside a book and remembered the exact afternoon it was taken.',
    effects: { happiness: 2 },
  },
  {
    id: 'family-visit-elder', ages: [65, 110], category: 'family', probability: .28, cooldown: 5,
    participant: localFamily,
    text: 'A family member dropped by unannounced with something fresh from the bakery.',
    narrative: (life, person) => eventStory(life, 'family-visit-elder', [
      `${person?.name} stopped by with pastries and stayed for an unhurried visit that brightened the whole week.`,
      `${person?.name} came over for the afternoon, and we spent hours catching up over warm tea.`,
      `Having ${person?.name} drop by for an unhurried visit filled the home with easy conversation.`,
    ]),
    effects: { happiness: 3 },
  },
  {
    id: 'meaningful-conversation-elder', ages: [65, 110], category: 'community', probability: .25, cooldown: 6,
    participant: anyFriend,
    text: 'A long conversation reminded me that good company never loses its warmth.',
    narrative: (_, person) => `I had a long, unhurried talk with ${person?.name} where we traded stories, laughed easily, and left nothing unsaid.`,
    effects: { happiness: 2, stress: -1 },
  },
  {
    id: 'long-forgotten-interest-elder', ages: [65, 105], category: 'life', probability: .24, cooldown: 8,
    text: 'I returned to a quiet pastime I had loved decades ago and enjoyed doing it purely for the pleasure of it.',
    effects: { creativity: 2, happiness: 2 },
  },
  {
    id: 'letter-from-old-friend', ages: [65, 110], category: 'community', probability: .25, cooldown: 7,
    participant: anyFriend,
    text: 'A thoughtful message from an old friend arrived out of the blue.',
    narrative: (_, person) => `I received a warm, thoughtful note from ${person?.name} checking in on my year and sharing news from theirs.`,
    effects: { happiness: 2 },
  },
  {
    id: 'reflecting-on-retirement', ages: [65, 108], category: 'career', probability: .28, cooldown: 8,
    eligible: fullyRetired,
    text: 'Looking back at my working years from retirement, I felt at peace with the effort I had put in and glad for the slower pace now.',
    effects: { happiness: 2, stress: -2 },
  },
  {
    id: 'favorite-bench-season', ages: [66, 110], category: 'life', probability: .23, cooldown: 6,
    eligible: (life) => mobile(life, 4),
    text: 'Noticing the trees change color along my regular walk made the season feel crisp and unhurried.',
    effects: { stress: -1, happiness: 1 },
  },
  {
    id: 'passing-down-story', ages: [65, 110], category: 'family', probability: .26, cooldown: 7,
    participant: youngerRelative,
    text: 'I shared a piece of family history with a younger relative so it wouldn’t be forgotten.',
    narrative: (_, person) => `I told ${person?.name} a few stories about earlier generations in our family, glad to see them genuinely curious.`,
    effects: { happiness: 2 },
  },
  {
    id: 'ordinary-good-day-elder', ages: [65, 110], category: 'life', probability: .26, cooldown: 6,
    text: 'Nothing dramatic happened today — just good food, fresh air, and an easy rhythm from morning to night.',
    narrative: (life) => eventStory(life, 'ordinary-good-day-elder', [
      'Nothing dramatic happened today — just good food, fresh air, and an easy rhythm from morning to night.',
      'The whole day unfolded smoothly without a single rush, leaving me quietly content by evening.',
      'An ordinary, comfortable day of simple routines turned out to be exactly what I wanted.',
    ]),
    effects: { happiness: 2, stress: -1 },
  },
];

// Calibrate expanded catalog weights so adding 110 events enriches variety without
// crowding out classic catalog events or eroding quiet-year balance under the 62% gate.
export const expandedLifeEvents: readonly LifeEvent[] = rawExpandedLifeEvents.map((event) => ({
  ...event,
  probability: Number((event.probability * (event.cooldown ? .42 : .55)).toFixed(3)),
}));
