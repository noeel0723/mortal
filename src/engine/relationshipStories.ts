import { jobById } from '../data/jobs.ts';
import { familyRelation } from './kinship.ts';
import type { RelationshipActivity } from './interactions.ts';
import type { ConnectionKind } from './connectionActions.ts';
import { activeFor, relationshipIdleYears, sharesRelationshipHome } from './relationships.ts';
import { npcProfile } from './npcs.ts';
import { isCurrentClassContact } from './school.ts';
import { conversationContext } from './socialNarratives.ts';
import { pickStory } from './stories.ts';
import type { Contact, Life, Person, SchoolContact } from './types.ts';
import { isCurrentCoworker, isWorkContact } from './workplace.ts';

export function connectionStory(life: Life, person: Contact, kind: ConnectionKind, topic: string, reaction: string, weight: number, caregiver?: string) {
  const { name, id } = person;
  const toddler = Math.min(life.character.age, person.age) < 3;
  if (toddler && (kind === 'play' || kind === 'child-play' || kind === 'comfort' || kind === 'child-comfort')) {
    return pickStory(life, `connection:${id}:${kind}`, kind.includes('comfort') ? [
      `I shared a quiet moment with ${name} and things felt calmer afterward.`,
      `I sat with ${name} until the fuss had passed.`,
    ] : [`I played a little game of peekaboo with ${name}.`, `I sat beside ${name} as we turned the pages of a picture book.`], true);
  }
  const visit = caregiver ? `I went with ${caregiver} to visit ${name}.` : `I visited ${name}.`;
  const play = Math.min(life.character.age, person.age) < 7 ? [
    `${name} and I built a tower together. We laughed when it fell and decided to build it again.`,
    `${name} and I made a pretend shop and took turns being the customer.`,
    `I rolled a ball back and forth with ${name}. We made up a rule each time we missed it.`,
  ] : [
    `${name} and I played cards and kept asking for one more round.`,
    `I worked on a puzzle with ${name}. We took turns finding the pieces that fit.`,
  ];
  const scenes: Partial<Record<ConnectionKind, [string, ...string[]]>> = {
    play: [play[0]!, ...play.slice(1)],
    'child-play': [play[0]!, ...play.slice(1)],
    visit: [`${visit} We looked through old photos and talked about the people in them.`,
      `${visit} We shared a snack and they told me a story from when they were younger.`,
      `${visit} We spent part of the afternoon sorting through a box of old keepsakes.`],
    invite: [
      `${name} came over. We shared a snack and took our time catching up.`,
      `I invited ${name} over for a quiet afternoon and put the kettle on while we talked.`,
      `${name} stopped by for a visit, and we ended up chatting longer than either of us expected.`,
    ],
    comfort: [`I told ${name} what had been upsetting me. They listened and helped me feel calmer.`,
      `I sat with ${name} while I tried to find the words. They stayed with me until I was ready to talk.`,
      `I asked ${name} to sit with me. The problem was still there, but it felt more manageable after we talked.`],
    help: [`I asked ${name} for help. We broke the problem into smaller steps and tried the first one together.`,
      `I showed ${name} where I was stuck. They helped me figure out what to try next.`],
    toy: [`I asked ${name} for the toy I’d been hoping for, and they agreed to get it for me.`],
    funding: [`I explained which expenses I was struggling to cover. ${name} agreed to contribute.`],
    money: [`I contributed toward ${name}’s essential expenses after we talked about what would help.`],
    'support-university': [`I contributed toward ${name}’s studies and asked how their program was going.`],
    stories: [`${name} told me a family story I’d never heard. I asked what happened next.`,
      `I listened while ${name} described a tradition they remembered from childhood.`],
    birthday: [
      `I celebrated ${name}’s birthday with them and stayed to share a piece of cake.`,
      `I spent ${name}’s birthday with them and stayed after dinner to talk.`,
      `I made sure to celebrate ${name}’s birthday properly and brought along something thoughtful.`,
    ],
    care: [
      `I offered to help ${name} with a few things around their home. We picked what would make their week easier.`,
      `I checked in on ${name} and took care of a few errands so they could rest.`,
      `I spent part of the day helping ${name} get their home sorted and comfortable.`,
    ],
    appointment: [
      `I went with ${name} to their appointment and helped them keep track of the questions they wanted to ask.`,
      `I accompanied ${name} to their appointment and waited with them until everything was wrapped up.`,
    ],
    'basic-skills': [
      `I counted toys with ${name} as we put them away, taking turns to find the next one.`,
      `I practiced letters and simple words with ${name} while we looked through a picture book.`,
      `I showed ${name} how to sort shapes and colors, celebrating each one they got right.`,
    ],
    'school-event': [
      `I went to ${name}’s school event and asked them to show me what they had been working on.`,
      `I sat in the audience for ${name}’s school event and stayed afterward to hear how it felt.`,
    ],
    'family-time': [
      `I set aside the afternoon for ${name}. We picked an activity and did it together.`,
      `I cleared my schedule to spend an unhurried afternoon with ${name}.`,
      `${name} and I kept things simple and spent a relaxed day together.`,
    ],
    wedding: [`I joined ${name} to celebrate their wedding and heard what they remembered most about the day.`],
    grandchildren: [`I spent time with ${name}’s children and let them choose what we did together.`],
    'help-housing': [`${name} and I compared housing options they could afford and talked about what they wanted nearby.`],
    'child-comfort': [
      `I stayed with ${name} and listened until they felt ready to tell me what was wrong.`,
      `I sat beside ${name} and gave them a quiet moment before we talked through what had upset them.`,
    ],
    emotional: [
      `I gave ${name} time to talk about what had been weighing on them and listened to what they needed.`,
      `I checked in with ${name} and stayed while they talked through a difficult week.`,
      `I sat down with ${name} so they had someone steady to confide in.`,
    ],
    gather: [
      `${name} and I planned who to invite and what we could do at our next family gathering.`,
      `I checked in with ${name} to coordinate a get-together for the family.`,
    ],
  };
  const scene = scenes[kind];
  if (scene && weight >= 0) return pickStory(life, `connection:${id}:${kind}`, scene, true);
  if (scene) {
    const approach = kind === 'visit' ? visit : kind === 'play' || kind === 'child-play' ?
      `I asked ${name} if they wanted to play with me.` : `I approached ${name} about ${topic}.`;
    return `${approach} ${reaction}`;
  }
  return `I spoke with ${name} about ${topic}. ${reaction}`;
}


