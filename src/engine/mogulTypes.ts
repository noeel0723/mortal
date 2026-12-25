export const mogulStudioKinds = ['film-studio', 'record-label', 'talent-agency'] as const;
export type MogulStudioKind = typeof mogulStudioKinds[number];

export const mogulProjectTiers = ['indie', 'mainstream', 'blockbuster'] as const;
export type MogulProjectTier = typeof mogulProjectTiers[number];

export type SignedTalent = {
  id: string;
  name: string;
  role: string;
  talentRating: number; // 50-98
  starPower: number; // 30-98
  annualFee: number; // cents/yr salary or guarantee
  signedYear: number;
};

export type MogulProduction = {
  id: string;
  year: number;
  title: string;
  tier: MogulProjectTier;
  leadTalent: string;
  budget: number;
  grossRevenue: number;
  netProfit: number;
  reception: number; // 0-100
  awardWon: boolean;
};

export type MogulStudio = {
  id: string;
  kind: MogulStudioKind;
  name: string;
  foundedYear: number;
  reputation: number; // 0-100
  valuation: number; // cents
  roster: SignedTalent[];
  productions: MogulProduction[];
  awards: number;
  lifetimeProfit: number;
  active: boolean;
  lastRecruitYear?: number;
  lastProjectYear?: number;
  soldYear?: number;
  saleProceeds?: number;
};

export type MogulState = {
  studio: MogulStudio | null;
  history: MogulStudio[];
};

export type MogulAction =
  | { type: 'mogul-found'; kind: MogulStudioKind; name: string }
  | { type: 'mogul-sign-talent' }
  | { type: 'mogul-drop-talent'; talentId: string }
  | { type: 'mogul-greenlight'; tier: MogulProjectTier; title: string; talentId: string }
  | { type: 'mogul-sell' };
