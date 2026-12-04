import { nightlifeScenes } from '../data/nightlifeScenes.ts';
import type { NightlifeId } from './nightlife.ts';
import { npcProfile } from './npcs.ts';
import { friendshipLabel } from './relationshipDirectory.ts';
import { activeFor } from './relationships.ts';
import { socialNarratives } from './socialNarratives.ts';
import { pickStory } from './stories.ts';
import type { SocialAvailability, SocialOutcome } from './socialContext.ts';
import type { Contact, Life } from './types.ts';

type Outing = Exclude<NightlifeId, 'afterparty'>;
type Names = Partial<Record<'person' | 'rival', string>>;
const nameToken = /\{(person|rival)\}/g;
const render = (line: string, names: Names) => line.replace(nameToken, (token, field: keyof Names) => names[field] ?? token);
const escapePattern = (line: string) => line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const linePattern = (line: string) => new RegExp(
  `(?:^|[.!?] )${line.split(nameToken).map((part, index) => index % 2 ? '.+?' : escapePattern(part)).join('')}(?: |$)`,
);

export function nightlifeLine(life: Life, key: string, variants: readonly string[], names: Names = {}, preferred?: readonly string[]) {
  // Match the prose across different NPC names without storing a narrative ID or drawing from gameplay RNG.
  const patterns = variants.map((line) => ({ line, pattern: linePattern(line) }));
  const history = life.journal.slice(-160).flatMap((entry) => {
    const previous = patterns.find(({ pattern }) => pattern.test(entry.text));
    return previous ? [{ ...entry, text: previous.line }] : [];
  });
  return render(pickStory({ ...life, journal: history }, `nightlife:${key}`, variants, { preferred }), names);
}

export const renderNightlifeLine = render;

const memorable = [
  'I’ll remember how fast the room went from unfamiliar to easy.',
  'For once I wasn’t halfway out the door in my head.',
  'I got that ridiculous grin I can never hide.',
  'I forgot to check the time. That hardly ever happens.',
  'I came in with my shoulders up around my ears. Somewhere along the way they dropped.',
  'I wanted another hour of exactly that.',
  'I’d been carrying the whole damn week into every room. For a while I put it down.',
  'I left with a head full of details I didn’t want to lose.',
];
const enjoyable = [
  'I felt the week loosen its grip a little.',
  'I was glad I hadn’t talked myself into staying home.',
  'I could feel myself relaxing for the first time that day.',
  'I walked out in a lighter mood than I’d arrived in.',
  'I left with enough of a lift to make the walk home feel short.',
  'I went home with my head a little clearer.',
  'I’d nearly stayed in. I was glad I changed my mind.',
  'I stopped rehearsing tomorrow in my head for a while.',
];
const ordinary = [
  'I kept checking the time and took that as my cue to go.',
  'I went home when I ran out of reasons to stay.',
  'I’d wanted a change of scene. That was about all I got.',
  'I caught myself thinking about what I still had to do at home.',
  'I called it a night as soon as the thought crossed my mind.',
  'I never quite shook the feeling that I’d rather be somewhere else.',
  'I left with the same things on my mind I’d had when I arrived.',
  'I was already thinking about the walk home before I got up.',
];
const mixedOuting = [
  'I got some air after that. The night still did me some good.',
  'I was glad I’d gone out, even with that part of the night sitting badly with me.',
  'I felt better once I stopped trying to make that conversation work.',
  'I didn’t love how things went between us. Getting out had still helped.',
  'I could enjoy the evening again once I stopped picking over what had been said.',
  'I went home a little lighter, with one conversation I wished had gone differently.',
  'I let the rough patch go for now and took what was good about the night.',
  'I was glad I’d gotten out of the house. I still needed some space after that conversation.',
];
const firstMeeting = [
  'I got talking with {person}. We finally traded names.',
  'I met {person} when we ended up in the same pocket of the room.',
  'I introduced myself to {person} and found something to talk about.',
  'I heard {person} make a good point and ended up introducing myself.',
  'I talked with {person} long enough to remember their name.',
  'I met {person} through a little opening in the crowd and the conversation took off.',
  'I hadn’t seen {person} before. A quick introduction turned into a conversation.',
  'I met {person} after one of us finally broke the silence.',
];
const noMeeting = [
  'I went home without making any new introductions.',
  'I saw plenty of faces I didn’t know. I left without learning any names.',
  'I wound up keeping to myself around the people I hadn’t met.',
  'I never got past the small talk with anyone new.',
  'I left without getting to know anyone I hadn’t arrived with.',
  'I didn’t click with anyone new.',
  'I let the chances to introduce myself go past.',
  'I looked around, but I didn’t end up meeting anyone new.',
];
const drunk = [
  'I drank past the point where it stopped being fun. I woke up wiped out.',
  'I should’ve quit a round earlier. I barely had the energy to get up afterward.',
  'I got drunk enough that the room wouldn’t hold still. The next morning was rough.',
  'I was more drunk than I’d planned to get. My body made me pay for it.',
  'I lost track of how much I’d had. I didn’t miss the hangover.',
  'I drank too much and felt wrung out afterward.',
  'I could taste the last drink long after I wished I hadn’t ordered it.',
  'I woke up exhausted and wished I’d called it before that last round.',
];
const drunkConflict = [
  'I snapped at someone and heard my own voice get too loud.',
  'I picked a stupid argument and realized it too late to take the words back.',
  'I said something needlessly sharp. The look I got back sobered me up a little.',
  'I turned a small annoyance into a fight I had no business starting.',
  'I heard myself arguing over something I wouldn’t have cared about sober.',
  'I made an ugly remark and walked away before I made it worse.',
  'I kept pushing a pointless argument after I’d already made it awkward.',
  'I went home wishing I could take back what I’d said.',
];

