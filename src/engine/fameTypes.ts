export const fameTracks = ['musician', 'actor', 'creator'] as const;
export type FameTrack = typeof fameTracks[number];

export const musicGenres = ['Pop', 'Hip-Hop & R&B', 'Rock & Indie', 'Electronic', 'Acoustic & Folk', 'Idol Pop'] as const;
export type MusicGenre = typeof musicGenres[number];

export const releaseFormats = ['single', 'album'] as const;
export type ReleaseFormat = typeof releaseFormats[number];

export const releaseCertifications = ['none', 'gold', 'platinum', 'multi-platinum', 'diamond'] as const;
export type ReleaseCertification = typeof releaseCertifications[number];

export const tourTiers = ['club', 'arena', 'stadium'] as const;
export type TourTier = typeof tourTiers[number];

export const actingRoleTiers = ['indie', 'tv-lead', 'streaming-lead', 'blockbuster'] as const;
export type ActingRoleTier = typeof actingRoleTiers[number];

export const agentTiers = ['boutique', 'powerhouse'] as const;
export type AgentTier = typeof agentTiers[number];

export const fameCrisisChoices = ['apology', 'clap-back', 'pr-fixer'] as const;
export type FameCrisisChoice = typeof fameCrisisChoices[number];

export const creatorNiches = [
  'Lifestyle & Vlog',
  'Gaming & Esports',
  'Music & Covers',
  'Tech & Reviews',
  'Fitness & Style',
  'Comedy & Skits',
] as const;
export type CreatorNiche = typeof creatorNiches[number];

export const contentTiers = ['standard', 'special', 'collab'] as const;
export type ContentTier = typeof contentTiers[number];

export const celebrityPrKinds = ['interview', 'charity', 'endorsement', 'book'] as const;
export type CelebrityPrKind = typeof celebrityPrKinds[number];

export type MusicRelease = {
  id: string;
  year: number;
  title: string;
  genre: MusicGenre;
  format: ReleaseFormat;
  quality: number;
  chartPeak: number; // 1–100 (1 = #1 hit)
  sales: number; // units / stream-equivalents
  certification: ReleaseCertification;
  earnings: number; // cumulative cents earned
};

export type ActingCredit = {
  id: string;
  year: number;
  title: string;
  tier: ActingRoleTier;
  genre: string;
  performance: number; // 0–100
  boxOffice: number; // 0–100 reception/box-office score
  pay: number; // cents earned
};

export type FameAward = {
  year: number;
  track: FameTrack;
  title: string;
  workTitle: string;
};

export type LabelContract = {
  name: string;
  royaltyPercent: number; // e.g. 55–80
  signedYear: number;
  endsYear: number;
};

export type FameState = {
  activeTrack: FameTrack | null;
  stageName: string;
  startedYear: number;
  fame: number; // 0–100
  publicImage: number; // 0–100
  scandalHeat: number; // 0–100
  hype: number; // 0–100
  followers: number; // total audience/followers
  careerEarnings: number; // lifetime cents
  lastActiveYear: number;
  actionsThisYear?: string[];
  actionYear?: number;
  bookPublished?: boolean;
  music?: {
    genre: MusicGenre;
    label: LabelContract | null;
    releases: MusicRelease[];
    toursCompleted: number;
  };
  acting?: {
    hasAgent: boolean;
    agentTier?: AgentTier;
    credits: ActingCredit[];
  };
  creator?: {
    handle: string;
    niche: CreatorNiche;
    posts: number;
    viralHits: number;
    sponsorships: number;
    merchDrops?: number;
  };
  awards: FameAward[];
};

export type FameAction =
  | { type: 'fame-start'; track: FameTrack; stageName: string; genre?: MusicGenre; niche?: CreatorNiche }
  | { type: 'fame-switch'; track: FameTrack | null }
  | { type: 'fame-release'; format: ReleaseFormat; title: string; genre: MusicGenre }
  | { type: 'fame-label'; tier: 'indie' | 'major' | 'global' }
  | { type: 'fame-tour'; tier: TourTier }
  | { type: 'fame-audition'; tier: ActingRoleTier }
  | { type: 'fame-agent'; tier?: AgentTier | 'drop' }
  | { type: 'fame-post'; tier: ContentTier }
  | { type: 'fame-sponsor' }
  | { type: 'fame-merch' }
  | { type: 'fame-pr'; kind: CelebrityPrKind }
  | { type: 'respond-fame-crisis'; entry: number; choice: FameCrisisChoice };
