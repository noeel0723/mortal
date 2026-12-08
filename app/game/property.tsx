import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ActionButton, DataRow, Heading, Page, Section, shared } from '../../src/components/ui';
import { DetailModal } from '../../src/components/detailModal';
import { VehicleArtwork } from '../../src/components/vehicleArtwork';
import { carCategoryLabels } from '../../src/data/cars';
import { assetKinds } from '../../src/data/shops';
import type { AssetKind, AssetListing } from '../../src/data/shops';
import { propertyIssue, propertyQuote, vehicleConditionLabel, vehicleConditionTone } from '../../src/engine/property';
import type { VehicleConditionTone } from '../../src/engine/property';
import type { Action } from '../../src/engine/types';
import { money } from '../../src/i18n/en';
import { assetDetails, carDealershipGroups, householdRows, housingControls, listingsFor, ownedListings, ownershipDetail, propertyCategories, residenceLabel, vehicleRowSummary } from '../../src/propertyView';
import type { AssetControl } from '../../src/propertyView';
import { useGame } from '../../src/stores/game';
import { colors, radius, space } from '../../src/theme/tokens';

const conditionColors: Record<VehicleConditionTone, string> = {
  excellent: '#2f9e66',
  good: '#65b867',
  fair: '#e0a83b',
  poor: '#e0763b',
  critical: '#d64545',
};

function ConditionBar({ value }: { value: number }) {
  const tone = vehicleConditionTone(value);
  const label = vehicleConditionLabel(value);
  return <View style={styles.conditionBox}>
    <View style={styles.conditionHead}>
      <Text style={styles.conditionLabel}>Condition</Text>
      <Text style={styles.conditionValue}>{value}% · {label}</Text>
    </View>
    <View style={styles.conditionTrack}>
      <View style={[styles.conditionFill, { width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: conditionColors[tone] }]} />
    </View>
  </View>;
}