const setbacks: Record<Outing, readonly string[]> = {
  bar: [
    'The voices around me got sharp. I left before I got dragged into it.',
    'The room went tense fast. I took the hint and went home.',
    'I could hear an argument building across the bar and called it early.',
    'I lost any urge to stay once the mood turned sour.',
    'I felt the room tighten up and decided I’d had enough.',
    'I left when the bar started to feel a lot less relaxed.',
    'The jokes dried up and the voices got louder. I got out of there.',
    'I could feel tempers rising around me. I was out the door a minute later.',
  ],
  club: [
    'The bass stopped feeling good and started hurting. I went outside and called it a night.',
    'I couldn’t get clear of the crowd. I left before the noise got to me any worse.',
    'The lights kept hitting the backs of my eyes. I took the stairs out early.',
    'I couldn’t hear myself think over the speakers. The street felt like a relief.',
    'The floor was too hot and too packed. I was done.',
    'I hit the point where one more shove from the crowd would’ve been too much. I left.',
    'The music never let up. I lasted less time than I’d expected.',
    'I went home once the flashes and the press of people got to be too much.',
  ],
  'house-party': [
    'I heard an argument cut straight through the music.',
    'Somebody’s argument got loud enough to kill the conversation around me.',
    'I felt the mood change when raised voices took over the room.',
    'I heard people arguing over the speaker. Suddenly nobody was talking about the music.',
    'An argument got louder and every other conversation got quieter.',
    'I heard the room go quiet around two people who wouldn’t drop an argument.',
    'I watched people stop laughing and start listening to the argument.',
    'I could hear the argument from another room. The party never shook it off.',
  ],
  hangout: [
    'I couldn’t hear much over the room. I called it earlier than I’d planned.',
    'I’d hoped for quiet. The noise got to me and I left early.',
    'The place was too loud for me to settle in. I didn’t stay long.',
    'I was straining to hear over the tables around me and finally gave up.',
    'I wanted a place to decompress. The café never quieted down, so I went home.',
    'I took the noise as my cue to leave instead of shouting across the table.',
    'Every sound seemed to bounce off the walls. I was glad to get outside.',
    'I got tired of trying to tune out the room and cut the visit short.',
  ],
};
const rivalDrama = [
  'I could feel an old fight between {person} and {rival} sour the room.',
  'I heard the conversation get sharp when the trouble between {person} and {rival} came up.',
  'I wished the music was louder once the subject turned to {person} and {rival}.',
  'I heard enough about the bad blood between {person} and {rival} to wish I’d stayed home.',
  'I felt the mood turn as old trouble between {person} and {rival} took over the conversation.',
  'I watched people go quiet when the feud between {person} and {rival} came up.',
  'I tried to stay out of the mess between {person} and {rival}. It had already spoiled the mood.',
  'I felt like I’d walked into the middle of an old fight between {person} and {rival}.',
];

export function outingScene(life: Life, outing: Outing) {
  return nightlifeLine(life, `${outing}:scene`, nightlifeScenes[outing]);
}

