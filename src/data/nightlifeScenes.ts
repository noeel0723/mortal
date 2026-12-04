export const nightlifeScenes = {
  bar: [
    'I ducked into a bar where the floor smelled faintly of spilled beer.',
    'I found a bar with red lamps and a jukebox that kept cutting out.',
    'I stopped at a bar with scuffed stools and a bartender who heard everything.',
    'I stepped into a bar where ice cracked in the shakers.',
    'I found a place with low lights and the sharp smell of citrus peel.',
    'I went into a bar where somebody kept missing the same shot at pool.',
    'I followed the glow of a beer sign into a narrow bar off the main road.',
    'I took a stool where the music was low enough to hear the jokes.',
    'I picked a bar with sticky menus and a fan that did almost nothing.',
    'I heard laughter through an open door and found a bar behind it.',
  ],
  club: [
    'I felt the bass through the pavement before I got inside.',
    'I stepped into the club and lost the words to the song under the bass.',
    'I walked into a room where the strobes made everyone move in pieces.',
    'I got into the club just as the DJ cut the lights.',
    'I went to a club where the kick drum rattled the railing.',
    'I followed the bass down a flight of stairs into a room full of bodies.',
    'I walked into the club and the people by the speakers were already shouting over the beat.',
    'I stepped off the street and into a wall of heat and sound.',
    'I found a club where the lights flashed white and my ears caught up a second later.',
    'I went to a club where the whole floor jumped when the beat dropped.',
  ],
  'house-party': [
    'I got to the house party while somebody was fighting with the speaker.',
    'I walked into a house party and found half the guests crammed into the kitchen.',
    'I knew which house it was from the noise coming through the front door.',
    'I stepped into a house party where three conversations were happening on the stairs.',
    'I found the house party by following the bass halfway down the block.',
    'I got to the party and had to squeeze past a crowd on the porch.',
    'I walked into a house party where the kitchen timer was louder than the music.',
    'I got inside just as a roomful of strangers shouted over a song they all knew.',
    'I arrived at a party that had clearly outgrown the living room.',
    'I found the party through the open screen door and the noise spilling onto the lawn.',
  ],
  hangout: [
    'I found a booth at the late-night café under a light that kept flickering.',
    'I stopped at the late-night café just as the street outside went quiet.',
    'I went to the café where the refrigerator hummed louder than the music.',
    'I stepped into a late-night café that smelled of coffee grounds and warm bread.',
    'I found a seat at the café with a clear view of the empty street.',
    'I tried the café that keeps its lights on long after the shops shut.',
    'I stopped at a café where the tables still smelled of lemon cleaner.',
    'I went to the late-night café and heard the espresso machine hiss from the door.',
    'I found a quiet corner of the café away from the griddle.',
    'I stopped at the café where the OPEN sign buzzed against the glass.',
  ],
} as const;

export function isNightlifeDrinkEntry(text: string) {
  return text.startsWith('I stopped by a local bar.') || text.startsWith('I spent the evening on the dance floor.') ||
    [...nightlifeScenes.bar, ...nightlifeScenes.club].some((opening) => text === opening || text.startsWith(`${opening} `));
}