export default function Property() {
  const { mode, ownership } = useLocalSearchParams<{ mode?: string; ownership?: string }>();
  const { slot, busy, dispatch } = useGame();
  const [category, setCategory] = useState<AssetKind>();
  const [selected, setSelected] = useState<AssetListing>();
  const [confirm, setConfirm] = useState<AssetControl | { label: string; detail?: string; action: Action } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  if (!slot) return null;
  const { life } = slot;
  const assets = () => router.dismissTo('/game/assets');

  const holding = ownership ? ownedListings(life, true).find(({ ownershipId }) => ownershipId === ownership) : undefined;
  if (holding) {
    const details = assetDetails(life, holding);
    const confirmInfo = confirm && 'confirm' in confirm ? confirm.confirm : undefined;
    return <Page inGame>
      <Heading title={holding.listing.name} back={() => router.canGoBack() ? router.back() : assets()} />
      <VehicleArtwork listing={holding.listing} large />
      <Section title={details.house ? 'Asset Details' : 'Vehicle Details'}>
        {details.displayRows.map((row) => <DataRow key={row.label} {...row} />)}
        {!details.house && <ConditionBar value={details.conditionInfo.value} />}
      </Section>
      {details.household.length > 0 && <Section title="Household">
        {details.household.map(({ key, ...row }) => <DataRow key={key} {...row} />)}
      </Section>}
      {details.controls.length > 0 && <Section title={details.house ? 'Manage' : 'Actions'}>
        {details.controls.map((item) => {
          const immediate = item.action.type === 'drive-vehicle';
          return <ActionButton key={item.label} icon={item.icon} label={item.label} detail={item.issue ?? item.detail}
            disabled={busy || !!item.issue} onPress={() => immediate ? void dispatch(item.action) : setConfirm(item)} />;
        })}
      </Section>}
      {details.driving.length > 0 && <Section title="Family Drivers">
        {details.driving.map((item) => <ActionButton key={item.action.person} icon={item.icon} label={item.label} detail={item.issue ?? item.detail}
          disabled={busy || !!item.issue} onPress={() => item.action.mode === 'teach' ? void dispatch(item.action) : setConfirm(item)} />)}
      </Section>}
      {details.rentalRows.length > 0 && <Section title="Rental">{details.rentalRows.map((row) => <DataRow key={row.label} {...row} />)}</Section>}
      {details.history.length > 0 && <Section title="Ownership History">
        {!details.house ? <>
          <ActionButton icon="history" label={showHistory ? 'Hide Ownership History' : `View Ownership History (${details.history.length})`}
            onPress={() => setShowHistory((open) => !open)} />
          {showHistory && details.history.map(({ key, ...row }) => <DataRow key={key} {...row} />)}
        </> : details.history.map(({ key, ...row }) => <DataRow key={key} {...row} />)}
      </Section>}
      {confirm && <DetailModal title={confirmInfo?.title ?? confirm.label} open onDismiss={() => setConfirm(null)}>
        {confirmInfo ? <>
          <DataRow label="Vehicle" value={holding.listing.name} />
          {confirmInfo.conditionText && <DataRow label="Current condition" value={confirmInfo.conditionText} />}
          {confirmInfo.costLabel && confirmInfo.costValue && <DataRow label={confirmInfo.costLabel} value={confirmInfo.costValue} />}
          <Text style={shared.body}>{confirmInfo.summary}</Text>
        </> : <Text style={shared.body}>{holding.listing.name}{confirm.detail ? ` · ${confirm.detail}` : ''}</Text>}
        <ActionButton icon="accept" label="Confirm" disabled={busy} onPress={() => {
          setConfirm(null);
          void dispatch(confirm.action);
        }} />
        <ActionButton icon="decline" variant="plain" label="Cancel" disabled={busy} onPress={() => setConfirm(null)} />
      </DetailModal>}
    </Page>;
  }

  const household = householdRows(life);
  if (mode === 'hub') {
    const ownedHouses = ownedListings(life).filter(({ listing }) => listing.kind === 'houses').length;
    const ownedVehicles = ownedListings(life).filter(({ listing }) => listing.kind !== 'houses').length;
    return <Page inGame>
      <Heading title="Properties" back={assets} />
      <Section title="Manage">
        <ActionButton icon="home" label="Housing" detail={ownedHouses ? `${ownedHouses} owned · ${residenceLabel(life)}` : residenceLabel(life)}
          onPress={() => router.push({ pathname: '/game/property', params: { mode: 'housing' } })} />
        <ActionButton icon="car" label="Vehicles" detail={ownedVehicles ? `${ownedVehicles} owned` : 'Manage your owned vehicles.'}
          onPress={() => router.push({ pathname: '/game/property', params: { mode: 'vehicles' } })} />
        <ActionButton icon="history" label="Ownership History" detail="Review current and past assets."
          onPress={() => router.push({ pathname: '/game/property', params: { mode: 'history' } })} />
      </Section>
    </Page>;
  }

  if (mode === 'housing') {
    const ownedHouses = ownedListings(life).filter(({ listing }) => listing.kind === 'houses');
    return <Page inGame>
      <Heading title="Housing" back={() => router.canGoBack() ? router.back() : assets()} />
      <DataRow label="Where you live" value={residenceLabel(life)} />
      {household.length > 0 && <Section title="Household">
        {household.map(({ key, ...row }) => <DataRow key={key} {...row} />)}
      </Section>}
      <Section title="Moving Out">
        {housingControls(life).map((item) => <ActionButton key={item.label} label={item.label} icon={item.icon}
          detail={item.issue ?? item.detail} disabled={busy || !!item.issue} onPress={() => void dispatch(item.action)} />)}
      </Section>
      <Section title="Owned Houses">
        {ownedHouses.length ? ownedHouses.map((item) =>
          <ActionButton key={item.ownershipId} icon={propertyCategories.houses.icon} label={item.listing.name}
            leading={<VehicleArtwork listing={item.listing} />} detail={ownershipDetail(item, life.property.residence)}
            onPress={() => router.push({ pathname: '/game/property', params: { mode: 'housing', ownership: item.ownershipId } })} />) :
          <Text style={shared.body}>No owned houses.</Text>}
      </Section>
    </Page>;
  }

  if (mode === 'owned' || mode === 'properties' || mode === 'vehicles' || mode === 'history') {
    const owned = ownedListings(life, mode === 'history').filter(({ listing }) =>
      mode === 'properties' ? listing.kind === 'houses' : mode === 'vehicles' ? listing.kind !== 'houses' : true);
    const title = mode === 'properties' ? 'Properties' : mode === 'vehicles' ? 'Vehicles' : mode === 'history' ? 'Ownership History' : 'Owned Assets';
    return <Page inGame>
      <Heading title={title} back={() => mode === 'history' && router.canGoBack() ? router.back() : assets()} />
      {owned.length ? assetKinds.map((kind) => {
        const items = owned.filter(({ listing }) => listing.kind === kind);
        return items.length ? <Section key={kind} title={propertyCategories[kind].label}>{items.map((item) =>
          <ActionButton key={item.ownershipId} icon={propertyCategories[kind].icon} label={item.listing.name}
            leading={<VehicleArtwork listing={item.listing} />}
            detail={kind === 'houses' ? ownershipDetail(item, life.property.residence) : vehicleRowSummary(life, item)}
            onPress={() => router.push({ pathname: '/game/property', params: { mode, ownership: item.ownershipId } })} />)}</Section> : null;
      }) : <Text style={shared.body}>{mode === 'vehicles' ? 'You do not own any vehicles yet.' : 'You do not own any houses or vehicles yet.'}</Text>}
      {mode !== 'history' && <ActionButton icon="history" label="View Ownership History"
        onPress={() => router.push({ pathname: '/game/property', params: { mode: 'history' } })} />}
    </Page>;
  }

  if (selected) {
    const action = { type: 'buy-asset', id: selected.id } as const;
    const issue = propertyIssue(life, action);
    const price = propertyQuote(life, selected).price;
    return <Page key={selected.id} inGame>
      <Heading title={selected.name} back={() => setSelected(undefined)} />
      <VehicleArtwork listing={selected} large />
      <Text style={shared.body}>{selected.description ?? selected.detail}</Text>
      {selected.kind === 'cars' && <Section title="Details">
        {selected.category && <DataRow label="Category" value={carCategoryLabels[selected.category]} />}
        <DataRow label="Type" value={selected.detail} />
        <DataRow label="Condition" value="100% · Excellent" />
        <DataRow label="Purchase price" value={money(price)} />
      </Section>}
      <ActionButton icon="cart" label={`Buy · ${money(price)}`} detail={issue ?? 'Pay from your current balance.'}
        disabled={busy || !!issue} onPress={() => void dispatch(action)} />
    </Page>;
  }

  if (category === 'cars') {
    return <Page key="cars" inGame>
      <Heading title="Car Dealership" back={() => setCategory(undefined)} />
      {carDealershipGroups().map((group) => <Section key={group.id} title={group.label}>
        {group.listings.map((listing) => <ActionButton key={listing.id} icon="car" label={listing.name}
          detail={`${listing.detail} · ${money(propertyQuote(life, listing).price)}`}
          leading={<VehicleArtwork listing={listing} />} onPress={() => setSelected(listing)} />)}
      </Section>)}
    </Page>;
  }

  if (category) return <Page key={category} inGame>
    <Heading title={propertyCategories[category].label} back={() => setCategory(undefined)} />
    <Section title={`${listingsFor(category).length} listings`}>
      {listingsFor(category).map((listing) => <ActionButton key={listing.id} icon={propertyCategories[category].icon}
        label={listing.name} detail={money(propertyQuote(life, listing).price)} leading={<VehicleArtwork listing={listing} />} onPress={() => setSelected(listing)} />)}
    </Section>
  </Page>;

  return <Page inGame>
    <Heading title="Shopping" back={assets} />
    <Section title="Browse">
      <ActionButton icon="car" label="Cars" detail="Car Dealership · Economy, Utility, Luxury, and Sports." onPress={() => setCategory('cars')} />
      <ActionButton icon="motorcycle" label="Motorcycles" detail={`${listingsFor('motorcycles').length} listings`} onPress={() => setCategory('motorcycles')} />
      <ActionButton icon="home" label="Real Estate" detail={`${listingsFor('houses').length} listings`} onPress={() => setCategory('houses')} />
    </Section>
  </Page>;
}

const styles = StyleSheet.create({
  conditionBox: { gap: space.xs, paddingTop: space.xs },
  conditionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  conditionLabel: { color: colors.muted, fontSize: 13 },
  conditionValue: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  conditionTrack: { height: 8, backgroundColor: colors.line, borderRadius: radius.pill, overflow: 'hidden' },
  conditionFill: { height: '100%', borderRadius: radius.pill },
});
