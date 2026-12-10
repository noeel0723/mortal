import type { homeEntertainment } from './entertainment.ts';
import type { EntertainmentOutcome } from '../engine/entertainmentTypes.ts';

export type CinemaInterestGenre = typeof homeEntertainment.movie[number][0] | 'documentary';

export type CinemaNarrativeGenre =
  | 'action'
  | 'adventure'
  | 'drama'
  | 'comedy'
  | 'romance'
  | 'horror'
  | 'thriller'
  | 'science-fiction'
  | 'animation'
  | 'crime'
  | 'mystery'
  | 'fantasy'
  | 'documentary';

export type CinemaTag =
  | 'cinematography'
  | 'soundtrack'
  | 'acting'
  | 'twist'
  | 'emotional'
  | 'slow-burn'
  | 'adrenaline'
  | 'crowd-laugh'
  | 'jump-scare'
  | 'atmospheric'
  | 'thought-provoking'
  | 'animated-craft';

export type CinemaFilmMeta = {
  genres: readonly CinemaInterestGenre[];
  narrativeGenre: CinemaNarrativeGenre;
  minAge: number;
  director?: string;
  tags: readonly CinemaTag[];
  custom?: Partial<Record<EntertainmentOutcome, readonly string[]>>;
  homeCustom?: Partial<Record<EntertainmentOutcome, readonly string[]>>;
};

