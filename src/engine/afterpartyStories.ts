import type { IntimacyEvent } from './intimacy.ts';
import { nightlifeLine, renderNightlifeLine } from './nightlifeStories.ts';
import type { Contact, Life } from './types.ts';

const incoming = [
  'I met {person} at the afterparty. They asked me straight out if I wanted to spend the night together.',
  'I met {person} over the noise of the afterparty. They wanted to leave together and asked if I was interested.',
  'I met {person} after the crowd started thinning. They asked if I wanted to go somewhere private with them.',
  'I got talking with {person} at the afterparty. They were direct about wanting to spend the night with me.',
  'I met {person} while the afterparty was winding down. They asked if I wanted the night to end somewhere else, together.',
  'I met {person} at the afterparty and they made their interest clear. The next move was mine.',
  'I met {person} while people were drifting toward the door. They asked whether I wanted to leave with them.',
  'I met {person} at the afterparty. They wanted one night together and asked how I felt about it.',
];
const invitePartner = [
  'I wanted to get out of the noise and spend the night with {person}. I still had to ask.',
  'I was thinking about going home with {person}. I wanted to hear what they wanted first.',
  'I wanted some time alone with {person} once the party wrapped up. Would they be up for that?',
  'I could’ve called it a night there. I was tempted to ask {person} if they wanted to keep it going with me.',
  'I looked at {person} and wanted to be somewhere we didn’t have to raise our voices. I thought about asking them to spend the night.',
  'I’d had enough of the room. I hadn’t had enough of {person}, and I was thinking about asking them to leave with me.',
  'I wanted to spend the rest of the night with {person}. Did I want to say it out loud?',
  'I had a minute with {person} away from the crowd and thought about asking if they wanted to leave together.',
];
const inviteContact = [
  'I wanted {person}. The real question was whether they wanted the same thing.',
  'I was tempted to ask {person} to spend the night together. I didn’t know what they’d say.',
  'I’d been thinking about leaving with {person}. I could ask, or I could leave the thought where it was.',
  'I had enough nerve to ask {person} if they wanted to spend the night. Did I want to risk hearing no?',
  'I caught myself thinking about {person} on the way to the door. I could still ask if they wanted to leave with me.',
  'I wanted a night with {person}. I was still deciding whether to put it into words.',
  'I was interested in {person}, and the hour was getting late. I thought about making an invitation.',
  'I wanted to be direct with {person} about what I wanted. I didn’t know if they felt it too.',
];

export function afterpartyInvite(life: Life, person: Contact, event: IntimacyEvent, fresh: boolean) {
  const lines = event === 'social-hookup' ? incoming : event === 'social-make-love' ? invitePartner : inviteContact;
  const names = { person: person.name };
  if (!fresh) {
    const stored = lines.map((line) => renderNightlifeLine(line, names));
    const recent = life.journal.findLast((entry) => entry.age === life.character.age && entry.category === 'community' &&
      (stored.includes(entry.text) ||
        entry.text.startsWith(`I met ${person.name} (age ${person.age}) at the afterparty.`) ||
        entry.text.startsWith(`The afterparty is winding down. Would I like to ask ${person.name} to spend the night together?`)));
    if (recent) return recent.text;
  }
  return nightlifeLine(life, `invite:${event}`, lines, names);
}

const opening = [
  'I followed the party into its last hour, when the streets had gone quiet.',
  'I made it to the afterparty with the bass from earlier still in my ears.',
  'I wasn’t ready to head home, so I went to the afterparty.',
  'I kept going as the night thinned out around me.',
  'I got to the afterparty while people were still deciding whether to stay.',
  'I walked into the afterparty with the cold air still on my face.',
  'I went to the afterparty after half the city had called it a night.',
  'I still had some night left in me when I reached the afterparty.',
];
const missed = [
  'I never found anyone who wanted what I was looking for.',
  'I didn’t meet anyone I wanted to leave with who felt the same way.',
  'I looked around, didn’t find a connection, and called it.',
  'I headed home after it became clear I wasn’t going to meet anyone.',
  'I felt a little foolish for expecting the night to turn into something else.',
  'I didn’t find anyone on the same wavelength. Going home felt right.',
  'I stopped looking for a spark and let the night end.',
  'I walked out alone when I realized I was done waiting for the night to turn around.',
];

