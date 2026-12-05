import { assetById, assetCatalog, assetKinds, starterHome } from './data/shops.ts';
import { countries, countryOf } from './data/geography.ts';
import type { AssetKind } from './data/shops.ts';
import { drivingIssue } from './engine/familyDriving.ts';
import { householdMembers, jointTitle, partnerAssetShare } from './engine/household.ts';
import { petHousingWarning } from './engine/petOwnership.ts';
import { assetActionLabels, assetSaleQuote, currentAssetValue, isHouse, ownedAssets, propertyIssue, propertyQuote, rentalQuote, rentMovingFee, upkeepQuote } from './engine/property.ts';
import type { AssetOperation, OwnedAsset, PropertyAction } from './engine/property.ts';
import type { Action, Life } from './engine/types.ts';
import { findContact } from './engine/school.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

export const propertyCategories: Record<AssetKind, { label: string; icon: Emoji }> = {
  houses: { label: 'Houses', icon: 'home' }, cars: { label: 'Cars', icon: 'car' },
  motorcycles: { label: 'Motorcycles', icon: 'motorcycle' },
};

export function shoppingCategory(value?: string) {
  return assetKinds.find((kind) => kind === value);
}

export function listingsFor(kind: AssetKind) {
  return assetCatalog.filter((listing) => listing.kind === kind);
}

export function ownedListings(life: Life, includeSold = false) {
  return (includeSold ? life.property.owned : ownedAssets(life)).map((item) => ({ ...item, listing: assetById.get(item.id)! }));
}

export function ownershipDetail(item: ReturnType<typeof ownedListings>[number], residence: string) {
  const price = item.acquisition ? money(item.acquisition.price) : 'Price unknown';
  return `${item.source === 'gift' ? 'Gifted' : 'Purchased'} in ${item.year} · ${item.city} · ${price}` +
    (item.sale ? ` · Sold in ${item.sale.year}` : residence === item.ownershipId ? ' · Current home' : '');
}

export function residenceLabel(life: Life) {
  const { residence } = life.property;
  if (residence === 'family') return 'Family home';
  if (residence === 'rent') return 'Rented home';
  const asset = life.property.owned.find(({ ownershipId }) => ownershipId === residence);
  return (asset && assetById.get(asset.id)?.name) ?? 'Home';
}

export function householdRows(life: Life) {
  return householdMembers(life).filter(({ person }) => person.city === life.character.city)
    .map(({ person, role }) => ({ key: person.id, label: person.name, value: role }));
}

type DrivingAction = Extract<Action, { type: 'family-driving' }>;
function drivingControls(life: Life, asset: OwnedAsset) {
  const kind = assetById.get(asset.id)?.kind;
  if (asset.sale || kind === undefined || kind === 'houses') return [];
  return life.social.people.filter((person) => person.alive && person.age >= 15 && life.social.children[person.id]).map((person) => {
    const trained = life.social.children[person.id]!.driving?.includes(kind);
    const action: DrivingAction = { type: 'family-driving', person: person.id, asset: asset.ownershipId, mode: trained ? 'lend' : 'teach' };
    return { action, icon: kind === 'cars' ? 'car' as const : 'motorcycle' as const,
      label: trained ? `Lend to ${person.name}` : `Teach ${person.name} to Drive`,
      detail: trained ? 'Lend the vehicle for a short outing.' : `Age ${person.age} · Practice together before lending.`,
      issue: drivingIssue(life, action) };
  });
}

export function housingControls(life: Life) {
  const control = (action: PropertyAction, label: string, icon: Emoji, detail?: string) =>
    ({ action, label, icon, detail, issue: propertyIssue(life, action) });
  const homes = ownedListings(life).filter(({ listing }) => listing.kind === 'houses');
  return [
    control({ type: 'rent-home' }, 'Rent My Own Place', 'exit', [
      `${money(rentMovingFee(life))} in moving costs. Annual rent follows.`, petHousingWarning(life, 'rent'),
    ].filter(Boolean).join(' ')),
    ...life.family.filter(({ alive }) => alive).map((person) => control({ type: 'ask-for-home', parent: person.id },
      `Ask ${person.name} to Buy a Home`, 'gift', `${starterHome.name} · ${money(propertyQuote(life, starterHome).price)}`)),
    ...homes.map(({ listing, city, ownershipId }) => control({ type: 'move-into-home', id: ownershipId },
      `Move Into ${listing.name}`, 'home', [city, petHousingWarning(life, ownershipId)].filter(Boolean).join(' · '))),
  ];
}