export function outingResult(life: Life, outing: Outing, context: {
  good: boolean; setback: boolean; drunk: boolean; difficultCompany: boolean; host?: Contact; guest?: Contact; rival?: Contact;
}) {
  const { good, setback, drunk: intoxicated, host, guest, rival } = context;
  const line = (key: string, variants: readonly string[], names?: Names, preferred?: readonly string[]) =>
    nightlifeLine(life, `${outing}:${key}`, variants, names, preferred);
  const stressed = life.character.attributes.stress >= 55 || life.character.personality === 'thoughtful';
  const meeting = guest ? line('met', firstMeeting, { person: guest.name }) :
    !setback && !intoxicated && outing !== 'hangout' ? line('no-introduction', noMeeting) : '';
  const aftermath = setback ? rival && host ?
    line('rivals', rivalDrama, { person: host.name, rival: rival.name }) :
    intoxicated ? line('drunk-conflict', drunkConflict) :
    outing === 'house-party' && host ? '' : line('setback', setbacks[outing]) :
    good ? context.difficultCompany ? line('mixed', mixedOuting) : guest ? line('memorable', memorable, {}, stressed ? memorable.slice(5) : undefined) :
      line('enjoyable', enjoyable, {}, stressed ? enjoyable.slice(5) : undefined) :
      host ? '' : line('ordinary', ordinary);
  return [meeting, aftermath, intoxicated && line('drunk', drunk)].filter(Boolean).join(' ');
}

