export const luxuryAssetKinds = ['yacht', 'jet'] as const;
export type LuxuryAssetKind = typeof luxuryAssetKinds[number];

export const partyThemes = ['mansion-soiree', 'yacht-deck', 'celebrity-afterparty'] as const;
export type PartyTheme = typeof partyThemes[number];

export const partyAudiences = ['friends', 'fwb-vip', 'high-society'] as const;
export type PartyAudience = typeof partyAudiences[number];

export const jetDestinations = ['monaco', 'maldives', 'aspen', 'tokyo', 'santorini'] as const;
export type JetDestination = typeof jetDestinations[number];

export type OwnedLuxuryAsset = {
  id: string;
  catalogId: string;
  kind: LuxuryAssetKind;
  name: string;
  purchaseYear: number;
  purchasePrice: number; // cents
  condition: number; // 0-100
  soldYear?: number;
  saleProceeds?: number;
};

export type LuxuryState = {
  assets: OwnedLuxuryAsset[];
  partiesHosted: number;
  jetTripsTaken: number;
  lastPartyYear?: number;
  lastJetTripYear?: number;
  lastMaintainYear?: number;
};

export type LuxuryAction =
  | { type: 'luxury-buy'; catalogId: string }
  | { type: 'luxury-maintain'; id: string }
  | { type: 'luxury-sell'; id: string }
  | { type: 'luxury-party'; theme: PartyTheme; audience: PartyAudience }
  | { type: 'luxury-jet-trip'; destination: JetDestination; companionId?: string };
