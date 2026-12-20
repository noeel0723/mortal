import { carCategories, carCategoryLabels, carsByCategory } from './data/cars.ts';
import type { CarCategory } from './data/cars.ts';
import { houseCategories, houseCategoryLabels, housesByCategory } from './data/houses.ts';
import type { HouseCategory } from './data/houses.ts';
import { motorcycleCategories, motorcycleCategoryLabels, motorcyclesByCategory } from './data/motorcycles.ts';
import type { MotorcycleCategory } from './data/motorcycles.ts';
import { assetById, assetCatalog, assetKinds, starterHome } from './data/shops.ts';
import type { AssetKind, AssetListing } from './data/shops.ts';
import { countries, countryOf } from './data/geography.ts';
import { giftAssetIssue } from './engine/assetGifts.ts';
import { drivingIssue } from './engine/familyDriving.ts';
import { householdMembers, jointTitle, partnerAssetShare } from './engine/household.ts';
import { petHousingWarning } from './engine/petOwnership.ts';
import { assetActionLabels, assetSaleQuote, currentAssetValue, isCar, isHouse, isMotorcycle, ownedAssets, propertyIssue, propertyQuote, rentalQuote, rentMovingFee, upkeepQuote, vehicleConditionLabel, vehicleConditionTone } from './engine/property.ts';
import type { AssetOperation, OwnedAsset, PropertyAction, VehicleConditionTone } from './engine/property.ts';
import { driveVehicleIssue } from './engine/vehicles.ts';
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
  return assetCatalog.filter((listing) => listing.kind === kind && !listing.legacy);
}

export function realEstateGroups(): { id: HouseCategory; label: string; listings: AssetListing[] }[] {
  return houseCategories.map((id) => ({
    id,
    label: houseCategoryLabels[id],
    listings: housesByCategory(id).flatMap((house) => {
      const listing = assetById.get(house.id);
      return listing && !listing.legacy ? [listing] : [];
    }).sort((a, b) => a.price - b.price),
  }));
}

export function carDealershipGroups(): { id: CarCategory; label: string; listings: AssetListing[] }[] {
  return carCategories.map((id) => ({
    id,
    label: carCategoryLabels[id],
    listings: carsByCategory(id).flatMap((car) => {
      const listing = assetById.get(car.id);
      return listing && !listing.legacy ? [listing] : [];
    }).sort((a, b) => a.price - b.price),
  }));
}

export function motorcycleDealershipGroups(): { id: MotorcycleCategory; label: string; listings: AssetListing[] }[] {
  return motorcycleCategories.map((id) => ({
    id,
    label: motorcycleCategoryLabels[id],
    listings: motorcyclesByCategory(id).flatMap((bike) => {
      const listing = assetById.get(bike.id);
      return listing && !listing.legacy ? [listing] : [];
    }).sort((a, b) => a.price - b.price),
  }));
}

export function ownedListings(life: Life, includeSold = false) {
  return (includeSold ? life.property.owned : ownedAssets(life)).map((item) => ({ ...item, listing: assetById.get(item.id)! }));
}

export function disposalLabel(life: Life, item: Pick<OwnedAsset, 'sale'>) {
  if (!item.sale) return undefined;
  if (item.sale.giftedTo) {
    const recipient = findContact(life, item.sale.giftedTo)?.name;
    return recipient ? `Gifted to ${recipient} in ${item.sale.year}` : `Gifted in ${item.sale.year}`;
  }
  return `Sold in ${item.sale.year}`;
}

export function ownershipDetail(item: ReturnType<typeof ownedListings>[number], residence: string, life?: Life) {
  const price = item.acquisition ? money(item.acquisition.price) : 'Price unknown';
  const disposed = item.sale
    ? (life ? disposalLabel(life, item) : item.sale.giftedTo ? `Gifted in ${item.sale.year}` : `Sold in ${item.sale.year}`)
    : undefined;
  const sourceWord = item.source === 'inheritance' ? 'Inherited' : item.source === 'gift' ? 'Gifted' : 'Purchased';
  return `${sourceWord} in ${item.year} · ${item.city} · ${price}` +
    (disposed ? ` · ${disposed}` : residence === item.ownershipId ? ' · Current home' : '');
}

export function houseRowSummary(life: Life, item: ReturnType<typeof ownedListings>[number]) {
  if (item.sale) {
    return disposalLabel(life, item) ?? `Sold in ${item.sale.year}`;
  }
  if (life.property.residence === item.ownershipId) return 'Current home';
  if (item.rental?.offered) return item.rental.occupied ? 'Rented out' : 'For rent';
  return item.city;
}

