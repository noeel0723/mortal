import type { Emoji } from '../theme/tokens.ts';

export type ChallengeDifficulty = 'Normal' | 'Hard' | 'Extreme';

export type ChallengeId =
  | 'avengers-tycoon'
  | 'mars-pioneer'
  | 'hollywood-mogul'
  | 'triple-threat'
  | 'royal-rebel'
  | 'casanova-21'
  | 'combat-goat'
  | 'global-jetsetter'
  | 'shadow-boss'
  | 'secret-director'
  | 'self-made-billionaire'
  | 'three-gen-dynasty';

export type ChallengeSpec = {
  id: ChallengeId;
  title: string;
  icon: Emoji;
  difficulty: ChallengeDifficulty;
  tagline: string;
  steps: readonly string[];
};

export const challengeCatalog: readonly ChallengeSpec[] = [
  {
    id: 'avengers-tycoon',
    title: 'Avengers Tower Tycoon',
    icon: 'home',
    difficulty: 'Extreme',
    tagline: 'Acquire the legendary $1B Avengers Tower landmark.',
    steps: ['Reach $1B+ net worth', 'Purchase Avengers Tower'],
  },
  {
    id: 'mars-pioneer',
    title: 'Mars Pioneer',
    icon: 'trophy',
    difficulty: 'Hard',
    tagline: 'Join a National Space Agency and land on Mars.',
    steps: ['Join a Space Agency', 'Reach Lead Astronaut rank', 'Complete the Mars Pioneer Expedition'],
  },
  {
    id: 'hollywood-mogul',
    title: 'Entertainment Mogul',
    icon: 'movie',
    difficulty: 'Hard',
    tagline: 'Build a $50M+ Media Studio and produce an award-winning hit.',
    steps: ['Found a Film Studio, Record Label, or Talent Agency', 'Grow valuation to $50M+', 'Win an industry award'],
  },
  {
    id: 'triple-threat',
    title: 'Triple Threat',
    icon: 'star',
    difficulty: 'Hard',
    tagline: 'Hold CEO, Political Office, and Official Fame at the same time.',
    steps: ['Found & lead a Company as CEO', 'Win a Political Election', 'Reach 25%+ Official Fame'],
  },
  {
    id: 'royal-rebel',
    title: 'Royal Rebel',
    icon: 'crown',
    difficulty: 'Normal',
    tagline: 'Wear a royal crown while sparking a massive tabloid scandal.',
    steps: ['Hold an active Royal Title', 'Reach 60%+ Scandal Heat'],
  },
  {
    id: 'casanova-21',
    title: 'After Dark Icon (21+)',
    icon: 'fire',
    difficulty: 'Normal',
    tagline: 'Discover 3 secret turn-ons and host an After-Hours Party.',
    steps: ['Discover 3 Secret Preferences', 'Host an After-Hours Party'],
  },
  {
    id: 'combat-goat',
    title: 'Undefeated Combat GOAT',
    icon: 'trophy',
    difficulty: 'Hard',
    tagline: 'Go undefeated across 15+ pro MMA or Boxing bouts.',
    steps: ['Win 15+ pro fights', 'Zero career losses'],
  },
  {
    id: 'global-jetsetter',
    title: 'Global Jet-Setter',
    icon: 'yacht',
    difficulty: 'Hard',
    tagline: 'Own both a luxury Yacht and a Private Jet simultaneously.',
    steps: ['Own an active Yacht', 'Own an active Private Jet'],
  },
  {
    id: 'shadow-boss',
    title: 'Shadow Godfather',
    icon: 'crime',
    difficulty: 'Hard',
    tagline: 'Rise to Godfather of a Syndicate with $10M+ net worth.',
    steps: ['Reach Godfather rank in a Syndicate', 'Hold $10M+ net worth'],
  },
  {
    id: 'secret-director',
    title: 'Shadow Intelligence Chief',
    icon: 'shield',
    difficulty: 'Hard',
    tagline: 'Become Director of your nation’s Secret Agency.',
    steps: ['Join the Secret Agency', 'Reach Director rank'],
  },
  {
    id: 'self-made-billionaire',
    title: 'Self-Made Billionaire',
    icon: 'bank',
    difficulty: 'Extreme',
    tagline: 'Cross $1B Net Worth in Generation 1.',
    steps: ['Generation 1 life', 'Reach $1,000,000,000+ net worth'],
  },
  {
    id: 'three-gen-dynasty',
    title: 'Three-Generation Dynasty',
    icon: 'legacy',
    difficulty: 'Normal',
    tagline: 'Continue your family bloodline to Generation 3 or beyond.',
    steps: ['Continue legacy to Generation 3+'],
  },
];
