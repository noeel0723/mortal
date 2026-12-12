import { jobById } from '../data/jobs.ts';
import { familyRelation } from './kinship.ts';
import type { RelationshipActivity } from './interactions.ts';
import type { ConnectionKind } from './connectionActions.ts';
import {
  familyRoleNoun, isFormerRomance, lifeStageOf, pickConversationMedia,
  relationshipDurationTier, yearsKnown,
} from './narrativeContext.ts';
import { activeFor, relationshipIdleYears, sharesRelationshipHome } from './relationships.ts';
import { npcProfile } from './npcs.ts';
import { isCurrentClassContact } from './school.ts';
import { conversationContext } from './socialNarratives.ts';
import { pickStoryTemplate } from './stories.ts';
import type { StoryTemplate } from './stories.ts';
import type { Contact, Life, Person, SchoolContact } from './types.ts';
import { isCurrentCoworker, isWorkContact } from './workplace.ts';

function tpl(id: string, text: string): StoryTemplate {
  return { id, text };
}

function remoteWrap(template: StoryTemplate, name: string): StoryTemplate {
  const { id, text } = template;
  if (text.startsWith(`I talked with ${name}`)) return { id: `${id}.call`, text: text.replace(`I talked with ${name}`, `I caught up over the phone with ${name}`) };
  if (text.startsWith(`${name} and I`)) return { id: `${id}.call`, text: `On the phone, ${text}` };
  return { id: `${id}.call`, text: `Over a phone call, ${text.charAt(0).toLowerCase()}${text.slice(1)}` };
}

function mediaTemplates(life: Life, person: Contact, prefix: string): StoryTemplate[] {
  const ref = pickConversationMedia(life, person, prefix);
  if (!ref) return [];
  const { name } = person;
  switch (ref.kind) {
    case 'film':
      return [
        tpl(`${prefix}.media.film.01`, `${name} brought up “${ref.title}” and we ended up debating what made the story work.`),
        tpl(`${prefix}.media.film.02`, `Our conversation drifted toward movies, and ${name} asked whether I had ever seen “${ref.title}.”`),
      ];
    case 'song':
      return [
        tpl(`${prefix}.media.song.01`, `${name} recommended “${ref.title}” by ${ref.artist}, and we traded a few favorite tracks.`),
        tpl(`${prefix}.media.song.02`, `Music came up halfway through our talk, and ${name} mentioned listening to ${ref.artist} lately.`),
      ];
    case 'game':
      return [
        tpl(`${prefix}.media.game.01`, `${name} started telling me about ${ref.title}, and we swapped opinions on what makes a game stick.`),
        tpl(`${prefix}.media.game.02`, `We got to talking about games, and ${name} tried to sell me on ${ref.title}.`),
      ];
    case 'series':
      return [
        tpl(`${prefix}.media.series.01`, `${name} mentioned watching ${ref.title} recently, which turned into a longer talk about shows worth following.`),
      ];
    case 'sport':
      return [
        tpl(`${prefix}.media.sport.01`, `Our conversation wandered into ${ref.sport}, and we traded opinions about ${ref.name} without taking it too seriously.`),
      ];
  }
}

