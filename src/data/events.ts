import type { Contact, Life, LifeEvent } from '../engine/types.ts';
import { libraryEvents } from './libraryEvents.ts';
import { socialEventCatalog } from './socialEvents.ts';
import { activeCaseLimit, eyeCase, patientCaseLimit, playerPatient } from '../engine/healthTypes.ts';
import { careerEvents, fullyRetired } from './careerEvents.ts';
import { expandedLifeEvents } from './expandedLifeEvents.ts';
import { academicEvents } from './academicEvents.ts';
import { talentEvents } from './talentEvents.ts';
import { hasTalent } from './talents.ts';
import { professionalEventDefinition } from './professionalEvents.ts';
import { travelEvent } from '../engine/travelTypes.ts';
import { schoolCampusById } from './academics.ts';
import { hasMetPlayer } from '../engine/introductions.ts';
import { legalCaregivers } from '../engine/legalStatus.ts';
import { trainingFatigueIssue } from '../engine/lifestyleState.ts';
import { medicalMobilityIssue, physicalIllnessSeverity } from '../engine/medicalFunction.ts';
import { allContacts, isFamily, npcRandom } from '../engine/npcs.ts';
import { relationshipIdleYears, sharesRelationshipHome } from '../engine/relationships.ts';
import { currentClass, findContact, isPeer } from '../engine/school.ts';
import { availability } from '../engine/socialContext.ts';
import { pickStory } from '../engine/stories.ts';

const mobile = (life: Life, effort: number) => life.character.attributes.health >= 35 && physicalIllnessSeverity(life) < 3 &&
  !medicalMobilityIssue(life, effort) && (effort < 9 || !trainingFatigueIssue(life));

function selectParticipant(candidatesFor: (life: Life, event: string) => readonly Contact[]): NonNullable<LifeEvent['participant']> {
  return (life, event, recent) => {
    const candidates = [...new Map(candidatesFor(life, event).map((person) => [person.id, person])).values()]
      .sort((a, b) => a.id.localeCompare(b.id, 'en'));
    const weighted = candidates.map((person) => {
      const { affection, trust, familiarity, resentment } = person.bond;
      const idle = relationshipIdleYears(life, person);
      const previous = recent.find((entry) => entry.participant === person.id);
      const yearsSince = previous ? life.character.age - previous.age : Infinity;
      const repetition = yearsSince <= 1 ? .35 : yearsSince <= 3 ? .65 : 1;
      const ageDifference = event === 'first-classroom' ? Math.abs(person.age - life.character.age) : 0;
      const connection = 30 + (affection + trust + familiarity - resentment) / 4 + person.health / 6;
      const household = sharesRelationshipHome(life, person) ? 1.25 : 1;
      const nearby = person.city === life.character.city ? 1.15 : 1;
      return { person, weight: Math.max(1, connection) * household * nearby * repetition / (1 + idle * .12 + ageDifference * .15) };
    });
    let draw = npcRandom(life, `life-event-participant:${event}`, life.year).next() * weighted.reduce((total, { weight }) => total + weight, 0);
    return weighted.find(({ weight }) => (draw -= weight) < 0)?.person;
  };
}

function canContact(life: Life, person: Contact, event: string, location: 'local' | 'shared' | 'remote') {
  return person.alive && hasMetPlayer(life, person.id) && !availability(life, person, { key: event, location });
}

const localParents = (life: Life, event: string) => (life.social.parents.self ?? []).map((id) => findContact(life, id))
  .filter((person): person is Contact => !!person && person.city === life.character.city && canContact(life, person, event, 'local'));
const localParent = selectParticipant(localParents);
const localFriend = selectParticipant((life, event) => allContacts(life).filter((person) => 'friend' in person && person.friend &&
  person.city === life.character.city && person.bond.affection >= 55 && relationshipIdleYears(life, person) <= 3 &&
  canContact(life, person, event, 'local')));
const olderChildren = (life: Life, event: string) => life.social.people.filter((person) => person.age >= 16 &&
  life.social.parents[person.id]?.includes('self') && relationshipIdleYears(life, person) <= 4 &&
  canContact(life, person, event, 'remote'));
