import { useState } from 'react';
import {
  jetDestinationSpecs,
  luxuryById,
  luxuryCatalog,
  partyAudienceLabels,
  partyThemeSpecs,
} from '../src/data/luxury';
import {
  activeLuxuryAssets,
  jetTripCompanions,
  luxuryActionIssue,
  luxuryAssetValue,
  luxuryCatalogPrice,
  luxuryFleetPrestige,
  luxuryFleetValue,
  luxuryJetTripCost,
  luxuryPartyCost,
  luxuryUpkeepCost,
} from '../src/engine/luxury';
import {
  jetDestinations,
  partyAudiences,
  partyThemes,
} from '../src/engine/luxuryTypes';
import type {
  JetDestination,
  OwnedLuxuryAsset,
  PartyAudience,
  PartyTheme,
} from '../src/engine/luxuryTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { LuxuryArt } from './luxuryArtwork';
import { CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const luxuryPageTitles = {
  luxury: 'Luxury Lifestyle',
} as const;

export function LuxuryPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [buyId, setBuyId] = useState<string | null>(null);
  const [manageAsset, setManageAsset] = useState<OwnedLuxuryAsset | null>(null);
  const [partyOpen, setPartyOpen] = useState(false);
  const [partyTheme, setPartyTheme] = useState<PartyTheme>('mansion-soiree');
  const [partyAudience, setPartyAudience] = useState<PartyAudience>('friends');
  const [jetOpen, setJetOpen] = useState(false);
  const [jetDest, setJetDest] = useState<JetDestination>('monaco');
  const [jetCompanion, setJetCompanion] = useState<string>('');

  const owned = activeLuxuryAssets(life);
  const ownedYachts = owned.filter((a) => a.kind === 'yacht');
  const ownedJets = owned.filter((a) => a.kind === 'jet');
  const fleetVal = luxuryFleetValue(life);
  const prestige = luxuryFleetPrestige(life);
  const state = life.luxury;

  const yachts = luxuryCatalog.filter((item) => item.kind === 'yacht');
  const jets = luxuryCatalog.filter((item) => item.kind === 'jet');
  const buySpec = buyId ? luxuryById.get(buyId) ?? null : null;
  const buyIssue = buySpec ? luxuryActionIssue(life, { type: 'luxury-buy', catalogId: buySpec.id }) : null;
  const partyIssue = luxuryActionIssue(life, { type: 'luxury-party', theme: partyTheme, audience: partyAudience });
  const jetIssue = luxuryActionIssue(life, {
    type: 'luxury-jet-trip',
    destination: jetDest,
    ...(jetCompanion ? { companionId: jetCompanion } : {}),
  });
  const companions = jetTripCompanions(life);

  return <>
    <CatalogProfile
      life={life}
      label="Luxury Lifestyle overview"
      title="Luxury Lifestyle"
      icon="gem"
      detail={owned.length ? `${owned.length} fleet ${owned.length === 1 ? 'asset' : 'assets'} · ${money(fleetVal)}` : 'Yachts, Private Jets & VIP Parties'}
      category="Luxury"
      description="Acquire yachts and private jets, host exclusive parties, and fly private around the world."
      details={<Rows items={[
        { label: 'Yachts owned', value: ownedYachts.length },
        { label: 'Private jets owned', value: ownedJets.length },
        { label: 'Fleet valuation', value: money(fleetVal) },
        { label: 'Prestige boost', value: `+${prestige} Dating/FWB attraction` },
        { label: 'VIP parties hosted', value: state?.partiesHosted ?? 0 },
        { label: 'Private jet trips', value: state?.jetTripsTaken ?? 0 },
      ]} />}
    />

    <PageGroup title="VIP Experiences">
      <MenuRow
        icon="party"
        title="Throw a VIP Party"
        detail={state?.lastPartyYear === life.year ? 'Hosted a party this year.' : 'Mansion soirée, yacht deck bash, or celebrity afterparty.'}
        opensDialog
        disabled={busy || life.character.age < 18}
        onClick={() => { clearMessage(); setPartyOpen(true); }}
      />
      <MenuRow
        icon="vacation"
        title="Private Jet Getaway"
        detail={ownedJets.length === 0
          ? 'Own a Private Jet to unlock.'
          : state?.lastJetTripYear === life.year
            ? 'Took a jet getaway this year.'
            : 'Fly private to Monaco, Maldives, Aspen, Tokyo, or Santorini.'}
        opensDialog
        disabled={busy || ownedJets.length === 0 || life.character.age < 18}
        onClick={() => { clearMessage(); setJetOpen(true); }}
      />
    </PageGroup>

    {owned.length > 0 && (
      <PageGroup title="Owned Fleet">
        {owned.map((item) => (
          <MenuRow
            key={item.id}
            avatar={<LuxuryArt catalogId={item.catalogId} />}
            title={item.name}
            detail={`Bought ${item.purchaseYear} · Upkeep ${money(luxuryUpkeepCost(life, item))}/yr`}
            value={money(luxuryAssetValue(life, item))}
            opensDialog
            onClick={() => { clearMessage(); setManageAsset(item); }}
          >
            <PageMeter label="Condition" value={item.condition} tone="metric" />
          </MenuRow>
        ))}
      </PageGroup>
    )}

    <PageGroup title="Yachts & Watercraft">
      {yachts.map((spec) => {
        const price = luxuryCatalogPrice(life, spec.id);
        return (
          <MenuRow
            key={spec.id}
            avatar={<LuxuryArt catalogId={spec.id} />}
            title={spec.name}
            detail={spec.shortDesc}
            value={money(price)}
            opensDialog
            disabled={busy}
            onClick={() => { clearMessage(); setBuyId(spec.id); }}
          />
        );
      })}
    </PageGroup>

    <PageGroup title="Private Jets">
      {jets.map((spec) => {
        const price = luxuryCatalogPrice(life, spec.id);
        return (
          <MenuRow
            key={spec.id}
            avatar={<LuxuryArt catalogId={spec.id} />}
            title={spec.name}
            detail={spec.shortDesc}
            value={money(price)}
            opensDialog
            disabled={busy}
            onClick={() => { clearMessage(); setBuyId(spec.id); }}
          />
        );
      })}
    </PageGroup>

    <Feedback error={problem} />

    {buySpec && (
      <DetailDialog
        title={buySpec.name}
        description={buySpec.shortDesc}
        eventCategory={buySpec.kind === 'yacht' ? 'Yachts' : 'Private Jets'}
        titleIcon={<Icon name={buySpec.icon} />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={() => setBuyId(null)}
      >
        <div className="product-preview-stage">
          <LuxuryArt catalogId={buySpec.id} size="large" />
        </div>
        <Rows items={[
          { label: 'Purchase price', value: money(luxuryCatalogPrice(life, buySpec.id)) },
          { label: 'Annual upkeep', value: `${money(luxuryUpkeepCost(life, { id: '', catalogId: buySpec.id, kind: buySpec.kind, name: buySpec.name, purchaseYear: life.year, purchasePrice: 100, condition: 100 }))}/yr` },
          { label: 'Prestige boost', value: `+${buySpec.prestige} luxury tier` },
        ]} />
        {buyIssue && <p className="healthcare-hint" role="status">{buyIssue}</p>}
        <Button
          kind="primary"
          disabled={busy || !!buyIssue}
          onClick={() => void dispatch({ type: 'luxury-buy', catalogId: buySpec.id }).then((ok) => { if (ok) setBuyId(null); })}
        >
          Purchase {buySpec.kind === 'yacht' ? 'Yacht' : 'Private Jet'}
        </Button>
      </DetailDialog>
    )}

    {manageAsset && (() => {
      const current = owned.find((a) => a.id === manageAsset.id);
      if (!current) return null;
      const maintainIssue = luxuryActionIssue(life, { type: 'luxury-maintain', id: current.id });
      const resale = luxuryAssetValue(life, current);
      return (
        <DetailDialog
          title={current.name}
          description={`Acquired in ${current.purchaseYear} · Condition ${current.condition}%`}
          eventCategory="Luxury Fleet"
          titleIcon={<Icon name={current.kind === 'yacht' ? 'yacht' : 'vacation'} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={() => setManageAsset(null)}
        >
          <div className="product-preview-stage">
            <LuxuryArt catalogId={current.catalogId} size="large" />
          </div>
          <Rows items={[
            { label: 'Estimated value', value: money(resale) },
            { label: 'Condition', value: `${current.condition}%` },
            { label: 'Annual upkeep', value: `${money(luxuryUpkeepCost(life, current))}/yr` },
          ]} />
          {maintainIssue && <p className="healthcare-hint" role="status">{maintainIssue}</p>}
          <div className="action-stack">
            <Button
              kind="primary"
              disabled={busy || !!maintainIssue}
              onClick={() => void dispatch({ type: 'luxury-maintain', id: current.id }).then((ok) => { if (ok) setManageAsset(null); })}
            >
              Service &amp; Refurbish
            </Button>
            <Button
              kind="plain"
              disabled={busy}
              onClick={() => void dispatch({ type: 'luxury-sell', id: current.id }).then((ok) => { if (ok) setManageAsset(null); })}
            >
              Sell for {money(resale)}
            </Button>
          </div>
        </DetailDialog>
      );
    })()}

    {partyOpen && (
      <DetailDialog
        title="Throw a VIP Party"
        description="Choose a venue theme and guest list."
        eventCategory="Luxury"
        titleIcon={<Icon name="party" />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={() => setPartyOpen(false)}
      >
        <form
          className="activity-form field-grid"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && !partyIssue) {
              void dispatch({ type: 'luxury-party', theme: partyTheme, audience: partyAudience }).then((ok) => {
                if (ok) setPartyOpen(false);
              });
            }
          }}
        >
          <label>
            Theme
            <select value={partyTheme} onChange={(e) => setPartyTheme(e.target.value as PartyTheme)}>
              {partyThemes.map((id) => (
                <option key={id} value={id}>{partyThemeSpecs[id].title}</option>
              ))}
            </select>
          </label>
          <label>
            Guest list
            <select value={partyAudience} onChange={(e) => setPartyAudience(e.target.value as PartyAudience)}>
              {partyAudiences.map((id) => (
                <option key={id} value={id}>{partyAudienceLabels[id]}</option>
              ))}
            </select>
          </label>
          <Rows items={[
            { label: 'Details', value: partyThemeSpecs[partyTheme].shortDesc },
            { label: 'Estimated cost', value: money(luxuryPartyCost(life, partyTheme)) },
          ]} />
          {partyIssue && <p className="healthcare-hint" role="status">{partyIssue}</p>}
          <Button type="submit" kind="primary" disabled={busy || !!partyIssue}>
            Host Party
          </Button>
        </form>
      </DetailDialog>
    )}

    {jetOpen && (
      <DetailDialog
        title="Private Jet Getaway"
        description="Pick a destination and who flies with you."
        eventCategory="Luxury"
        titleIcon={<Icon name="vacation" />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={() => setJetOpen(false)}
      >
        <form
          className="activity-form field-grid"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && !jetIssue) {
              void dispatch({
                type: 'luxury-jet-trip',
                destination: jetDest,
                ...(jetCompanion ? { companionId: jetCompanion } : {}),
              }).then((ok) => { if (ok) setJetOpen(false); });
            }
          }}
        >
          <label>
            Destination
            <select value={jetDest} onChange={(e) => setJetDest(e.target.value as JetDestination)}>
              {jetDestinations.map((id) => (
                <option key={id} value={id}>{jetDestinationSpecs[id].name}</option>
              ))}
            </select>
          </label>
          <label>
            Companion
            <select value={jetCompanion} onChange={(e) => setJetCompanion(e.target.value)}>
              <option value="">Fly Solo</option>
              {companions.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
          </label>
          <Rows items={[
            { label: 'Experience', value: jetDestinationSpecs[jetDest].vibe },
            { label: 'Fuel & flight ops', value: money(luxuryJetTripCost(life, jetDest)) },
          ]} />
          {jetIssue && <p className="healthcare-hint" role="status">{jetIssue}</p>}
          <Button type="submit" kind="primary" disabled={busy || !!jetIssue}>
            Take Off
          </Button>
        </form>
      </DetailDialog>
    )}
  </>;
}
