import { familyRelation } from './kinship.ts';
import { isFormerRomance } from './narrativeContext.ts';
import { activeFor } from './relationships.ts';
import { isWorkContact } from './workplace.ts';
import type { Contact, Life } from './types.ts';

// In outcome order. These can follow a conversation, a short visit, or a shared activity.
export const socialNarratives = [
  [
    'A small disagreement turned into an argument.',
    'I felt talked over and had trouble keeping my patience.',
    'We kept coming back to the same disagreement and left it unresolved.',
    'I got defensive, and the rest of our time together felt tense.',
    'We both wanted to have the last word.',
    'An offhand remark hit a sore spot, and tempers rose.',
    'I tried to explain myself, but the tension only grew.',
    'Neither of us was ready to give the other any ground.',
    'By the end I needed some space to cool down.',
    'We stopped before we said anything we might regret.',
  ],
  [
    'I felt more drained afterward than I had at the start.',
    'I tried to make the best of it, but I was relieved when it ended.',
    'A thoughtless remark spoiled the mood for me.',
    'I felt like I was doing most of the work to keep things friendly.',
    'I had hoped for a little patience and came away disappointed.',
    'Something about their tone stayed with me afterward.',
    'I felt dismissed when I tried to explain what I meant.',
    'Little irritations added up, and I ended up watching the time.',
    'We kept missing each other’s cues, and I left frustrated.',
    'I gave up trying to smooth things over and called it a day.',
  ],
  [
    'Neither of us quite found our rhythm.',
    'I second-guessed what to say and let a silence stretch too long.',
    'I tried to lighten the mood, but my joke fell flat.',
    'We started to speak at the same time and then both went quiet.',
    'I struggled to tell whether they wanted to keep going.',
    'We were polite, but it took effort to get comfortable.',
    'I thought of a better way to put things after it was over.',
    'We smiled through a few moments when I wasn’t sure what to do next.',
    'I kept starting a thought and deciding to leave it unfinished.',
    'The goodbye came as something of a relief after all those pauses.',
  ],
  [
    'It was a straightforward way to spend a little time together.',
    'We wrapped up in good time and went back to our routines.',
    'I was glad to check in, even if there was little news.',
    'We kept things brief because we both had other things to do.',
    'It was a quiet part of an otherwise ordinary day.',
    'We took our time without making any particular plans.',
    'I had about as much on my mind afterward as I did at the start.',
    'We spent a few minutes together before going our separate ways.',
    'A short check-in was enough for today.',
    'We kept to familiar ground, and the time passed comfortably.',
  ],
  [
    'We found ourselves laughing over the smallest details.',
    'I was surprised by how easily I could relax around them.',
    'One story reminded us of another, and neither of us was in a hurry.',
    'They paid attention to the little things I usually leave out.',
    'I carried some of their good humor with me into the rest of my day.',
    'We each got a turn to share what we were most excited about.',
    'A quiet moment together turned out to be the nicest part of my day.',
    'They picked up on my joke and made it funnier.',
    'I came away with a small idea I wanted to try for myself.',
    'I had been distracted all day, but it was easy to be present with them.',
  ],
  [
    'They understood something I had been struggling to put into words.',
    'An unexpected moment of kindness stayed with me long after we parted.',
    'We laughed until we had to stop and catch our breath.',
    'I came away seeing something familiar in a completely different way.',
    'We made a little tradition out of something that started by chance.',
    'I learned something about them I wanted to remember.',
    'I kept thinking about how much it had meant to be heard.',
    'One small moment brought back a memory I hadn’t thought about in years.',
    'Something they said gave me courage to revisit a decision I’d been putting off.',
    'By the time we parted I knew what I would remember about this day.',
  ],
] as const;

export function conversationContext(life: Life, person: Contact) {
  const relation = familyRelation(life, person.id);
  if (relation === 'parent' || relation === 'step-parent' || relation === 'child' || person.role === 'Child' ||
    person.role === 'Mother' || person.role === 'Father') return 'parent-child';
  if (relation === 'grandparent' || person.role === 'Grandparent') return 'grandparent';
  if (relation === 'sibling' || relation === 'half-sibling' || relation === 'step-sibling' || person.role === 'Sibling') return 'sibling';
  if (activeFor(life, person.id)) return 'partner';
  if (relation) return 'extended-family';
  if (isWorkContact(person)) return 'work';
  if (person.role === 'Teacher' || person.role === 'Professor') return 'educator';
  if (person.role === 'Classmate' || person.role === 'Student') return 'classmate';
  if (isFormerRomance(life, person.id)) return 'former-romance';
  return 'friend' in person && person.friend ? 'friend' : 'acquaintance';
}

// Each role adds a difficult, ordinary, and positive reaction. General pools remain available for variety.
const conversationReactions = {
  'parent-child': ['It was hard to feel heard when we wanted different things for me.', 'We checked in on the little things going on at home.', 'It felt good to have a moment together without anyone needing to hurry.'],
  grandparent: ['We saw things differently, and I couldn’t find a way to bridge the gap.', 'We took a little time to see how the other was getting on.', 'They remembered a detail I’d forgotten, and it brought the story to life.'],
  sibling: ['We fell into an old habit of interrupting each other.', 'We traded updates before turning back to what we were doing.', 'It was easy to laugh with someone who already knew the backstory.'],
  'extended-family': ['I felt put on the spot when the subject turned back to family.', 'We filled in a few gaps about what had been happening in the family.', 'It was nice to learn something about them beyond the usual family news.'],
  partner: ['I wanted us to listen to each other, but we both got caught up in making our point.', 'We touched base about how things had been lately.', 'Having a little uninterrupted time together made me feel closer to them.'],
  'former-romance': ['Old tension surfaced faster than either of us expected.', 'We kept the conversation polite and stayed on safe ground.', 'It was a relief to talk without letting the past take over the whole conversation.'],
  work: ['We struggled to talk through our different approaches without getting defensive.', 'We compared notes and left the next step for another day.', 'I came away with a better sense of how they approach a problem.'],
  educator: ['I struggled to ask a follow-up when I still didn’t understand.', 'I got a quick answer and let them get on with their day.', 'They made room for a follow-up question I hadn’t expected to ask.'],
  classmate: ['We had a hard time agreeing, and I was ready to change the subject.', 'We swapped a few thoughts about class and moved on.', 'It was reassuring to hear that someone else in class had wondered the same thing.'],
  friend: ['I’d expected them to understand where I was coming from and felt let down.', 'We caught up without much news to share.', 'We picked up where we’d left off as if no time had passed.'],
  acquaintance: ['I felt like I was guessing what was safe to bring up.', 'We stayed on easy topics while we got to know each other a little.', 'We discovered something we had in common that I wouldn’t have guessed.'],
} satisfies Record<ReturnType<typeof conversationContext>, readonly [string, string, string]>;

export function conversationReactionsFor(life: Life, person: Contact, outcome: number, empathy: number, tension: number) {
  const [difficult, ordinary, positive] = conversationReactions[conversationContext(life, person)];
  const age = Math.min(life.character.age, person.age);
  if (age < 6) {
    return [outcome < 3 ? 'We had trouble taking turns, and I wanted to stop.' : outcome === 3 ?
      'We talked a little before something else caught my eye.' : 'We made each other giggle and kept going for a little longer.'];
  }
  if (outcome < 3) return tension >= 35 && outcome !== 2
    ? [difficult, 'The things we had left unsaid before made this harder.'] : [difficult];
  if (outcome === 3) return [ordinary];
  return empathy >= 65 ? [positive, 'They waited until I was ready to say what I meant.'] : [positive];
}
