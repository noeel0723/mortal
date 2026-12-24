import type {
  AfterHoursVenueId,
  AllureStyleId,
  CreatorPostKind,
  CreatorSubscriptionTier,
  FwbRule,
  IntimacySpotId,
  IntimacyStyleId,
  SugarRole,
  VipVenueId,
} from '../engine/adultTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const adultMinimumAge = 21;

export type FwbRuleSpec = {
  id: FwbRule;
  label: string;
  description: string;
  discretionBase: number;
};

export const fwbRuleSpecs: Record<FwbRule, FwbRuleSpec> = {
  'no-strings': {
    id: 'no-strings',
    label: 'No Strings Attached',
    description: 'Casual and open with no exclusivity.',
    discretionBase: 65,
  },
  'exclusive-physical': {
    id: 'exclusive-physical',
    label: 'Physically Exclusive',
    description: 'Not dating, but physically exclusive.',
    discretionBase: 72,
  },
  secret: {
    id: 'secret',
    label: 'Keep It Secret',
    description: 'Private meetings only; leaks hurt reputation.',
    discretionBase: 82,
  },
};

export const fwbGetawayBaseCost = 2400; // $24 base (Mortal currency scale)

export type VipVenueSpec = {
  id: VipVenueId;
  name: string;
  icon: Emoji;
  tagline: string;
  description: string;
  baseFee: number;
  happiness: number;
  stress: number;
  charismaGain: number;
  meetingChance: number;
  scandalRisk: number;
  energyCost: number;
};

export const vipVenueSpecs: Record<VipVenueId, VipVenueSpec> = {
  'vip-lounge': {
    id: 'vip-lounge',
    name: 'VIP Rooftop Lounge',
    icon: 'cocktail',
    tagline: 'Skyline cocktails & upscale singles',
    description: 'Velvet-rope rooftop lounge with affluent singles.',
    baseFee: 2400,
    happiness: 7,
    stress: -5,
    charismaGain: 2,
    meetingChance: 0.72,
    scandalRisk: 0.08,
    energyCost: 10,
  },
  'private-club': {
    id: 'private-club',
    name: 'Private Members Club',
    icon: 'crown',
    tagline: 'Discreet salon & high rollers',
    description: 'Invite-only club with wealthy clientele.',
    baseFee: 4500,
    happiness: 8,
    stress: -4,
    charismaGain: 3,
    meetingChance: 0.80,
    scandalRisk: 0.05,
    energyCost: 12,
  },
  'yacht-party': {
    id: 'yacht-party',
    name: 'Masquerade Yacht Party',
    icon: 'yacht',
    tagline: 'Midnight luxury & gossip risk',
    description: 'Champagne cruise with bold encounters and gossip.',
    baseFee: 7200,
    happiness: 12,
    stress: -6,
    charismaGain: 3,
    meetingChance: 0.88,
    scandalRisk: 0.22,
    energyCost: 18,
  },
};

export type CreatorTierSpec = {
  id: CreatorSubscriptionTier;
  label: string;
  monthlyDisplay: string;
  centsPerSubYear: number;
  growthFactor: number;
  description: string;
};

export const creatorTierSpecs: Record<CreatorSubscriptionTier, CreatorTierSpec> = {
  accessible: {
    id: 'accessible',
    label: 'Accessible Tier',
    monthlyDisplay: 'Low price · Fast growth',
    centsPerSubYear: 14,
    growthFactor: 1.35,
    description: 'Lower price draws wider audiences quickly.',
  },
  premium: {
    id: 'premium',
    label: 'Premium VIP',
    monthlyDisplay: 'Balanced price & tips',
    centsPerSubYear: 28,
    growthFactor: 1.0,
    description: 'Balanced rate for loyal tipping fans.',
  },
  exclusive: {
    id: 'exclusive',
    label: 'Velvet Circle',
    monthlyDisplay: 'High price · Superfans',
    centsPerSubYear: 46,
    growthFactor: 0.68,
    description: 'High-ticket tier for top-spending patrons.',
  },
};

export type CreatorPostSpec = {
  id: CreatorPostKind;
  name: string;
  icon: Emoji;
  baseCost: number;
  tipFactor: number;
  subGainBase: number;
  allureGain: number;
  stigmaGain: number;
  description: string;
};