function parentConversation(life: Life, parent: Person) {
  const name = `my ${parent.role.toLowerCase()}, ${parent.name}`;
  const { age } = life.character;
  const topics = age < 6 ? [
    'which animals would make the funniest pets',
    'what I might see on my next trip to the park',
    'why some clouds look like animals',
    'what we should put in our Sunday pancakes',
    'which bedtime story I wanted to hear again',
    'how far a paper boat might float',
  ] : [
    'which neighborhood spot makes the best snacks',
    'what we would do on a rainy day with nowhere to be',
    'who played better, Ronaldo or Messi',
    'a meal we thought would be fun to make together',
    'a small job around the house I wanted to learn to do',
    'how our neighborhood used to look',
    ...(age >= 12 ? ['what I was like as a child', 'the things we remember differently about my childhood'] : []),
  ];
  const current = life.career.current;
  const title = current && jobById.get(current.jobId)?.title;
  if (title) topics.push(`how work has been going in my role as ${title.toLowerCase()}`, 'what a typical day at my workplace looks like',
    'which parts of my working week I enjoy most');
  if (life.academic.enrollment) topics.push('what I have been learning lately', 'how I get ready for a busy week of classes');
  if (life.career.retiredYear !== null) topics.push('how I have been spending my time in retirement');
  return topics.map((topic) => `I talked with ${name}, about ${topic}.`);
}