export function connectionStory(life: Life, person: Contact, kind: ConnectionKind, topic: string, reaction: string, weight: number, caregiver?: string) {
  const { name, id } = person;
  const toddler = Math.min(life.character.age, person.age) < 3;
  if (toddler && (kind === 'play' || kind === 'child-play' || kind === 'comfort' || kind === 'child-comfort')) {
    return pickStoryTemplate(life, `connection:${id}:${kind}`, kind.includes('comfort') ? [
      tpl('conn.toddler.comfort.01', `I shared a quiet moment with ${name} and things felt calmer afterward.`),
      tpl('conn.toddler.comfort.02', `I sat gently with ${name} until the fuss had passed.`),
      tpl('conn.toddler.comfort.03', `Keeping things calm and steady beside ${name} helped settle the mood.`),
    ] : [
      tpl('conn.toddler.play.01', `I played a quick game of peekaboo with ${name}, drawing out bright giggles.`),
      tpl('conn.toddler.play.02', `I sat beside ${name} as we turned the thick pages of a picture book together.`),
      tpl('conn.toddler.play.03', `I spent some time playing with ${name}, laughing whenever a silly face got a reaction.`),
    ], { embedded: true });
  }
  const visit = caregiver ? `I went with ${caregiver} to visit ${name}.` : `I went over to visit ${name}.`;
  const play: StoryTemplate[] = Math.min(life.character.age, person.age) < 7 ? [
    tpl('conn.play.young.01', `${name} and I built a tower together, laughing when it toppled so we could start again.`),
    tpl('conn.play.young.02', `${name} and I set up a pretend shop and took turns running the counter.`),
    tpl('conn.play.young.03', `I rolled a ball back and forth with ${name}, inventing a new rule every time it slipped past.`),
  ] : [
    tpl('conn.play.older.01', `${name} and I played cards and kept bargaining for just one more round.`),
    tpl('conn.play.older.02', `I spread out a puzzle with ${name} and we traded pieces until the edges came together.`),
    tpl('conn.play.older.03', `${name} and I turned a quiet hour into a friendly game that neither of us wanted to concede.`),
  ];
  const scenes: Partial<Record<ConnectionKind, StoryTemplate[]>> = {
    play,
    'child-play': play,
    visit: [
      tpl('conn.visit.01', `${visit} We flipped through old photos and traded stories about the people in them.`),
      tpl('conn.visit.02', `${visit} Over tea and snacks, they shared a story from when they were younger.`),
      tpl('conn.visit.03', `${visit} We spent an unhurried afternoon catching up and sorting through a few old keepsakes.`),
      tpl('conn.visit.04', `${visit} The kitchen smelled warm, and an hour passed before either of us noticed the clock.`),
      tpl('conn.visit.05', `${visit} We sat near the window trading family news and laughing over small updates.`),
    ],
    invite: [
      tpl('conn.invite.01', `${name} came over for the afternoon, and we took our time catching up over snacks.`),
      tpl('conn.invite.02', `I invited ${name} over and put the kettle on while we settled into an easy conversation.`),
      tpl('conn.invite.03', `${name} stopped by for a visit that stretched much longer than either of us had planned.`),
      tpl('conn.invite.04', `Having ${name} over made the whole home feel livelier, even though we mostly sat around talking.`),
    ],
    comfort: [
      tpl('conn.comfort.01', `I told ${name} what had been weighing on me. They listened without rushing to fix it.`),
      tpl('conn.comfort.02', `I sat with ${name} while I tried to find the words, and they stayed patient until I was ready.`),
      tpl('conn.comfort.03', `Talking things through with ${name} didn’t erase the problem, but it made the day feel lighter.`),
      tpl('conn.comfort.04', `${name} let me vent without interrupting, and just being heard helped steady my nerves.`),
    ],
    help: [
      tpl('conn.help.01', `I asked ${name} for a hand. We broke the problem into smaller pieces and tackled the first step together.`),
      tpl('conn.help.02', `I showed ${name} where I had hit a wall, and they helped me work out a better approach.`),
    ],
    toy: [tpl('conn.toy.01', `I asked ${name} about the toy I’d been hoping for, and they agreed to get it for me.`)],
    funding: [tpl('conn.funding.01', `I explained which expenses I was struggling to cover, and ${name} agreed to help out.`)],
    money: [tpl('conn.money.01', `I contributed toward ${name}’s essential expenses after we talked through what would help most.`)],
    'support-university': [tpl('conn.uni.01', `I contributed toward ${name}’s studies and asked how their coursework had been going.`)],
    stories: [
      tpl('conn.stories.01', `${name} told me a family story I had never heard before, and I kept asking what happened next.`),
      tpl('conn.stories.02', `I listened while ${name} described a family tradition they remembered from their own youth.`),
      tpl('conn.stories.03', `${name} shared a few memories from an earlier chapter of the family, filling in details I hadn’t known.`),
    ],
    birthday: [
      tpl('conn.birthday.01', `I celebrated ${name}’s birthday with them and lingered afterward over a slice of cake.`),
      tpl('conn.birthday.02', `I spent ${name}’s birthday together with them, staying well past dinner just to talk.`),
      tpl('conn.birthday.03', `I made sure to mark ${name}’s birthday properly and brought along a thoughtful surprise.`),
    ],
    care: [
      tpl('conn.care.01', `I helped ${name} take care of a few chores around their home so their week would run more smoothly.`),
      tpl('conn.care.02', `I checked in on ${name} and handled a couple of errands so they could get some rest.`),
      tpl('conn.care.03', `I spent part of the day helping ${name} keep things sorted and comfortable at home.`),
    ],
    appointment: [
      tpl('conn.appointment.01', `I went with ${name} to their appointment and helped them keep track of the questions they wanted to ask.`),
      tpl('conn.appointment.02', `I accompanied ${name} to their appointment and waited with them until everything was wrapped up.`),
    ],
    'basic-skills': [
      tpl('conn.basic.01', `I counted toys with ${name} as we tidied up, taking turns to spot the next one.`),
      tpl('conn.basic.02', `I practiced letters and simple words with ${name} while flipping through a picture book.`),
      tpl('conn.basic.03', `I helped ${name} sort shapes and colors, cheering whenever they got one right.`),
    ],
    'school-event': [
      tpl('conn.school_event.01', `I went to ${name}’s school event and asked them to walk me through what they had been working on.`),
      tpl('conn.school_event.02', `I sat in the audience for ${name}’s school event and stayed afterward to hear how it felt.`),
    ],
    'family-time': [
      tpl('conn.family_time.01', `I set aside the afternoon for ${name} and let the day unfold without a strict schedule.`),
      tpl('conn.family_time.02', `I cleared my calendar to spend an unhurried afternoon with ${name}.`),
      tpl('conn.family_time.03', `${name} and I kept things simple and enjoyed a relaxed day together.`),
      tpl('conn.family_time.04', `We left our phones in the other room and gave the afternoon over to good company with ${name}.`),
    ],
    wedding: [tpl('conn.wedding.01', `I joined ${name} to celebrate their wedding and heard what stood out most to them about the day.`)],
    grandchildren: [tpl('conn.grandchildren.01', `I spent time with ${name}’s children and let them pick what we did together.`)],
    'help-housing': [tpl('conn.housing.01', `${name} and I compared housing options they could afford and talked through what mattered most nearby.`)],
    'child-comfort': [
      tpl('conn.child_comfort.01', `I stayed with ${name} and listened quietly until they felt ready to tell me what was wrong.`),
      tpl('conn.child_comfort.02', `I sat beside ${name} and gave them space before we talked through what had upset them.`),
    ],
    emotional: [
      tpl('conn.emotional.01', `I gave ${name} room to talk about what had been weighing on them and listened to what they needed.`),
      tpl('conn.emotional.02', `I checked in with ${name} and stayed while they talked through a difficult stretch.`),
      tpl('conn.emotional.03', `I sat down with ${name} so they had someone steady in their corner.`),
    ],
    gather: [
      tpl('conn.gather.01', `${name} and I planned who to invite and what we could put together for the next family gathering.`),
      tpl('conn.gather.02', `I checked in with ${name} to coordinate getting the family together soon.`),
    ],
  };
  const scene = scenes[kind];
  if (scene && weight >= 0) return pickStoryTemplate(life, `connection:${id}:${kind}`, scene, { embedded: true });
  if (scene) {
    const approach = kind === 'visit' ? visit : kind === 'play' || kind === 'child-play' ?
      `I asked ${name} if they wanted to play with me.` : `I brought up ${topic} with ${name}.`;
    return `${approach} ${reaction}`;
  }
  return `I spoke with ${name} about ${topic}. ${reaction}`;
}