export const creatorPostSpecs: Record<CreatorPostKind, CreatorPostSpec> = {
  'glamour-set': {
    id: 'glamour-set',
    name: 'Glamour Set',
    icon: 'sparkle',
    baseCost: 550,
    tipFactor: 0.55,
    subGainBase: 95,
    allureGain: 3,
    stigmaGain: 2,
    description: 'Editorial boudoir set. Low drama, steady growth.',
  },
  'cosplay-drop': {
    id: 'cosplay-drop',
    name: 'Cosplay Fan Drop',
    icon: 'star',
    baseCost: 1100,
    tipFactor: 0.95,
    subGainBase: 165,
    allureGain: 4,
    stigmaGain: 4,
    description: 'Custom fanservice outfits voted by subscribers.',
  },
  'vip-custom': {
    id: 'vip-custom',
    name: 'VIP Exclusive',
    icon: 'fire',
    baseCost: 1650,
    tipFactor: 1.55,
    subGainBase: 220,
    allureGain: 5,
    stigmaGain: 7,
    description: 'Bold late-night drop. Big tips, higher stigma.',
  },
};

export type SugarRoleSpec = {
  id: SugarRole;
  label: string;
  icon: Emoji;
  tagline: string;
  description: string;
  minAllowance: number;
  maxAllowance: number;
  minBankToStart: number;
};

export const sugarRoleSpecs: Record<SugarRole, SugarRoleSpec> = {
  'sugar-baby': {
    id: 'sugar-baby',
    label: 'Sugar Baby',
    icon: 'gem',
    tagline: 'Annual allowance & luxury dates',
    description: 'Match with a wealthy benefactor for an annual allowance.',
    minAllowance: 70_000,
    maxAllowance: 210_000,
    minBankToStart: 0,
  },
  benefactor: {
    id: 'benefactor',
    label: 'Sugar Benefactor',
    icon: 'crown',
    tagline: 'Sponsor a charming companion',
    description: 'Support an alluring partner for discreet dates.',
    minAllowance: 80_000,
    maxAllowance: 200_000,
    minBankToStart: 120_000,
  },
};

export type AllureStyleSpec = {
  id: AllureStyleId;
  name: string;
  icon: Emoji;
  baseCost: number;
  bonus: number;
  tagline: string;
  description: string;
};

export const allureStyleSpecs: Record<AllureStyleId, AllureStyleSpec> = {
  'evening-glam': {
    id: 'evening-glam',
    name: 'Evening Glam',
    icon: 'sparkle',
    baseCost: 1400,
    bonus: 10,
    tagline: 'Red-carpet allure · +10 Allure',
    description: 'Turn heads at lounges and late-night dates.',
  },
  'resort-luxe': {
    id: 'resort-luxe',
    name: 'Resort Luxe',
    icon: 'sun',
    baseCost: 1800,
    bonus: 12,
    tagline: 'Poolside glamour · +12 Allure',
    description: 'Sun-kissed resort styling that boosts fan appeal.',
  },
  'late-night-chic': {
    id: 'late-night-chic',
    name: 'Late-Night Chic',
    icon: 'fire',
    baseCost: 2200,
    bonus: 15,
    tagline: 'Bold after-hours look · +15 Allure',
    description: 'Maximum allure for chemistry, tips, and VIP rooms.',
  },
};

export const sugarDateBaseCost = 1800;
export const sugarUpscaleDateBaseCost = 4200;
export const sugarGiftBaseCost = 3600;
export const fwbCohabitBaseAnnualCost = 22_000; // $220/yr base living-together expenses covered by host

export type FwbCohabitScene = {
  title: string;
  prompt: (name: string) => string;
  primaryLabel: string;
  secondaryLabel: string;
  dismissLabel: string;
  primaryOutcome: (name: string) => string;
  secondaryOutcome: (name: string) => string;
  dismissOutcome: (name: string) => string;
};

