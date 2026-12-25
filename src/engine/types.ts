import type { StyleAction } from './personalStyle.ts';
import type { AcademicAction, AcademicLevel, AcademicState, GraduationPath } from './academicTypes.ts';
import type { Accessories, Appearance, AppearanceChoices, HairChoice } from './appearance.ts';
import type { CosmeticTarget, PersonalCareState, ProcedureId, SurgeonId } from './plasticSurgery.ts';
import type { FertilityAction } from './fertility.ts';
import type { RelationshipActivity } from './interactions.ts';
import type { CareerAction, CareerEffect, CareerState, WorkContact } from './careerTypes.ts';
import type { FreelanceAction } from './freelance.ts';
import type { PetAction, PetBehavior, PetInteraction, PetsState } from './petTypes.ts';
import type { JusticeAction, JusticeState } from './crimeTypes.ts';
import type { PrisonAction, PrisonState } from './prisonTypes.ts';
import type { LivingLawAction, LivingLawState } from './livingLawTypes.ts';
import type { FinanceState, Transaction } from './financeTypes.ts';
import type { HealthVisit, IllnessCase, IllnessId, MedicalState } from './healthTypes.ts';
import type { IdentityAction, IdentityGender, Sexuality } from './identity.ts';
import type { NightlifeAction } from './nightlife.ts';
import type { TravelAction, TravelState } from './travelTypes.ts';
import type { InternationalState, MigrationAction } from './migrationTypes.ts';
import type { MedicalVisit } from './advancedMedicalTypes.ts';
import type { ReproductiveHealth } from './reproductiveHealth.ts';
import type { libraryHobbies } from '../data/libraryEvents.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import type { PropertyAction, PropertyState } from './property.ts';
import type { SocialAction, SocialPerson, SocialState } from './socialTypes.ts';
import type { SkillAction, SkillState } from './skillTypes.ts';
import type { LifestyleAction, LifestyleState } from './lifestyleState.ts';
import type { EntertainmentAction, EntertainmentExperience } from './entertainmentTypes.ts';
import type { SocialRecreationAction, SocialRecreationState } from './socialRecreationTypes.ts';
import type { PersonalHobbies, PersonalHobbyAction } from './personalHobbyTypes.ts';
import type { WorldState } from './worldTypes.ts';
import type { WealthAction, WealthState } from './wealthTypes.ts';
import type { LegacyAction, LegacyState } from './legacyTypes.ts';
import type { BusinessAction, BusinessState } from './businessTypes.ts';
import type { FameAction, FameState } from './fameTypes.ts';
import type { AdultAction, AdultDramaKind, AdultState } from './adultTypes.ts';
import type { CombatAction, CombatState } from './combatTypes.ts';
import type { SocialMediaAction, SocialMediaState } from './socialMediaTypes.ts';
import type { PoliticalDilemmaKind, PoliticsAction, PoliticsState } from './politicsTypes.ts';
import type { SyndicateAction, SyndicateDilemmaKind, SyndicateState } from './syndicateTypes.ts';
import type { ServiceAction, ServiceDilemmaKind, ServiceState } from './serviceTypes.ts';
import type { LuxuryAction, LuxuryState } from './luxuryTypes.ts';
import type { RoyalDilemmaKind, RoyalRank, RoyaltyAction, RoyaltyState } from './royaltyTypes.ts';
import type { BrandEmpireAction, BrandEmpireState } from './brandEmpireTypes.ts';
import type { SpaceAction, SpaceDilemmaKind, SpaceState } from './spaceTypes.ts';
import type { MogulAction, MogulState } from './mogulTypes.ts';
import type { WorldEraState } from '../data/worldEras.ts';
import type { WalkPlan } from './wellbeing.ts';
import type { Emoji } from '../theme/tokens.ts';
import type { City, CityId, Country, CountryId } from '../data/geography.ts';