function parentConversationTemplates(life: Life, parent: Person): StoryTemplate[] {
  const role = familyRoleNoun(life, parent);
  const label = `my ${role}, ${parent.name}`;
  const stage = lifeStageOf(life.character.age);
  const list: StoryTemplate[] = [];

  if (stage === 'infant' || life.character.age < 6) {
    list.push(
      tpl('conv.parent.young.01', `I asked ${label}, why some clouds looked like animals while we watched the sky.`),
      tpl('conv.parent.young.02', `${parent.name} listened patiently while I explained which animal would make the funniest pet.`),
      tpl('conv.parent.young.03', `I tried to convince ${label}, to read my favorite bedtime story one more time.`),
      tpl('conv.parent.young.04', `${parent.name} and I talked about what we might spot on our next trip to the park.`),
    );
    return list;
  }

  if (stage === 'child') {
    list.push(
      tpl('conv.parent.child.01', `I told ${label}, about the funniest part of my day and asked what they used to do at my age.`),
      tpl('conv.parent.child.02', `${parent.name} showed me a small job around the house while we talked about the week ahead.`),
      tpl('conv.parent.child.03', `We talked about what our neighborhood used to look like before I was born.`),
      tpl('conv.parent.child.04', `I asked ${label}, if we could try cooking a favorite meal together soon.`),
      tpl('conv.parent.child.05', `${parent.name} sat beside me after dinner and listened while I explained a new idea I had come up with.`),
    );
  } else if (stage === 'teen') {
    list.push(
      tpl('conv.parent.teen.01', `My ${role} and I talked about my plans after finishing school. They listened carefully before offering advice.`),
      tpl('conv.parent.teen.02', `${parent.name} asked how I was handling the pressure of my classes and gave me space to vent.`),
      tpl('conv.parent.teen.03', `We compared notes on what I was like as a kid, and I realized we remembered a few moments differently.`),
      tpl('conv.parent.teen.04', `I talked with ${label}, about wanting a little more independence and what that meant at home.`),
      tpl('conv.parent.teen.05', `My ${role} shared a story about a mistake they had made as a teenager, which made them feel more relatable.`),
    );
  } else {
    list.push(
      tpl('conv.parent.adult.01', `My ${role} asked how things had been holding up lately, and we ended up talking about the choices they made at my age.`),
      tpl('conv.parent.adult.02', `${parent.name} and I caught up on family news and traded a few practical suggestions for the week.`),
      tpl('conv.parent.adult.03', `We lingered over a quiet talk with ${label}, shifting easily from everyday errands to older family memories.`),
      tpl('conv.parent.adult.04', `I checked in with ${label}, to hear how they were feeling and what had been keeping them busy.`),
      tpl('conv.parent.adult.05', `${parent.name} asked what I was looking forward to this year, and we ended up comparing our schedules.`),
    );
  }

  const current = life.career.current;
  const title = current && jobById.get(current.jobId)?.title;
  if (title) {
    list.push(
      tpl('conv.parent.work.01', `My ${role} asked how work as a ${title.toLowerCase()} had been treating me, and I walked them through my week.`),
      tpl('conv.parent.work.02', `${parent.name} listened while I talked through a decision I was weighing at work.`),
    );
  }
  if (life.academic.enrollment) {
    list.push(
      tpl('conv.parent.study.01', `I told ${label}, about what I had been studying lately and which parts kept me thinking afterward.`),
    );
  }
  if (life.career.retiredYear !== null) {
    list.push(
      tpl('conv.parent.retire.01', `My ${role} and I compared how differently our days move now that I have retired.`),
    );
  }
  return list;
}

function educatorConversationTemplates(person: SchoolContact): StoryTemplate[] {
  const professor = person.role === 'Professor';
  if (professor) {
    return [
      tpl('conv.prof.01', `I lingered after class to ask Professor ${person.name} about a point from the lecture that had stuck with me.`),
      tpl('conv.prof.02', `Professor ${person.name} and I talked about how researchers narrow a broad curiosity into a real project.`),
      tpl('conv.prof.03', `I asked ${person.name} which reading they would start with if they were tackling this topic for the first time.`),
      tpl('conv.prof.04', `We talked briefly about pacing a long term project without leaving the hardest work until the end.`),
      tpl('conv.prof.05', `${person.name} shared what still kept them enthusiastic about teaching their subject after all these years.`),
    ];
  }
  return [
    tpl('conv.teacher.01', `I stayed for a minute after class to ask ${person.name} about something surprising from our lesson.`),
    tpl('conv.teacher.02', `${person.name} gave me a practical tip for getting unstuck when homework starts feeling overwhelming.`),
    tpl('conv.teacher.03', `I asked my teacher, ${person.name}, for a book recommendation and wrote the title down right away.`),
    tpl('conv.teacher.04', `I told ${person.name} which example from class had finally made the topic click for me.`),
    tpl('conv.teacher.05', `I asked ${person.name} what first made them decide to become a teacher, and they smiled at the question.`),
  ];
}