const olderChild = selectParticipant(olderChildren);
const familyAlbumContact = selectParticipant((life, event) => [...localParents(life, event), ...olderChildren(life, event)]);
const readingCompanion = selectParticipant((life, event) => {
  const caregivers = legalCaregivers(life);
  return allContacts(life).filter((person) => person.age >= 8 && person.city === life.character.city &&
    (caregivers.includes(person.id) || isFamily(life, person.id) && relationshipIdleYears(life, person) <= 3) &&
    canContact(life, person, event, 'local'));
});
export const firstClassroomPeerAvailable = (life: Life, person: Contact) => canContact(life, person, 'first-classroom', 'shared');
const schoolPeer = selectParticipant((life) => currentClass(life).filter((person) => isPeer(person) && firstClassroomPeerAvailable(life, person)));

function primaryStart(life: Life) {
  const enrollment = life.academic.enrollment;
  if (enrollment?.level !== 'primary' || enrollment.yearsCompleted > 1) return false;
  const firstYear = life.academic.history.reduce((year, entry) => entry.level === 'primary' ? Math.min(year, entry.startedYear) : year,
    enrollment.startedYear);
  return life.year - firstYear <= 1;
}

export const events: readonly LifeEvent[] = [
  ...academicEvents,
  ...talentEvents,
  professionalEventDefinition,
  { id: 'first-steps', ages: [1, 2], category: 'family', probability: 1, text: 'I took my first steps across the living room.', effects: { happiness: 3 } },
  { id: 'first-word', ages: [2, 3], category: 'family', probability: 1, text: 'I started saying my first words this year.', effects: { charisma: 2 } },
  { id: 'rain-puddles', ages: [2, 5], category: 'life', probability: .35, eligible: (life) => mobile(life, 6), text: 'I stamped through rain puddles until my boots filled with water.', effects: { happiness: 4 } },
  { id: 'picture-book', ages: [2, 6], category: 'family', probability: .45, participant: readingCompanion, allowWithoutParticipant: true,
    text: 'I kept going back to the same picture book to look at the drawings.',
    narrative: (_, person) => person ? `${person.name} and I went through my favorite picture book. I kept asking to see the same page again.` :
      'I kept going back to the same picture book to look at the drawings.', effects: { smarts: 2 } },
  { id: 'block-tower', ages: [3, 6], category: 'life', probability: .4, text: 'I built a block tower taller than I was. Watching it fall was half the fun.', effects: { creativity: 3 } },
  {
    id: 'first-classroom', ages: [3, 17], category: 'school', probability: 1, eligible: primaryStart, participant: schoolPeer, allowWithoutParticipant: true, decline: 'observe',
    text: 'On my first day of primary school, I spotted someone sitting alone at lunch.',
    narrative: (life, person) => {
      const enrollment = life.academic.enrollment!;
      const school = schoolCampusById.get(enrollment.institutionId)?.name ?? 'primary school';
      const justStarted = enrollment.startedYear === life.year && enrollment.yearsCompleted === 0 &&
        !life.academic.history.some(({ level }) => level === 'primary');
      return `${justStarted ? `On my first day at ${school}` : `While I was getting used to my class at ${school}`}, I saw ${person?.name} sitting alone at lunch.`;
    },
    choices: [
      { id: 'join', label: 'Sit with them', emoji: 'support', outcome: 'I shared my lunch and we talked until the bell rang.', effects: { happiness: 4, charisma: 4 } },
      { id: 'observe', label: 'Take a quiet moment', emoji: 'decline', outcome: 'I took time to get used to my new classroom at my own pace.', effects: { stress: -4, discipline: 2 } },
    ],
  },
  { id: 'loose-tooth', ages: [6, 8], category: 'family', probability: .5, text: 'I lost my first tooth and spent the day noticing the gap every time I smiled.' },
  { id: 'paper-kite', ages: [6, 9], category: 'life', probability: .35, eligible: (life) => mobile(life, 6), text: 'I made a paper kite and finally got it into the air on the third try.', effects: { creativity: 3, discipline: 2 } },
  { id: 'spelling-round', ages: [7, 10], category: 'school', probability: 0, eligible: () => false, text: 'I stayed up practicing for a spelling round and remembered the hardest word.', effects: { smarts: 3, discipline: 2 } },
  { id: 'harbor-walk', ages: [7, 13], category: 'community', probability: .55, eligible: (life) => life.character.city === 'Alder Bay' && mobile(life, 4), participant: localParent,
    text: 'I counted boats at the harbor with my family.', narrative: (_, person) => `I counted the boats at the Alder Bay harbor with ${person?.name}. I lost track whenever a boat came back in.`, effects: { stress: -1, happiness: 2 } },
  { id: 'market-stall', ages: [8, 14], category: 'community', probability: .65, eligible: (life) => life.character.city === 'Bellmere', text: 'A fruit seller at the market taught me to tell which pears were ripe by smell.', effects: { smarts: 2, happiness: 2 } },
  { id: 'railway-museum', ages: [8, 14], category: 'community', probability: .65, eligible: (life) => life.character.city === 'Northwick' && mobile(life, 4),
    text: 'I visited the railway museum and looked inside an old locomotive cab.', effects: { smarts: 2, happiness: 2 } },
  { id: 'relay', ages: [8, 13], category: 'school', probability: .32, eligible: (life) => mobile(life, 12), modifier: (life) => hasTalent(life, 'sports') ? 1.6 : 1, text: 'My relay team dropped the baton and finished the race together anyway.', effects: { athleticism: 2, discipline: 1 } },
  { id: 'garden', ages: [9, 15], category: 'family', probability: .32, participant: localParent, eligible: (life) => mobile(life, 6),
    text: 'I helped plant beans in a shared garden.', narrative: (_, person) => `I helped ${person?.name} plant beans in a shared garden and measured them every weekend.`, effects: { discipline: 1, happiness: 2 } },
  {
    id: 'library-mentor', ages: [10, 11], category: 'school', probability: .45, decline: 'pass', text: 'A librarian invited me to help run a Saturday reading circle.',
    choices: [
      { id: 'join', label: 'Join the reading circle', emoji: 'study', outcome: 'I volunteered to read aloud with younger students on Saturdays.', effects: { smarts: 2, stress: 2 }, delayed: { years: 2, text: 'I received a thank-you letter for the reading circle I helped start.', effects: { reputation: 3, charisma: 1 } } },
      { id: 'pass', label: 'Keep Saturdays free', emoji: 'decline', outcome: 'I thanked the librarian and kept my Saturdays free.', effects: {} },
    ],
  },
  { id: 'science-fair', ages: [11, 15], category: 'school', probability: 0, eligible: () => false, text: 'I explained my homemade water filter at the school science fair.', effects: { smarts: 4, reputation: 3 } },
  { id: 'missed-bus', ages: [11, 17], category: 'school', probability: 0, eligible: () => false, text: 'I missed the school bus and had to explain why I arrived late.', effects: { stress: 4, discipline: 2 } },
  { id: 'family-budget', ages: [12, 17], category: 'family', probability: .45, participant: localParent, eligible: (life) => life.character.background === 'working-class',
    text: 'I started comparing prices before our weekly shop.', narrative: (_, person) => `I compared prices with ${person?.name} before we did the weekly shop.`, effects: { discipline: 2 } },
  { id: 'instrument', ages: [12, 17], category: 'life', probability: .3, modifier: (life) => hasTalent(life, 'singing') ? 1.7 : 1, text: 'I borrowed a battered keyboard and learned a song by ear.', effects: { creativity: 5, happiness: 2 } },
  { id: 'tutor', ages: [13, 17], category: 'school', probability: .48, participant: localParent, eligible: (life) => life.character.background === 'affluent',
    text: 'I went through a few exam questions with a parent.', narrative: (_, person) => `I went through a few exam questions with ${person?.name} and learned to explain the problems myself.`, effects: { smarts: 2, stress: -1 } },
  {
    id: 'school-festival', ages: [14, 16], category: 'school', probability: .5, decline: 'pass', text: 'The school festival needed a stage crew and someone to take charge of tickets.',
    choices: [
      { id: 'stage', label: 'Paint the backdrop', emoji: 'art', outcome: 'I painted the backdrop with the stage crew. We needed an extra evening to finish.', effects: { creativity: 3, stress: 2 } },
      { id: 'tickets', label: 'Organize tickets', emoji: 'support', outcome: 'I organized the seating and helped people find their places.', effects: { discipline: 2, charisma: 1 } },
      { id: 'pass', label: 'Attend as a guest', emoji: 'decline', outcome: 'I watched from the audience and left when the show ended.', effects: { happiness: 1 } },
    ],
  },
  { id: 'finals', ages: [16, 17], category: 'school', probability: .7, text: 'My final exams landed in the same week. I made a schedule and stuck to it.', effects: { smarts: 3, discipline: 3, stress: 6 } },
  { id: 'graduation-photo', ages: [16, 115], category: 'school', probability: 1, eligible: () => false, text: 'We took a class photo after graduation. I kept a copy to remember the day.', effects: { happiness: 5 } },
  {
    id: 'graduation-plan', ages: [16, 115], category: 'school', probability: 1, eligible: () => false,
    text: 'With a high school qualification in hand, I had to decide what to do next.',
    choices: [
      { id: 'university', label: 'Apply to University', emoji: 'university', academicPath: 'university', outcome: 'I decided to explore university programs.', effects: {} },
      { id: 'gap-year', label: 'Take a Gap Year', emoji: 'study', academicPath: 'gap-year', outcome: 'I planned to take a year away from formal education.', effects: { stress: -4 } },
      { id: 'workforce', label: 'Find a Job', emoji: 'career', academicPath: 'workforce', outcome: 'I set my sights on joining the workforce.', effects: {} },
      { id: 'no-higher-education', label: 'Continue Without Higher Education', emoji: 'next', academicPath: 'no-higher-education', outcome: 'I decided to continue without enrolling in another school for now.', effects: {} },
    ],
  },
  {
    id: 'neighborhood-grant', ages: [19, 38], category: 'community', probability: .3, decline: 'pass', eligible: (life) => life.character.attributes.discipline >= 48, text: 'The neighborhood council asked for volunteers to restore a neglected courtyard.',
    choices: [
      { id: 'lead', label: 'Help plan the work', emoji: 'accept', outcome: 'I put together a work plan and recruited volunteers. It took more time than I expected.', effects: { reputation: 2, stress: 4 }, delayed: { years: 1, text: 'I heard that the courtyard I helped plan had reopened as a public garden.', effects: { happiness: 2, reputation: 2 } } },
      { id: 'plant', label: 'Help for one afternoon', emoji: 'support', outcome: 'I helped the volunteers label the garden beds and left the larger decisions with the council.', effects: { happiness: 2 } },
      { id: 'pass', label: 'Decline the invitation', emoji: 'decline', outcome: 'I thanked the council and kept my schedule open.', effects: {} },
    ],
  },
  { id: 'lost-wallet', ages: [18, 68], category: 'community', probability: .13, text: 'I handed in a wallet I found near the entrance of a shop. Its owner left a note to thank me.', effects: { happiness: 1 } },
  { id: 'moving-boxes', ages: [19, 60], category: 'community', probability: .21, eligible: (life) => mobile(life, 14), text: 'I helped a neighbor carry a few boxes during their move.', effects: { reputation: 1, energy: -2 } },
  { id: 'class-reunion', ages: [23, 65], category: 'school', probability: .24, eligible: (life) => life.academic.history.some(({ level, endedYear, outcome, institutionId }) =>
    level === 'high' && outcome === 'graduated' && life.year - endedYear >= 5 && schoolCampusById.get(institutionId)?.city === life.character.city),
    text: 'I went to a class reunion and learned what my old classmates had been doing.', effects: { happiness: 2 } },
  { id: 'open-mic', ages: [20, 65], category: 'community', probability: .25, eligible: (life) => life.skills.hobbies.includes('writing') || (life.skills.entries.writing?.proficiency ?? 0) >= 15, text: 'I read a short piece at a local open mic and made it to the end without rushing.', effects: { charisma: 2 } },
  { id: 'community-run', ages: [21, 65], category: 'health', probability: .19, eligible: (life) => life.character.attributes.athleticism >= 45 && mobile(life, 15), text: 'I finished a local fun run after taking the first half at an easy pace.', effects: { happiness: 2, energy: -3 } },
  { id: 'cold-season', ages: [20, 48], category: 'health', probability: .1, text: 'I noticed a sore throat and a runny nose.', illness: 'cold',
    eligible: (life) => life.illnesses.length < activeCaseLimit &&
      life.illnesses.filter(({ patient }) => patient === playerPatient).length < patientCaseLimit &&
      !life.illnesses.some(({ patient, illness }) => patient === playerPatient && illness === 'cold') },
  { id: 'recipe', ages: [24, 65], category: 'family', probability: .28, participant: localParent, text: 'A parent taught me a family recipe.',
    narrative: (_, person) => `${person?.name} showed me how to make a family recipe from memory. I wrote down the measurements.`, effects: { happiness: 2, creativity: 1 } },
  { id: 'flooded-street', ages: [25, 73], category: 'community', probability: .12, text: 'Heavy rain closed a street I used regularly. I had to take the long way around.', effects: { stress: 2 } },
  { id: 'old-injury', ages: [31, 57], category: 'health', probability: .035,
    eligible: (life) => life.illnesses.filter(({ patient }) => patient === playerPatient).length < patientCaseLimit &&
      !life.illnesses.some(({ patient, illness }) => patient === playerPatient && illness === 'back-injury'),
    modifier: (life) => life.character.attributes.athleticism >= 65 ? 1.4 : 1, text: 'An injury made me slow down and change how I exercise.', illness: 'back-injury' },
  { id: 'oral-histories', ages: [35, 60], category: 'community', probability: .2, eligible: (life) => life.character.attributes.charisma >= 48, text: 'I recorded a neighbor’s memories for the library’s local history collection.', effects: { charisma: 3, reputation: 5 } },
  { id: 'repair-cafe', ages: [32, 61], category: 'community', probability: .22, text: 'I fixed a broken lamp at a repair café with tools I had never used.', effects: { creativity: 3, discipline: 3 } },
  { id: 'tree-planting', ages: [35, 65], category: 'community', probability: .23, eligible: (life) => mobile(life, 12),
    text: 'I planted a street tree and signed up to water it through its first summer.', effects: { discipline: 3, happiness: 3 } },
  { id: 'vision-check', ages: [41, 63], category: 'health', probability: .28,
    eligible: (life) => !life.illnesses.some((item) => item.patient === playerPatient && eyeCase(item)),
    text: 'I found that reading in a brighter spot was more comfortable.', effects: { stress: -1 } },
  { id: 'care-package', ages: [40, 85], category: 'family', probability: .25, participant: localParent, text: 'I checked in with a parent.',
    narrative: (_, person) => `I made time to visit ${person?.name}. We had a proper conversation without rushing to get somewhere else.`, effects: { happiness: 2 } },
  {
    id: 'time-capsule', ages: [48, 69], category: 'community', probability: .32, decline: 'pass', text: 'The library asked what I would leave in a neighborhood time capsule.',
    choices: [
      { id: 'write', label: 'Write a letter', emoji: 'art', outcome: 'I wrote a letter about what an ordinary day in my neighborhood was like.', effects: { creativity: 2 } },
      { id: 'help', label: 'Help collect stories', emoji: 'support', outcome: 'I spent the afternoon helping other residents record their memories.', effects: { charisma: 2, energy: -2 } },
      { id: 'pass', label: 'Leave it to others', emoji: 'decline', outcome: 'I let the library know I wouldn’t be contributing.', effects: {} },
    ],
  },
  { id: 'sleep-routine', ages: [43, 83], category: 'health', probability: .25, eligible: (life) => life.character.attributes.stress >= 18 && life.character.attributes.energy < 90, text: 'I gave myself a few quieter evenings after a tiring stretch.', effects: { stress: -2, energy: 1 } },
  { id: 'old-diary', ages: [50, 100], category: 'life', probability: .22, text: 'I thought about what I had expected from adulthood and which parts of my life had surprised me.' },
  { id: 'new-route', ages: [55, 95], category: 'health', probability: .22, eligible: (life) => mobile(life, 4), text: 'I found a quieter walking route with places to stop when I needed a rest.', effects: { stress: -2 } },
  { id: 'family-album', ages: [56, 100], category: 'family', probability: .25, participant: familyAlbumContact, text: 'I spent some time putting names to old family photos.',
    narrative: (life, person) => person && canContact(life, person, 'family-album', 'local') ?
      `${person.name} and I spent some time putting names to old family photos.` : `I called ${person?.name} to ask about some names in the family photos.`, effects: { happiness: 2 } },
  { id: 'board-games', ages: [58, 86], category: 'community', probability: .24, text: 'I joined a weekly board game table and taught the group a game from my childhood.', effects: { smarts: 2, charisma: 3 } },
  { id: 'winter-stiffness', ages: [64, 94], category: 'health', probability: .18, eligible: (life) => life.character.attributes.health < 70,
    text: 'After waking up stiff a few times, I started taking my mornings more slowly.', effects: { energy: -1 } },
  { id: 'music-archive', ages: [63, 87], category: 'life', probability: .22, text: 'I put together a list of the songs that had stayed with me over the years.', effects: { creativity: 3, happiness: 4 } },
  { id: 'library-donation', ages: [67, 94], category: 'community', probability: .24, text: 'I donated a box of books with handwritten notes tucked into their pages.', effects: { reputation: 3, happiness: 3 } },
  { id: 'balcony', ages: [69, 110], category: 'life', probability: .23, text: 'I started noticing the same birds outside in the mornings and learned to recognize their calls.', effects: { happiness: 1 } },
  { id: 'park-bench', ages: [73, 103], category: 'community', probability: .23, eligible: (life) => mobile(life, 4), text: 'I took my time getting to the park and spent a little while watching people go by.', effects: { happiness: 1 } },
  { id: 'warm-visit', ages: [65, 110], category: 'community', probability: .27, participant: localFriend, text: 'A friend came over to talk.',
    narrative: (_, person) => `${person?.name} stopped by to see how I was doing. We ended up talking for most of the afternoon.`, effects: { happiness: 2 } },
  { id: 'show-my-drawing', ages: [5, 12], category: 'school', probability: .35, participant: localParent, text: 'I brought a drawing home from school.',
    narrative: (_, person) => `I brought a drawing home from school and turned it the right way up before showing it to ${person?.name}.`, effects: { creativity: 1 } },
  { id: 'thinking-about-next-year', ages: [13, 17], category: 'school', probability: .3, cooldown: 4, text: 'I thought about what I wanted to do after school.',
    narrative: (life) => pickStory(life, 'thinking-about-next-year', [
      'I started thinking about which subjects I would miss if I stopped taking them.',
      'I made a short list of things I wanted to get better at before leaving school.',
      'I realized I could enjoy a subject without needing to make a career out of it.',
    ]) },
  { id: 'friend-at-a-crossroads', ages: [18, 95], category: 'community', probability: .24, cooldown: 6, participant: localFriend, text: 'I caught up with a friend.',
    narrative: (life, person) => pickStory(life, 'friend-at-a-crossroads', [
      `I caught up with ${person?.name}. We spent more time talking about the things we had in common than about what had changed.`,
      `${person?.name} asked what I wanted to make more time for. I had to think about it for a while before answering.`,
      `I spent a quiet afternoon talking with ${person?.name}. By the time we said goodbye, I realized how much we had found to talk about.`,
    ]), effects: { happiness: 1 } },
  { id: 'room-to-grow', ages: [35, 100], category: 'family', probability: .3, cooldown: 7, participant: olderChild, text: 'I talked with my child about their plans.',
    narrative: (life, person) => person && canContact(life, person, 'room-to-grow', 'local') ? pickStory(life, 'room-to-grow', [
      `When I saw ${person.name}, I asked about their plans and listened before offering any advice.`,
      `${person.name} and I sat down to talk about something they had worked out on their own. I remembered how quickly I used to step in to help.`,
    ]) : pickStory(life, 'room-to-grow', [
      `I called ${person?.name} to ask about their plans and listened before offering any advice.`,
      `Over the phone, ${person?.name} told me something they had worked out on their own. I remembered how quickly I used to step in to help.`,
    ]), effects: { happiness: 1 } },
  { id: 'free-time-after-work', ages: [50, 107], category: 'career', probability: .3, cooldown: 6,
    eligible: (life) => fullyRetired(life) && life.skills.hobbies.length > 0, text: 'I made time for a hobby in retirement.',
    narrative: (life) => pickStory(life, 'free-time-after-work', [
      'In retirement I could spend longer on a hobby without keeping an eye on the time.',
      'I set aside part of the week for a hobby and enjoyed being able to pick it up whenever I felt like it.',
    ]), effects: { stress: -1 } },
  ...careerEvents,
  ...expandedLifeEvents,
];

const vacationEvent: LifeEvent = {
  id: travelEvent, ages: [0, 115], category: 'life', probability: 0, text: '',
  choices: [
    { id: 'engage', label: 'Continue', emoji: 'accept', outcome: '', effects: {} },
    { id: 'alternate', label: 'Choose another option', emoji: 'decline', outcome: '', effects: {} },
  ],
};
export const eventById = new Map([...events, ...libraryEvents, ...socialEventCatalog, vacationEvent].map((event) => [event.id, event]));