function teacherConversation(person: SchoolContact) {
  const professor = person.role === 'Professor';
  const topics = professor ? [
    'a recent lecture we both found interesting',
    'how researchers choose a question worth investigating',
    'which book would help me understand a difficult topic',
    'how to plan a semester around a long project',
    'what they enjoy about teaching their subject',
    'how to tell a promising idea from a question that is too broad',
  ] : [
    'the most surprising thing we learned in class',
    'how to get unstuck when homework feels difficult',
    'which book would be fun to read next',
    'an example from class that helped me understand the lesson',
    'what made them want to become a teacher',
    'the part of the next lesson I was most curious about',
  ];
  return topics.map((topic) => `I talked with my ${person.role.toLowerCase()}, ${person.name}, about ${topic}.`);
}

export function conversationStory(life: Life, person: Contact, remote = false) {
  const context = conversationContext(life, person);
  const young = Math.min(life.character.age, person.age) < 8;
  let stories: string[];
  if (isWorkContact(person)) {
    const active = isCurrentCoworker(life, person);
    const topics = active ? [
      'how the week at work was going',
      'which lunch spots are worth the walk from work',
      'a task that took longer than either of us expected',
      'what helps us focus when the workplace gets busy',
      'a shortcut we wish someone had shown us in our first week',
      ...(person.role !== 'Co-worker' ? ['how our team can make handovers clearer', 'what they wish they had learned in their first job'] : []),
    ] : [
      'an old story from our former workplace',
      'how much our daily routines have changed since we worked together',
      'what we miss about the team we used to work with',
      'the funniest thing we remember from our old break room',
      'which habits we carried into our next jobs',
    ];
    stories = topics.map((topic) => `I talked with ${person.name} about ${topic}.`);
  } else if ('hobby' in person) stories = [
    `I talked with ${person.name} about ${person.hobby}, the hobby we bonded over at the library.`,
    `I asked ${person.name} what they had been reading since we last met.`,
    `I swapped library recommendations with ${person.name}.`,
    `I talked with ${person.name} about a book that changed their mind about something.`,
  ];
  else if (person.role === 'Mother' || person.role === 'Father') stories = parentConversation(life, person);
  else if ('stage' in person && (person.role === 'Teacher' || person.role === 'Professor') && isCurrentClassContact(life, person)) stories = teacherConversation(person);
  else {
    const byRole: Partial<Record<typeof context, string[]>> = {
      'parent-child': young ? ['a drawing they wanted to show me', 'which animal we should look for at the park'] :
        ['a decision we each remembered differently', 'how much space to leave for trying things independently'],
      grandparent: ['what the neighborhood was like when they were young', 'the story behind an old family photo', 'a recipe they learned from someone in the family'],
      sibling: ['a small piece of family news', 'what we each hoped to do next', 'the family rules we would write differently'],
      'extended-family': ['where a family tradition started', 'someone we both hoped to see at the next family gathering'],
      friend: young ? ['a secret hideout we could make out of pillows', 'which game to play next'] :
        ['a recommendation we had been saving for each other', 'a plan we kept saying we would get around to making'],
      acquaintance: ['what we liked about the neighborhood', 'something we had each been curious to try nearby'],
      classmate: 'stage' in person && isCurrentClassContact(life, person) ?
        ['which part of our last class surprised us', 'how we were getting on with schoolwork'] :
        ['what had changed since we were in class together', 'how our plans had changed since we last saw each other at school'],
      partner: ['what we noticed the first time we met', 'a small tradition we wanted to keep', 'what would make a busy week easier for both of us'],
    };
    const topics = Math.min(life.character.age, person.age) < 12 ? [
      'what aliens might eat for breakfast',
      'which cartoon character we would take on an adventure',
      'how to build the best blanket fort',
    ] : [
      'who played better, Ronaldo or Messi',
      'the last film that surprised us',
      'which songs we would put on a shared playlist',
      'what we would do with a whole weekend free',
      ...(life.academic.enrollment ? ['how we stay motivated during a week full of assignments'] : []),
      ...(life.character.age >= 60 || life.career.retiredYear !== null ? ['how quickly the years seem to pass and what we are glad we made time for'] : []),
      ...('friend' in person && person.friend ? ['how much our lives have changed since we first met'] : []),
    ];
    stories = [...(byRole[context] ?? []), ...topics].map((topic) => `I talked with ${person.name} about ${topic}.`);
  }
  if (remote) stories = stories.map((story) => story.startsWith('I talked with') ?
    story.replace('I talked with', 'I caught up by phone with') : `On a call, ${story}`);
  return pickStory(life, `${person.id}:conversation`, stories, {});
}