export function vehicleRowSummary(life: Life, item: ReturnType<typeof ownedListings>[number]) {
  if (item.sale) {
    return item.sale.giftedTo
      ? (disposalLabel(life, item) ?? `Gifted in ${item.sale.year}`)
      : `Sold in ${item.sale.year} · ${money(item.sale.proceeds)}`;
  }
  const value = money(currentAssetValue(life, item));
  const status = item.needsRepair ? 'Needs repair' : `${item.condition}% (${vehicleConditionLabel(item.condition)})`;
  return `${value} · ${status}`;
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
  const listing = assetById.get(asset.id);
  const kind = listing?.kind;
  if (asset.sale || kind === undefined || kind === 'houses' || listing?.trackOnly) return [];
  return life.social.people.filter((person) => person.alive && person.age >= 15 && life.social.children[person.id]).map((person) => {
    const trained = life.social.children[person.id]!.driving?.includes(kind);
    const motorcycle = kind === 'motorcycles';
    const action: DrivingAction = { type: 'family-driving', person: person.id, asset: asset.ownershipId, mode: trained ? 'lend' : 'teach' };
    return { action, icon: motorcycle ? 'motorcycle' as const : 'car' as const,
      label: trained
        ? (motorcycle ? `Lend Motorcycle to ${person.name}` : `Lend to ${person.name}`)
        : (motorcycle ? `Teach ${person.name} to Ride` : `Teach ${person.name} to Drive`),
      detail: trained
        ? (motorcycle ? 'Lend your motorcycle for a short ride.' : 'Lend the vehicle for a short outing.')
        : (motorcycle ? `Age ${person.age} · Practice riding together before lending.` : `Age ${person.age} · Practice together before lending.`),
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

export type AssetControl = {
  action: PropertyAction;
  label: string;
  icon: Emoji;
  detail?: string;
  issue: string | null;
  confirm?: { title: string; summary: string; costLabel?: string; costValue?: string; conditionText?: string };
};

export function assetDetails(life: Life, asset: OwnedAsset) {
  const house = isHouse(asset);
  const car = isCar(asset);
  const motorcycle = isMotorcycle(asset);
  const rental = asset.rental;
  const title = jointTitle(life, asset.ownershipId);
  const marketValue = currentAssetValue(life, asset);
  const localCountry = countryOf(asset.city);
  const overseas = localCountry !== countryOf(life.character.city);
  const ownership = life.property.residence === asset.ownershipId ? 'Current home' : (disposalLabel(life, asset) ?? 'Owned');
  const yearsOwned = Math.max(0, (asset.sale?.year ?? life.year) - asset.year);
  const yearsText = `${yearsOwned} ${yearsOwned === 1 ? 'year' : 'years'}`;
  const giver = asset.giftedBy ? (findContact(life, asset.giftedBy)?.name ?? asset.giftedBy) : undefined;
  const recipient = asset.sale?.giftedTo ? findContact(life, asset.sale.giftedTo)?.name : undefined;
  const sourceLabel = asset.source === 'inheritance'
    ? (giver ? `Inherited from ${giver}` : 'Family inheritance')
    : asset.source === 'gift'
      ? (giver ? `Gift from ${giver}` : 'Family gift')
      : 'Purchased';
  const conditionInfo: { value: number; label: string; tone: VehicleConditionTone } = {
    value: asset.condition,
    label: vehicleConditionLabel(asset.condition),
    tone: vehicleConditionTone(asset.condition),
  };

  const disposalRows = asset.sale
    ? (asset.sale.giftedTo
      ? [{ label: 'Gifted to', value: recipient ?? 'Former contact' }, { label: 'Year gifted', value: asset.sale.year }]
      : [{ label: 'Sale proceeds', value: money(asset.sale.proceeds) }, { label: 'Transaction fee', value: money(asset.sale.fee) }])
    : [{ label: 'Current market value', value: money(marketValue) }];

  const displayRows = house ? [
    { label: 'Ownership', value: ownership },
    { label: 'Location', value: `${asset.city}, ${countries[localCountry].name}${overseas ? ' · Overseas' : ''}` },
    { label: 'Acquisition year', value: asset.year },
    { label: 'Acquisition country', value: countries[asset.acquisitionCountry ?? countryOf(asset.city)].name },
    { label: asset.source === 'inheritance' ? 'Acquisition source' : asset.source === 'gift' ? 'Gift value' : 'Acquisition price',
      value: asset.source === 'inheritance' ? sourceLabel : asset.acquisition ? money(asset.acquisition.price) : 'Unknown' },
    ...disposalRows,
    ...(title ? [{ label: 'Co-owner', value: findContact(life, title.partner)?.name ?? 'Joint title' },
      { label: 'Your share of value', value: money(marketValue - partnerAssetShare(life, asset.ownershipId, marketValue)) }] : []),
    { label: 'Condition', value: `${asset.condition}%` },
    { label: 'Major improvements', value: asset.improvements },
  ] : [
    { label: 'Acquisition source', value: sourceLabel },
    { label: asset.source === 'inheritance' ? 'Original cost' : asset.source === 'gift' ? 'Gift value' : 'Purchase value',
      value: asset.acquisition ? money(asset.acquisition.price) : (asset.source === 'inheritance' ? 'Inherited' : 'Unknown') },
    ...disposalRows,
    { label: 'Years owned', value: yearsText },
    ...(asset.city !== life.character.city || overseas ? [{ label: 'Location', value: `${asset.city}, ${countries[localCountry].name}${overseas ? ' · Overseas' : ''}` }] : []),
    ...(title ? [{ label: 'Co-owner', value: findContact(life, title.partner)?.name ?? 'Joint title' },
      { label: 'Your share of value', value: money(marketValue - partnerAssetShare(life, asset.ownershipId, marketValue)) }] : []),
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
  const controls: AssetControl[] = asset.sale ? [] : operations.map((operation) => {
    const action = { type: 'manage-asset', id: asset.ownershipId, operation } as const;
    const label = house
      ? (operation === 'sell' ? 'Sell Property' : assetActionLabels[operation])
      : ({ service: 'Service', repair: 'Repair', sell: 'Sell' }[operation as 'service' | 'repair' | 'sell'] ?? assetActionLabels[operation]);
    const upkeep = upkeepQuote(life, asset, operation);
    const proceeds = sale.proceeds - partnerAssetShare(life, asset.ownershipId, sale.proceeds);
    const detail = operation === 'sell' ? `${money(proceeds)} ${title ? 'your proceeds' : 'proceeds'} · ${money(sale.fee)} fee` :
      operation === 'repair' && asset.needsRepair && upkeep ? `${money(upkeep)} · ${motorcycle ? 'Required before riding' : 'Required before driving'}` :
        upkeep ? money(upkeep) :
          operation === 'offer-rental' ? `${money(rentalQuote(life, asset).rent)}/occupied year` : undefined;
    const vehicleNoun = motorcycle ? 'Motorcycle' : 'Vehicle';
    const confirm = !house ? {
      title: operation === 'service' ? `Service ${vehicleNoun}` : operation === 'repair' ? `Repair ${vehicleNoun}` : `Sell ${vehicleNoun}`,
      summary: operation === 'service' ? 'Routine maintenance restores moderate condition and helps prevent breakdowns.' :
        operation === 'repair' ? (asset.needsRepair ?
          (motorcycle ? 'Repair the breakdown damage so this motorcycle can be ridden again.' : 'Repair the breakdown damage so this vehicle can be driven again.') :
          'Comprehensive repair restores major condition and resolves heavy wear.') :
          (motorcycle ? 'Sell this motorcycle at its current market value after transaction fees.' : 'Sell this vehicle at its current market value after transaction fees.'),
      costLabel: operation === 'sell' ? 'Net proceeds' : operation === 'service' ? 'Service cost' : 'Repair cost',
      costValue: operation === 'sell' ? money(proceeds) : money(upkeep),
      conditionText: `${asset.condition}% (${conditionInfo.label})`,
    } : undefined;
    return { action, label, icon: operationIcons[operation], detail, issue: propertyIssue(life, action), confirm };
  });

  if (!asset.sale && (car || motorcycle)) {
    const listing = assetById.get(asset.id);
    const action: PropertyAction = { type: 'drive-vehicle', id: asset.ownershipId };
    controls.unshift({
      action,
      label: motorcycle ? 'Ride' : 'Drive',
      icon: motorcycle ? 'motorcycle' : 'car',
      detail: listing?.trackOnly
        ? 'Take your motorcycle out for a private track session.'
        : motorcycle
          ? 'Take your motorcycle out for a ride.'
          : 'Take your car out for a drive.',
      issue: driveVehicleIssue(life, asset.ownershipId),
    });
  }
  if (!asset.sale && house) {
    const action = { type: 'move-into-home', id: asset.ownershipId } as const;
    controls.unshift({ action, label: 'Move Into Property', icon: 'key',
      detail: [asset.city, petHousingWarning(life, asset.ownershipId)].filter(Boolean).join(' · '), issue: propertyIssue(life, action) });
  }
  const history = [...asset.history].reverse().map(({ year, action, amount, condition }, index) => ({
    key: `${year}-${action}-${index}`,
    label: `${year} · ${action === 'wear' ? 'Unexpected wear' : action === 'borrow' ? 'Family loan' : action === 'gift' ? 'Gifted' : action === 'drive' ? (motorcycle ? 'Ride' : 'Drive') : assetActionLabels[action]}`,
    value: `${amount ? `${money(amount)} · ` : ''}${condition}% condition`,
  }));
  const gift = asset.sale ? null : {
    label: house ? 'Gift Property' : 'Gift',
    detail: `Give this ${house ? 'property' : motorcycle ? 'motorcycle' : 'car'} to family, a partner, or a friend.`,
    issue: giftAssetIssue(life, asset.ownershipId),
  };
  return {
    house,
    conditionInfo,
    displayRows,
    rentalRows,
    controls,
    gift,
    history,
    driving: drivingControls(life, asset),
    household: life.property.residence === asset.ownershipId ? householdRows(life) : [],
  };
}