export function conversationStory(life: Life, person: Contact, remote = false) {
  const context = conversationContext(life, person);
  const { name } = person;
  const stage = lifeStageOf(life.character.age);
  const minAge = Math.min(life.character.age, person.age);
  const duration = relationshipDurationTier(life, person);
  const known = yearsKnown(life, person);
  let templates: StoryTemplate[] = [];

  if (isWorkContact(person)) {
    const active = isCurrentCoworker(life, person);
    const currentJob = life.career.current ? jobById.get(life.career.current.jobId) : undefined;
    if (active) {
      templates = [
        tpl('conv.coworker.01', `${name} and I traded notes on how the week was shaping up and which tasks were slowing everyone down.`),
        tpl('conv.coworker.02', `During a lull, ${name} and I debated which lunch spot nearby was actually worth the walk.`),
        tpl('conv.coworker.03', `We laughed with ${name} about a routine task that had somehow taken twice as long as expected.`),
        tpl('conv.coworker.04', `${name} shared a small trick that keeps them focused when the workplace gets hectic.`),
        ...(currentJob ? [tpl('conv.coworker.industry.01', `${name} and I talked about where ${currentJob.industry.toLowerCase()} work seems to be heading over the next few years.`)] : []),
        ...(person.role !== 'Co-worker' ? [
          tpl('conv.supervisor.01', `${name} talked through what makes handovers smoother across the team, and I picked up a useful habit.`),
          tpl('conv.supervisor.02', `I asked ${name} what they wished they had known earlier in their career, and their answer was refreshingly candid.`),
        ] : []),
      ];
    } else {
      templates = [
        tpl('conv.former_coworker.01', `${name} and I ended up swapping an old story from the workplace where we used to share shifts.`),
        tpl('conv.former_coworker.02', `Catching up with ${name} reminded me how much both of our daily routines had changed since we worked together.`),
        tpl('conv.former_coworker.03', `We talked about the habits we kept from our old job and the ones we were glad to leave behind.`),
        tpl('conv.former_coworker.04', `${name} brought up a funny memory from our former break room that I hadn’t thought about in ages.`),
      ];
    }
  } else if ('hobby' in person) {
    templates = [
      tpl('conv.library.01', `${name} and I fell right back into talking about ${person.hobby}, the shared interest that first introduced us.`),
      tpl('conv.library.02', `I asked ${name} what they had been reading lately, and they ended up describing half the plot before catching themselves.`),
      tpl('conv.library.03', `We swapped book recommendations with ${name} and compared which authors we kept returning to.`),
      tpl('conv.library.04', `${name} told me about an essay that had nudged them to look at a familiar subject differently.`),
    ];
  } else if (person.role === 'Mother' || person.role === 'Father') {
    templates = parentConversationTemplates(life, person);
  } else if ('stage' in person && (person.role === 'Teacher' || person.role === 'Professor') && isCurrentClassContact(life, person)) {
    templates = educatorConversationTemplates(person);
  } else if (isFormerRomance(life, person.id)) {
    templates = [
      tpl('conv.former_romance.01', `Talking with ${name} felt slightly careful at first, though we eventually found steadier ground.`),
      tpl('conv.former_romance.02', `${name} and I traded brief updates on how our lives had moved on since we were together.`),
      tpl('conv.former_romance.03', `There were a few quiet pauses with ${name}, reminding us both of how much history sat between us.`),
      tpl('conv.former_romance.04', `${name} mentioned a familiar detail from our past, and we acknowledged how differently things had turned out.`),
    ];
  } else if (context === 'partner') {
    templates = [
      tpl('conv.partner.01', `${name} and I talked about how to carve out a calmer week when everything starts piling up.`),
      tpl('conv.partner.02', `Our conversation with ${name} wandered from small errands into the little traditions we wanted to keep.`),
      tpl('conv.partner.03', `${name} brought up a small detail they remembered from when we first met, and it caught me off guard in a good way.`),
      tpl('conv.partner.04', `We talked openly with ${name} about what each of us had been looking forward to over the coming months.`),
      ...mediaTemplates(life, person, 'conv.partner'),
    ];
  } else if (context === 'parent-child') {
    const childNoun = familyRoleNoun(life, person);
    if (person.age < 8) {
      templates = [
        tpl('conv.child.young.01', `My ${childNoun}, ${name}, insisted on explaining every detail of a drawing they had been making.`),
        tpl('conv.child.young.02', `${name} asked a string of curious questions that kept me thinking on my feet.`),
        tpl('conv.child.young.03', `I listened while ${name} planned out what we should look for on our next walk to the park.`),
      ];
    } else if (person.age < 18) {
      templates = [
        tpl('conv.child.teen.01', `${name} opened up about how school and friends had been going, and I tried to listen more than lecture.`),
        tpl('conv.child.teen.02', `My ${childNoun} and I talked through a choice they were weighing, leaving them room to reach their own conclusion.`),
        tpl('conv.child.teen.03', `${name} told me about something they had been getting into lately, lighting up as they explained it.`),
      ];
    } else {
      templates = [
        tpl('conv.child.adult.01', `My ${childNoun}, ${name}, told me about the challenges they had been navigating lately. I was glad they still felt comfortable talking to me.`),
        tpl('conv.child.adult.02', `${name} and I talked like peers about work, routines, and how quickly the year was moving.`),
        tpl('conv.child.adult.03', `I caught up with ${name} on their independent plans and asked what they were most excited about next.`),
      ];
    }
  } else if (context === 'grandparent') {
    const gpNoun = familyRoleNoun(life, person);
    templates = [
      tpl('conv.grandparent.01', `My ${gpNoun}, ${name}, described what the neighborhood felt like when they were my age.`),
      tpl('conv.grandparent.02', `${name} told me the story behind an old family tradition and who had started it.`),
      tpl('conv.grandparent.03', `I listened while my ${gpNoun} shared a quiet piece of advice drawn from their own mistakes.`),
      tpl('conv.grandparent.04', `${name} and I traded small updates about everyday life, moving at an unhurried pace.`),
    ];
  } else if (context === 'sibling') {
    const sibNoun = familyRoleNoun(life, person);
    templates = [
      tpl('conv.sibling.01', `My ${sibNoun} and I disagreed over something completely trivial, though the talk turned lighthearted before long.`),
      tpl('conv.sibling.02', `${name} filled me in on a bit of family news and asked what I thought about it.`),
      tpl('conv.sibling.03', `We swapped updates with ${name} about what each of us hoped to tackle next.`),
      tpl('conv.sibling.04', `${name} brought up an old family moment we remembered in totally different ways.`),
      ...mediaTemplates(life, person, 'conv.sibling'),
    ];
  } else if (context === 'classmate') {
    const current = 'stage' in person && isCurrentClassContact(life, person);
    templates = current ? [
      tpl('conv.classmate.01', `${name} told me about an assignment they had been wrestling with, and I offered a couple of suggestions.`),
      tpl('conv.classmate.02', `We traded reactions with ${name} about our latest class and which parts caught everyone off guard.`),
      tpl('conv.classmate.03', `${name} and I compared notes on upcoming exams and how we were each trying to stay on top of them.`),
      tpl('conv.classmate.04', `Between lessons, ${name} and I talked about what we actually hoped to do once this term ended.`),
      ...mediaTemplates(life, person, 'conv.classmate'),
    ] : [
      tpl('conv.former_classmate.01', `${name} and I compared where life had taken us since our days in the same classroom.`),
      tpl('conv.former_classmate.02', `Talking with ${name} brought back a few half-forgotten stories about our old school routines.`),
      tpl('conv.former_classmate.03', `We laughed with ${name} about how certain we had once been about our plans back in school.`),
    ];
  } else if (context === 'extended-family') {
    templates = [
      tpl('conv.extfamily.01', `${name} and I traced where one of our family’s older traditions had actually come from.`),
      tpl('conv.extfamily.02', `We caught up with ${name} on relatives we hadn’t seen in a while and talked about the next gathering.`),
      tpl('conv.extfamily.03', `${name} asked how my year had been going and shared a few updates from their side of the family.`),
    ];
  } else if (minAge < 12) {
    templates = [
      tpl('conv.kid.01', `${name} and I argued seriously over what aliens would probably eat for breakfast.`),
      tpl('conv.kid.02', `We spent ten minutes with ${name} designing the ultimate blanket fort in our heads.`),
      tpl('conv.kid.03', `${name} tried to convince me which game we should invent next.`),
      tpl('conv.kid.04', `I swapped silly stories with ${name} until we both forgot how the conversation started.`),
    ];
  } else if (context === 'friend') {
    templates = [
      tpl('conv.friend.01', `${name} and I traded ideas about what we would actually do with a completely free weekend.`),
      tpl('conv.friend.02', `Our conversation with ${name} jumped from everyday errands to the goals we were quietly working toward.`),
      tpl('conv.friend.03', `${name} brought up a small observation from their week that turned into a surprisingly good talk.`),
      tpl('conv.friend.04', `I told ${name} about a minor annoyance from my week, and somehow we ended up laughing about it instead.`),
      tpl('conv.friend.05', `${name} asked how I had really been holding up lately, and we talked candidly without rushing.`),
      ...(duration === 'long-term' && known !== null && known >= 8 ? [
        tpl('conv.friend.long.01', `After ${known} years of knowing ${name}, our conversation slipped effortlessly into the same easy rhythm.`),
      ] : []),
      ...(duration === 'distant' ? [
        tpl('conv.friend.distant.01', `We hadn’t spoken much lately, so catching up with ${name} felt slightly unfamiliar at first before warming up.`),
      ] : []),
      ...(stage === 'elder' || life.career.retiredYear !== null ? [
        tpl('conv.friend.elder.01', `${name} and I talked about the routines we’d grown fond of and the people we were glad to have stayed close to.`),
      ] : []),
      ...mediaTemplates(life, person, 'conv.friend'),
    ];
  } else {
    templates = [
      tpl('conv.acq.01', `We were still getting to know each other, though talking with ${name} felt easier than I had expected.`),
      tpl('conv.acq.02', `${name} and I traded small recommendations around the neighborhood and kept the conversation light.`),
      tpl('conv.acq.03', `I asked ${name} what had been keeping them busy lately, and we found a bit of common ground.`),
      tpl('conv.acq.04', `A brief chat with ${name} wandered onto local spots worth trying when the weather clears up.`),
      ...(duration === 'distant' ? [
        tpl('conv.acq.distant.01', `Running into ${name} after a quiet stretch gave us a chance to exchange a few quick updates.`),
      ] : []),
      ...mediaTemplates(life, person, 'conv.acq'),
    ];
  }

  const finalTemplates = remote ? templates.map((item) => remoteWrap(item, name)) : templates;
  return pickStoryTemplate(life, `${person.id}:conversation`, finalTemplates, { embedded: true });
}

