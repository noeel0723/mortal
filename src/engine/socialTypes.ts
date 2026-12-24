import type { City, Gender, Person } from './types.ts';
import type { Appearance } from './appearance.ts';
import type { GeneticProfile } from './geneticInheritance.ts';
import type { DatingGoal, DatingPreferences, DatingProfile } from './dating.ts';
import type { RelationshipCareAction, RelationshipState } from './relationshipTypes.ts';
import type { FirstDateVenue } from './firstDates.ts';
import type { IntimacyEvent } from './intimacy.ts';
import type { Friendship, LocalSocialAction, LocalSocialState, SocialEdge } from './localSocialTypes.ts';
import type { AdoptionApplication, Custody, Household, HouseholdAction, JointTitle } from './householdTypes.ts';
import type { ConnectionAction } from './connectionActions.ts';
import type { NpcUnion } from './npcUnions.ts';
import type { Industry, ProfessionalTraining } from './careerTypes.ts';
import type { SkillId } from '../data/skills.ts';
import type { CityId, CountryId } from '../data/geography.ts';

export type MeetingPlace =
  | { kind: 'academic'; institutionId: string; enrollmentId: string }
  | { kind: 'neighborhood'; city: City; site: string }
  | { kind: 'travel'; city: City; cityId: CityId; countryId: CountryId; tripId: string; venueId?: string }
  | { kind: 'library' | 'nightlife' | 'community' | 'dating'; city: City; venueId?: string };

export const traits = ['ambition', 'loyalty', 'empathy', 'sociability', 'discipline', 'confidence', 'temperament', 'materialism', 'riskTolerance'] as const;
export type Traits = Record<typeof traits[number], number>;
export type NpcPensionCredit = { years: number; earnings: number; contributed: number };
export const npcEducation = ['Early childhood', 'School', 'High school', 'Vocational', 'Undergraduate', 'Postgraduate'] as const;
export const employment = ['student', 'seeking', 'employed', 'retired'] as const;
export type SocialPerson = Person<'Sibling' | 'Grandparent' | 'Child' | 'Relative' | 'Acquaintance'> & { friend: boolean };
export type NpcProfile = {
  traits: Traits; interests: string[]; preferences: Gender[];
  education: typeof npcEducation[number]; educationProgram?: string; status: typeof employment[number];
  job: string | null; experience: number; income: number; savings: number; expenses: number; commitments: number;
  currentEmployerId?: string;
  relocationJobs?: { job: string; employer?: string; city: City; salary: number; year: number; specialty?: string }[];
  credentialRecognitions?: { country: CountryId; profession: string; program: string; year: number; fee: number }[];
  pension?: NpcPensionCredit;
  pensionRegions?: Partial<Record<CountryId, NpcPensionCredit>>;
  schoolDelay?: 1;
  professionalYears?: Partial<Record<string, number>>;
  professionalTraining?: ProfessionalTraining[];
  professionalSpecialty?: string;
  industryExperience?: Partial<Record<Industry, number>>;
  experienceHalf?: 1;
  industryExperienceHalf?: Partial<Record<Industry, number>>;
  jobSkills?: Partial<Record<SkillId, number>>;
  born: number; met: number; friendsSince: number | null; lastInteraction: number; formerFriend: boolean;
  memories: { year: number; text: string }[]; conflicts: number;
  localPartner: string | null; movedFrom?: City;
  datingGoal?: DatingGoal;
  casualContact?: 'connected' | 'closed';
  friendship?: Friendship;
  localHousehold?: 'alone' | 'family' | 'shared';
  introduced?: true;
  // Keep NPC simulation dates independent of when the player actually meets them.
  unmet?: true;
  firstMeeting?: { year: number; source: string; place?: MeetingPlace };
  familyStudies?: { program: string; started: number; graduation: number; grades?: number; prerequisite?: string; funding?: NpcEducationFunding };
  educationHistory?: { program: string; started?: number; graduated?: number; grades?: number; prerequisite?: string; funding?: NpcEducationFunding }[];
  educationOffer?: { program: string; year: number; grades: number; scholarship: number; cost: number; prerequisite?: string; pricing?: NpcStudyPricing };
  progression?: { year: number; detailed?: number; updates: number; tier: 1 | 2 | 3 };
  promotionYear?: number;
  lastHelpOffer?: number;
};
type NpcStudyPricing = { tuition: number; room: number };
export type NpcEducationFunding = { cost: number; scholarship: number; savings: number; family: { person: string; amount: number }[]; pricing?: NpcStudyPricing };
export const activeRomanceStatuses = ['dating', 'committed', 'engaged', 'married'] as const;
export const romanceStatuses = ['getting-to-know', 'interest', ...activeRomanceStatuses, 'contact-ended', 'broken-up', 'divorced', 'widowed'] as const;
export type PrenupRecord = { signed: boolean; premaritalNetWorth: number; year: number };
export type AlimonyObligation = { person: string; annualAmount: number; remainingYears: number };
export type PendingDivorceSettlement = {
  person: string;
  claim: number;
  alimonyAnnual: number;
  alimonyYears: number;
  fault: 'mutual' | 'betrayal';
  hasPrenup: boolean;
};
export const divorceSettlementChoices = ['settle', 'lawyer', 'fight'] as const;
export type DivorceSettlementChoice = typeof divorceSettlementChoices[number];
export type Romance = { person: string; status: typeof romanceStatuses[number]; started: number; engagement: number | null;
  wedding: number | null; ended: number | null; history: { year: number; text: string }[]; prenup?: PrenupRecord };