export function timeTogetherStory(life: Life, person: Contact, remote = false, used?: Set<string>) {
  const { age, city } = life.character;
  const name = person.name;
  const relation = familyRelation(life, person.id);
  const profile = npcProfile(life, person);
  const familiar = profile.friendsSince !== null && !profile.formerFriend && life.year - profile.friendsSince >= 4;
  const atHome = sharesRelationshipHome(life, person);
  let stories: string[];
  if (remote && person.age < 3) {
    stories = [`I called to check how ${name} was doing.`, `I checked in from a distance to see how ${name}’s day had gone.`];
  } else if (remote) {
    stories = [
      `I caught up with ${name} on a video call and we showed each other what our day looked like.`,
      `I called ${name} from a quiet spot. An ordinary check-in turned into a long catch-up.`,
      `I showed ${name} a few old photos on a video call. We ended up telling stories about each one.`,
      `I caught up with ${name} over the phone while the sun went down.`,
      `${name} and I shared our favorite moments of the week on a call.`,
    ];
    if (person.role === 'Child' && person.age >= 18) stories.push(`I called ${name} to hear how they were getting on with their own plans.`);
    if (familiar && relationshipIdleYears(life, person) >= 2) stories.push(`It had been a while since I’d heard from ${name}. We settled back into our usual rhythm over the phone.`);
  } else if (atHome) {
    stories = [`I spent a quiet afternoon at home with ${name}.`, `I set aside some time at home with ${name}, and we took the afternoon at our own pace.`];
    if (Math.min(age, person.age) < 8) stories.push(`I made up a silly story with ${name} and we both laughed at the ending.`);
    else stories.push(`I caught up with ${name} at home and heard how their week had gone.`);
  } else if (relation === 'grandparent' || person.age >= 65 || person.health < 55) {
    stories = [`I sat down with ${name} for a quiet catch-up.`, `I asked ${name} what had been on their mind and stayed to listen.`];
    if (relation === 'grandparent') stories.push(`I listened while ${name} told me how things were when they were younger.`);
  } else if (relation === 'sibling' || relation === 'half-sibling' || relation === 'step-sibling') {
    stories = [`I swapped family news with ${name} and we each shared what we wanted to do next.`,
      `I spent an afternoon with ${name}. We started out talking about family, then drifted into our own plans.`];
  } else if (person.role === 'Child') {
    stories = person.age < 5 ? [
      `I read a picture book with ${name}, and we stayed on the page with the biggest animals.`,
      `I rolled a soft ball back and forth with ${name} on the living room rug.`,
      `I took ${name} to the park and we stopped to watch a pair of ducks.`,
      `I stacked blocks with ${name} and laughed when our tower fell over.`,
    ] : person.age >= 18 ? [
      `I caught up with ${name} on what had been changing in their life.`,
      `I met ${name} for a meal and heard about the plans they’d been making on their own.`,
    ] : [
      `I let ${name} choose what we made for lunch and helped them try out their recipe.`,
      `I went for a walk with ${name} and asked them to show me their favorite spot nearby.`,
      `I worked on a little project with ${name}. We took a break when our plan needed a rethink.`,
      `I went to the market with ${name} and we picked something to bring home.`,
    ];
  } else if (activeFor(life, person.id)) {
    stories = [
      `I cooked dinner with ${name}, and we took turns choosing something to listen to.`,
      `${name} and I took a walk at sunset and talked about where we first met.`,
      `I shared pastries with ${name} and took turns choosing places to visit next weekend.`,
      `I wandered through a small gallery with ${name} and learned which piece they would take home.`,
      `I spent a quiet evening with ${name} putting together a puzzle and sharing stories.`,
    ];
  } else if (isWorkContact(person)) {
    stories = isCurrentCoworker(life, person) ? [
      `I had coffee with ${name} after work and we stayed until the café was nearly empty.`,
      `I ate lunch with ${name} in the park instead of staying at work.`,
      `I took the long way home with ${name} after work so we could keep talking.`,
      `I joined ${name} for a quiz night after we finished work.`,
    ] : [
      `I met up with ${name} for coffee and we laughed about how we first met at our old job.`,
      `I went for a walk with ${name} and we caught up on life since our days as co-workers.`,
      `I shared a picnic with ${name} and talked about the things we do outside work now.`,
    ];
  } else if (relation === 'parent' || relation === 'step-parent') {
    const parent = `my ${person.role.toLowerCase()}, ${name},`;
    stories = age < 6 ? [
      `I built a blanket fort with ${parent} and we read a story inside it.`,
      `I baked cookies with ${parent} and got flour all over the kitchen.`,
      `I went to the park with ${parent} and we took turns spotting birds.`,
      `I worked on a jigsaw with ${parent} until we found the missing corner piece.`,
    ] : [
      `I went fishing with ${parent} at a pond near ${city}.`,
      `I went to the mall with ${parent} and we hunted for bargains together.`,
      `I picked out ingredients at the market with ${parent} and we cooked dinner together.`,
      `I went on a picnic with ${parent} and we ended up sharing most of our snacks.`,
      `I took a long walk with ${parent} and we found a street neither of us had visited before.`,
      ...(age >= 12 ? [`I looked through old family photos with ${parent} and listened to the stories behind them.`] : []),
    ];
  } else {
    stories = age < 12 ? [
      `I raced paper boats with ${name} and we both cheered when one made it past the bridge.`,
      `I played tag with ${name} at the park until we needed a water break.`,
      `I invented a board game with ${name} and we kept changing the rules as we played.`,
      `I drew a comic with ${name} and we gave all the characters ridiculous names.`,
    ] : [
      `I played a round of badminton with ${name} and our rally lasted longer than either of us expected.`,
      `I had a movie night with ${name} and we spent more time guessing the ending than watching it.`,
      `I browsed a street market with ${name} and we picked out the strangest thing at each stall.`,
      `I met ${name} for a walk around the neighborhood and we ended up talking for hours.`,
      `${name} and I tried a new card game and had to look up the rules twice.`,
      `I joined ${name} for a relaxed afternoon watching a local match.`,
      `I helped ${name} pick a secondhand book, and they chose one for me in return.`,
      `${name} and I took turns picking songs while we put together a snack for ourselves.`,
      ...(age >= 18 ? [`I joined ${name} at a local café for a long catch-up.`] : []),
    ];
  }
  if (!remote && familiar && !atHome) stories.push(`I caught up with ${name}. After years of knowing each other, it felt easy to talk.`);
  if (!remote && profile.formerFriend) stories.push(`I sat down with ${name} after some time apart. We kept the conversation easy and took it slowly.`);
  if (!remote && 'hobby' in person) stories.push(`I spent an afternoon ${person.hobby} with ${name}.`);
  const pattern = (story: string) => story.replaceAll(name, '{person}');
  const unused = used && stories.filter((story) => !used.has(pattern(story)));
  const story = pickStory(life, `${person.id}:together`, unused?.length ? unused : stories, true);
  used?.add(pattern(story));
  return story;
}