export const stats = ['health', 'happiness', 'smarts', 'looks', 'charisma', 'discipline', 'athleticism', 'creativity', 'stress', 'reputation'] as const;
export type Stat = typeof stats[number] | 'energy'; // Existing saves retain their historical energy value and effects.
export type Gender = 'woman' | 'man' | 'nonbinary';
export type Background = 'working-class' | 'middle-income' | 'affluent';
export type Talent =
  | 'sports'
  | 'combat'
  | 'singing'
  | 'acting'
  | 'creator'
  | 'academic'
  | 'athletic'
  | 'creative'
  | 'social';
export type { City } from '../data/geography.ts';
export type Education = 'early' | 'primary' | 'secondary' | 'high' | 'completed';
export type SchoolStage = 'primary' | 'secondary' | 'high';
export type Category = 'life' | 'family' | 'school' | 'health' | 'community' | 'decision' | 'career' | 'finance';

export type ProfileInput = {
  firstName: string;
  lastName: string;
  gender: Gender;
  country: Country;
  city: City;
  countryId?: CountryId;
  cityId?: CityId;
  background: Background;
  birthYear: number;
  talent: Talent | null;
  royalty?: RoyalRank | null;
  appearance?: AppearanceChoices;
};

export type Character = ProfileInput & {
  nameOrder?: import('./personNames.ts').NameOrder;
  birthCity: City;
  birthCityId?: CityId;
  birthCountry?: Country;
  birthCountryId?: CountryId;
  nationality?: CountryId;
  birthSurname?: string;
  genderIdentity?: IdentityGender;
  sexuality?: Sexuality;
  appearance: Appearance;
  genetics?: import('./geneticInheritance.ts').GeneticProfile;
  age: number;
  attributes: Record<Stat, number>;
  bank: number;
  education: Education;
  personality: 'curious' | 'steady' | 'outgoing' | 'thoughtful';
  causeOfDeath: string | null;
};

export type Person<Role = 'Mother' | 'Father'> = {
  id: string;
  name: string;
  lastName?: string;
  nameOrder?: import('./personNames.ts').NameOrder;
  birthSurname?: string;
  surnameRepair?: 'assigned-lineage';
  birthCity?: City;
  birthCityId?: CityId;
  birthCountry?: Country;
  birthCountryId?: CountryId;
  nationality?: CountryId;
  cityId?: CityId;
  countryId?: CountryId;
  gender: Gender;
  appearance: Appearance;
  genetics?: import('./geneticInheritance.ts').GeneticProfile;
  age: number;
  role: Role;
  occupation: string;
  city: City;
  health: number;
  alive: boolean;
  bond: { affection: number; trust: number; respect: number; compatibility: number; resentment: number; familiarity: number };
};

export type SchoolContact = Person<'Teacher' | 'Classmate' | 'Professor' | 'Student'> & {
  stage: AcademicLevel; friend: boolean; cohortId?: string; graduationAge?: number; clubAdviser?: SchoolClubId;
};
export type CommunityFriend = Person<'Friend'> & { friend: true; hobby: typeof libraryHobbies[number] };
export type Contact = Person | SchoolContact | WorkContact | CommunityFriend | SocialPerson;

export type Effect = Partial<Record<Stat | 'bank', number>>;
export type ScheduledConsequence = { id?: string; year: number; text: string; effects: Effect };
export type JournalEntry = {
  age: number;
  category: Category;
  text: string;
  changes: Effect;
  event?: string;
  participant?: string;
  consequenceId?: string;
  templateId?: string;
};
export type ResultMeter = { label: string; value: number; change: number };
export type RelationshipResult = { person: string; before: number; after: number;
  bond: Partial<Record<keyof Contact['bond'], { before: number; after: number }>> };
export type DeathDetails = { kind: 'death'; person: string; age: number; role: string; cause: string };
export type EnjoymentDetails = { kind: 'enjoyment'; scores: { person: string; value: number }[] };
export type FamilyDetails =
  | { kind: 'wedding-names'; person: string }
  | { kind: 'birth'; person: string }
  | { kind: 'driving-lesson'; person: string; asset: string }
  | { kind: 'car-gift'; person: string; vehicle: string; price: number }
  | { kind: 'motorcycle-gift'; person: string; vehicle: string; price: number };