export function timeTogetherStory(life: Life, person: Contact, remote = false, used?: Set<string>) {
  const { age, city } = life.character;
  const name = person.name;
  const relation = familyRelation(life, person.id);
  const profile = npcProfile(life, person);
  const duration = relationshipDurationTier(life, person);
  const known = yearsKnown(life, person);
  const atHome = sharesRelationshipHome(life, person);
  let templates: StoryTemplate[];

  if (remote && person.age < 3) {
    templates = [
      tpl('together.remote.infant.01', `I called to check how ${name} was doing and hear the latest little milestone.`),
      tpl('together.remote.infant.02', `I checked in from a distance to see how ${name}’s day had gone.`),
    ];
  } else if (remote) {
    templates = [
      tpl('together.remote.01', `I caught up with ${name} on a video call and we showed each other what our day looked like.`),
      tpl('together.remote.02', `An ordinary phone check-in with ${name} quietly stretched into a long catch-up.`),
      tpl('together.remote.03', `I held up a few old photos on a video call with ${name}, and each one sparked another story.`),
      tpl('together.remote.04', `${name} and I traded highlights from our week over the phone while the evening wound down.`),
    ];
    if (person.role === 'Child' && person.age >= 18) {
      templates.push(tpl('together.remote.adult_child.01', `I called ${name} to hear how they were settling into their own plans.`));
    }
    if (duration === 'distant' && known !== null && known >= 4) {
      templates.push(tpl('together.remote.reconnect.01', `It had been a while since I’d spoken properly with ${name}, yet we settled back into our familiar rhythm over the phone.`));
    }
  } else if (atHome) {
    templates = [
      tpl('together.home.01', `I spent a quiet afternoon at home with ${name}, taking the day at our own pace.`),
      tpl('together.home.02', `${name} and I stayed in and let a slow afternoon pass with nowhere else to be.`),
      ...(Math.min(age, person.age) < 8
        ? [tpl('together.home.young.01', `I invented a ridiculous story with ${name} at home, and we both cracked up at the ending.`)]
        : [tpl('together.home.catchup.01', `I sat down with ${name} at home and heard how their week had really gone.`)]),
    ];
  } else if (relation === 'grandparent' || person.age >= 65 || person.health < 55) {
    templates = [
      tpl('together.gentle.01', `I sat down with ${name} for an unhurried catch-up where neither of us watched the clock.`),
      tpl('together.gentle.02', `I asked ${name} what had been on their mind lately and stayed to listen.`),
      ...(relation === 'grandparent'
        ? [tpl('together.grandparent.01', `I listened while ${name} talked about how differently things worked when they were younger.`)]
        : []),
    ];
  } else if (relation === 'sibling' || relation === 'half-sibling' || relation === 'step-sibling') {
    templates = [
      tpl('together.sibling.01', `I swapped family updates with ${name}, and before long we were trading ideas about what came next.`),
      tpl('together.sibling.02', `I spent the afternoon with ${name}. What started as family news turned into an easy, familiar hangout.`),
    ];
  } else if (person.role === 'Child') {
    templates = person.age < 5 ? [
      tpl('together.child.toddler.01', `I read a picture book with ${name}, pausing on the pages with the biggest animals.`),
      tpl('together.child.toddler.02', `I rolled a soft ball back and forth with ${name} across the living room rug.`),
      tpl('together.child.toddler.03', `I took ${name} to the park and we stopped to watch a pair of ducks by the pond.`),
      tpl('together.child.toddler.04', `I stacked blocks with ${name} and laughed whenever our tower tumbled over.`),
    ] : person.age >= 18 ? [
      tpl('together.child.adult.01', `I met ${name} for a meal and listened as they talked through the plans they’d been building on their own.`),
      tpl('together.child.adult.02', `I spent an afternoon catching up with ${name} on everything shifting in their adult life.`),
    ] : [
      tpl('together.child.school.01', `I let ${name} choose what we cooked for lunch and helped them try out their recipe.`),
      tpl('together.child.school.02', `I went for a walk with ${name} and asked them to show me their favorite spot nearby.`),
      tpl('together.child.school.03', `I worked on a small project with ${name}, stepping back to rethink whenever a piece didn’t fit.`),
      tpl('together.child.school.04', `I walked through the market with ${name} and let them pick something to bring home.`),
    ];
  } else if (activeFor(life, person.id)) {
    templates = [
      tpl('together.partner.01', `I cooked dinner with ${name} while we took turns choosing what to play in the background.`),
      tpl('together.partner.02', `${name} and I went for an evening walk and talked about where we wanted to go next weekend.`),
      tpl('together.partner.03', `I shared pastries at a small café with ${name}, enjoying an easy hour together.`),
      tpl('together.partner.04', `We wandered through a small gallery with ${name} and pointed out which piece each of us would take home.`),
      tpl('together.partner.05', `I spent a quiet evening with ${name} working on a puzzle and trading stories.`),
    ];
  } else if (isWorkContact(person)) {
    templates = isCurrentCoworker(life, person) ? [
      tpl('together.coworker.01', `I grabbed coffee with ${name} after work and we stayed until the café was nearly empty.`),
      tpl('together.coworker.02', `I ate lunch with ${name} out in the park instead of staying at our desks.`),
      tpl('together.coworker.03', `I walked part of the way home with ${name} after work so we could finish our conversation.`),
      tpl('together.coworker.04', `I joined ${name} for an evening quiz night once our shifts wrapped up.`),
    ] : [
      tpl('together.former_coworker.01', `I met ${name} for coffee and we laughed about how we first met at our old workplace.`),
      tpl('together.former_coworker.02', `I went for a walk with ${name} and caught up on everything since our days as co-workers.`),
      tpl('together.former_coworker.03', `I shared a relaxed lunch with ${name} and talked about life outside our old job.`),
    ];
  } else if (relation === 'parent' || relation === 'step-parent') {
    const parent = `my ${familyRoleNoun(life, person)}, ${name},`;
    templates = age < 6 ? [
      tpl('together.parent.young.01', `I built a blanket fort with ${parent} and we read a story tucked inside it.`),
      tpl('together.parent.young.02', `I baked cookies with ${parent} and got flour all over the counter.`),
      tpl('together.parent.young.03', `I went to the park with ${parent} and we took turns spotting birds.`),
      tpl('together.parent.young.04', `I worked on a jigsaw puzzle with ${parent} until we tracked down the missing corner piece.`),
    ] : [
      tpl('together.parent.older.01', `I went fishing with ${parent} at a quiet pond near ${city}.`),
      tpl('together.parent.older.02', `I picked out groceries at the market with ${parent} and we cooked dinner together afterward.`),
      tpl('together.parent.older.03', `I went on a picnic with ${parent} and we ended up splitting most of our snacks.`),
      tpl('together.parent.older.04', `I took a long walk with ${parent} and stumbled across a street neither of us had noticed before.`),
      ...(age >= 12 ? [tpl('together.parent.photos.01', `I looked through old family photos with ${parent} and listened to the stories behind them.`)] : []),
    ];
  } else {
    templates = age < 12 ? [
      tpl('together.kid.01', `I raced paper boats with ${name} and cheered when one actually made it past the bridge.`),
      tpl('together.kid.02', `I played tag with ${name} at the park until we both had to stop for water.`),
      tpl('together.kid.03', `I invented a board game with ${name}, changing the rules every few turns.`),
      tpl('together.kid.04', `I drew a comic with ${name} and gave every character the silliest name we could think of.`),
    ] : [
      tpl('together.peer.01', `I played a round of badminton with ${name} and our rally lasted much longer than expected.`),
      tpl('together.peer.02', `I had a relaxed movie night with ${name}, spending half the time guessing how it would end.`),
      tpl('together.peer.03', `I wandered a street market with ${name}, pointing out the strangest items at each stall.`),
      tpl('together.peer.04', `I met ${name} for a neighborhood walk that turned into hours of easy talk.`),
      tpl('together.peer.05', `${name} and I tried a new card game and had to check the rules twice.`),
      tpl('together.peer.06', `I joined ${name} for a laid-back afternoon watching a local match.`),
      tpl('together.peer.07', `I helped ${name} pick a secondhand book, and they chose one for me in return.`),
      ...(age >= 18 ? [tpl('together.peer.cafe.01', `I met ${name} at a neighborhood café for a long, unhurried catch-up.`)] : []),
    ];
  }

  if (!remote && duration === 'long-term' && !atHome && known !== null && known >= 6) {
    templates.push(tpl('together.longterm.01', `It had been ${known} years since ${name} and I first met, yet we still found ourselves laughing at the same kinds of things.`));
  }
  if (!remote && (profile.formerFriend || isFormerRomance(life, person.id))) {
    templates.push(tpl('together.former.01', `I sat down with ${name} after time apart. We kept things unhurried and let the conversation find its own pace.`));
  }
  if (!remote && 'hobby' in person) {
    templates.push(tpl('together.hobby.01', `I spent an unhurried afternoon ${person.hobby} alongside ${name}.`));
  }

  const unused = used ? templates.filter((item) => !used.has(item.id)) : undefined;
  const chosen = pickStoryTemplate(life, `${person.id}:together`, unused?.length ? unused : templates, { embedded: true });
  const matched = templates.find((item) => item.text === chosen);
  if (matched) used?.add(matched.id);
  return chosen;
}