export const fwbCohabitScenes: readonly FwbCohabitScene[] = [
  {
    title: 'Morning Kisses in Bed',
    prompt: (name) => `I woke up tangled in the sheets with ${name} trailing slow, lingering kisses along my neck and pulling me closer before the day even started.`,
    primaryLabel: 'Pull them back under the covers',
    secondaryLabel: 'Trade slow, passionate kisses',
    dismissLabel: 'Kiss goodbye & start the day',
    primaryOutcome: (name) => `We skipped our morning alarms and made love tangled in the blankets until late morning — ${name} left me glowing all day.`,
    secondaryOutcome: (name) => `We lingered in bed trading deep, unhurried kisses and whispers with ${name} before finally getting up.`,
    dismissOutcome: (name) => `I gave ${name} a warm morning kiss and made coffee for both of us.`,
  },
  {
    title: 'Midnight Kitchen Heat',
    prompt: (name) => `During a quiet midnight snack, ${name} stepped in close, pinned my hands playfully against the kitchen counter, and kissed me breathless.`,
    primaryLabel: 'Make love right there',
    secondaryLabel: 'Carry the kiss to the bedroom',
    dismissLabel: 'Laugh it off & finish eating',
    primaryOutcome: (name) => `Sparks flew instantly — ${name} and I turned a late-night snack into an unforgettable, breathless session right at home.`,
    secondaryOutcome: (name) => `I swept ${name} off toward the bedroom for a slow, deeply passionate night together.`,
    dismissOutcome: (name) => `We shared a flirty laugh and finished our midnight snacks together.`,
  },
  {
    title: 'Dress-Up & Roleplay Night',
    prompt: (name) => `${name} walked out of the bedroom in silk after-hours wear with a playful grin, pitching a spicy "strangers in a luxury suite" roleplay night.`,
    primaryLabel: 'Play along & turn up the heat',
    secondaryLabel: 'Keep it flirty & sensual',
    dismissLabel: 'Just cuddle on the couch',
    primaryOutcome: (name) => `We committed completely to the fantasy — ${name}’s playful roleplay pushed our chemistry through the roof.`,
    secondaryOutcome: (name) => `We teased each other all evening with flirty banter and lingering kisses before winding down together.`,
    dismissOutcome: (name) => `We skipped the roleplay and relaxed wrapped up on the couch.`,
  },
  {
    title: 'Blindfold & Sensory Tease',
    prompt: (name) => `${name} lit candles around the bedroom, held up a silk blindfold and warm massage oil, and whispered to let them take complete control tonight.`,
    primaryLabel: 'Put on the blindfold & surrender',
    secondaryLabel: 'Switch turns & take the lead',
    dismissLabel: 'Ask for a relaxing massage only',
    primaryOutcome: (name) => `Surrendering to ${name}’s slow sensory tease and heated touch made it one of the most intense nights we’ve ever shared.`,
    secondaryOutcome: (name) => `I flipped the script, blindfolded ${name} instead, and kept them breathless well past midnight.`,
    dismissOutcome: (name) => `${name} gave me a soothing warm-oil massage that melted all my stress away.`,
  },
  {
    title: 'Steamy Shared Shower',
    prompt: (name) => `While I was unwinding in a hot evening shower, ${name} slipped in behind me through the steam, sliding their hands around my waist with a wicked smile.`,
    primaryLabel: 'Let things get steamy',
    secondaryLabel: 'Kiss deeply under the hot water',
    dismissLabel: 'Wash up & head to bed early',
    primaryOutcome: (name) => `The bathroom completely fogged over as ${name} and I made love under the hot spray before collapsing into bed.`,
    secondaryOutcome: (name) => `We shared long, steamy kisses beneath the warm water and dried off laughing together.`,
    dismissOutcome: (name) => `We enjoyed a quiet warm shower together and turned in early.`,
  },
  {
    title: 'Movie Night Interrupted',
    prompt: (name) => `Ten minutes into our late-night movie, ${name} straddled my lap on the sofa, tossed the remote aside, and started kissing down my jawline.`,
    primaryLabel: 'Forget the movie completely',
    secondaryLabel: 'Make out slowly on the sofa',
    dismissLabel: 'Stay curled up & watch',
    primaryOutcome: (name) => `Neither of us saw a single minute of the film — ${name} kept me breathless on the living-room couch all night.`,
    secondaryOutcome: (name) => `We spent the whole evening making out lazily on the couch with zero rush.`,
    dismissOutcome: (name) => `${name} nestled into my shoulder and we watched the movie to the credits.`,
  },
  // Luxury & Home-Amenity Exclusive 21+ Cohabiting Scenes (indices 6–10)
  {
    title: 'Midnight Skinny-Dipping',
    prompt: (name) => `Under the warm glow of our backyard lights, ${name} slipped out of their robe at the edge of my swimming pool and dared me to jump in with nothing on.`,
    primaryLabel: 'Dive in & make love in the water',
    secondaryLabel: 'Swim close & kiss under the stars',
    dismissLabel: 'Sip drinks poolside instead',
    primaryOutcome: (name) => `The midnight water turned electric as ${name} pulled me close in the private pool — easily one of our wildest nights at home.`,
    secondaryOutcome: (name) => `We floated under the night sky trading slow, breathless kisses in the glowing pool.`,
    dismissOutcome: (name) => `We lounged by the pool edge sipping drinks and laughing till late.`,
  },
  {
    title: 'Private Sauna & Warm Oil',
    prompt: (name) => `${name} turned up the heat in my private home spa, dimmed the lights, and reached for scented massage oil with a knowing smile.`,
    primaryLabel: 'Turn the massage into a steamy session',
    secondaryLabel: 'Trade slow sensual massages',
    dismissLabel: 'Just relax in the sauna',
    primaryOutcome: (name) => `What started as a warm-oil rubdown in our private spa turned into an unforgettable, breathless night.`,
    secondaryOutcome: (name) => `${name} and I took turns giving slow, lingering massages surrounded by steam and soft music.`,
    dismissOutcome: (name) => `We sweated out the week’s stress side by side in the sauna.`,
  },
  {
    title: 'Home Cinema Back-Row Heat',
    prompt: (name) => `Halfway through a late-night screening in my private home cinema, ${name} reclined our plush loveseat, slid over, and whispered that they weren’t watching the screen.`,
    primaryLabel: 'Make love in the dark theater',
    secondaryLabel: 'Kiss & tease through the credits',
    dismissLabel: 'Pause the film & talk',
    primaryOutcome: (name) => `With surround sound echoing around us, ${name} and I turned our private cinema into our favorite hideaway.`,
    secondaryOutcome: (name) => `We spent the whole double feature tangled together trading deep kisses in the dark.`,
    dismissOutcome: (name) => `We paused the movie and caught up over popcorn and drinks.`,
  },
  {
    title: 'Skyline Rooftop Heat',
    prompt: (name) => `Overlooking the city lights from my rooftop lounge & bar, ${name} poured two cocktails, pressed close against the railing, and kissed me under the open sky.`,
    primaryLabel: 'Take the heat right back inside',
    secondaryLabel: 'Dance & kiss under the skyline',
    dismissLabel: 'Enjoy the cocktails & view',
    primaryOutcome: (name) => `The rooftop cocktails barely lasted ten minutes before ${name} pulled me straight inside for a wild late-night session.`,
    secondaryOutcome: (name) => `We slow-danced and kissed under the glowing skyline until the city went quiet.`,
    dismissOutcome: (name) => `We clinked glasses and soaked up the view from the rooftop terrace.`,
  },
  {
    title: 'Luxury Suite Champagne Night',
    prompt: (name) => `Admiring the plush master suite of my luxury estate, ${name} popped a chilled bottle of champagne and pulled me onto the silk sheets with a wicked grin.`,
    primaryLabel: 'Pop champagne & go all night',
    secondaryLabel: 'Sip champagne & kiss slowly',
    dismissLabel: 'Toast to the good life',
    primaryOutcome: (name) => `Champagne, silk sheets, and zero interruptions — living in luxury with ${name} pushed our chemistry off the charts.`,
    secondaryOutcome: (name) => `We shared chilled glasses and slow, lingering kisses stretched across the master suite.`,
    dismissOutcome: (name) => `We toasted to our upgraded lifestyle and drifted off relaxed.`,
  },
];