export const socialEvents = ['social-dinner', 'social-time', 'social-proposal', 'social-support', 'social-school', 'social-finances',
  'social-dating-match', 'social-casual-match', 'social-affair', 'social-make-love', 'social-hookup', 'social-contact-hookup', 'social-threesome',
  'social-expectations', 'social-space', 'social-concern', 'social-reconnect', 'social-meeting', 'social-dating-discovery', 'social-protection', 'social-friendship',
  'social-friend-aid', 'social-celebrate-promotion'] as const;
export type SocialEventId = typeof socialEvents[number];
export const datingSources = ['spotlight', 'date', 'app', 'lgbtq', 'casual', 'matchmaking'] as const;
export type DatingSource = typeof datingSources[number];
export type DatingCycle = { year: number; viewed: number[]; background?: 2 | 3 | 4 | 5;
  pending?: { candidate: number; source: DatingSource; appearance?: Appearance; genetics?: GeneticProfile } };
export const meetingSources = ['neighborhood', 'hobbies', 'library'] as const;
export type MeetingSource = typeof meetingSources[number];
export type VehicleKind = 'cars' | 'motorcycles';
export type ChildRecord = { year: number; adopted: boolean; wellbeing: number; learning: number; confidence: number; supportEnded: boolean; assistedBirth?: 'surrogate';
  driving?: VehicleKind[]; atHome?: boolean };
export type Pregnancy = { dueYear: number; name?: string } & (
  { mother: string; father: string; method?: 'ivf' } |
  { mother: 'clinic'; father?: never; method: 'surrogate' });
export type SocialState = {
  people: SocialPerson[]; profiles: Record<string, NpcProfile>;
  parents: Record<string, string[]>; children: Record<string, ChildRecord>;
  romances: Romance[]; relationships: Record<string, RelationshipState>; pendingPerson: string | null; pendingGuest?: string;
  pregnancies?: Pregnancy[];
  pendingMeeting?: MeetingSource;
  pendingMeetingAppearance?: Appearance;
  pendingMeetingGenetics?: GeneticProfile;
  pendingEncounter?: IntimacyEvent;
  datingProfile?: DatingProfile;
  datingCycle?: DatingCycle;
  local?: LocalSocialState;
  graph?: SocialEdge[];
  unions?: NpcUnion[];
  household?: Household;
  jointTitles?: JointTitle[];
  custody?: Record<string, Custody>;
  adoption?: AdoptionApplication;
  alimony?: AlimonyObligation[];
  pendingDivorce?: PendingDivorceSettlement;
};
export const paidRomanticActivities = ['date', 'dinner', 'movie'] as const;
export type PaidRomanticActivity = typeof paidRomanticActivities[number];
export const dateTiers = ['simple', 'standard', 'premium'] as const;
export type DateTier = typeof dateTiers[number];
export const parentingActivities = ['care', 'read', 'school', 'hobby', 'lesson', 'support', 'future'] as const;
export type IntimacyAction =
  | { type: 'intimacy'; encounter: 'make-love'; person: string }
  | { type: 'intimacy'; encounter: 'hookup' }
  | { type: 'intimacy'; encounter: 'contact-hookup'; person: string }
  | { type: 'intimacy'; encounter: 'threesome'; first: string; second: string };
export type SocialAction =
  | IntimacyAction
  | RelationshipCareAction
  | HouseholdAction
  | ConnectionAction
  | LocalSocialAction
  | { type: 'social-introduction'; person: string }
  | { type: 'meet'; source: 'neighborhood' | 'hobbies' | 'date' | 'app' }
  | { type: 'dating-match'; source: DatingSource; preferences?: DatingPreferences }
  | { type: 'dating-profile'; profile: DatingProfile }
  | ({ type: 'romance'; person: string } & ({ action: 'ask'; venue?: FirstDateVenue } |
    { action: PaidRomanticActivity; tier?: DateTier; film?: string } |
    { action: 'interest' | 'flirt' | 'propose' | 'breakup' | 'divorce' | 'support' | 'future' | 'apologize' }))
  | { type: 'wedding'; person: string; plan: 'civil' | 'gathering' | 'celebration'; requirePrenup?: boolean }
  | { type: 'divorce-settlement'; choice: DivorceSettlementChoice }
  | { type: 'plan-child'; person: string; method: 'family' | 'adoption'; name?: string }
  | { type: 'parent-child'; person: string; action: typeof parentingActivities[number] };