export function afterpartyOuting(life: Life, person: Contact | undefined, matched: boolean) {
  const scene = nightlifeLine(life, 'afterparty:scene', opening);
  if (person) return `${scene} I was there with ${person.name}.`;
  return matched ? scene : `${scene} ${nightlifeLine(life, 'afterparty:no-match', missed)}`;
}

const passedInvite = [
  'I told {person} I’d rather call it a night. The relief caught me off guard.',
  'I turned down {person}’s invitation and headed home.',
  'I felt tempted by {person}’s offer, then realized I wanted my own bed.',
  'I told {person} I was heading home on my own. Saying it felt right.',
  'I decided not to leave with {person}. I could feel the awkward pause, and I let it pass.',
  'I turned {person} down. I’d had enough for one night.',
  'I let {person} know I wasn’t going to take them up on the offer.',
  'I said no to {person}. The rest of the night was mine to end.',
];
const heldBack = [
  'I went home without making an invitation to {person}.',
  'I decided not to ask {person}. I let the night end where it was.',
  'I had the words ready for {person} and decided to keep them to myself.',
  'I’d been tempted to ask {person} to leave with me. In the end I let it go.',
  'I decided I wanted time to think before saying anything to {person}.',
  'I was glad I’d taken a minute to think. I didn’t need to ask {person} tonight.',
  'I left the question unasked with {person} and went home.',
  'I let the moment pass with {person}. I was ready to call it a night.',
];
const stopped = [
  'I told {person} I’d changed my mind while we were discussing protection. I decided to stop there.',
  'I realized I didn’t want to go ahead after all and said so to {person}.',
  'I called it off with {person} before we settled on protection.',
  'I took a breath and told {person} I wasn’t comfortable going further.',
  'I hesitated while talking it through with {person}. I decided to listen to that hesitation.',
  'I told {person} I was going to leave it there. I felt better once I’d said it.',
  'I’d been open to going further with {person}. When it came time to decide, I passed.',
  'I changed my mind before anything happened and said so to {person}.',
];
const declined = [
  'I asked {person}. They said no. I felt my face get hot and let it go.',
  'I put the question to {person}. They didn’t want to go further, so I backed off.',
  'I heard {person} say no and felt the silence that followed. I didn’t try to fill it with another pitch.',
  'I got turned down by {person}. It stung, but I was glad they’d been clear.',
  'I’d worked myself up to ask {person}. They declined, and I let the moment end there.',
  'I thought {person} might be interested. Their answer was clear, and I took it.',
  'I asked {person} about leaving together. They passed, and I gave them space.',
  'I was disappointed when {person} declined. I kept it to myself and dropped the subject.',
];
const refused = [
  'I heard {person} say they weren’t comfortable with my choice about protection. We stopped there.',
  'I wanted to keep going, but {person} didn’t agree on protection. That was the end of it.',
  'I could feel the mood change when {person} said the protection plan didn’t work for them. Nothing happened.',
  'I faced a long silence when {person} turned down my choice about protection. We called it off.',
  'I heard {person} out. We couldn’t agree about protection, so we left it there.',
  'I’d thought we were on the same page until {person} said no to my choice. We stopped.',
  'I felt the disappointment hit when {person} declined the protection plan. I let the night end there.',
  'I stopped once {person} said they weren’t comfortable with the plan. I didn’t need to hear it twice.',
];

export function afterpartyResponse(life: Life, person: Contact, outcome: 'pass-incoming' | 'pass-before-asking' | 'pass-protection' | 'declined' | 'protection-refused') {
  const lines = { 'pass-incoming': passedInvite, 'pass-before-asking': heldBack,
    'pass-protection': stopped, declined, 'protection-refused': refused }[outcome];
  return nightlifeLine(life, `afterparty:${outcome}`, lines, { person: person.name });
}