const operationIcons: Record<AssetOperation, Emoji> = { maintain: 'vocational', renovate: 'build', service: 'vocational', repair: 'repair',
  sell: 'bank', 'offer-rental': 'key', 'end-rental': 'exit' };

export function assetDetails(life: Life, asset: OwnedAsset) {
  const house = isHouse(asset);
  const rental = asset.rental;
  const title = jointTitle(life, asset.ownershipId);
  const marketValue = currentAssetValue(life, asset);
  const localCountry = countryOf(asset.city);
  const overseas = localCountry !== countryOf(life.character.city);
  const ownership = life.property.residence === asset.ownershipId ? 'Current home' : asset.sale ? `Sold in ${asset.sale.year}` : 'Owned';
  const displayRows = [
    { label: 'Ownership', value: ownership }, { label: 'Location', value: `${asset.city}, ${countries[localCountry].name}${overseas ? ' · Overseas' : ''}` },
    { label: 'Acquisition year', value: asset.year },
    { label: 'Acquisition country', value: countries[asset.acquisitionCountry ?? countryOf(asset.city)].name },
    { label: 'Acquisition price', value: asset.acquisition ? money(asset.acquisition.price) : 'Unknown' },
    ...(asset.sale ? [{ label: 'Sale proceeds', value: money(asset.sale.proceeds) }, { label: 'Transaction fee', value: money(asset.sale.fee) }] :
      [{ label: 'Current market value', value: money(marketValue) }]),
    ...(title ? [{ label: 'Co-owner', value: findContact(life, title.partner)?.name ?? 'Joint title' },
      { label: 'Your share of value', value: money(marketValue - partnerAssetShare(life, asset.ownershipId, marketValue)) }] : []),
    { label: 'Condition', value: `${asset.condition}%` },
    ...(house ? [{ label: 'Major improvements', value: asset.improvements }] : [{ label: 'Reliability', value: `${asset.reliability}%` }]),
  ];
  const rentalRows = rental ? [
    { label: 'Rental status', value: !rental.offered ? 'Off market' : rental.occupied ? 'Tenant occupied last year' : 'Listed for rent' },
    ...(!asset.sale ? [{ label: 'Estimated annual rent', value: money(rentalQuote(life, asset).rent) },
      { label: 'Local rental demand', value: `${rentalQuote(life, asset).demand}/100` }] : []),
    { label: 'Lifetime rent received', value: money(rental.income) }, { label: 'Turnover expenses', value: money(rental.expenses) },
    ...(overseas && rental.offered ? [{ label: 'Rental income source', value: countries[localCountry].name }] : []),
    { label: 'Vacant years listed', value: rental.vacancies },
  ] : [];
  const sale = assetSaleQuote(life, asset);
  const operations: AssetOperation[] = house ? ['maintain', 'renovate', rental?.offered ? 'end-rental' : 'offer-rental', 'sell'] : ['service', 'repair', 'sell'];
  const controls = asset.sale ? [] : operations.map((operation) => {
    const action = { type: 'manage-asset', id: asset.ownershipId, operation } as const;
    const label = operation === 'sell' ? house ? 'Sell Property' : 'Sell Vehicle' : assetActionLabels[operation];
    const upkeep = upkeepQuote(life, asset, operation);
    const proceeds = sale.proceeds - partnerAssetShare(life, asset.ownershipId, sale.proceeds);
    const detail = operation === 'sell' ? `${money(proceeds)} ${title ? 'your proceeds' : 'proceeds'} · ${money(sale.fee)} fee` : upkeep ? money(upkeep) :
      operation === 'offer-rental' ? `${money(rentalQuote(life, asset).rent)}/occupied year` : undefined;
    return { action: action as PropertyAction, label, icon: operationIcons[operation], detail, issue: propertyIssue(life, action) };
  });
  if (!asset.sale && house) {
    const action = { type: 'move-into-home', id: asset.ownershipId } as const;
    controls.unshift({ action, label: 'Move Into Property', icon: 'key',
      detail: [asset.city, petHousingWarning(life, asset.ownershipId)].filter(Boolean).join(' · '), issue: propertyIssue(life, action) });
  }
  const history = [...asset.history].reverse().map(({ year, action, amount, condition }, index) => ({
    key: `${year}-${action}-${index}`, label: `${year} · ${action === 'wear' ? 'Unexpected wear' : action === 'borrow' ? 'Family loan' : assetActionLabels[action]}`,
    value: `${amount ? `${money(amount)} · ` : ''}${condition}% condition`,
  }));
  return { displayRows, rentalRows, controls, history, driving: drivingControls(life, asset),
    household: life.property.residence === asset.ownershipId ? householdRows(life) : [] };
}