const goodCompany = [
  'I got talking with {person} and the rest of the room stopped mattering.',
  'I was glad {person} was there. I didn’t have to work for the conversation.',
  'I made {person} laugh hard enough to lose their train of thought.',
  'I got an honest answer from {person} when I asked how they were doing.',
  'I fell into an easy rhythm with {person}. Even the pauses felt comfortable.',
  'I told {person} something I’d been keeping to myself and felt lighter for it.',
  'I could see {person} relax once we got past the usual catch-up.',
  'I had a conversation with {person} that I wanted to pick up again another night.',
  'I liked hearing what {person} had been excited about lately.',
  'I thought I’d be distracted, but {person} kept drawing me back into the conversation.',
];
const memorableCompany = [
  'I heard {person} put into words something I’d been struggling to say myself.',
  'I won’t forget the small kindness {person} showed me that night.',
  'I laughed with {person} until neither of us could finish a sentence.',
  'I walked away with a different take on something {person} and I talked through.',
  'I’d do that again with {person}. We both wanted to make a habit of it.',
  'I learned something about {person} that made the whole evening stick with me.',
  'I felt heard by {person}. I’d needed that more than I realized.',
  'I got talking with {person} and remembered a part of my life I hadn’t thought about in years.',
  'I heard something from {person} that gave me the nerve to rethink an old decision.',
  'I remember the look on {person}’s face when it hit us that we’d lost track of time.',
];
const closeCompany = [
  'I felt close to {person} when I finally said what had been bothering me.',
  'I let a silence sit between {person} and me. It felt good to be understood without filling it.',
  'I got {person} laughing at a joke we’ve been telling each other for years.',
  'I heard {person} say something vulnerable and felt lucky they’d trusted me with it.',
  'I could tell {person} needed somebody to listen. I was glad it was me.',
  'I told {person} why I’d been wound up. I could finally breathe easier after saying it.',
  'I’d missed being able to talk like that with {person}. Just us and a table between us.',
  'I looked over at {person} and remembered how easy it can be when we make time for each other.',
];
const friendCompany = [
  'I finally told my friend {person} what had been keeping me up. I was glad I’d said it.',
  'I could tell {person} and I both needed a friend that night. The talk came easy.',
  'I traded stories with {person} until we got back to the joke that started it.',
  'I told {person} something I’d been sitting on. Having a friend hear me out helped.',
  'I laughed with {person} about a mess we’d got into ages ago.',
  'I was quiet for a while with {person}. With a friend, I didn’t need to explain every pause.',
  'I let {person} vent while I listened. It felt good to be there for a friend.',
  'I’d forgotten how much I’d missed talking with {person} like that.',
];
const youthfulCompany = [
  'I laughed with {person} at something that wouldn’t have been funny anywhere else.',
  'I told {person} what had been on my mind and got to hear their side of it.',
  'I got {person} laughing at an impression I’m still not proud of.',
  'I was glad to have somebody like {person} to talk to after a long week.',
  'I had a quiet moment with {person} where neither of us needed to say anything.',
  'I talked with {person} about the things we usually have to rush through.',
  'I walked out feeling like {person} had actually heard me.',
  'I could finally finish a story with {person} without somebody cutting in.',
];
const flatCompany = [
  'I caught up with {person}, mostly about the things we’d both been doing lately.',
  'I talked with {person} in fits and starts. We never got much past the usual updates.',
  'I found a few things to talk about with {person}. The conversation stayed light.',
  'I exchanged a few stories with {person} and left the heavier stuff for another time.',
  'I told {person} what I’d been up to. They did the same.',
  'I kept the conversation with {person} to things we both knew.',
  'I managed a few jokes with {person}, even if neither of us had much news.',
  'I spent part of the visit listening while {person} filled me in.',
  'I had a quick catch-up with {person}. It was about what I’d expected.',
  'I could talk comfortably enough with {person} as long as we kept to familiar ground.',
];
const awkwardCompany = [
  'I couldn’t find a subject that didn’t die halfway between me and {person}.',
  'I ran out of things to say to {person}. The silence made it worse.',
  'I tried a joke on {person}. The quiet that followed felt longer than it was.',
  'I caught myself looking around the room when I should’ve been listening to {person}.',
  'I kept getting the timing wrong with {person}. One of us would talk just as the other started.',
  'I tried to get a conversation going with {person}, but it never found its feet.',
  'I couldn’t tell if {person} wanted to talk or just wanted me to stop trying.',
  'I felt awkward enough around {person} that I started counting the pauses.',
  'I kept starting a sentence with {person} and stopping partway through.',
  'I felt relieved when it was time to say goodbye to {person}. The pauses had worn me out.',
];
const difficultCompany = [
  'I left the conversation with {person} wishing I’d changed the subject sooner.',
  'I could feel things sour between me and {person}. I didn’t have a good way to turn them around.',
  'I got short with {person}. After that, even the small talk felt strained.',
  'I could hear an edge in {person}’s answers and started getting defensive.',
  'I brought up the wrong thing with {person} and felt it land badly.',
  'I couldn’t shake the feeling that I’d gotten on {person}’s nerves.',
  'I pulled back from {person} once the conversation started to sting.',
  'I felt my jaw tighten every time {person} spoke. Something between us was off.',
  'I left frustrated after missing every cue {person} gave me.',
  'I gave up trying to smooth things over with {person}.',
];
const conflictCompany = [
  'I let a small disagreement with {person} turn into an argument.',
  'I felt talked over by {person} and could hear my patience going.',
  'I kept circling the same disagreement with {person}. We left it hanging.',
  'I got defensive with {person}. The tension never quite went away.',
  'I wanted the last word with {person}. So did they.',
  'I made an offhand remark that hit a sore spot with {person}. Tempers rose fast.',
  'I tried explaining myself to {person}. It only made things worse.',
  'I wasn’t ready to give {person} any ground. They seemed to feel the same.',
  'I needed some space to cool off after talking to {person}.',
  'I stopped talking to {person} before I said something I couldn’t take back.',
];
const argued = [
  'I got into it with {person}. By the time we stopped, the party felt wrecked.',
  'I kept arguing with {person} after we’d both stopped listening.',
  'I let a disagreement with {person} get loud enough for people to notice.',
  'I heard myself raise my voice at {person} and wished I hadn’t.',
  'I couldn’t take back what I said to {person}. It soured the rest of the party.',
  'I left things hanging after an argument with {person}. Neither of us was ready to fix it.',
  'I snapped back at {person}, and the whole conversation fell apart.',
  'I walked away from the argument with {person} still angry.',
];

// Keep each contextual outcome paired with its original line. The shared story selector and
// companion conflict memory use those lines to recognize previously recorded outcomes.
const contextualLines = [conflictCompany, difficultCompany, awkwardCompany, flatCompany, goodCompany, memorableCompany];
const companionPatterns = contextualLines.flatMap((lines, group) => lines.map((line, index) =>
  ({ pattern: linePattern(line), group, index })));
const cafeCompany = 'at the late-night café.';
const partyCompany = 'at the house party.';

export function contextualNightlifeNote(text: string) {
  if (!text.includes(cafeCompany) && !text.includes(partyCompany)) return undefined;
  const match = companionPatterns.find(({ pattern }) => pattern.test(text));
  return match ? socialNarratives[match.group]?.[match.index] : undefined;
}