export function friendshipStory(life: Life, person: Contact) {
  return pickStoryTemplate(life, `${person.id}:friendship`, [
    tpl('friendship.new.01', `I asked ${person.name} if we could start thinking of each other as friends, and they smiled and agreed.`),
    tpl('friendship.new.02', `${person.name} and I realized we enjoyed each other’s company enough to make time as proper friends.`),
    tpl('friendship.new.03', `I told ${person.name} I’d like us to be friends, and they said they had been thinking the same thing.`),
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
  const complimentTemplates: StoryTemplate[] = isWorkContact(person) && isCurrentCoworker(life, person) ? [
    tpl('int.compliment.work.01', `I told ${name} how clearly they explain complicated tasks without making anyone feel rushed.`),
    tpl('int.compliment.work.02', `I complimented ${name} on staying calm even when the workplace gets chaotic.`),
    tpl('int.compliment.work.03', `I let ${name} know how much easier the day feels when we are working on the same shift.`),
  ] : 'stage' in person && (role === 'Teacher' || role === 'Professor') ? [
    tpl('int.compliment.edu.01', `I complimented ${name} on how patiently they handle questions in class.`),
    tpl('int.compliment.edu.02', `I told ${name} that their examples always make difficult material easier to remember.`),
    tpl('int.compliment.edu.03', `I mentioned to ${name} how clearly they break down complicated lessons.`),
  ] : role === 'Mother' || role === 'Father' ? [
    tpl('int.compliment.parent.01', `I told ${name} how good they are at making people feel welcome around them.`),
    tpl('int.compliment.parent.02', `I complimented ${name} on how well their outfit suited them today.`),
    tpl('int.compliment.parent.03', `I mentioned to ${name} that I noticed how thoughtful they are about the small details.`),
  ] : [
    tpl('int.compliment.gen.01', `I told ${name} I really appreciated their sense of humor.`),
    tpl('int.compliment.gen.02', `I complimented ${name} on how well their outfit suited them.`),
    tpl('int.compliment.gen.03', `I let ${name} know how easy and natural they are to talk to.`),
  ];

  const stories: Record<Exclude<RelationshipActivity, TogetherActivity>, readonly StoryTemplate[]> = {
    'ask-allowance': [
      tpl('int.allowance.01', `I asked ${name} for pocket money and promised to set some of it aside.`),
      tpl('int.allowance.02', `I told ${name} what I was saving up for, and they handed me a little spending money.`),
      tpl('int.allowance.03', `I asked ${name} for an allowance; they gave me some and asked what I had my eye on.`),
    ],
    'thank-parent': [
      tpl('int.thank_parent.01', `I thanked ${name} for all the quiet things they do that make my days easier.`),
      tpl('int.thank_parent.02', `I told ${name} I still remembered a time they stepped in for me when I was upset.`),
      tpl('int.thank_parent.03', `I left ${name} a short note to say how much I appreciated being looked after.`),
    ],
    'ask-advice': [
      tpl('int.advice.01', `I asked ${name} how to handle a disagreement with someone I care about, and we talked through listening first.`),
      tpl('int.advice.02', `I admitted to ${name} that I was hesitant about a decision, and they helped me spot a manageable first step.`),
      tpl('int.advice.03', `I asked ${name} how they weigh difficult choices and came away with advice worth keeping.`),
    ],
    compliment: complimentTemplates,
    'study-together': [
      tpl('int.study_together.01', `${name} and I quizzed each other on the trickiest parts of our coursework.`),
      tpl('int.study_together.02', `I compared notes with ${name}, and between us we filled in the gaps each of us had missed.`),
      tpl('int.study_together.03', `I worked through a stubborn problem alongside ${name}, testing two different ways to reach the answer.`),
    ],
    'academic-help': [
      tpl('int.academic_help.01', `I showed ${name} where I kept getting stuck, and we walked through the first step together.`),
      tpl('int.academic_help.02', `I asked ${name} to look over my work, and they pointed out a clear way to tighten it up.`),
      tpl('int.academic_help.03', `I went over my notes with ${name} and finally untangled a concept I kept mixing up.`),
    ],
    'mentor-guidance': [
      tpl('int.mentor.01', `I asked ${name} how to pick a project ambitious enough to learn from without burning out.`),
      tpl('int.mentor.02', `I talked through my academic goals with ${name} and left with a much clearer focus.`),
      tpl('int.mentor.03', `I asked ${name} how they learned to bounce back from setbacks in their field.`),
    ],
    'thank-educator': [
      tpl('int.thank_edu.01', `I thanked ${name} for taking the extra time to walk through a tough lesson again.`),
      tpl('int.thank_edu.02', `I told ${name} that an example they shared had made the whole topic click.`),
      tpl('int.thank_edu.03', `I caught ${name} after class to thank them for encouraging me when I was stuck.`),
    ],
    'discuss-work': [
      tpl('int.work.01', `${name} and I compared task lists and agreed on what needed attention first.`),
      tpl('int.work.02', `I asked ${name} how they would approach a task I had been putting off.`),
      tpl('int.work.03', `Talking through a handover with ${name} helped us catch a detail that could have caused trouble later.`),
    ],
    insult: [
      tpl('int.insult.01', `I snapped at ${name} and called their idea ridiculous. The air between us went cold immediately.`),
      tpl('int.insult.02', `I made a cutting remark to ${name} mid-conversation, and they went quiet.`),
      tpl('int.insult.03', `I mocked ${name} over a small mistake, and they took real offense.`),
    ],
    'mess-with': [
      tpl('int.mess.01', `I stuck a silly note onto ${name}’s belongings. They peeled it off and told me to knock it off.`),
      tpl('int.mess.02', `I tried to string ${name} along with a made-up story, and they weren’t amused when I admitted it.`),
      tpl('int.mess.03', `I hid ${name}’s pen as a prank, then handed it back once they got genuinely annoyed.`),
    ],
  };
  return pickStoryTemplate(life, `${person.id}:${activity}`, stories[activity], { embedded: true });
}