export type IntimacyStyleSpec = {
  id: IntimacyStyleId;
  label: string;
  tagline: string;
  chemBonus: number;
  affectionBonus: number;
  story: (name: string, spotLabel: string) => string;
  trioStory: (first: string, second: string) => string;
};

export const intimacyStyleSpecs: Record<IntimacyStyleId, IntimacyStyleSpec> = {
  'slow-sensual': {
    id: 'slow-sensual',
    label: 'Slow & Sensual',
    tagline: 'Dim lights, unhurried kisses & lingering touch',
    chemBonus: 4,
    affectionBonus: 6,
    story: (name, spot) => `We dimmed the lights in ${spot} and took our time — slow, lingering kisses and skin-to-skin heat with ${name} that lasted well past midnight.`,
    trioStory: (a, b) => `Candlelight, chilled wine, and slow hands everywhere — ${a}, ${b}, and I melted into an unhurried, deeply sensual night together.`,
  },
  'wild-passionate': {
    id: 'wild-passionate',
    label: 'Wild & Passionate',
    tagline: 'Breathless, intense & completely uninhibited',
    chemBonus: 8,
    affectionBonus: 4,
    story: (name, spot) => `The tension snapped the second we reached ${spot} — ${name} pulled me close and we lost track of time in a wild, breathless tangle.`,
    trioStory: (a, b) => `Zero hesitation once the door locked — ${a}, ${b}, and I tore into a breathless, unforgettable three-way night that left the sheets wrecked.`,
  },
  'lingerie-tease': {
    id: 'lingerie-tease',
    label: 'Lingerie & Silk Tease',
    tagline: 'Slow reveal, lace & seductive buildup',
    chemBonus: 7,
    affectionBonus: 5,
    story: (name, spot) => `A slow silk-and-lace tease in ${spot} drove ${name} completely wild — the buildup was half the thrill before we finally tangled together.`,
    trioStory: (a, b) => `Silk, lace, and shameless teasing — ${a} and ${b} couldn’t keep their eyes or hands off me as the night turned white-hot.`,
  },
  'roleplay-power': {
    id: 'roleplay-power',
    label: 'Dominant / Submissive Play',
    tagline: 'Playful control, whispered dares & bold chemistry',
    chemBonus: 9,
    affectionBonus: 3,
    story: (name, spot) => `Whispered commands and playful power games in ${spot} pushed all the right buttons — ${name} loved every second of giving up control.`,
    trioStory: (a, b) => `Playful commands and bold roleplay set the tone — ${a} and ${b} eagerly played along, turning the bedroom into our private playground.`,
  },
  'spontaneous-risky': {
    id: 'spontaneous-risky',
    label: 'Spontaneous & Risky',
    tagline: 'Urgent, thrilling & caught-in-the-moment heat',
    chemBonus: 9,
    affectionBonus: 3,
    story: (name, spot) => `Neither of us could wait a second longer — ${name} pinned me against the wall in ${spot} for a thrilling, heart-racing quickie.`,
    trioStory: (a, b) => `One daring whisper turned into instant chaos — ${a}, ${b}, and I couldn’t keep our hands to ourselves in a thrilling, spontaneous night.`,
  },
};