export function companionStory(life: Life, person: Contact, outing: Outing, outcome: SocialOutcome, drama: boolean) {
  const partner = !!activeFor(life, person.id);
  const youthful = life.character.age < 18 || person.age < 18;
  const friend = 'friend' in person && person.friend;
  const names = { person: person.name };
  if (drama) return nightlifeLine(life, 'party:argument', argued, names);
  const group = socialNarratives.findIndex((lines) => lines.some((line) => line === outcome.note));
  const index = socialNarratives[group]?.findIndex((line) => line === outcome.note) ?? -1;
  const contextual = contextualLines[group]?.[index];
  const site = outing === 'hangout' ? cafeCompany : partyCompany;
  const detail = outing === 'hangout' && group >= 4 ? youthful ? youthfulCompany : partner ? closeCompany : friend ? friendCompany : undefined : undefined;
  const warmer = npcProfile(life, person).traits.empathy >= 65 || life.character.attributes.stress >= 55;
  const rivalry = group < 3 && friendshipLabel(life, person) === 'Rival';
  return [
    `I caught up with ${person.name} ${site}`,
    rivalry && 'Things had been tense between us for a while. I could still feel it.',
    contextual ? render(contextual, names) : outcome.note,
    detail && nightlifeLine(life, 'hangout:connection', detail, names, warmer ? detail.slice(3) : undefined),
  ].filter(Boolean).join(' ');
}

export function sameCompanionMemory(previous: string, person: Contact, outing: Outing, note: string, drama: boolean) {
  if (drama) return previous === `A disagreement with ${person.name} followed us out of the party.` ||
    argued.some((line) => render(line, { person: person.name }) === previous);
  const oldOpening = outing === 'hangout' ? `${person.name} and I caught up over coffee.` : `${person.name} welcomed me to the party.`;
  const site = outing === 'hangout' ? cafeCompany : partyCompany;
  return previous === `${oldOpening} ${note}` ||
    (previous.startsWith(`I caught up with ${person.name} ${site}`) && contextualNightlifeNote(previous) === note);
}

const unavailableLines = [
  'I had plans to go out until {person} had to back out.',
  'I never made it out with {person}. The plan fell through.',
  'I cleared the evening for {person}, but we couldn’t make it work.',
  'I’d been looking forward to going out with {person}. We had to call it off.',
  'I’d made plans with {person} and ended up with an open evening.',
  'I was ready to go, but {person} couldn’t make it.',
  'I crossed the outing off my plans after {person} canceled.',
  'I had to put off the night out with {person}.',
];

export function unavailableStory(life: Life, person: Contact, outing: Outing, result: SocialAvailability) {
  return `${nightlifeLine(life, `${outing}:unavailable`, unavailableLines, { person: person.name })} ${result.reason}`;
}

const welcomedFlirt = [
  'I flirted with {person}, and they answered in kind. I felt that one in my chest.',
  'I let {person} know I was attracted to them. Their answer made me grin.',
  'I went out on a limb with {person}. They flirted right back.',
  'I didn’t have to guess whether {person} was flirting back. They made it clear.',
  'I stopped being subtle with {person}. They didn’t mind one bit.',
  'I flirted with {person} and felt much bolder when they matched my energy.',
  'I let the conversation turn flirtatious with {person}. It wasn’t one-sided.',
  'I tried flirting with {person}. Their reply left me grinning like an idiot.',
];
const rejectedFlirt = [
  'I flirted with {person}. They didn’t flirt back, so I dropped it.',
  'I misread the mood with {person}. I felt my face get hot and gave them room.',
  'I flirted with {person} and got more silence than I knew what to do with. I let it go.',
  'I put myself out there with {person}. They didn’t pick it up, and I didn’t push.',
  'I tried being bold with {person}. Damn, I could feel how badly I’d read that.',
  'I flirted with {person}, felt the conversation tighten, and backed off.',
  'I got no encouragement from {person}. I changed the subject and let the moment pass.',
  'I’d hoped {person} would flirt back. They didn’t, and I let that be the answer.',
];

export function nightlifeFlirtStory(life: Life, outing: Outing, person: Contact, welcomed: boolean, firstMeeting: boolean) {
  const lines = welcomed ? welcomedFlirt : rejectedFlirt;
  const preferred = !welcomed && life.character.personality === 'outgoing' ? lines.slice(4, 7) :
    firstMeeting ? lines.slice(0, 4) : undefined;
  return nightlifeLine(life, `${outing}:flirt:${firstMeeting ? 'new' : 'known'}`, lines, { person: person.name }, preferred);
}
