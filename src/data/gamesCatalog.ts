import type { homeEntertainment } from './entertainment.ts';
import type { EntertainmentOutcome } from '../engine/entertainmentTypes.ts';

export type GameGenre = typeof homeEntertainment.games[number][0];

export type GameMode = 'single' | 'multi' | 'both';

export type GameTag =
  | 'combat'
  | 'boss'
  | 'combo'
  | 'shooter'
  | 'fighter'
  | 'story'
  | 'choices'
  | 'open-world'
  | 'stealth'
  | 'building'
  | 'farming'
  | 'city-builder'
  | 'life-sim'
  | 'survival'
  | 'puzzle-logic'
  | 'track-racing'
  | 'open-road'
  | 'team-sport'
  | 'tactics'
  | 'grand-strategy'
  | 'psychological-horror'
  | 'jump-scare'
  | 'hide-and-seek';

export type GameReference = {
  id: string;
  title: string;
  genres: readonly GameGenre[];
  year: number;
  minAge: number;
  mode: GameMode;
  tags: readonly GameTag[];
  custom?: Partial<Record<EntertainmentOutcome, readonly string[]>>;
};

export const gamesCatalog: readonly GameReference[] = [
  // ACTION (includes action, FPS, fighting — accurate mode & age!)
  {
    id: 'batman-arkham-knight',
    title: 'Batman: Arkham Knight',
    genres: ['action', 'adventure'],
    year: 2015,
    minAge: 14,
    mode: 'single',
    tags: ['combat', 'stealth', 'open-world', 'story'],
    custom: {
      favorite: ['I spent the afternoon gliding across Gotham and taking down criminals in Batman: Arkham Knight.'],
      enjoyed: ['I played Batman: Arkham Knight and chained together a spotless stealth takedown without getting spotted once.'],
    },
  },
  {
    id: 'devil-may-cry-5',
    title: 'Devil May Cry 5',
    genres: ['action'],
    year: 2019,
    minAge: 16,
    mode: 'single',
    tags: ['combat', 'combo', 'boss'],
    custom: {
      favorite: ['I played Devil May Cry 5 and finally managed to pull off a combo I had been struggling with for ages.'],
      disappointed: ['I kept dropping my combos against the same boss in Devil May Cry 5 and eventually set the controller down.'],
    },
  },
  {
    id: 'god-of-war-2018',
    title: 'God of War',
    genres: ['action', 'adventure'],
    year: 2018,
    minAge: 16,
    mode: 'single',
    tags: ['combat', 'boss', 'story'],
    custom: {
      favorite: ['I played God of War and became surprisingly invested in the story between Kratos and Atreus.'],
      enjoyed: ['I spent a couple of hours in God of War and finally brought down a tough boss that had been giving me trouble.'],
    },
  },
  {
    id: 'doom-eternal',
    title: 'Doom Eternal',
    genres: ['action'],
    year: 2020,
    minAge: 17,
    mode: 'both',
    tags: ['shooter', 'combat', 'boss'],
    custom: {
      favorite: ['I spent some time playing Doom Eternal. The relentless, fast-paced combat was incredibly satisfying.'],
    },
  },
  {
    id: 'counter-strike-2',
    title: 'Counter-Strike 2',
    genres: ['action'],
    year: 2023,
    minAge: 14,
    mode: 'multi',
    tags: ['shooter', 'tactics'],
    custom: {
      favorite: ['I jumped into Counter-Strike 2 and pulled off a clean clutch round with the whole team watching.'],
      disappointed: ['I played Counter-Strike 2, missed several easy shots, and ended up blaming my aim before logging off.'],
    },
  },
  {
    id: 'valorant',
    title: 'Valorant',
    genres: ['action'],
    year: 2020,
    minAge: 13,
    mode: 'multi',
    tags: ['shooter', 'tactics'],
    custom: {
      favorite: ['I played Valorant and clutched a round I thought was already lost.'],
      disappointed: ['I hit a frustrating losing streak in Valorant and decided it was smarter to take a break.'],
    },
  },
  {
    id: 'call-of-duty',
    title: 'Call of Duty',
    genres: ['action'],
    year: 2003,
    minAge: 15,
    mode: 'both',
    tags: ['shooter', 'combat'],
  },
  {
    id: 'tekken-8',
    title: 'Tekken 8',
    genres: ['action'],
    year: 2024,
    minAge: 13,
    mode: 'both',
    tags: ['fighter', 'combo'],
    custom: {
      favorite: ['I played Tekken 8 and finally landed a tricky juggle combo in a live match after practicing it in training mode.'],
    },
  },
  {
    id: 'street-fighter-6',
    title: 'Street Fighter 6',
    genres: ['action'],
    year: 2023,
    minAge: 13,
    mode: 'both',
    tags: ['fighter', 'combo'],
  },
  {
    id: 'mortal-kombat',
    title: 'Mortal Kombat',
    genres: ['action'],
    year: 1992,
    minAge: 17,
    mode: 'both',
    tags: ['fighter', 'combo'],
  },
  {
    id: 'hades',
    title: 'Hades',
    genres: ['action', 'role-playing'],
    year: 2020,
    minAge: 13,
    mode: 'single',
    tags: ['combat', 'boss', 'story'],
  },

  // ADVENTURE
  {
    id: 'uncharted-4',
    title: 'Uncharted 4: A Thief’s End',
    genres: ['adventure', 'action'],
    year: 2016,
    minAge: 13,
    mode: 'single',
    tags: ['story', 'combat', 'puzzle-logic'],
    custom: {
      favorite: ['I played Uncharted 4: A Thief’s End and got completely swept up in its cinematic set pieces and banter.'],
    },
  },
  {
    id: 'red-dead-redemption-2',
    title: 'Red Dead Redemption 2',
    genres: ['adventure', 'action'],
    year: 2018,
    minAge: 17,
    mode: 'both',
    tags: ['open-world', 'story', 'choices'],
    custom: {
      favorite: ['I rode across the countryside in Red Dead Redemption 2 and got completely absorbed in its quiet details and story.'],
      quiet: ['I spent an hour wandering the trails in Red Dead Redemption 2 without worrying about the next main mission.'],
    },
  },
  {
    id: 'zelda-breath-of-the-wild',
    title: 'The Legend of Zelda: Breath of the Wild',
    genres: ['adventure', 'sandbox'],
    year: 2017,
    minAge: 6,
    mode: 'single',
    tags: ['open-world', 'puzzle-logic', 'combat'],
    custom: {
      favorite: ['I played The Legend of Zelda: Breath of the Wild and got distracted exploring every hill and shrine along the horizon.'],
    },
  },
  {
    id: 'zelda-ocarina-of-time',
    title: 'The Legend of Zelda: Ocarina of Time',
    genres: ['adventure'],
    year: 1998,
    minAge: 6,
    mode: 'single',
    tags: ['story', 'puzzle-logic', 'boss'],
  },
  {
    id: 'the-last-of-us',
    title: 'The Last of Us',
    genres: ['adventure', 'action'],
    year: 2013,
    minAge: 17,
    mode: 'single',
    tags: ['story', 'stealth', 'survival'],
  },
  {
    id: 'hollow-knight',
    title: 'Hollow Knight',
    genres: ['adventure', 'action'],
    year: 2017,
    minAge: 8,
    mode: 'single',
    tags: ['combat', 'boss', 'open-world'],
  },
  {
    id: 'firewatch',
    title: 'Firewatch',
    genres: ['adventure'],
    year: 2016,
    minAge: 12,
    mode: 'single',
    tags: ['story', 'choices'],
  },

  // ROLE-PLAYING
  {
    id: 'skyrim',
    title: 'The Elder Scrolls V: Skyrim',
    genres: ['role-playing', 'adventure'],
    year: 2011,
    minAge: 14,
    mode: 'single',
    tags: ['open-world', 'story', 'combat'],
    custom: {
      favorite: ['I explored Skyrim for hours and somehow ended up doing everything except the main quest.'],
      enjoyed: ['I booted up Skyrim intending to finish one dungeon and wandered across half the map instead.'],
    },
  },
  {
    id: 'baldurs-gate-3',
    title: 'Baldur’s Gate 3',
    genres: ['role-playing', 'strategy'],
    year: 2023,
    minAge: 17,
    mode: 'both',
    tags: ['choices', 'story', 'tactics'],
    custom: {
      favorite: ['I spent more time agonizing over dialogue decisions in Baldur’s Gate 3 than I did actually fighting enemies.'],
      enjoyed: ['A single dice roll in Baldur’s Gate 3 sent my whole quest in a direction I never saw coming.'],
    },
  },
  {
    id: 'the-witcher-3',
    title: 'The Witcher 3: Wild Hunt',
    genres: ['role-playing', 'adventure'],
    year: 2015,
    minAge: 17,
    mode: 'single',
    tags: ['story', 'choices', 'open-world', 'combat'],
    custom: {
      favorite: ['I played The Witcher 3: Wild Hunt and became far more emotionally invested in one of its side quests than I expected.'],
    },
  },
  {
    id: 'persona-5',
    title: 'Persona 5',
    genres: ['role-playing'],
    year: 2016,
    minAge: 14,
    mode: 'single',
    tags: ['story', 'tactics', 'choices'],
    custom: {
      favorite: ['I started playing Persona 5 and completely lost track of time juggling its story, characters, and stylish battles.'],
    },
  },
  {
    id: 'elden-ring',
    title: 'Elden Ring',
    genres: ['role-playing', 'action'],
    year: 2022,
    minAge: 16,
    mode: 'both',
    tags: ['boss', 'open-world', 'combat'],
    custom: {
      favorite: ['After countless attempts, I finally beat a relentless boss in Elden Ring and actually cheered out loud.'],
      disappointed: ['I lost a huge pile of runes in Elden Ring to a careless mistake and decided to step away for the night.'],
    },
  },
  {
    id: 'final-fantasy-vii',
    title: 'Final Fantasy VII',
    genres: ['role-playing'],
    year: 1997,
    minAge: 10,
    mode: 'single',
    tags: ['story', 'boss', 'tactics'],
  },
  {
    id: 'chrono-trigger',
    title: 'Chrono Trigger',
    genres: ['role-playing'],
    year: 1995,
    minAge: 8,
    mode: 'single',
    tags: ['story', 'tactics'],
  },
  {
    id: 'pokemon-emerald',
    title: 'Pokémon Emerald',
    genres: ['role-playing', 'adventure'],
    year: 2004,
    minAge: 6,
    mode: 'single',
    tags: ['tactics', 'open-world'],
  },

  // STRATEGY
  {
    id: 'civilization-vi',
    title: 'Civilization VI',
    genres: ['strategy'],
    year: 2016,
    minAge: 10,
    mode: 'both',
    tags: ['grand-strategy', 'tactics'],
    custom: {
      favorite: ['I told myself “just one more turn” in Civilization VI and looked up hours later with an empire spanning two continents.'],
      disappointed: ['A surprise war in Civilization VI wrecked my carefully planned economy, so I called it a night.'],
    },
  },
  {
    id: 'age-of-empires-ii',
    title: 'Age of Empires II',
    genres: ['strategy'],
    year: 1999,
    minAge: 10,
    mode: 'both',
    tags: ['grand-strategy', 'tactics'],
    custom: {
      favorite: ['I played Age of Empires II and held off an early raid long enough to sweep the map in the late game.'],
    },
  },
  {
    id: 'xcom-2',
    title: 'XCOM 2',
    genres: ['strategy'],
    year: 2016,
    minAge: 13,
    mode: 'single',
    tags: ['tactics', 'choices'],
    custom: {
      disappointed: ['I missed a 95% shot in XCOM 2 that completely unraveled my squad’s ambush, and I had to close the game for a minute.'],
      favorite: ['I pulled off a flawless extraction in XCOM 2 without losing a single soldier.'],
    },
  },
  {
    id: 'starcraft-ii',
    title: 'StarCraft II',
    genres: ['strategy'],
    year: 2010,
    minAge: 12,
    mode: 'both',
    tags: ['tactics', 'grand-strategy'],
  },
  {
    id: 'into-the-breach',
    title: 'Into the Breach',
    genres: ['strategy', 'puzzle'],
    year: 2018,
    minAge: 10,
    mode: 'single',
    tags: ['tactics', 'puzzle-logic'],
  },
  {
    id: 'crusader-kings-iii',
    title: 'Crusader Kings III',
    genres: ['strategy'],
    year: 2020,
    minAge: 14,
    mode: 'both',
    tags: ['grand-strategy', 'choices'],
  },

  // SPORTS
  {
    id: 'ea-sports-fc',
    title: 'EA Sports FC',
    genres: ['sports'],
    year: 2023,
    minAge: 6,
    mode: 'both',
    tags: ['team-sport'],
    custom: {
      favorite: ['I scored a last-minute winner in EA Sports FC that turned the entire match around.'],
      disappointed: ['I conceded two late goals in EA Sports FC and decided that was enough football for one day.'],
    },
  },
  {
    id: 'nba-2k',
    title: 'NBA 2K',
    genres: ['sports'],
    year: 1999,
    minAge: 6,
    mode: 'both',
    tags: ['team-sport'],
    custom: {
      favorite: ['I sank a buzzer-beater in NBA 2K after a tight fourth quarter.'],
    },
  },
  {
    id: 'efootball',
    title: 'eFootball',
    genres: ['sports'],
    year: 2021,
    minAge: 6,
    mode: 'both',
    tags: ['team-sport'],
  },
  {
    id: 'fifa-series',
    title: 'FIFA',
    genres: ['sports'],
    year: 1993,
    minAge: 6,
    mode: 'both',
    tags: ['team-sport'],
  },
  {
    id: 'rocket-league',
    title: 'Rocket League',
    genres: ['sports', 'racing'],
    year: 2015,
    minAge: 6,
    mode: 'both',
    tags: ['team-sport'],
  },
  {
    id: 'wii-sports',
    title: 'Wii Sports',
    genres: ['sports'],
    year: 2006,
    minAge: 6,
    mode: 'single',
    tags: ['team-sport'],
  },

  // RACING
  {
    id: 'forza-horizon-5',
    title: 'Forza Horizon 5',
    genres: ['racing'],
    year: 2021,
    minAge: 6,
    mode: 'both',
    tags: ['open-road', 'track-racing'],
    custom: {
      favorite: ['I spent the afternoon tearing down scenic highways and drifting through tight bends in Forza Horizon 5.'],
    },
  },
  {
    id: 'gran-turismo-7',
    title: 'Gran Turismo 7',
    genres: ['racing'],
    year: 2022,
    minAge: 6,
    mode: 'both',
    tags: ['track-racing'],
    custom: {
      favorite: ['I shaved nearly a full second off my lap time in Gran Turismo 7 after finally nailing the braking zones.'],
    },
  },
  {
    id: 'need-for-speed',
    title: 'Need for Speed',
    genres: ['racing'],
    year: 1994,
    minAge: 8,
    mode: 'both',
    tags: ['open-road'],
  },
  {
    id: 'mario-kart-8',
    title: 'Mario Kart 8',
    genres: ['racing'],
    year: 2014,
    minAge: 6,
    mode: 'both',
    tags: ['track-racing'],
    custom: {
      disappointed: ['A blue shell right before the finish line in Mario Kart 8 ruined a race I had led from the start.'],
    },
  },
  {
    id: 'gran-turismo-classic',
    title: 'Gran Turismo',
    genres: ['racing'],
    year: 1997,
    minAge: 6,
    mode: 'single',
    tags: ['track-racing'],
  },
  {
    id: 'f1-racing',
    title: 'F1',
    genres: ['racing'],
    year: 2010,
    minAge: 6,
    mode: 'both',
    tags: ['track-racing'],
  },

  // SIMULATION
  {
    id: 'the-sims-4',
    title: 'The Sims 4',
    genres: ['simulation'],
    year: 2014,
    minAge: 8,
    mode: 'single',
    tags: ['life-sim', 'building'],
    custom: {
      favorite: ['I played The Sims 4 and spent far more time designing a house than actually managing my Sims.'],
      enjoyed: ['I loaded up The Sims 4 and got happily lost rearranging furniture and tweaking every room.'],
    },
  },
  {
    id: 'stardew-valley',
    title: 'Stardew Valley',
    genres: ['simulation', 'role-playing'],
    year: 2016,
    minAge: 6,
    mode: 'both',
    tags: ['farming', 'life-sim'],
    custom: {
      favorite: ['I spent a peaceful evening tending crops, fishing, and chatting with townsfolk in Stardew Valley.'],
      enjoyed: ['I played Stardew Valley for a few in-game days and felt noticeably calmer by the time I saved.'],
    },
  },
  {
    id: 'cities-skylines',
    title: 'Cities: Skylines',
    genres: ['simulation', 'strategy'],
    year: 2015,
    minAge: 8,
    mode: 'single',
    tags: ['city-builder', 'building'],
    custom: {
      enjoyed: ['I expanded my city in Cities: Skylines, only to realize I had accidentally created a massive traffic jam downtown.'],
      disappointed: ['No matter how many roundabouts I added in Cities: Skylines, the traffic gridlock only got worse.'],
    },
  },
  {
    id: 'animal-crossing-new-horizons',
    title: 'Animal Crossing: New Horizons',
    genres: ['simulation', 'sandbox'],
    year: 2020,
    minAge: 6,
    mode: 'both',
    tags: ['life-sim', 'building'],
  },
  {
    id: 'simcity-2000',
    title: 'SimCity 2000',
    genres: ['simulation'],
    year: 1993,
    minAge: 8,
    mode: 'single',
    tags: ['city-builder', 'building'],
  },
  {
    id: 'euro-truck-simulator-2',
    title: 'Euro Truck Simulator 2',
    genres: ['simulation'],
    year: 2012,
    minAge: 8,
    mode: 'single',
    tags: ['open-road', 'life-sim'],
  },

  // SANDBOX (includes survival & open building)
  {
    id: 'minecraft',
    title: 'Minecraft',
    genres: ['sandbox', 'adventure'],
    year: 2011,
    minAge: 6,
    mode: 'both',
    tags: ['building', 'survival', 'open-world'],
    custom: {
      favorite: ['I played Minecraft and spent hours building a house that was far more elaborate than necessary.'],
      enjoyed: ['I dug deep into a cavern system in Minecraft and made it back to my base with a full pack of resources.'],
    },
  },
  {
    id: 'terraria',
    title: 'Terraria',
    genres: ['sandbox', 'adventure'],
    year: 2011,
    minAge: 8,
    mode: 'both',
    tags: ['building', 'boss', 'survival'],
  },
  {
    id: 'subnautica',
    title: 'Subnautica',
    genres: ['sandbox', 'adventure'],
    year: 2018,
    minAge: 10,
    mode: 'single',
    tags: ['survival', 'open-world', 'building'],
    custom: {
      favorite: ['I dove deeper into an uncharted trench in Subnautica, equal parts fascinated and nervous about what might swim out of the dark.'],
    },
  },
  {
    id: 'project-zomboid',
    title: 'Project Zomboid',
    genres: ['sandbox', 'simulation'],
    year: 2013,
    minAge: 16,
    mode: 'both',
    tags: ['survival', 'building'],
    custom: {
      disappointed: ['My carefully fortified safehouse in Project Zomboid fell apart after one careless scavenging run.'],
    },
  },
  {
    id: 'the-forest',
    title: 'The Forest',
    genres: ['sandbox', 'horror'],
    year: 2018,
    minAge: 17,
    mode: 'both',
    tags: ['survival', 'building', 'jump-scare'],
  },
  {
    id: 'garrys-mod',
    title: 'Garry’s Mod',
    genres: ['sandbox'],
    year: 2006,
    minAge: 10,
    mode: 'both',
    tags: ['building'],
  },
  {
    id: 'rollercoaster-tycoon',
    title: 'RollerCoaster Tycoon',
    genres: ['sandbox', 'simulation'],
    year: 1999,
    minAge: 6,
    mode: 'single',
    tags: ['building', 'city-builder'],
  },

  // PUZZLE
  {
    id: 'portal-2',
    title: 'Portal 2',
    genres: ['puzzle', 'adventure'],
    year: 2011,
    minAge: 8,
    mode: 'both',
    tags: ['puzzle-logic', 'story'],
    custom: {
      favorite: ['I finally cracked a test chamber in Portal 2 that had stumped me for twenty minutes, and the solution felt brilliant.'],
    },
  },
  {
    id: 'tetris',
    title: 'Tetris',
    genres: ['puzzle'],
    year: 1984,
    minAge: 6,
    mode: 'both',
    tags: ['puzzle-logic'],
    custom: {
      favorite: ['I got locked into a zone playing Tetris and cleared line after line as the blocks dropped faster and faster.'],
      quiet: ['I played a few quick rounds of Tetris to clear my head before putting it away.'],
    },
  },
  {
    id: 'the-witness',
    title: 'The Witness',
    genres: ['puzzle'],
    year: 2016,
    minAge: 8,
    mode: 'single',
    tags: ['puzzle-logic', 'open-world'],
    custom: {
      favorite: ['A rule I had been puzzling over in The Witness suddenly clicked, opening up a whole section of the island.'],
    },
  },
  {
    id: 'baba-is-you',
    title: 'Baba Is You',
    genres: ['puzzle'],
    year: 2019,
    minAge: 8,
    mode: 'single',
    tags: ['puzzle-logic'],
  },
  {
    id: 'monument-valley',
    title: 'Monument Valley',
    genres: ['puzzle'],
    year: 2014,
    minAge: 6,
    mode: 'single',
    tags: ['puzzle-logic'],
  },
  {
    id: 'obra-dinn',
    title: 'Return of the Obra Dinn',
    genres: ['puzzle'],
    year: 2018,
    minAge: 13,
    mode: 'single',
    tags: ['puzzle-logic', 'story'],
  },

  // HORROR
  {
    id: 'resident-evil-7',
    title: 'Resident Evil 7: Biohazard',
    genres: ['horror', 'action'],
    year: 2017,
    minAge: 18,
    mode: 'single',
    tags: ['jump-scare', 'survival', 'combat'],
    custom: {
      favorite: ['I played Resident Evil 7: Biohazard with the lights off. It was nerve-racking, yet I couldn’t bring myself to pause.'],
      disappointed: ['I played Resident Evil 7: Biohazard with the lights off. That turned out to be a terrible idea, and I quit after one scare too many.'],
    },
  },
  {
    id: 'outlast',
    title: 'Outlast',
    genres: ['horror'],
    year: 2013,
    minAge: 18,
    mode: 'single',
    tags: ['jump-scare', 'hide-and-seek'],
    custom: {
      favorite: ['I played Outlast and nearly jumped out of my chair during a particularly tense chase down a dark hallway.'],
    },
  },
  {
    id: 'silent-hill-2',
    title: 'Silent Hill 2',
    genres: ['horror'],
    year: 2001,
    minAge: 18,
    mode: 'single',
    tags: ['psychological-horror', 'story'],
    custom: {
      favorite: ['I explored Silent Hill 2 and found its fog-drenched atmosphere far more unsettling than its monsters.'],
    },
  },
  {
    id: 'alien-isolation',
    title: 'Alien: Isolation',
    genres: ['horror'],
    year: 2014,
    minAge: 18,
    mode: 'single',
    tags: ['hide-and-seek', 'stealth', 'survival'],
    custom: {
      favorite: ['I spent most of my time in Alien: Isolation crouched inside a locker, listening to footsteps and hoping nothing would find me.'],
    },
  },
  {
    id: 'amnesia-the-dark-descent',
    title: 'Amnesia: The Dark Descent',
    genres: ['horror'],
    year: 2010,
    minAge: 18,
    mode: 'single',
    tags: ['psychological-horror', 'hide-and-seek'],
  },
  {
    id: 'resident-evil-2',
    title: 'Resident Evil 2',
    genres: ['horror', 'action'],
    year: 1998,
    minAge: 18,
    mode: 'single',
    tags: ['survival', 'jump-scare', 'combat'],
  },
  {
    id: 'phasmophobia',
    title: 'Phasmophobia',
    genres: ['horror'],
    year: 2020,
    minAge: 18,
    mode: 'both',
    tags: ['jump-scare', 'psychological-horror'],
  },
];