export type IntimacySpotSpec = {
  id: IntimacySpotId;
  label: string;
  phrase: string;
  amenityRequired?: 'pool' | 'private-spa' | 'rooftop-lounge' | 'home-cinema';
  bonus: number;
};

export const intimacySpotSpecs: Record<IntimacySpotId, IntimacySpotSpec> = {
  bedroom: { id: 'bedroom', label: 'Master Bedroom', phrase: 'the bedroom', bonus: 0 },
  pool: { id: 'pool', label: 'Poolside After Dark', phrase: 'my glowing backyard pool', amenityRequired: 'pool', bonus: 6 },
  'private-spa': { id: 'private-spa', label: 'Steamy Private Spa', phrase: 'my steamy private spa', amenityRequired: 'private-spa', bonus: 7 },
  'rooftop-lounge': { id: 'rooftop-lounge', label: 'Rooftop Under the Stars', phrase: 'my private rooftop lounge', amenityRequired: 'rooftop-lounge', bonus: 7 },
  'home-cinema': { id: 'home-cinema', label: 'Private Home Cinema', phrase: 'the dark back row of my home cinema', amenityRequired: 'home-cinema', bonus: 5 },
};

export type AfterHoursVenueSpec = {
  id: AfterHoursVenueId;
  title: string;
  icon: Emoji;
  tagline: string;
  baseCost: number; // cents (100 = $1)
  scandalRisk: number;
};

export const afterHoursVenueSpecs: Record<AfterHoursVenueId, AfterHoursVenueSpec> = {
  mansion: {
    id: 'mansion',
    title: 'Mansion After-Hours',
    icon: 'home',
    tagline: 'Host at your own luxury home (champagne & DJ)',
    baseCost: 350_000, // $3,500
    scandalRisk: 0.14,
  },
  yacht: {
    id: 'yacht',
    title: 'Midnight Yacht After-Hours',
    icon: 'yacht',
    tagline: 'Open-sea champagne party aboard your yacht',
    baseCost: 480_000, // $4,800
    scandalRisk: 0.18,
  },
  penthouse: {
    id: 'penthouse',
    title: 'Rented Private Penthouse',
    icon: 'cocktail',
    tagline: 'Book a velvet-rope skyline penthouse for the night',
    baseCost: 1_200_000, // $12,000
    scandalRisk: 0.24,
  },
};
