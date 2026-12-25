import type { Emoji } from '../theme/tokens.ts';

export const ribbonIds = [
  'royal',
  'astronaut',
  'godfather',
  'president',
  'tycoon',
  'famous',
  'legend',
  'shadow',
  'hero',
  'loaded',
  'lustful',
  'wicked',
  'politician',
  'academic',
  'fertile',
  'geriatric',
  'unlucky',
  'mediocre',
] as const;

export type RibbonId = typeof ribbonIds[number];

export type RibbonSpec = {
  id: RibbonId;
  title: string;
  icon: Emoji;
  tagline: string;
  requirement: string;
  accent: string;
};

export const ribbonSpecs: Record<RibbonId, RibbonSpec> = {
  royal: {
    id: 'royal',
    title: 'Royal',
    icon: 'crown',
    tagline: 'Bore the crown and majesty of a royal house.',
    requirement: 'Hold Royal Heir (Prince/Princess) or Sovereign (King/Queen) rank.',
    accent: '#9333ea',
  },
  astronaut: {
    id: 'astronaut',
    title: 'Space Pioneer',
    icon: 'rocket',
    tagline: 'Ventured beyond Earth on historic space missions.',
    requirement: 'Complete a Lunar Surface or Mars Pioneer mission as an Astronaut.',
    accent: '#0284c7',
  },
  godfather: {
    id: 'godfather',
    title: 'Godfather',
    icon: 'crown',
    tagline: 'Ruled the underworld with fear and loyalty.',
    requirement: 'Reach Underboss or Godfather in an Organized Crime Syndicate.',
    accent: '#8b1e2d',
  },
  president: {
    id: 'president',
    title: 'Head of State',
    icon: 'court',
    tagline: 'Led a nation from its highest public office.',
    requirement: 'Win election to the highest national office in Politics.',
    accent: '#1f4e8c',
  },
  tycoon: {
    id: 'tycoon',
    title: 'Tycoon',
    icon: 'leadership',
    tagline: 'Built a towering empire of capital and industry.',
    requirement: 'Take a company public (IPO) or finish with $10,000,000+ net worth.',
    accent: '#b47c18',
  },
  famous: {
    id: 'famous',
    title: 'Famous',
    icon: 'star',
    tagline: 'Captivated the spotlight and left a cultural mark.',
    requirement: 'Reach 75%+ Fame or win a major Music or Acting award.',
    accent: '#c27b14',
  },
  legend: {
    id: 'legend',
    title: 'Sports Legend',
    icon: 'trophy',
    tagline: 'Defined an era on the field, court, or canvas.',
    requirement: 'Win a Combat Sports belt or play 5+ pro sports seasons.',
    accent: '#1f7a5a',
  },
  shadow: {
    id: 'shadow',
    title: 'Ghost Agent',
    icon: 'spy',
    tagline: 'Operated in the shadows without leaving a trace.',
    requirement: 'Complete 5+ Secret Agency missions or reach Agency Director.',
    accent: '#334155',
  },
  hero: {
    id: 'hero',
    title: 'War Hero',
    icon: 'medal',
    tagline: 'Served with valor through rank and deployment.',
    requirement: 'Reach Colonel/General in the Military or survive 3+ deployments.',
    accent: '#3f6212',
  },
  loaded: {
    id: 'loaded',
    title: 'Loaded',
    icon: 'gem',
    tagline: 'Left behind a fortune for the next generation.',
    requirement: 'Finish life with $1,000,000+ in net worth.',
    accent: '#15803d',
  },
  lustful: {
    id: 'lustful',
    title: 'Lustful',
    icon: 'fire',
    tagline: 'Chased passion without ever slowing down.',
    requirement: 'Have 15+ FWB encounters or 3+ FWB arrangements in one life.',
    accent: '#be185d',
  },
  wicked: {
    id: 'wicked',
    title: 'Wicked',
    icon: 'fist',
    tagline: 'Walked the wrong side of the law more than once.',
    requirement: 'Serve 2+ prison sentences or live a life of crime.',
    accent: '#7f1d1d',
  },
  politician: {
    id: 'politician',
    title: 'Statesman',
    icon: 'bonds',
    tagline: 'Shaped public life through elected office.',
    requirement: 'Hold any elected public office in Politics.',
    accent: '#2563eb',
  },
  academic: {
    id: 'academic',
    title: 'Academic',
    icon: 'university',
    tagline: 'Devoted a lifetime to knowledge and intellect.',
    requirement: 'Earn a university degree and maintain 85%+ Smarts.',
    accent: '#4f46e5',
  },
  fertile: {
    id: 'fertile',
    title: 'Fertile',
    icon: 'family',
    tagline: 'Raised a bustling household and lasting bloodline.',
    requirement: 'Have 4 or more children.',
    accent: '#d97706',
  },
  geriatric: {
    id: 'geriatric',
    title: 'Geriatric',
    icon: 'remembrance',
    tagline: 'Outlasted generations with remarkable longevity.',
    requirement: 'Live to age 90 or older.',
    accent: '#64748b',
  },
  unlucky: {
    id: 'unlucky',
    title: 'Unlucky',
    icon: 'brokenHeart',
    tagline: 'Gone far too soon before the story could unfold.',
    requirement: 'Die before reaching age 30.',
    accent: '#9f1239',
  },
  mediocre: {
    id: 'mediocre',
    title: 'Mediocre',
    icon: 'headstone',
    tagline: 'Lived a quiet, ordinary life from start to finish.',
    requirement: 'Complete a life without triggering a specialized ribbon.',
    accent: '#54677e',
  },
};

export const ribbonCatalog: readonly RibbonSpec[] = ribbonIds.map((id) => ribbonSpecs[id]);