export type FamilyResponse = 'keep' | 'first' | 'second' | 'teach' | 'later' | 'accept-car' | 'decline-car' | 'accept-motorcycle' | 'decline-motorcycle';
export type CasualResponse = 'keep-in-touch' | 'acquaintances' | 'romantic-interest' | 'fwb' | 'end-contact';
export type CasualDetails = { kind: 'casual-followup'; person: string; enjoyment: number };
export type AdultDramaDetails = { kind: 'adult-drama'; drama: AdultDramaKind; person?: string; scene?: number };
export type FameCrisisDetails = { kind: 'fame-crisis' };
export type SportsAwardDetails = { kind: 'sports-award'; sport: 'football' | 'basketball' | 'combat'; award: string; value: number };
export type PoliticsDilemmaDetails = { kind: 'politics-dilemma'; dilemma: PoliticalDilemmaKind };
export type SyndicateDilemmaDetails = { kind: 'syndicate-dilemma'; dilemma: SyndicateDilemmaKind };
export type ServiceDilemmaDetails = { kind: 'service-dilemma'; dilemma: ServiceDilemmaKind };
export type RoyalDilemmaDetails = { kind: 'royal-dilemma'; dilemma: RoyalDilemmaKind };
export type DivorceSettlementDetails = { kind: 'divorce-settlement'; person: string };
export type PaparazziEncounterDetails = { kind: 'paparazzi-encounter' };
export type SpaceDilemmaDetails = { kind: 'space-dilemma'; dilemma: SpaceDilemmaKind };
export type PetInteractionDetails = {
  kind: 'pet-interaction';
  pet: string;
  interaction: PetInteraction;
  relationship: { before: number; after: number };
  happiness?: { before: number; after: number };
  training?: { behavior: PetBehavior; before: number; after: number };
};
export type NoticeContext = {
  money?: { amount: number; label: string };
  coveredBy?: string;
};
export type LifeNotice = { entry: number; title: string; meter?: ResultMeter; relationships?: RelationshipResult[];
  context?: NoticeContext;
  details?: DeathDetails | EnjoymentDetails | FamilyDetails | CasualDetails | AdultDramaDetails | FameCrisisDetails | SportsAwardDetails | PoliticsDilemmaDetails | SyndicateDilemmaDetails | ServiceDilemmaDetails | RoyalDilemmaDetails | DivorceSettlementDetails | PaparazziEncounterDetails | SpaceDilemmaDetails | PetInteractionDetails | { kind: 'medical-care'; caseId: string } };
export type DeathResponse = 'honor' | 'skip' | 'surprise';
export type EventChoiceResolution = {
  outcome: string;
  effects: Effect;
  illness?: IllnessId;
  noticeTitle?: string;
  skill?: { id: import('../data/skills.ts').SkillId; amount: number; ceiling?: number };
  fameGain?: number;
  followersGain?: number;
};
export type EventChoice = {
  id: string;
  label: string;
  emoji: Emoji;
  outcome: string;
  effects: Effect;
  resolve?: (life: Life) => EventChoiceResolution;
  academicPath?: GraduationPath;
  careerEffects?: CareerEffect;
  delayed?: { years: number; text: string; effects: Effect };
};
export type LifeEvent = {
  id: string;
  category: Category;
  ages: readonly [number, number];
  probability: number;
  text: string;
  illness?: IllnessId;
  effects?: Effect;
  careerEffects?: CareerEffect;
  eligible?: (life: Life) => boolean;
  modifier?: (life: Life) => number;
  cooldown?: number;
  decline?: string;
  participant?: (life: Life, event: string, recent: readonly JournalEntry[]) => Contact | undefined;
  allowWithoutParticipant?: true;
  narrative?: (life: Life, person?: Contact) => string;
  choices?: readonly EventChoice[];
};

