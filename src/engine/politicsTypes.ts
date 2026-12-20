import type { City, CountryId } from '../data/geography.ts';

export const officeTiers = ['council', 'mayor', 'governor', 'head-of-state'] as const;
export type OfficeTier = typeof officeTiers[number];

export const politicalPlatforms = ['economy', 'welfare', 'law-order', 'green-youth'] as const;
export type PoliticalPlatform = typeof politicalPlatforms[number];

export const campaignBudgets = ['grassroots', 'standard', 'blitz'] as const;
export type CampaignBudget = typeof campaignBudgets[number];

export const campaignStrategies = ['honest', 'populist', 'attack'] as const;
export type CampaignStrategy = typeof campaignStrategies[number];

export const policyFocuses = ['tax-cut', 'healthcare', 'education', 'crime-crackdown', 'green-infra'] as const;
export type PolicyFocus = typeof policyFocuses[number];

export const politicalDilemmaKinds = ['bribe', 'conflict-of-interest', 'crisis', 'impeachment'] as const;
export type PoliticalDilemmaKind = typeof politicalDilemmaKinds[number];

export type PoliticalDilemmaChoice = 'primary' | 'secondary' | 'tertiary';

export type PoliticalEndReason = 'completed' | 'resigned' | 'impeached' | 'emigrated' | 'incarcerated' | 'died';

export type PoliticalOfficeTerm = {
  id: string;
  tier: OfficeTier;
  title: string;
  country: CountryId;
  city: City;
  platform: PoliticalPlatform;
  startYear: number;
  termLength: number;
  yearsServed: number;
  approval: number;
  policiesPassed: number;
  bribesTaken: number;
  salary: number;
  voteShare: number;
  endYear?: number;
  endReason?: PoliticalEndReason;
};

export type PoliticsState = {
  active: PoliticalOfficeTerm | null;
  history: PoliticalOfficeTerm[];
  lastRunYear?: number;
  lastPolicyYear?: number;
  lastRallyYear?: number;
  lastMediaYear?: number;
  scandalCount: number;
  electionsWon: number;
  electionsLost: number;
};

export type PoliticsAction =
  | {
    type: 'politics-run';
    tier: OfficeTier;
    platform: PoliticalPlatform;
    budget: CampaignBudget;
    strategy: CampaignStrategy;
  }
  | { type: 'politics-policy'; focus: PolicyFocus }
  | { type: 'politics-rally' }
  | { type: 'politics-media' }
  | { type: 'politics-resign' }
  | { type: 'politics-dilemma'; dilemma: PoliticalDilemmaKind; choice: PoliticalDilemmaChoice };