const endedTogether = [
  'I left with {person} once we’d both said what we wanted. We spent the night together.',
  'I went somewhere private with {person}. We’d made sure we both wanted it.',
  'I stopped trying to guess what {person} wanted and asked. We both chose to spend the night together.',
  'I heard {person} say they wanted to keep going. I did too, and we left together.',
  'I went home with {person} after we talked it through. The rest of the night was ours.',
  'I remember how quiet it got after I left the crowd with {person}. We spent the rest of the night together.',
  'I wanted a private night with {person}, and they wanted the same. We left the noise behind.',
  'I felt the last of my nerves ease when {person} and I agreed to leave together. We spent the night in private.',
];
const pleased = [
  'I felt good about it afterward.',
  'I was glad I’d stayed out a little longer.',
  'I caught myself smiling when the night came back to me.',
  'I felt good about the choice I’d made.',
];
const mixed = [
  'I came away with more mixed feelings than I’d expected.',
  'I felt awkward afterward and needed a minute to collect myself.',
  'I was glad we’d spoken up about what we wanted. The night still left me with some doubts.',
  'I was quieter afterward than I thought I’d be.',
];

export function afterpartyEncounterStory(life: Life, person: Contact, event: IntimacyEvent, barrier: boolean, playerScore: number) {
  const scene = nightlifeLine(life, `afterparty:encounter:${event}`, endedTogether, { person: person.name });
  const reflection = nightlifeLine(life, 'afterparty:reflection', playerScore >= 45 ? pleased : mixed);
  const agreement = barrier ? 'We agreed to use protection.' : 'We agreed to go ahead without a barrier.';
  return `${scene} ${agreement} ${reflection}`;
}

const followupPrompts = [
  'I kept thinking about {person} after the afterparty. Did I want them in my life past that night?',
  'I’d spent the rest of the night with {person}. I had to decide what I wanted once it was over.',
  'I knew what I’d wanted from {person} at the afterparty. Now I had to figure out what came next.',
  'I thought about reaching out to {person} after the afterparty. I wasn’t sure what I hoped would happen.',
];

export function afterpartyFollowupPrompt(life: Life, person: Contact) {
  return nightlifeLine(life, 'afterparty:follow-up', followupPrompts, { person: person.name });
}

export function isAfterpartyFollowup(text: string, person: Contact) {
  return followupPrompts.some((line) => renderNightlifeLine(line, { person: person.name }) === text);
}

const followupAnswers = {
  end: [
    'I told {person} that I wanted to leave things at that night.',
    'I let {person} know I didn’t want to keep in touch. I’d made up my mind.',
    'I said goodbye to {person}. I wanted the night to stay its own thing.',
  ],
  acquaintances: [
    'I left things where they’d been with {person}. I didn’t want to make more of the night.',
    'I told {person} I was fine seeing them around. I left it at that.',
    'I said goodbye to {person} and let us go back to how things had been.',
  ],
  mutual: [
    'I told {person} I wanted to see them again. They wanted to see where this could go too.',
    'I asked {person} if they wanted more than the one night. They did. We agreed to take it slowly.',
    'I told {person} I wanted a chance to get to know them. They said they felt the same.',
  ],
  friendly: [
    'I was hoping for more with {person}. They wanted to stay in touch without dating, and I took them at their word.',
    'I heard {person} out. They wanted to keep talking, and I was fine leaving romance out of it.',
    'I asked {person} if they felt anything more. They said they’d rather keep things friendly.',
  ],
  contact: [
    'I wanted to hear from {person} again. We agreed we’d keep in touch.',
    'I told {person} I didn’t want the conversation to end there. They felt the same.',
    'I was glad {person} wanted to keep talking after that night. We agreed we could message each other.',
  ],
  refused: [
    'I reached out to {person}. They wanted the one night to be the end of it, so I left it there.',
    'I got my answer from {person}. They didn’t want more contact, and I let it go.',
    'I felt the sting when {person} said they wanted to leave it at one night. I respected their answer.',
  ],
} as const;

export function afterpartyFollowupAnswer(life: Life, person: Contact, outcome: keyof typeof followupAnswers) {
  return nightlifeLine(life, `afterparty:follow-up:${outcome}`, followupAnswers[outcome], { person: person.name });
}