export type Life = {
  version: 11;
  seed: number;
  random: number;
  character: Character;
  year: number;
  family: Person[];
  schoolContacts: SchoolContact[];
  communityFriends: CommunityFriend[];
  social: SocialState;
  property: PropertyState;
  academic: AcademicState;
  career: CareerState;
  sports?: import('./sportsTypes.ts').SportsCareer;
  finance: FinanceState;
  skills: SkillState;
  lifestyle?: LifestyleState;
  entertainment?: EntertainmentExperience[];
  socialRecreation?: SocialRecreationState;
  personalHobbies?: PersonalHobbies;
  world: WorldState;
  wealth: WealthState;
  pets?: PetsState;
  justice?: JusticeState;
  prison?: PrisonState;
  livingLaw?: LivingLawState;
  legacy?: LegacyState;
  business?: BusinessState;
  fame?: FameState;
  adult?: AdultState;
  combat?: CombatState;
  socialMedia?: SocialMediaState;
  politics?: PoliticsState;
  syndicate?: SyndicateState;
  service?: ServiceState;
  luxury?: LuxuryState;
  royalty?: RoyaltyState;
  brandEmpire?: BrandEmpireState;
  space?: SpaceState;
  mogul?: MogulState;
  worldEra?: WorldEraState;
  journal: JournalEntry[];
  notices: LifeNotice[];
  illnesses: IllnessCase[];
  medical?: MedicalState;
  personalCare?: PersonalCareState;
  reproductive?: ReproductiveHealth;
  travel?: TravelState;
  international?: InternationalState;
  seen: string[];
  pending: string | null;
  scheduled: ScheduledConsequence[];
  usedActions: string[];
  transactions: Transaction[];
};

export type Action =
  | import('./sportsTypes.ts').SportsAction
  | SocialRecreationAction
  | IdentityAction
  | NightlifeAction
  | TravelAction
  | MigrationAction
  | { type: 'age'; expectedYear?: number }
  | { type: 'relocate'; city: City }
  | { type: 'choose'; event: string; choice: string; stop?: string }
  | { type: 'acknowledge-event'; entry: number }
  | { type: 'respond-medical'; entry: number; response: 'accept' | 'alternative' | 'later' | 'decline' }
  | { type: 'respond-death'; entry: number; response: DeathResponse }
  | { type: 'respond-family'; entry: number; response: FamilyResponse }
  | { type: 'respond-casual'; entry: number; response: CasualResponse }
  | { type: 'respond-sports-award'; entry: number; choice: 'accept' | 'pawn' | 'refuse' }
  | { type: 'family-driving'; person: string; asset: string; mode: 'teach' | 'lend' }
  | { type: 'healthcare'; visit: HealthVisit }
  | { type: 'medical'; visit: MedicalVisit }
  | { type: 'activity'; activity: 'go-to-library' | 'rest' | 'walk' | 'study' | 'library' | 'socialize' | 'extracurricular' | 'academic-talk' | 'exams' }
  | { type: 'walk-session'; plan: WalkPlan }
  | { type: 'talk'; person: string }
  | { type: 'befriend'; person: string }
  | { type: 'interact'; person: string; activity: RelationshipActivity }
  | { type: 'give-gift'; person: string; gift: string }
  | { type: 'spend-time-all' }
  | StyleAction
  | { type: 'change-appearance'; choices: AppearanceChoices }
  | { type: 'change-hair'; choices: HairChoice }
  | { type: 'change-accessories'; choices: Accessories }
  | { type: 'adopt-child'; person: string; placement?: 'immediate' }
  | { type: 'plastic-surgery'; procedure: ProcedureId; surgeon: SurgeonId }
  | { type: 'consult-cosmetic'; procedure: ProcedureId; surgeon: SurgeonId; target?: CosmeticTarget }
  | { type: 'cancel-cosmetic-consultation' }
  | { type: 'cosmetic-follow-up' }
  | FertilityAction
  | AcademicAction
  | PropertyAction
  | SocialAction
  | SkillAction
  | LifestyleAction
  | EntertainmentAction
  | PersonalHobbyAction
  | WealthAction
  | CareerAction
  | FreelanceAction
  | PetAction
  | JusticeAction
  | PrisonAction
  | LivingLawAction
  | LegacyAction
  | BusinessAction
  | FameAction
  | AdultAction
  | CombatAction
  | SocialMediaAction
  | PoliticsAction
  | SyndicateAction
  | ServiceAction
  | LuxuryAction
  | RoyaltyAction
  | BrandEmpireAction
  | SpaceAction
  | MogulAction;