export function friendshipStory(life: Life, person: Contact) {
  return pickStory(life, `${person.id}:friendship`, [
    `I asked ${person.name} if we could start thinking of each other as friends. They were glad I’d brought it up.`,
    `${person.name} and I decided we’d like to make more time for each other as friends.`,
    `I told ${person.name} I’d like us to be friends. They said they felt the same way.`,
  ]);
}

type TogetherActivity = 'family-time' | 'hang-out' | 'work-break';

export function interactionStory(life: Life, person: Contact, activity: RelationshipActivity, difficult = false) {
  if (difficult) {
    const attempts: Partial<Record<RelationshipActivity, string>> = {
      'family-time': 'I set aside some time to see',
      'hang-out': 'I spent some time with',
      'work-break': 'I took a break with',
      'ask-advice': 'I asked for advice from',
      'study-together': 'I sat down to study with',
      'academic-help': 'I brought an assignment to',
      'mentor-guidance': 'I asked for guidance from',
      'discuss-work': 'I brought up a work task with',
    };
    const attempt = attempts[activity];
    if (attempt) return `${attempt} ${person.name}.`;
    if (activity === 'ask-allowance') return `I asked ${person.name} for pocket money, but they declined this time.`;
  }
  if (activity === 'family-time' || activity === 'hang-out' || activity === 'work-break') return timeTogetherStory(life, person);
  const { name, role } = person;
  const compliment = isWorkContact(person) && isCurrentCoworker(life, person) ? ['how clearly they explain a difficult task', 'how calm they stay on busy days', 'how easy they are to work with'] :
    'stage' in person && (role === 'Teacher' || role === 'Professor') ? ['how patient they are when someone has a question', 'how memorable their examples are', 'how clearly they explain things'] :
      role === 'Mother' || role === 'Father' ? ['how good they are at making people feel welcome', 'how well their new outfit suits them', 'how thoughtful they are about the little things'] :
        ['their sense of humor', 'how their outfit suited them', 'how easy they are to talk to'];
  const stories = {
    'ask-allowance': [
      `I asked ${name} for pocket money and promised to save some of what they gave me.`,
      `I told ${name} what I wanted to save for, and they gave me some pocket money.`,
      `I asked ${name} for a little spending money. They gave me some and asked what I planned to buy.`,
    ],
    'thank-parent': [
      `I thanked ${name} for the small things they do to make my day easier.`,
      `I told ${name} I remembered a time they helped me when I was upset.`,
      `I left ${name} a little note to say I appreciated being looked after.`,
    ],
    'ask-advice': [
      `I asked ${name} what to do when a friend and I disagree. We talked through how to listen first.`,
      `I told ${name} I was nervous about trying something new. They helped me think of a small first step.`,
      `I asked ${name} how they make tough decisions and wrote down one piece of advice I wanted to remember.`,
    ],
    compliment: compliment.map((topic) => `I complimented ${name} on ${topic}.`),
    'study-together': [
      `I traded quiz questions with ${name} on material we both needed to practice.`,
      `I compared notes with ${name} and we filled in the points we had each missed.`,
      `I worked through a tricky problem with ${name} and we talked through two ways to solve it.`,
    ],
    'academic-help': [
      `I showed ${name} where I got stuck and we worked through the first step together.`,
      `I asked ${name} to review an assignment and they pointed out one change I could make.`,
      `I went over my notes with ${name} and asked them to clarify a concept I kept mixing up.`,
    ],
    'mentor-guidance': [
      `I asked ${name} how to choose a project that I could realistically finish.`,
      `I talked through my study goals with ${name} and left with a clearer idea of what to focus on.`,
      `I asked ${name} how they learned to handle setbacks in their field.`,
    ],
    'thank-educator': [
      `I thanked ${name} for taking time to explain a difficult lesson again.`,
      `I told ${name} that an example they shared had made a topic click for me.`,
      `I stopped after class to thank ${name} for encouraging me when I was stuck.`,
    ],
    'discuss-work': [
      `I compared task lists with ${name} and we agreed on what needed to get done first.`,
      `I asked ${name} how they would tackle a task I had been putting off.`,
      `I talked through a handover with ${name} and noticed a detail we would have missed.`,
    ],
    insult: [
      `I told ${name} their idea was ridiculous. The conversation turned tense.`,
      `I made a cutting remark about ${name} in the middle of a conversation. They went quiet.`,
      `I mocked ${name} over a small mistake, and they took offense.`,
    ],
    'mess-with': [
      `I stuck a silly label on ${name}’s notebook. They peeled it off and asked me to stop.`,
      `I tried to fool ${name} with a made-up story. They were annoyed when I admitted it was a prank.`,
      `I hid ${name}’s pen as a joke, then gave it back when they got upset.`,
    ],
  } satisfies Record<Exclude<RelationshipActivity, TogetherActivity>, readonly string[]>;
  return pickStory(life, `${person.id}:${activity}`, stories[activity], true);
}