export const cinemaFilmMeta: Readonly<Partial<Record<string, CinemaFilmMeta>>> = {
  // ACTION
  'john-wick': {
    genres: ['action'],
    narrativeGenre: 'action',
    minAge: 16,
    director: 'Chad Stahelski',
    tags: ['adrenaline', 'cinematography'],
    custom: {
      favorite: ['I was impressed by the razor-sharp precision of its action choreography from start to finish.'],
      enjoyed: ['The tightly staged fight sequences kept the energy high the whole way through.'],
    },
    homeCustom: {
      favorite: ['I put on John Wick and enjoyed the razor-sharp precision of its action choreography.'],
    },
  },
  'mad-max-fury-road': {
    genres: ['action', 'adventure', 'science-fiction'],
    narrativeGenre: 'action',
    minAge: 16,
    director: 'George Miller',
    tags: ['adrenaline', 'cinematography', 'soundtrack'],
    custom: {
      favorite: ['The entire film felt like one enormous, relentless adrenaline rush on the big screen.'],
    },
    homeCustom: {
      favorite: ['I watched Mad Max: Fury Road. Its relentless action barely gave me a moment to breathe.'],
    },
  },
  'mission-impossible-fallout': {
    genres: ['action', 'adventure'],
    narrativeGenre: 'action',
    minAge: 12,
    director: 'Christopher McQuarrie',
    tags: ['adrenaline', 'soundtrack'],
    custom: {
      favorite: ['I spent most of its stunt sequences right on the edge of my seat.'],
    },
  },
  'the-dark-knight': {
    genres: ['action', 'drama'],
    narrativeGenre: 'action',
    minAge: 13,
    director: 'Christopher Nolan',
    tags: ['acting', 'soundtrack', 'adrenaline'],
  },
  'the-matrix': {
    genres: ['action', 'science-fiction'],
    narrativeGenre: 'science-fiction',
    minAge: 14,
    director: 'Lana and Lilly Wachowski',
    tags: ['adrenaline', 'thought-provoking', 'cinematography'],
  },
  'everything-everywhere-all-at-once': {
    genres: ['action', 'science-fiction', 'comedy', 'drama'],
    narrativeGenre: 'science-fiction',
    minAge: 15,
    director: 'Daniel Kwan and Daniel Scheinert',
    tags: ['emotional', 'acting', 'thought-provoking'],
  },

  // DRAMA
  'whiplash-2014': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 15,
    director: 'Damien Chazelle',
    tags: ['acting', 'soundtrack', 'emotional'],
    custom: {
      favorite: ['The final drum performance left me sitting in total silence as the credits rolled.'],
      enjoyed: ['The sheer intensity between the student and his instructor kept me locked in the entire screening.'],
    },
    homeCustom: {
      favorite: ['I watched Whiplash and kept thinking about the thin line between ambition and obsession long after it ended.'],
    },
  },
  'the-shawshank-redemption': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 15,
    director: 'Frank Darabont',
    tags: ['emotional', 'acting'],
    custom: {
      favorite: ['By the time the ending arrived, it felt genuinely, deeply rewarding.'],
    },
    homeCustom: {
      favorite: ['I watched The Shawshank Redemption and found its portrayal of quiet hope deeply moving.'],
    },
  },
  aftersun: {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 13,
    director: 'Charlotte Wells',
    tags: ['emotional', 'slow-burn', 'acting', 'cinematography'],
    custom: {
      favorite: ['I found myself quietly thinking about the story long after walking out of the theater.'],
    },
    homeCustom: {
      favorite: ['I spent the evening watching Aftersun. Its quieter moments stayed with me long after the film ended.'],
    },
  },
  'monster-2023': {
    genres: ['drama', 'mystery'],
    narrativeGenre: 'drama',
    minAge: 12,
    director: 'Hirokazu Kore-eda',
    tags: ['acting', 'emotional', 'thought-provoking'],
    homeCustom: {
      favorite: ['I watched Monster by Hirokazu Kore-eda and found myself reconsidering every assumption I had made about the characters.'],
    },
  },
  'the-pursuit-of-happyness': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 10,
    director: 'Gabriele Muccino',
    tags: ['emotional', 'acting'],
  },
  '12-angry-men': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 10,
    director: 'Sidney Lumet',
    tags: ['acting', 'thought-provoking'],
  },
  'dead-poets-society': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 10,
    director: 'Peter Weir',
    tags: ['emotional', 'acting'],
  },
  'parasite-2019': {
    genres: ['drama', 'mystery'],
    narrativeGenre: 'thriller',
    minAge: 16,
    director: 'Bong Joon-ho',
    tags: ['twist', 'acting', 'cinematography', 'thought-provoking'],
  },
  'schindlers-list': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 16,
    director: 'Steven Spielberg',
    tags: ['emotional', 'cinematography', 'acting'],
  },
  'forrest-gump': {
    genres: ['drama', 'comedy', 'romance'],
    narrativeGenre: 'drama',
    minAge: 10,
    director: 'Robert Zemeckis',
    tags: ['emotional', 'soundtrack'],
  },
  'moonlight-2016': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 16,
    director: 'Barry Jenkins',
    tags: ['cinematography', 'emotional', 'acting'],
  },
  'cinema-paradiso': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 10,
    director: 'Giuseppe Tornatore',
    tags: ['emotional', 'soundtrack'],
  },
  'drive-my-car': {
    genres: ['drama'],
    narrativeGenre: 'drama',
    minAge: 15,
    director: 'Ryusuke Hamaguchi',
    tags: ['slow-burn', 'emotional', 'acting'],
  },

  // COMEDY
  'the-hangover': {
    genres: ['comedy'],
    narrativeGenre: 'comedy',
    minAge: 17,
    director: 'Todd Phillips',
    tags: ['crowd-laugh'],
    homeCustom: {
      enjoyed: ['I put on The Hangover, and its ridiculous situations made my evening considerably lighter.'],
    },
  },
  superbad: {
    genres: ['comedy'],
    narrativeGenre: 'comedy',
    minAge: 17,
    director: 'Greg Mottola',
    tags: ['crowd-laugh', 'acting'],
    homeCustom: {
      favorite: ['I watched Superbad and ended up laughing much harder than I expected.'],
    },
  },
  '21-jump-street': {
    genres: ['comedy', 'action'],
    narrativeGenre: 'comedy',
    minAge: 16,
    director: 'Phil Lord and Christopher Miller',
    tags: ['crowd-laugh', 'adrenaline'],
  },
  'the-grand-budapest-hotel': {
    genres: ['comedy', 'adventure'],
    narrativeGenre: 'comedy',
    minAge: 14,
    director: 'Wes Anderson',
    tags: ['cinematography', 'crowd-laugh', 'soundtrack'],
  },
  'the-truman-show': {
    genres: ['comedy', 'drama', 'science-fiction'],
    narrativeGenre: 'comedy',
    minAge: 10,
    director: 'Peter Weir',
    tags: ['thought-provoking', 'emotional', 'acting'],
  },
  '3-idiots': {
    genres: ['comedy', 'drama'],
    narrativeGenre: 'comedy',
    minAge: 10,
    director: 'Rajkumar Hirani',
    tags: ['crowd-laugh', 'emotional'],
  },
  amelie: {
    genres: ['comedy', 'romance'],
    narrativeGenre: 'comedy',
    minAge: 12,
    director: 'Jean-Pierre Jeunet',
    tags: ['cinematography', 'soundtrack'],
  },

  // ROMANCE
  'before-sunrise': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 14,
    director: 'Richard Linklater',
    tags: ['emotional', 'slow-burn', 'acting'],
    custom: {
      favorite: ['I got completely absorbed in their conversation walking through Vienna all night.'],
    },
    homeCustom: {
      favorite: ['I watched Before Sunrise and became surprisingly invested in a film built almost entirely around conversation.'],
    },
  },
  'before-sunset': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 14,
    director: 'Richard Linklater',
    tags: ['emotional', 'acting'],
  },
  'la-la-land': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 10,
    director: 'Damien Chazelle',
    tags: ['soundtrack', 'cinematography', 'emotional'],
    custom: {
      favorite: ['The music, color, and bittersweet final sequence lingered with me all the way home.'],
    },
    homeCustom: {
      favorite: ['I put on La La Land and found myself humming its soundtrack long after the credits rolled.'],
    },
  },
  'pride-and-prejudice-2005': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 10,
    director: 'Joe Wright',
    tags: ['cinematography', 'soundtrack', 'emotional'],
  },
  'about-time': {
    genres: ['romance', 'drama', 'comedy'],
    narrativeGenre: 'romance',
    minAge: 12,
    director: 'Richard Curtis',
    tags: ['emotional'],
    homeCustom: {
      favorite: ['I watched About Time and came away thinking even more about family than romance.'],
    },
  },
  casablanca: {
    genres: ['drama', 'romance'],
    narrativeGenre: 'romance',
    minAge: 10,
    director: 'Michael Curtiz',
    tags: ['acting', 'emotional'],
  },
  'in-the-mood-for-love': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 12,
    director: 'Wong Kar-wai',
    tags: ['cinematography', 'soundtrack', 'slow-burn', 'emotional'],
  },
  'eternal-sunshine-of-the-spotless-mind': {
    genres: ['romance', 'drama', 'science-fiction'],
    narrativeGenre: 'romance',
    minAge: 15,
    director: 'Michel Gondry',
    tags: ['emotional', 'thought-provoking', 'acting'],
  },
  'portrait-of-a-lady-on-fire': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 15,
    director: 'Céline Sciamma',
    tags: ['cinematography', 'slow-burn', 'emotional'],
  },

  // HORROR
  'the-conjuring': {
    genres: ['horror', 'mystery'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'James Wan',
    tags: ['jump-scare', 'atmospheric'],
    custom: {
      favorite: ['I spent half the film tense in my seat, anticipating the next scare in every quiet hallway.'],
    },
    homeCustom: {
      favorite: ['I decided to watch The Conjuring with the lights off and immediately regretted it.'],
    },
  },
  hereditary: {
    genres: ['horror', 'drama'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'Ari Aster',
    tags: ['atmospheric', 'acting', 'slow-burn'],
    custom: {
      favorite: ['I walked out of the cinema feeling genuinely unsettled long after the lights came back up.'],
    },
    homeCustom: {
      favorite: ['I watched Hereditary at home. The silence in the room afterward felt strangely uncomfortable.'],
    },
  },
  'the-witch': {
    genres: ['horror'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'Robert Eggers',
    tags: ['slow-burn', 'atmospheric', 'cinematography'],
    custom: {
      enjoyed: ['Its slow, brooding pace wasn’t what I expected, yet its eerie atmosphere stayed with me afterward.'],
    },
    homeCustom: {
      disappointed: ['I watched The Witch, but its slow, brooding pace wasn’t quite what I was in the mood for tonight.'],
    },
  },
  'the-exorcist': {
    genres: ['horror'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'William Friedkin',
    tags: ['atmospheric', 'soundtrack'],
  },
  alien: {
    genres: ['science-fiction', 'horror'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'Ridley Scott',
    tags: ['atmospheric', 'cinematography', 'jump-scare'],
  },
  psycho: {
    genres: ['horror', 'mystery'],
    narrativeGenre: 'horror',
    minAge: 16,
    director: 'Alfred Hitchcock',
    tags: ['twist', 'soundtrack', 'atmospheric'],
  },
  'the-shining': {
    genres: ['horror'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'Stanley Kubrick',
    tags: ['atmospheric', 'cinematography', 'acting'],
  },

  // THRILLER
  prisoners: {
    genres: ['mystery', 'drama'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'Denis Villeneuve',
    tags: ['acting', 'atmospheric', 'cinematography'],
  },
  se7en: {
    genres: ['mystery', 'drama'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'David Fincher',
    tags: ['atmospheric', 'twist', 'cinematography'],
  },
  'gone-girl': {
    genres: ['mystery', 'drama'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'David Fincher',
    tags: ['twist', 'acting', 'soundtrack'],
  },
  'shutter-island': {
    genres: ['mystery'],
    narrativeGenre: 'thriller',
    minAge: 16,
    director: 'Martin Scorsese',
    tags: ['twist', 'atmospheric', 'acting'],
  },
  'the-silence-of-the-lambs': {
    genres: ['mystery', 'horror'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'Jonathan Demme',
    tags: ['acting', 'atmospheric'],
  },
  'black-swan': {
    genres: ['drama', 'mystery'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'Darren Aronofsky',
    tags: ['acting', 'atmospheric', 'soundtrack'],
  },
  'fight-club': {
    genres: ['drama', 'action'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'David Fincher',
    tags: ['twist', 'thought-provoking'],
  },
  oldboy: {
    genres: ['action', 'mystery'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'Park Chan-wook',
    tags: ['twist', 'cinematography', 'adrenaline'],
  },

  // SCIENCE FICTION
  interstellar: {
    genres: ['science-fiction', 'drama', 'adventure'],
    narrativeGenre: 'science-fiction',
    minAge: 11,
    director: 'Christopher Nolan',
    tags: ['soundtrack', 'cinematography', 'emotional', 'thought-provoking'],
    custom: {
      favorite: ['I became completely fascinated by its depiction of space, time, and the sheer weight of the score.'],
    },
    homeCustom: {
      favorite: ['I watched Interstellar and couldn’t stop thinking about its story, soundtrack, and depiction of time.'],
      enjoyed: ['I watched Interstellar and enjoyed its ambitious depiction of space travel.'],
      quiet: ['I put on Interstellar during a quiet evening. Its visuals held my attention, although I wasn’t particularly invested in the story.'],
      disappointed: ['I watched Interstellar, but its lengthy runtime and dense ideas weren’t what I was in the mood for.'],
    },
  },
  'arrival-2016': {
    genres: ['science-fiction', 'drama'],
    narrativeGenre: 'science-fiction',
    minAge: 12,
    director: 'Denis Villeneuve',
    tags: ['thought-provoking', 'emotional', 'soundtrack'],
    custom: {
      favorite: ['I spent the entire trip home turning over its ideas about language, memory, and time.'],
    },
    homeCustom: {
      favorite: ['I watched Arrival and became fascinated by its ideas about language, memory, and communication.'],
    },
  },
  'dune-2021': {
    genres: ['science-fiction', 'adventure'],
    narrativeGenre: 'science-fiction',
    minAge: 12,
    director: 'Denis Villeneuve',
    tags: ['cinematography', 'soundtrack', 'atmospheric'],
    custom: {
      favorite: ['Seeing Arrakis on the big screen pulled me completely into its world.'],
    },
  },
  'dune-part-two': {
    genres: ['science-fiction', 'adventure', 'action'],
    narrativeGenre: 'science-fiction',
    minAge: 12,
    director: 'Denis Villeneuve',
    tags: ['cinematography', 'soundtrack', 'adrenaline'],
    custom: {
      favorite: ['The scale, sound design, and desert visuals on the big screen were overwhelming in the best way.'],
    },
  },
  'blade-runner-2049': {
    genres: ['science-fiction', 'mystery'],
    narrativeGenre: 'science-fiction',
    minAge: 16,
    director: 'Denis Villeneuve',
    tags: ['cinematography', 'atmospheric', 'slow-burn', 'soundtrack'],
    custom: {
      favorite: ['I was completely captivated by its cinematography and moody, rain-soaked atmosphere.'],
    },
    homeCustom: {
      favorite: ['I put on Blade Runner 2049 and was captivated by its visual atmosphere and brooding score.'],
    },
  },
  '2001-a-space-odyssey': {
    genres: ['science-fiction'],
    narrativeGenre: 'science-fiction',
    minAge: 10,
    director: 'Stanley Kubrick',
    tags: ['cinematography', 'slow-burn', 'thought-provoking', 'soundtrack'],
  },
  inception: {
    genres: ['science-fiction', 'action'],
    narrativeGenre: 'science-fiction',
    minAge: 12,
    director: 'Christopher Nolan',
    tags: ['twist', 'soundtrack', 'adrenaline', 'thought-provoking'],
  },
  'back-to-the-future': {
    genres: ['science-fiction', 'adventure', 'comedy'],
    narrativeGenre: 'science-fiction',
    minAge: 8,
    director: 'Robert Zemeckis',
    tags: ['crowd-laugh', 'soundtrack'],
  },
  'children-of-men': {
    genres: ['science-fiction', 'drama'],
    narrativeGenre: 'science-fiction',
    minAge: 16,
    director: 'Alfonso Cuarón',
    tags: ['cinematography', 'adrenaline', 'emotional'],
  },

  // ANIMATION
  cars: {
    genres: ['animation', 'comedy', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'John Lasseter',
    tags: ['animated-craft', 'crowd-laugh'],
    custom: {
      favorite: ['I found myself grinning and cheering for Lightning McQueen right down to the final lap.'],
    },
    homeCustom: {
      favorite: ['I watched Cars at home and found myself cheering for Lightning McQueen during the final race.'],
    },
  },
  ratatouille: {
    genres: ['animation', 'comedy'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Brad Bird',
    tags: ['animated-craft', 'emotional', 'crowd-laugh'],
    custom: {
      favorite: ['I walked out of the cinema in a great mood and immediately craving something delicious.'],
    },
    homeCustom: {
      favorite: ['I put on Ratatouille and ended up craving something delicious by the time the credits rolled.'],
    },
  },
  walle: {
    genres: ['animation', 'science-fiction', 'romance'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Andrew Stanton',
    tags: ['animated-craft', 'emotional', 'thought-provoking'],
    custom: {
      favorite: ['I was genuinely surprised by how emotional a story about two robots could feel with barely any dialogue.'],
    },
    homeCustom: {
      favorite: ['I watched WALL·E and was surprised by how much emotion the film conveyed with barely any dialogue.'],
    },
  },
  'spider-man-into-the-spider-verse': {
    genres: ['animation', 'action', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 8,
    director: 'Bob Persichetti, Peter Ramsey, and Rodney Rothman',
    tags: ['animated-craft', 'soundtrack', 'adrenaline'],
    custom: {
      favorite: ['Every frame looked like a comic book brought to life, and the soundtrack elevated the whole experience.'],
    },
  },
  'spirited-away': {
    genres: ['animation', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 6,
    director: 'Hayao Miyazaki',
    tags: ['animated-craft', 'soundtrack', 'atmospheric'],
  },
  'my-neighbor-totoro': {
    genres: ['animation'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Hayao Miyazaki',
    tags: ['animated-craft', 'emotional'],
  },
  'princess-mononoke': {
    genres: ['animation', 'adventure', 'action'],
    narrativeGenre: 'animation',
    minAge: 12,
    director: 'Hayao Miyazaki',
    tags: ['animated-craft', 'soundtrack', 'thought-provoking'],
  },
  'your-name': {
    genres: ['animation', 'romance', 'drama'],
    narrativeGenre: 'animation',
    minAge: 10,
    director: 'Makoto Shinkai',
    tags: ['animated-craft', 'emotional', 'soundtrack'],
  },
  'a-silent-voice-the-movie': {
    genres: ['animation', 'drama'],
    narrativeGenre: 'animation',
    minAge: 12,
    director: 'Naoko Yamada',
    tags: ['animated-craft', 'emotional'],
  },
  coraline: {
    genres: ['animation', 'adventure', 'mystery'],
    narrativeGenre: 'animation',
    minAge: 8,
    director: 'Henry Selick',
    tags: ['animated-craft', 'atmospheric'],
  },
  wolfwalkers: {
    genres: ['animation', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 8,
    director: 'Tomm Moore and Ross Stewart',
    tags: ['animated-craft', 'emotional'],
  },
  akira: {
    genres: ['animation', 'science-fiction', 'action'],
    narrativeGenre: 'animation',
    minAge: 16,
    director: 'Katsuhiro Otomo',
    tags: ['animated-craft', 'soundtrack', 'adrenaline'],
  },

  // CRIME
  'the-godfather': {
    genres: ['drama'],
    narrativeGenre: 'crime',
    minAge: 16,
    director: 'Francis Ford Coppola',
    tags: ['acting', 'cinematography', 'soundtrack', 'slow-burn'],
  },
  'the-godfather-part-ii': {
    genres: ['drama'],
    narrativeGenre: 'crime',
    minAge: 16,
    director: 'Francis Ford Coppola',
    tags: ['acting', 'cinematography', 'slow-burn'],
  },
  goodfellas: {
    genres: ['drama'],
    narrativeGenre: 'crime',
    minAge: 17,
    director: 'Martin Scorsese',
    tags: ['acting', 'soundtrack', 'adrenaline'],
  },
  'city-of-god': {
    genres: ['drama', 'action'],
    narrativeGenre: 'crime',
    minAge: 17,
    director: 'Fernando Meirelles and Kátia Lund',
    tags: ['cinematography', 'adrenaline', 'acting'],
  },
  'the-batman': {
    genres: ['action', 'mystery'],
    narrativeGenre: 'crime',
    minAge: 13,
    director: 'Matt Reeves',
    tags: ['cinematography', 'atmospheric', 'soundtrack'],
    homeCustom: {
      favorite: ['I watched The Batman and was drawn straight into its rain-soaked atmosphere and detective story.'],
    },
  },
  'pulp-fiction': {
    genres: ['drama', 'comedy'],
    narrativeGenre: 'crime',
    minAge: 17,
    director: 'Quentin Tarantino',
    tags: ['acting', 'soundtrack', 'crowd-laugh'],
  },

  // MYSTERY
  'knives-out': {
    genres: ['mystery', 'comedy'],
    narrativeGenre: 'mystery',
    minAge: 12,
    director: 'Rian Johnson',
    tags: ['twist', 'crowd-laugh', 'acting'],
    custom: {
      favorite: ['Trying to piece together every clue alongside Benoit Blanc made the whole screening a blast.'],
    },
    homeCustom: {
      favorite: ['I watched Knives Out and spent the whole evening trying to work out who was really responsible.'],
    },
  },
  'the-prestige': {
    genres: ['mystery', 'drama', 'science-fiction'],
    narrativeGenre: 'mystery',
    minAge: 13,
    director: 'Christopher Nolan',
    tags: ['twist', 'acting', 'thought-provoking'],
    homeCustom: {
      favorite: ['I watched The Prestige and immediately found myself rethinking earlier scenes once the credits rolled.'],
    },
  },
  zodiac: {
    genres: ['mystery', 'drama'],
    narrativeGenre: 'mystery',
    minAge: 16,
    director: 'David Fincher',
    tags: ['slow-burn', 'atmospheric', 'cinematography'],
  },
  'memories-of-murder': {
    genres: ['mystery', 'drama'],
    narrativeGenre: 'mystery',
    minAge: 16,
    director: 'Bong Joon-ho',
    tags: ['atmospheric', 'acting', 'thought-provoking'],
  },
  memento: {
    genres: ['mystery'],
    narrativeGenre: 'mystery',
    minAge: 16,
    director: 'Christopher Nolan',
    tags: ['twist', 'thought-provoking'],
  },
  vertigo: {
    genres: ['mystery', 'romance'],
    narrativeGenre: 'mystery',
    minAge: 13,
    director: 'Alfred Hitchcock',
    tags: ['cinematography', 'soundtrack', 'twist'],
  },
  chinatown: {
    genres: ['mystery', 'drama'],
    narrativeGenre: 'mystery',
    minAge: 16,
    director: 'Roman Polanski',
    tags: ['acting', 'atmospheric', 'twist'],
  },

  // FANTASY / ADVENTURE
  'raiders-of-the-lost-ark': {
    genres: ['adventure', 'action'],
    narrativeGenre: 'adventure',
    minAge: 10,
    director: 'Steven Spielberg',
    tags: ['adrenaline', 'soundtrack'],
    homeCustom: {
      favorite: ['I spent the afternoon watching Raiders of the Lost Ark and got completely caught up in Indiana Jones’ adventure.'],
    },
  },
  'the-lord-of-the-rings-the-fellowship-of-the-ring': {
    genres: ['adventure', 'action'],
    narrativeGenre: 'fantasy',
    minAge: 11,
    director: 'Peter Jackson',
    tags: ['cinematography', 'soundtrack', 'emotional'],
    homeCustom: {
      favorite: ['I watched The Lord of the Rings: The Fellowship of the Ring and became fascinated by the world of Middle-earth.'],
    },
  },
  'the-lord-of-the-rings-the-two-towers': {
    genres: ['adventure', 'action'],
    narrativeGenre: 'fantasy',
    minAge: 11,
    director: 'Peter Jackson',
    tags: ['cinematography', 'soundtrack', 'adrenaline'],
  },
  'the-lord-of-the-rings-the-return-of-the-king': {
    genres: ['adventure', 'action', 'drama'],
    narrativeGenre: 'fantasy',
    minAge: 11,
    director: 'Peter Jackson',
    tags: ['cinematography', 'soundtrack', 'emotional'],
  },
  'harry-potter-and-the-prisoner-of-azkaban': {
    genres: ['adventure', 'mystery'],
    narrativeGenre: 'fantasy',
    minAge: 8,
    director: 'Alfonso Cuarón',
    tags: ['atmospheric', 'soundtrack', 'cinematography'],
  },
  'the-chronicles-of-narnia-2005': {
    genres: ['adventure'],
    narrativeGenre: 'fantasy',
    minAge: 6,
    director: 'Andrew Adamson',
    tags: ['soundtrack', 'emotional'],
  },
  'star-wars': {
    genres: ['science-fiction', 'adventure', 'action'],
    narrativeGenre: 'science-fiction',
    minAge: 6,
    director: 'George Lucas',
    tags: ['soundtrack', 'adrenaline'],
  },
  'the-empire-strikes-back': {
    genres: ['science-fiction', 'adventure', 'action'],
    narrativeGenre: 'science-fiction',
    minAge: 8,
    director: 'Irvin Kershner',
    tags: ['twist', 'soundtrack', 'adrenaline'],
  },

  // ADDITIONAL CLASSICS & FAMILY FAVORITES FROM cinemaCatalog.json
  'howls-moving-castle': {
    genres: ['animation', 'adventure', 'romance'],
    narrativeGenre: 'animation',
    minAge: 6,
    director: 'Hayao Miyazaki',
    tags: ['animated-craft', 'soundtrack', 'emotional'],
  },
  'kikis-delivery-service': {
    genres: ['animation', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Hayao Miyazaki',
    tags: ['animated-craft', 'emotional'],
  },
  'nausicaa-of-the-valley-of-the-wind': {
    genres: ['animation', 'adventure', 'science-fiction'],
    narrativeGenre: 'animation',
    minAge: 8,
    director: 'Hayao Miyazaki',
    tags: ['animated-craft', 'soundtrack', 'thought-provoking'],
  },
  'fantastic-mr-fox': {
    genres: ['animation', 'comedy', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 6,
    director: 'Wes Anderson',
    tags: ['animated-craft', 'crowd-laugh'],
  },
  klaus: {
    genres: ['animation', 'comedy', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Sergio Pablos',
    tags: ['animated-craft', 'emotional'],
  },
  'song-of-the-sea': {
    genres: ['animation', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Tomm Moore',
    tags: ['animated-craft', 'emotional', 'soundtrack'],
  },
  'the-iron-giant': {
    genres: ['animation', 'science-fiction', 'adventure'],
    narrativeGenre: 'animation',
    minAge: 6,
    director: 'Brad Bird',
    tags: ['animated-craft', 'emotional'],
  },
  'ernest-celestine': {
    genres: ['animation', 'comedy'],
    narrativeGenre: 'animation',
    minAge: 4,
    director: 'Stéphane Aubier, Vincent Patar, and Benjamin Renner',
    tags: ['animated-craft', 'emotional'],
  },
  'whisper-of-the-heart': {
    genres: ['animation', 'romance', 'drama'],
    narrativeGenre: 'animation',
    minAge: 6,
    director: 'Yoshifumi Kondō',
    tags: ['animated-craft', 'emotional'],
  },
  'tokyo-godfathers': {
    genres: ['animation', 'comedy', 'drama'],
    narrativeGenre: 'animation',
    minAge: 12,
    director: 'Satoshi Kon',
    tags: ['animated-craft', 'emotional', 'crowd-laugh'],
  },
  'perfect-blue': {
    genres: ['animation', 'mystery', 'horror'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'Satoshi Kon',
    tags: ['twist', 'atmospheric'],
  },
  'monty-python-and-the-holy-grail': {
    genres: ['comedy', 'adventure'],
    narrativeGenre: 'comedy',
    minAge: 10,
    director: 'Terry Gilliam and Terry Jones',
    tags: ['crowd-laugh'],
  },
  'little-miss-sunshine': {
    genres: ['comedy', 'drama'],
    narrativeGenre: 'comedy',
    minAge: 14,
    director: 'Jonathan Dayton and Valerie Faris',
    tags: ['crowd-laugh', 'emotional', 'acting'],
  },
  'modern-times': {
    genres: ['comedy', 'drama'],
    narrativeGenre: 'comedy',
    minAge: 6,
    director: 'Charlie Chaplin',
    tags: ['crowd-laugh', 'thought-provoking'],
  },
  'city-lights': {
    genres: ['comedy', 'romance', 'drama'],
    narrativeGenre: 'comedy',
    minAge: 6,
    director: 'Charlie Chaplin',
    tags: ['emotional', 'crowd-laugh'],
  },
  'singin-in-the-rain': {
    genres: ['comedy', 'romance'],
    narrativeGenre: 'comedy',
    minAge: 6,
    director: 'Gene Kelly and Stanley Donen',
    tags: ['soundtrack', 'crowd-laugh'],
  },
  'some-like-it-hot': {
    genres: ['comedy', 'romance'],
    narrativeGenre: 'comedy',
    minAge: 10,
    director: 'Billy Wilder',
    tags: ['crowd-laugh', 'acting'],
  },
  'the-apartment': {
    genres: ['comedy', 'drama', 'romance'],
    narrativeGenre: 'comedy',
    minAge: 12,
    director: 'Billy Wilder',
    tags: ['acting', 'emotional'],
  },
  playtime: {
    genres: ['comedy'],
    narrativeGenre: 'comedy',
    minAge: 6,
    director: 'Jacques Tati',
    tags: ['cinematography', 'crowd-laugh'],
  },
  tampopo: {
    genres: ['comedy'],
    narrativeGenre: 'comedy',
    minAge: 14,
    director: 'Juzo Itami',
    tags: ['crowd-laugh'],
  },
  'dr-strangelove-or-how-i-learned-to-stop-worrying-and-love-the-bomb': {
    genres: ['comedy'],
    narrativeGenre: 'comedy',
    minAge: 12,
    director: 'Stanley Kubrick',
    tags: ['crowd-laugh', 'thought-provoking', 'acting'],
  },
  'roman-holiday': {
    genres: ['romance', 'comedy'],
    narrativeGenre: 'romance',
    minAge: 8,
    director: 'William Wyler',
    tags: ['acting', 'emotional'],
  },
  'past-lives': {
    genres: ['romance', 'drama'],
    narrativeGenre: 'romance',
    minAge: 12,
    director: 'Celine Song',
    tags: ['emotional', 'slow-burn', 'acting'],
  },
  'stand-by-me': {
    genres: ['adventure', 'drama'],
    narrativeGenre: 'adventure',
    minAge: 12,
    director: 'Rob Reiner',
    tags: ['emotional', 'acting'],
  },
  'seven-samurai': {
    genres: ['action', 'adventure', 'drama'],
    narrativeGenre: 'action',
    minAge: 12,
    director: 'Akira Kurosawa',
    tags: ['cinematography', 'adrenaline'],
  },
  'lawrence-of-arabia': {
    genres: ['adventure', 'drama'],
    narrativeGenre: 'adventure',
    minAge: 12,
    director: 'David Lean',
    tags: ['cinematography', 'soundtrack', 'slow-burn'],
  },
  'terminator-2-judgment-day': {
    genres: ['action', 'science-fiction'],
    narrativeGenre: 'action',
    minAge: 15,
    director: 'James Cameron',
    tags: ['adrenaline', 'emotional'],
  },
  'gladiator-2000': {
    genres: ['action', 'drama', 'adventure'],
    narrativeGenre: 'action',
    minAge: 15,
    director: 'Ridley Scott',
    tags: ['soundtrack', 'adrenaline', 'acting'],
  },
  'saving-private-ryan': {
    genres: ['action', 'drama'],
    narrativeGenre: 'drama',
    minAge: 16,
    director: 'Steven Spielberg',
    tags: ['cinematography', 'emotional', 'adrenaline'],
  },
  'heat-1995': {
    genres: ['action', 'drama'],
    narrativeGenre: 'crime',
    minAge: 16,
    director: 'Michael Mann',
    tags: ['acting', 'adrenaline', 'cinematography'],
  },
  'the-departed': {
    genres: ['drama', 'mystery'],
    narrativeGenre: 'crime',
    minAge: 17,
    director: 'Martin Scorsese',
    tags: ['acting', 'twist', 'adrenaline'],
  },
  'no-country-for-old-men': {
    genres: ['drama', 'mystery'],
    narrativeGenre: 'thriller',
    minAge: 17,
    director: 'Joel and Ethan Coen',
    tags: ['atmospheric', 'acting', 'cinematography'],
  },
  'rear-window': {
    genres: ['mystery'],
    narrativeGenre: 'mystery',
    minAge: 10,
    director: 'Alfred Hitchcock',
    tags: ['atmospheric', 'acting'],
  },
  'north-by-northwest': {
    genres: ['mystery', 'adventure', 'action'],
    narrativeGenre: 'mystery',
    minAge: 10,
    director: 'Alfred Hitchcock',
    tags: ['adrenaline', 'soundtrack'],
  },
  'diabolique-1955': {
    genres: ['mystery', 'horror'],
    narrativeGenre: 'thriller',
    minAge: 15,
    director: 'Henri-Georges Clouzot',
    tags: ['twist', 'atmospheric'],
  },
  cure: {
    genres: ['horror', 'mystery'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'Kiyoshi Kurosawa',
    tags: ['atmospheric', 'slow-burn'],
  },
  'the-thing': {
    genres: ['horror', 'science-fiction'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'John Carpenter',
    tags: ['atmospheric', 'jump-scare', 'soundtrack'],
  },
  'rosemarys-baby': {
    genres: ['horror', 'drama'],
    narrativeGenre: 'horror',
    minAge: 17,
    director: 'Roman Polanski',
    tags: ['atmospheric', 'slow-burn', 'acting'],
  },
  'the-night-of-the-hunter': {
    genres: ['horror', 'drama'],
    narrativeGenre: 'thriller',
    minAge: 14,
    director: 'Charles Laughton',
    tags: ['cinematography', 'atmospheric'],
  },
  solaris: {
    genres: ['science-fiction', 'drama'],
    narrativeGenre: 'science-fiction',
    minAge: 12,
    director: 'Andrei Tarkovsky',
    tags: ['slow-burn', 'thought-provoking', 'cinematography'],
  },
  stalker: {
    genres: ['science-fiction', 'drama'],
    narrativeGenre: 'science-fiction',
    minAge: 12,
    director: 'Andrei Tarkovsky',
    tags: ['slow-burn', 'atmospheric', 'thought-provoking'],
  },
  metropolis: {
    genres: ['science-fiction'],
    narrativeGenre: 'science-fiction',
    minAge: 8,
    director: 'Fritz Lang',
    tags: ['cinematography', 'thought-provoking'],
  },
  'life-is-beautiful': {
    genres: ['drama', 'comedy'],
    narrativeGenre: 'drama',
    minAge: 12,
    director: 'Roberto Benigni',
    tags: ['emotional', 'acting'],
  },

  // DOCUMENTARY
  'free-solo': {
    genres: ['documentary'],
    narrativeGenre: 'documentary',
    minAge: 10,
    director: 'Elizabeth Chai Vasarhelyi and Jimmy Chin',
    tags: ['adrenaline', 'cinematography'],
    custom: {
      favorite: ['My palms were practically sweating watching Alex Honnold climb El Capitan without a rope.'],
    },
  },
  'the-act-of-killing': {
    genres: ['documentary'],
    narrativeGenre: 'documentary',
    minAge: 17,
    director: 'Joshua Oppenheimer',
    tags: ['thought-provoking', 'atmospheric'],
  },
  'wont-you-be-my-neighbor': {
    genres: ['documentary'],
    narrativeGenre: 'documentary',
    minAge: 8,
    director: 'Morgan Neville',
    tags: ['emotional'],
    custom: {
      favorite: ['I walked out of the theater feeling unexpectedly moved by how much quiet kindness one person can put into the world.'],
    },
  },
};
