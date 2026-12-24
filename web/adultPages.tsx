import { useState } from 'react';
import {
  adultMinimumAge,
  afterHoursVenueSpecs,
  allureStyleSpecs,
  creatorPostSpecs,
  creatorTierSpecs,
  fwbRuleSpecs,
  intimacySpotSpecs,
  intimacyStyleSpecs,
  sugarRoleSpecs,
  vipVenueSpecs,
} from '../src/data/adultLife';
import {
  activeAllureBonus,
  activeFwbFor,
  activeFwbList,
  activeSugarFor,
  activeSugarList,
  adultActionIssue,
  afterHoursCost,
  allureStyleCost,
  creatorPostCost,
  discoveredStyleFor,
  eligibleFwbContacts,
  eligibleTrioContacts,
  estimatedCreatorAnnualRevenue,
  fwbCohabitCost,
  fwbGetawayCost,
  fwbProposeIssue,
  projectedAdultIncome,
  sugarDateCost,
  sugarGiftCost,
  unlockedIntimacySpots,
  vipVenueCost,
} from '../src/engine/adultLife';
import {
  afterHoursVenues,
  allureStyles,
  creatorPostKinds,
  creatorSubscriptionTiers,
  fwbRules,
  intimacyStyles,
  sugarRoles,
  vipVenues,
} from '../src/engine/adultTypes';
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
} from '../src/engine/adultTypes';
import { isActiveRomance, romanceFor } from '../src/engine/love';
import { barrierFee } from '../src/engine/reproductiveHealth';
import { findContact } from '../src/engine/school';
import type { Contact, Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Portrait } from './portraits';
import { Button, Feedback, Icon, Rows } from './ui';

export const adultPageTitles = {
  'adult-hub': 'After Dark (21+)',
} as const;

type AdultDialog =
  | { kind: 'fwb-manage'; personId: string }
  | { kind: 'fwb-rules'; personId: string }
  | { kind: 'fwb-new' }
  | { kind: 'trio' }
  | { kind: 'after-hours' }
  | { kind: 'vip' }
  | { kind: 'allure' }
  | { kind: 'creator-start' }
  | { kind: 'creator-manage' }
  | { kind: 'creator-tier' }
  | { kind: 'creator-close' }
  | { kind: 'sugar-start' }
  | { kind: 'sugar-manage'; personId: string };

/** Compact 21+ FWB, Partner Spicy Night & Sugar shortcut section rendered directly inside PersonPage. */
export function PersonAdultSection({ life, person }: { life: Life; person: Contact }) {
  const { busy, dispatch, problem, clearMessage, mature } = useGame();
  const [modal, setModal] = useState<'propose' | 'fwb' | 'fwb-rules' | 'fwb-cohabit' | 'spicy' | 'sugar' | null>(null);
  const [rule, setRule] = useState<FwbRule>('no-strings');
  const [protection, setProtection] = useState<'barrier' | 'no-barrier'>('barrier');
  const [style, setStyle] = useState<IntimacyStyleId>('wild-passionate');
  const [spot, setSpot] = useState<IntimacySpotId>('bedroom');

  if (!mature || life.character.age < adultMinimumAge || person.age < adultMinimumAge || !person.alive) return null;

  const fwb = activeFwbFor(life, person.id);
  const sugar = activeSugarFor(life, person.id);
  const isRomPartner = isActiveRomance(romanceFor(life, person.id));
  const canPropose = !fwb && !sugar && !fwbProposeIssue(life, person);
  if (!fwb && !sugar && !isRomPartner && !canPropose) return null;

  const unlockedSpots = unlockedIntimacySpots(life);
  const knownPref = discoveredStyleFor(life, person.id);
  const safeSpot: IntimacySpotId = unlockedSpots.includes(spot) ? spot : 'bedroom';
  const canInteract = canOpenCatalogDetails(life) && !life.character.causeOfDeath;
  const open = (next: typeof modal) => { clearMessage(); setModal(next); };
  const close = () => setModal(null);

  return (
    <>
      <PageGroup title="After Dark (21+)">
        {fwb && (
          <MenuRow
            icon="fire"
            title={`FWB · ${fwbRuleSpecs[fwb.rule].label}`}
            detail={fwb.livingTogether
              ? `Living together · ${fwb.livingTogether.host === 'player' ? `You cover ${money(fwbCohabitCost(life))}/yr` : `${person.name} covers expenses`}`
              : `${fwb.encounters} ${fwb.encounters === 1 ? 'encounter' : 'encounters'}`}
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => { setRule(fwb.rule); open('fwb'); }}
          >
            <PageMeter label="Chemistry" value={fwb.chemistry} tone="metric" />
            <PageMeter label="Catching Feelings" value={fwb.attachment} tone="inverse" />
          </MenuRow>
        )}
        {fwb && (
          fwb.livingTogether ? (
            <MenuRow
              icon="home"
              title="Living Together (FWB)"
              detail={fwb.livingTogether.host === 'player'
                ? `Hosting since ${fwb.livingTogether.sinceYear} · You cover ${money(fwbCohabitCost(life))}/yr`
                : `Hosted since ${fwb.livingTogether.sinceYear} · ${person.name} covers all expenses`}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open('fwb-cohabit')}
            />
          ) : (
            <MenuRow
              icon="home"
              title="Invite to Live Together (FWB)"
              detail={adultActionIssue(life, { type: 'fwb-cohabit-start', person: person.id })
                ?? `Move in during FWB · You cover ${money(fwbCohabitCost(life))}/yr`}
              disabled={!canInteract || busy || !!adultActionIssue(life, { type: 'fwb-cohabit-start', person: person.id })}
              onClick={() => void dispatch({ type: 'fwb-cohabit-start', person: person.id })}
            />
          )
        )}
        {isRomPartner && (
          <MenuRow
            icon="fire"
            title="Spicy Night (21+)"
            detail={knownPref
              ? `Favorite vibe: ${intimacyStyleSpecs[knownPref].label} · ${unlockedSpots.length} spots`
              : `Pick sensual mood & home spot · Discover secret turn-on`}
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => open('spicy')}
          />
        )}
        {sugar && (
          <MenuRow
            icon={sugarRoleSpecs[sugar.role].icon}
            title={sugarRoleSpecs[sugar.role].label}
            detail={`${sugar.dates} dates`}
            value={`${sugar.role === 'sugar-baby' ? '+' : '-'}${money(sugar.allowance)}/yr`}
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => open('sugar')}
          >
            <PageMeter label="Satisfaction" value={sugar.satisfaction} tone="metric" />
          </MenuRow>
        )}
        {canPropose && (
          <MenuRow
            icon="fire"
            title="Propose FWB (21+)"
            detail="Suggest a casual no-strings arrangement"
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => { setRule('no-strings'); open('propose'); }}
          />
        )}
      </PageGroup>

      {canInteract && modal === 'propose' && (
        <DetailDialog
          title={`Propose FWB · ${person.name}`}
          description="Pick your ground rules and ask if they’re interested."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Ground rules
            <select value={rule} disabled={busy} onChange={(e) => setRule(e.target.value as FwbRule)}>
              {fwbRules.map((id) => <option key={id} value={id}>{fwbRuleSpecs[id].label}</option>)}
            </select>
          </label>
          <Rows items={[{ label: 'Rule', value: fwbRuleSpecs[rule].description }]} />
          <Feedback error={problem} />
          <Button
            kind="primary"
            disabled={busy}
            onClick={() => void dispatch({ type: 'fwb-propose', person: person.id, rule }).then((ok) => { if (ok) close(); })}
          >
            Propose FWB
          </Button>
        </DetailDialog>
      )}

      {canInteract && modal === 'fwb' && fwb && (
        <DetailDialog
          title={`FWB · ${person.name}`}
          description={fwbRuleSpecs[fwb.rule].description}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <PageMeter label="Chemistry" value={fwb.chemistry} tone="metric" />
          <PageMeter label="Catching Feelings" value={fwb.attachment} tone="inverse" />
          <PageMeter label="Discretion" value={fwb.discretion} tone="metric" />
          <Rows items={[
            { label: 'Secret preference', value: knownPref ? intimacyStyleSpecs[knownPref].label : 'Not discovered yet' },
          ]} />
          <label className="gift-picker">
            Mood / Style
            <select value={style} disabled={busy} onChange={(e) => setStyle(e.target.value as IntimacyStyleId)}>
              {intimacyStyles.map((id) => <option key={id} value={id}>{intimacyStyleSpecs[id].label}</option>)}
            </select>
          </label>
          <label className="gift-picker">
            Location
            <select value={safeSpot} disabled={busy} onChange={(e) => setSpot(e.target.value as IntimacySpotId)}>
              {unlockedSpots.map((id) => <option key={id} value={id}>{intimacySpotSpecs[id].label}</option>)}
            </select>
          </label>
          <label className="gift-picker">
            Protection
            <select value={protection} disabled={busy} onChange={(e) => setProtection(e.target.value as 'barrier' | 'no-barrier')}>
              <option value="barrier">Barrier ({money(barrierFee(life))})</option>
              <option value="no-barrier">No barrier (STI & pregnancy risk)</option>
            </select>
          </label>
          <Feedback error={problem} />
          <div className="popup-actions">
            <Button
              kind="primary"
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-invite', person: person.id, protection, style, spot: safeSpot })}
              onClick={() => void dispatch({ type: 'fwb-invite', person: person.id, protection, style, spot: safeSpot }).then((ok) => { if (ok) close(); })}
            >
              Late-Night Invite
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-getaway', person: person.id, protection })}
              onClick={() => void dispatch({ type: 'fwb-getaway', person: person.id, protection }).then((ok) => { if (ok) close(); })}
            >
              Private Getaway ({money(fwbGetawayCost(life))})
            </Button>
            {fwb.livingTogether ? (
              <Button
                kind="plain"
                disabled={busy}
                onClick={() => void dispatch({ type: 'fwb-cohabit-end', person: person.id }).then((ok) => { if (ok) close(); })}
              >
                Stop Living Together
              </Button>
            ) : (
              <Button
                disabled={busy || !!adultActionIssue(life, { type: 'fwb-cohabit-start', person: person.id })}
                onClick={() => void dispatch({ type: 'fwb-cohabit-start', person: person.id }).then((ok) => { if (ok) close(); })}
              >
                Invite to Live Together ({money(fwbCohabitCost(life))}/yr)
              </Button>
            )}
            <Button kind="plain" disabled={busy} onClick={() => open('fwb-rules')}>
              Rules & DTR
            </Button>
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-end', person: person.id }).then((ok) => { if (ok) close(); })}
            >
              End FWB
            </Button>
          </div>
        </DetailDialog>
      )}

      {canInteract && modal === 'spicy' && isRomPartner && (
        <DetailDialog
          title={`Spicy Night · ${person.name}`}
          description="Set the mood and pick a private spot together."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <Rows items={[
            { label: 'Secret preference', value: knownPref ? intimacyStyleSpecs[knownPref].label : 'Not discovered yet' },
            { label: 'Selected mood', value: intimacyStyleSpecs[style].tagline },
          ]} />
          <label className="gift-picker">
            Mood / Style
            <select value={style} disabled={busy} onChange={(e) => setStyle(e.target.value as IntimacyStyleId)}>
              {intimacyStyles.map((id) => <option key={id} value={id}>{intimacyStyleSpecs[id].label}</option>)}
            </select>
          </label>
          <label className="gift-picker">
            Location
            <select value={safeSpot} disabled={busy} onChange={(e) => setSpot(e.target.value as IntimacySpotId)}>
              {unlockedSpots.map((id) => <option key={id} value={id}>{intimacySpotSpecs[id].label}</option>)}
            </select>
          </label>
          <label className="gift-picker">
            Protection
            <select value={protection} disabled={busy} onChange={(e) => setProtection(e.target.value as 'barrier' | 'no-barrier')}>
              <option value="barrier">Barrier ({money(barrierFee(life))})</option>
              <option value="no-barrier">No barrier (STI & pregnancy risk)</option>
            </select>
          </label>
          <Feedback error={adultActionIssue(life, { type: 'adult-spicy-night', person: person.id, style, spot: safeSpot, protection }) ?? problem} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-spicy-night', person: person.id, style, spot: safeSpot, protection })}
            onClick={() => void dispatch({ type: 'adult-spicy-night', person: person.id, style, spot: safeSpot, protection }).then((ok) => { if (ok) close(); })}
          >
            Start Spicy Night
          </Button>
        </DetailDialog>
      )}

      {canInteract && modal === 'fwb-cohabit' && fwb?.livingTogether && (
        <DetailDialog
          title={`Living Together · ${person.name}`}
          description={fwb.livingTogether.host === 'player'
            ? `You are hosting ${person.name} since ${fwb.livingTogether.sinceYear} and covering ${money(fwbCohabitCost(life))}/yr in shared expenses.`
            : `${person.name} has hosted you since ${fwb.livingTogether.sinceYear} and covers all shared expenses.`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="home" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <Feedback problem={problem} />
          <div className="event-options">
            <Button kind="primary" disabled={busy} onClick={close}>
              Keep Living Together
            </Button>
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-cohabit-end', person: person.id }).then((ok) => { if (ok) close(); })}
            >
              Move Back Apart
            </Button>
          </div>
        </DetailDialog>
      )}

      {canInteract && modal === 'fwb-rules' && fwb && (
        <DetailDialog
          title={`Boundaries · ${person.name}`}
          description="Update ground rules or define the relationship."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Ground rules
            <select value={rule} disabled={busy} onChange={(e) => setRule(e.target.value as FwbRule)}>
              {fwbRules.map((id) => <option key={id} value={id}>{fwbRuleSpecs[id].label}</option>)}
            </select>
          </label>
          <Feedback error={problem} />
          <div className="popup-actions">
            {rule !== fwb.rule && (
              <Button
                kind="primary"
                disabled={busy}
                onClick={() => void dispatch({ type: 'fwb-rules', person: person.id, rule }).then((ok) => { if (ok) close(); })}
              >
                Update Rules
              </Button>
            )}
            <Button
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-dtr', person: person.id, intent: 'date' }).then((ok) => { if (ok) close(); })}
            >
              Ask to Date Officially
            </Button>
            <Button
              kind="plain"
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-dtr', person: person.id, intent: 'cool-off' }).then((ok) => { if (ok) close(); })}
            >
              Keep It Casual (Cool Off)
            </Button>
          </div>
        </DetailDialog>
      )}

      {canInteract && modal === 'sugar' && sugar && (
        <DetailDialog
          title={`${sugarRoleSpecs[sugar.role].label} · ${person.name}`}
          description="Keep satisfaction high to maintain your allowance."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={sugarRoleSpecs[sugar.role].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <PageMeter label="Satisfaction" value={sugar.satisfaction} tone="metric" />
          <PageMeter label="Discretion" value={sugar.discretion} tone="metric" />
          <Feedback error={problem} />
          <div className="popup-actions">
            <Button
              kind="primary"
              disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-date', person: person.id, upscale: false })}
              onClick={() => void dispatch({ type: 'adult-sugar-date', person: person.id, upscale: false }).then((ok) => { if (ok) close(); })}
            >
              Private Date{sugar.role === 'benefactor' ? ` (${money(sugarDateCost(life, false))})` : ''}
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-date', person: person.id, upscale: true })}
              onClick={() => void dispatch({ type: 'adult-sugar-date', person: person.id, upscale: true }).then((ok) => { if (ok) close(); })}
            >
              Penthouse Date{sugar.role === 'benefactor' ? ` (${money(sugarDateCost(life, true))})` : ''}
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-gift', person: person.id })}
              onClick={() => void dispatch({ type: 'adult-sugar-gift', person: person.id }).then((ok) => { if (ok) close(); })}
            >
              {sugar.role === 'benefactor' ? `Luxury Gift (${money(sugarGiftCost(life))})` : 'Ask for Shopping Spree'}
            </Button>
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'adult-sugar-end', person: person.id }).then((ok) => { if (ok) close(); })}
            >
              End Arrangement
            </Button>
          </div>
        </DetailDialog>
      )}
    </>
  );
}

export function AdultHubPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage, mature, toggleMature } = useGame();
  const [dialog, setDialog] = useState<AdultDialog | null>(null);
  const [fwbMode, setFwbMode] = useState<'search' | 'propose'>('search');
  const [selectedPerson, setSelectedPerson] = useState('');
  const [selectedRule, setSelectedRule] = useState<FwbRule>('no-strings');
  const [protection, setProtection] = useState<'barrier' | 'no-barrier'>('barrier');
  const [vipVenue, setVipVenue] = useState<VipVenueId>(vipVenues[0]);
  const [allureStyle, setAllureStyle] = useState<AllureStyleId>(allureStyles[0]);
  const [handleInput, setHandleInput] = useState(() => `${life.character.firstName.toLowerCase()}.vip`);
  const [creatorTier, setCreatorTier] = useState<CreatorSubscriptionTier>('premium');
  const [postKind, setPostKind] = useState<CreatorPostKind>('glamour-set');
  const [sugarRole, setSugarRole] = useState<SugarRole>('sugar-baby');
  const [hubStyle, setHubStyle] = useState<IntimacyStyleId>('wild-passionate');
  const [hubSpot, setHubSpot] = useState<IntimacySpotId>('bedroom');
  const [trioFirst, setTrioFirst] = useState('');
  const [trioSecond, setTrioSecond] = useState('');
  const [afterHoursVenue, setAfterHoursVenue] = useState<AfterHoursVenueId>('penthouse');

  const canInteract = canOpenCatalogDetails(life) && !life.character.causeOfDeath;
  const open = (next: AdultDialog) => { clearMessage(); setDialog(next); };
  const close = () => setDialog(null);

  if (!mature) {
    return (
      <>
        <CatalogProfile
          life={life}
          label="After Dark (21+)"
          title="Mature Content Hidden"
          icon="fire"
          detail="Turn on in Settings to unlock 21+ activities"
          category="Activities"
          description="Enable 21+ Mature Content for FWB, VIP lounges, Creator, and Sugar Dating."
          details={<Rows items={[{ label: 'Setting', value: 'Hidden' }, { label: 'Unlock age', value: `${adultMinimumAge}+` }]} />}
        />
        <PageGroup title="Preferences">
          <MenuRow icon="fire" title="Enable 21+ Mature Content" detail="Show After Dark features" disabled={busy} onClick={() => void toggleMature()} />
          <MenuRow icon="nightlife" title="Standard Nightlife" detail="18+ bars, clubs & hangouts" chevron onClick={() => go('nightlife')} />
        </PageGroup>
      </>
    );
  }

  if (life.character.age < adultMinimumAge) {
    const remaining = adultMinimumAge - life.character.age;
    return (
      <>
        <CatalogProfile
          life={life}
          label="After Dark (21+)"
          title="After Dark (21+)"
          icon="cocktail"
          detail={`Unlocks at age ${adultMinimumAge} (${remaining} yr left)`}
          category="Activities"
          description="FWB, VIP lounges, Private Creator, and Sugar Dating unlock at age 21."
          details={<Rows items={[{ label: 'Current age', value: life.character.age }, { label: 'Unlock age', value: adultMinimumAge }]} />}
        />
        <PageGroup title="Available Now">
          <MenuRow icon="nightlife" title="Standard Nightlife" detail="Cafés, bars & clubs" chevron onClick={() => go('nightlife')} />
          <MenuRow icon="rose" title="Love & Dating" detail="Dating & matches" chevron onClick={() => go('love')} />
        </PageGroup>
      </>
    );
  }

  const activeFwbs = activeFwbList(life);
  const eligibleFriends = eligibleFwbContacts(life);
  const trioCandidates = eligibleTrioContacts(life);
  const hubSpots = unlockedIntimacySpots(life);
  const safeHubSpot: IntimacySpotId = hubSpots.includes(hubSpot) ? hubSpot : 'bedroom';
  const creator = life.adult?.creator;
  const activeSugars = activeSugarList(life);
  const projected = projectedAdultIncome(life);
  const annualNetSummary = projected.net + projected.sugarNet;
  const allureBonus = activeAllureBonus(life);

  const activeFwbItem = (dialog?.kind === 'fwb-manage' || dialog?.kind === 'fwb-rules')
    ? activeFwbs.find((f) => f.person === dialog.personId)
    : undefined;
  const activeFwbPerson = activeFwbItem ? findContact(life, activeFwbItem.person) : undefined;
  const activeSugarItem = dialog?.kind === 'sugar-manage' ? activeSugars.find((s) => s.person === dialog.personId) : undefined;
  const activeSugarPerson = activeSugarItem ? findContact(life, activeSugarItem.person) : undefined;

  return (
    <>
      <CatalogProfile
        life={life}
        label="After Dark (21+)"
        title="After Dark (21+)"
        icon="cocktail"
        detail={`${activeFwbs.length} FWB · ${activeSugars.length} Sugar${allureBonus ? ` · +${allureBonus} Allure` : ''}`}
        value={annualNetSummary !== 0 ? `${annualNetSummary > 0 ? '+' : ''}${money(annualNetSummary)}/yr` : undefined}
        category="After Dark (21+)"
        description="Manage FWB, VIP nightlife, Allure styling, Creator page, and Sugar Dating."
        details={
          <Rows
            items={[
              { label: 'Active FWB', value: activeFwbs.length },
              { label: 'Sugar arrangements', value: activeSugars.length },
              { label: 'Allure bonus', value: allureBonus ? `+${allureBonus}` : 'None' },
              { label: 'Creator page', value: creator?.active ? `${creator.handle} (${creator.subscribers.toLocaleString()} subs)` : 'Inactive' },
            ]}
          />
        }
      />

      {(activeFwbs.length > 0 || activeSugars.length > 0) && (
        <PageGroup title="Active Connections">
          {activeFwbs.map((item) => {
            const person = findContact(life, item.person);
            if (!person) return null;
            return (
              <MenuRow
                key={`fwb-${item.person}`}
                title={person.name}
                detail={`FWB · ${fwbRuleSpecs[item.rule].label}`}
                avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
                opensDialog
                disabled={!canInteract || busy}
                onClick={() => {
                  setSelectedRule(item.rule);
                  open({ kind: 'fwb-manage', personId: item.person });
                }}
              >
                <PageMeter label="Chemistry" value={item.chemistry} tone="metric" />
                <PageMeter label="Catching Feelings" value={item.attachment} tone="inverse" />
              </MenuRow>
            );
          })}
          {activeSugars.map((item) => {
            const person = findContact(life, item.person);
            if (!person) return null;
            return (
              <MenuRow
                key={`sugar-${item.person}`}
                title={person.name}
                detail={`${sugarRoleSpecs[item.role].label} · ${item.dates} dates`}
                value={`${item.role === 'sugar-baby' ? '+' : '-'}${money(item.allowance)}/yr`}
                avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
                opensDialog
                disabled={!canInteract || busy}
                onClick={() => open({ kind: 'sugar-manage', personId: item.person })}
              >
                <PageMeter label="Satisfaction" value={item.satisfaction} tone="metric" />
              </MenuRow>
            );
          })}
        </PageGroup>
      )}

      <PageGroup title="After Dark">
        <MenuRow
          icon="fire"
          title="Friends with Benefits"
          detail={activeFwbs.length ? `${activeFwbs.length} active · Match or ask a contact` : 'Match or ask an eligible contact'}
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => {
            setFwbMode(eligibleFriends.length ? 'propose' : 'search');
            setSelectedPerson(eligibleFriends[0]?.id ?? '');
            setSelectedRule('no-strings');
            open({ kind: 'fwb-new' });
          }}
        />
        <MenuRow
          icon="fire"
          title="Private Trio (21+)"
          detail={trioCandidates.length >= 2
            ? `${trioCandidates.length} eligible · Invite 2 FWBs or open partner`
            : 'Need 2 eligible local adults (FWBs, partner, or close friends)'}
          opensDialog
          disabled={!canInteract || busy || trioCandidates.length < 2}
          onClick={() => {
            setTrioFirst(trioCandidates[0]?.id ?? '');
            setTrioSecond(trioCandidates[1]?.id ?? '');
            open({ kind: 'trio' });
          }}
        />
        <MenuRow
          icon="cocktail"
          title="After-Hours Party"
          detail="Mansion, Yacht, or Private Penthouse after midnight"
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => open({ kind: 'after-hours' })}
        />
        <MenuRow
          icon="cocktail"
          title="VIP Nightlife"
          detail="Lounges, private clubs & yacht parties"
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => open({ kind: 'vip' })}
        />
        <MenuRow
          icon="gem"
          title="Sugar Dating"
          detail={activeSugars.length ? `${activeSugars.length} active · Find another match` : 'Sugar Baby or Benefactor'}
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => { setSugarRole('sugar-baby'); open({ kind: 'sugar-start' }); }}
        />
        <MenuRow
          icon="sparkle"
          title="Creator Page"
          detail={creator?.active
            ? `${creator.handle} · ${creator.subscribers.toLocaleString()} subs`
            : 'Sell glamour sets & VIP drops'}
          value={creator?.active ? `${money(estimatedCreatorAnnualRevenue(life))}/yr` : undefined}
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => {
            if (creator?.active) {
              setPostKind('glamour-set');
              open({ kind: 'creator-manage' });
            } else {
              setCreatorTier('premium');
              open({ kind: 'creator-start' });
            }
          }}
        />
        <MenuRow
          icon="mirror"
          title="Allure Styling"
          detail={allureBonus ? `Active (+${allureBonus} Allure)` : 'Boost allure & nightlife presence'}
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => open({ kind: 'allure' })}
        />
      </PageGroup>

      {/* FWB Manage Dialog (Minimalist 4-action popup) */}
      {canInteract && dialog?.kind === 'fwb-manage' && activeFwbItem && activeFwbPerson && (
        <DetailDialog
          title={`FWB · ${activeFwbPerson.name}`}
          description={`${fwbRuleSpecs[activeFwbItem.rule].label}. Choose your next move.`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <PageMeter label="Chemistry" value={activeFwbItem.chemistry} tone="metric" />
          <PageMeter label="Catching Feelings" value={activeFwbItem.attachment} tone="inverse" />
          <PageMeter label="Discretion" value={activeFwbItem.discretion} tone="metric" />
          <Rows items={[
            {
              label: 'Secret preference',
              value: discoveredStyleFor(life, activeFwbItem.person)
                ? intimacyStyleSpecs[discoveredStyleFor(life, activeFwbItem.person)!].label
                : 'Not discovered yet',
            },
          ]} />
          <label className="gift-picker">
            Mood / Style
            <select value={hubStyle} disabled={busy} onChange={(e) => setHubStyle(e.target.value as IntimacyStyleId)}>
              {intimacyStyles.map((id) => <option key={id} value={id}>{intimacyStyleSpecs[id].label}</option>)}
            </select>
          </label>
          <label className="gift-picker">
            Location
            <select value={safeHubSpot} disabled={busy} onChange={(e) => setHubSpot(e.target.value as IntimacySpotId)}>
              {hubSpots.map((id) => <option key={id} value={id}>{intimacySpotSpecs[id].label}</option>)}
            </select>
          </label>
          <label className="gift-picker">
            Protection
            <select value={protection} disabled={busy} onChange={(e) => setProtection(e.target.value as 'barrier' | 'no-barrier')}>
              <option value="barrier">Barrier ({money(barrierFee(life))})</option>
              <option value="no-barrier">No barrier (STI & pregnancy risk)</option>
            </select>
          </label>
          <Feedback error={problem} />
          <div className="popup-actions">
            <Button
              kind="primary"
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-invite', person: activeFwbItem.person, protection, style: hubStyle, spot: safeHubSpot })}
              onClick={() => void dispatch({ type: 'fwb-invite', person: activeFwbItem.person, protection, style: hubStyle, spot: safeHubSpot }).then((ok) => { if (ok) close(); })}
            >
              Late-Night Invite
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-getaway', person: activeFwbItem.person, protection })}
              onClick={() => void dispatch({ type: 'fwb-getaway', person: activeFwbItem.person, protection }).then((ok) => { if (ok) close(); })}
            >
              Private Getaway ({money(fwbGetawayCost(life))})
            </Button>
            <Button kind="plain" disabled={busy} onClick={() => open({ kind: 'fwb-rules', personId: activeFwbItem.person })}>
              Rules & DTR
            </Button>
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-end', person: activeFwbItem.person }).then((ok) => { if (ok) close(); })}
            >
              End FWB
            </Button>
          </div>
        </DetailDialog>
      )}

      {/* FWB Rules & DTR Sub-Dialog */}
      {canInteract && dialog?.kind === 'fwb-rules' && activeFwbItem && activeFwbPerson && (
        <DetailDialog
          title={`Boundaries · ${activeFwbPerson.name}`}
          description="Change ground rules or define the relationship."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Ground rules
            <select value={selectedRule} disabled={busy} onChange={(e) => setSelectedRule(e.target.value as FwbRule)}>
              {fwbRules.map((rule) => <option key={rule} value={rule}>{fwbRuleSpecs[rule].label}</option>)}
            </select>
          </label>
          <Rows items={[{ label: 'Rule', value: fwbRuleSpecs[selectedRule].description }]} />
          <Feedback error={problem} />
          <div className="popup-actions">
            {selectedRule !== activeFwbItem.rule && (
              <Button
                kind="primary"
                disabled={busy}
                onClick={() => void dispatch({ type: 'fwb-rules', person: activeFwbItem.person, rule: selectedRule }).then((ok) => { if (ok) close(); })}
              >
                Update Rules
              </Button>
            )}
            <Button
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-dtr', person: activeFwbItem.person, intent: 'date' }).then((ok) => { if (ok) close(); })}
            >
              Ask to Date Officially
            </Button>
            <Button
              kind="plain"
              disabled={busy}
              onClick={() => void dispatch({ type: 'fwb-dtr', person: activeFwbItem.person, intent: 'cool-off' }).then((ok) => { if (ok) close(); })}
            >
              Keep It Casual (Cool Off)
            </Button>
          </div>
        </DetailDialog>
      )}

      {/* Private Trio (21+ Threesome) Dialog */}
      {canInteract && dialog?.kind === 'trio' && (() => {
        const firstId = trioFirst || trioCandidates[0]?.id || '';
        const secondOptions = trioCandidates.filter((p) => p.id !== firstId);
        const secondId = secondOptions.some((p) => p.id === trioSecond) ? trioSecond : (secondOptions[0]?.id ?? '');
        const trioAction = { type: 'adult-trio' as const, first: firstId, second: secondId, style: hubStyle, protection };
        const trioIssue = firstId && secondId ? adultActionIssue(life, trioAction) : 'Choose two eligible local adults.';
        return (
          <DetailDialog
            title="Private Trio (21+)"
            description="Invite two consenting local adults for a bold private night."
            eventCategory="After Dark (21+)"
            titleIcon={<Icon name="fire" />}
            variant="activity"
            mode="selection"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <label className="gift-picker">
              First guest
              <select value={firstId} disabled={busy} onChange={(e) => setTrioFirst(e.target.value)}>
                {trioCandidates.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.age})</option>)}
              </select>
            </label>
            <label className="gift-picker">
              Second guest
              <select value={secondId} disabled={busy} onChange={(e) => setTrioSecond(e.target.value)}>
                {secondOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.age})</option>)}
              </select>
            </label>
            <label className="gift-picker">
              Mood / Style
              <select value={hubStyle} disabled={busy} onChange={(e) => setHubStyle(e.target.value as IntimacyStyleId)}>
                {intimacyStyles.map((id) => <option key={id} value={id}>{intimacyStyleSpecs[id].label}</option>)}
              </select>
            </label>
            <label className="gift-picker">
              Protection
              <select value={protection} disabled={busy} onChange={(e) => setProtection(e.target.value as 'barrier' | 'no-barrier')}>
                <option value="barrier">Barrier ({money(barrierFee(life))})</option>
                <option value="no-barrier">No barrier (STI & pregnancy risk)</option>
              </select>
            </label>
            <Feedback error={trioIssue ?? problem} />
            <Button
              kind="primary"
              disabled={busy || !!trioIssue}
              onClick={() => void dispatch(trioAction).then((ok) => { if (ok) close(); })}
            >
              Invite Both
            </Button>
          </DetailDialog>
        );
      })()}

      {/* After-Hours Mansion / Yacht / Penthouse Party Dialog */}
      {canInteract && dialog?.kind === 'after-hours' && (() => {
        const spec = afterHoursVenueSpecs[afterHoursVenue];
        const cost = afterHoursCost(life, afterHoursVenue);
        const partyAction = { type: 'adult-after-hours' as const, venue: afterHoursVenue };
        const partyIssue = adultActionIssue(life, partyAction);
        return (
          <DetailDialog
            title="After-Hours Party (21+)"
            description="Host a velvet-rope midnight party at your mansion, yacht, or a rented penthouse."
            eventCategory="After Dark (21+)"
            titleIcon={<Icon name="cocktail" />}
            variant="activity"
            mode="selection"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <label className="gift-picker">
              Venue
              <select value={afterHoursVenue} disabled={busy} onChange={(e) => setAfterHoursVenue(e.target.value as AfterHoursVenueId)}>
                {afterHoursVenues.map((id) => (
                  <option key={id} value={id}>
                    {afterHoursVenueSpecs[id].title} ({money(afterHoursCost(life, id))})
                  </option>
                ))}
              </select>
            </label>
            <Rows items={[
              { label: 'Details', value: spec.tagline },
              { label: 'Party Cost', value: money(cost) },
              { label: 'Your Balance', value: money(life.character.bank) },
            ]} />
            <Feedback error={partyIssue ?? problem} />
            <Button
              kind="primary"
              disabled={busy || !!partyIssue}
              onClick={() => void dispatch(partyAction).then((ok) => { if (ok) close(); })}
            >
              Host After-Hours Party ({money(cost)})
            </Button>
          </DetailDialog>
        );
      })()}

      {/* Unified FWB Dialog (Match new or Ask existing contact) */}
      {canInteract && dialog?.kind === 'fwb-new' && (
        <DetailDialog
          title="Friends with Benefits"
          description="Match with someone new or ask an eligible contact."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Option
            <select value={fwbMode} disabled={busy} onChange={(e) => setFwbMode(e.target.value as 'search' | 'propose')}>
              <option value="search">Match someone new (Casual Mixer)</option>
              {eligibleFriends.length > 0 && <option value="propose">Ask an existing contact ({eligibleFriends.length})</option>}
            </select>
          </label>
          {fwbMode === 'propose' && eligibleFriends.length > 0 && (
            <label className="gift-picker">
              Contact
              <select value={selectedPerson} disabled={busy} onChange={(e) => setSelectedPerson(e.target.value)}>
                {eligibleFriends.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.age} · {p.bond.affection}%)</option>
                ))}
              </select>
            </label>
          )}
          <label className="gift-picker">
            Ground rules
            <select value={selectedRule} disabled={busy} onChange={(e) => setSelectedRule(e.target.value as FwbRule)}>
              {fwbRules.map((rule) => <option key={rule} value={rule}>{fwbRuleSpecs[rule].label}</option>)}
            </select>
          </label>
          <Feedback error={problem ?? (fwbMode === 'propose'
            ? (selectedPerson ? adultActionIssue(life, { type: 'fwb-propose', person: selectedPerson, rule: selectedRule }) : null)
            : adultActionIssue(life, { type: 'fwb-search', rule: selectedRule }))} />
          <Button
            kind="primary"
            disabled={busy || (fwbMode === 'propose'
              ? !selectedPerson || !!adultActionIssue(life, { type: 'fwb-propose', person: selectedPerson, rule: selectedRule })
              : !!adultActionIssue(life, { type: 'fwb-search', rule: selectedRule }))}
            onClick={() => {
              const action = fwbMode === 'propose'
                ? { type: 'fwb-propose' as const, person: selectedPerson, rule: selectedRule }
                : { type: 'fwb-search' as const, rule: selectedRule };
              void dispatch(action).then((ok) => { if (ok) close(); });
            }}
          >
            {fwbMode === 'propose' ? 'Propose FWB' : 'Find Match'}
          </Button>
        </DetailDialog>
      )}

      {/* Unified VIP Nightlife Dialog */}
      {canInteract && dialog?.kind === 'vip' && (
        <DetailDialog
          title="VIP Nightlife"
          description={vipVenueSpecs[vipVenue].tagline}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={vipVenueSpecs[vipVenue].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Venue
            <select value={vipVenue} disabled={busy} onChange={(e) => setVipVenue(e.target.value as VipVenueId)}>
              {vipVenues.map((id) => (
                <option key={id} value={id}>{vipVenueSpecs[id].name} ({money(vipVenueCost(life, id))})</option>
              ))}
            </select>
          </label>
          <Rows
            items={[
              { label: 'Cover & service', value: money(vipVenueCost(life, vipVenue)) },
              { label: 'Effects', value: `+${vipVenueSpecs[vipVenue].happiness} Happy · +${vipVenueSpecs[vipVenue].charismaGain} Charisma` },
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-vip-nightlife', venue: vipVenue })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-vip-nightlife', venue: vipVenue })}
            onClick={() => void dispatch({ type: 'adult-vip-nightlife', venue: vipVenue }).then((ok) => { if (ok) close(); })}
          >
            Attend ({money(vipVenueCost(life, vipVenue))})
          </Button>
        </DetailDialog>
      )}

      {/* Unified Allure Styling Dialog */}
      {canInteract && dialog?.kind === 'allure' && (
        <DetailDialog
          title="Allure Styling"
          description={allureStyleSpecs[allureStyle].tagline}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={allureStyleSpecs[allureStyle].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Style
            <select value={allureStyle} disabled={busy} onChange={(e) => setAllureStyle(e.target.value as AllureStyleId)}>
              {allureStyles.map((id) => (
                <option key={id} value={id}>{allureStyleSpecs[id].name} ({money(allureStyleCost(life, id))})</option>
              ))}
            </select>
          </label>
          <Rows
            items={[
              { label: 'Allure bonus', value: `+${allureStyleSpecs[allureStyle].bonus}` },
              { label: 'Cost', value: money(allureStyleCost(life, allureStyle)) },
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-allure-style', style: allureStyle })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-allure-style', style: allureStyle })}
            onClick={() => void dispatch({ type: 'adult-allure-style', style: allureStyle }).then((ok) => { if (ok) close(); })}
          >
            Style Look ({money(allureStyleCost(life, allureStyle))})
          </Button>
        </DetailDialog>
      )}

      {/* Creator Start Dialog */}
      {canInteract && dialog?.kind === 'creator-start' && (
        <DetailDialog
          title="Launch Creator Page"
          description="Monetize glamour & VIP drops. Fame boosts starting subscribers."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="sparkle" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Handle
            <input type="text" maxLength={32} value={handleInput} disabled={busy} onChange={(e) => setHandleInput(e.target.value)} />
          </label>
          <label className="gift-picker">
            Tier
            <select value={creatorTier} disabled={busy} onChange={(e) => setCreatorTier(e.target.value as CreatorSubscriptionTier)}>
              {creatorSubscriptionTiers.map((tier) => (
                <option key={tier} value={tier}>{creatorTierSpecs[tier].label} · {creatorTierSpecs[tier].monthlyDisplay}</option>
              ))}
            </select>
          </label>
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-start', handle: handleInput, tier: creatorTier })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-start', handle: handleInput, tier: creatorTier })}
            onClick={() => void dispatch({ type: 'adult-creator-start', handle: handleInput, tier: creatorTier }).then((ok) => { if (ok) close(); })}
          >
            Launch Page
          </Button>
        </DetailDialog>
      )}

      {/* Unified Creator Manage Dialog */}
      {canInteract && dialog?.kind === 'creator-manage' && creator?.active && (
        <DetailDialog
          title={creator.handle}
          description={`${creator.subscribers.toLocaleString()} subs · ${money(estimatedCreatorAnnualRevenue(life))}/yr est.`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="sparkle" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <PageMeter label="Allure" value={creator.allure} tone="metric" />
          <PageMeter label="Career Stigma" value={creator.stigma} tone="inverse" />
          <label className="gift-picker">
            Drop type
            <select value={postKind} disabled={busy} onChange={(e) => setPostKind(e.target.value as CreatorPostKind)}>
              {creatorPostKinds.map((kind) => (
                <option key={kind} value={kind}>{creatorPostSpecs[kind].name} ({money(creatorPostCost(life, kind))})</option>
              ))}
            </select>
          </label>
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-post', kind: postKind })} />
          <div className="popup-actions">
            <Button
              kind="primary"
              disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-post', kind: postKind })}
              onClick={() => void dispatch({ type: 'adult-creator-post', kind: postKind }).then((ok) => { if (ok) close(); })}
            >
              Publish Drop ({money(creatorPostCost(life, postKind))})
            </Button>
            <Button
              kind="plain"
              disabled={busy}
              onClick={() => { setCreatorTier(creator.tier); open({ kind: 'creator-tier' }); }}
            >
              Tier · {creatorTierSpecs[creator.tier].label}
            </Button>
            <Button kind="danger" disabled={busy} onClick={() => open({ kind: 'creator-close' })}>
              Close Page
            </Button>
          </div>
        </DetailDialog>
      )}

      {/* Creator Tier Dialog */}
      {canInteract && dialog?.kind === 'creator-tier' && creator?.active && (
        <DetailDialog
          title="Subscription Tier"
          description="Trade faster growth for higher revenue per subscriber."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="files" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Tier
            <select value={creatorTier} disabled={busy} onChange={(e) => setCreatorTier(e.target.value as CreatorSubscriptionTier)}>
              {creatorSubscriptionTiers.map((tier) => (
                <option key={tier} value={tier}>{creatorTierSpecs[tier].label} · {creatorTierSpecs[tier].monthlyDisplay}</option>
              ))}
            </select>
          </label>
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-tier', tier: creatorTier })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-tier', tier: creatorTier })}
            onClick={() => void dispatch({ type: 'adult-creator-tier', tier: creatorTier }).then((ok) => { if (ok) close(); })}
          >
            Save Tier
          </Button>
        </DetailDialog>
      )}

      {/* Close Creator Dialog */}
      {canInteract && dialog?.kind === 'creator-close' && creator?.active && (
        <DetailDialog
          title="Close Page"
          description={`Deactivate ${creator.handle}. Recurring payouts will stop.`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="exit" />}
          variant="activity"
          mode="confirmation"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <Feedback error={problem} />
          <Button kind="danger" disabled={busy} onClick={() => void dispatch({ type: 'adult-creator-close' }).then((ok) => { if (ok) close(); })}>
            Close Page
          </Button>
        </DetailDialog>
      )}

      {/* Sugar Start Dialog */}
      {canInteract && dialog?.kind === 'sugar-start' && (
        <DetailDialog
          title="Find a Sugar Match"
          description="Choose Sugar Baby or Benefactor for an annual allowance."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={sugarRoleSpecs[sugarRole].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Role
            <select value={sugarRole} disabled={busy} onChange={(e) => setSugarRole(e.target.value as SugarRole)}>
              {sugarRoles.map((role) => <option key={role} value={role}>{sugarRoleSpecs[role].label}</option>)}
            </select>
          </label>
          <Rows
            items={[
              { label: 'Allowance', value: `${money(sugarRoleSpecs[sugarRole].minAllowance)}–${money(sugarRoleSpecs[sugarRole].maxAllowance)}/yr` },
              ...(sugarRoleSpecs[sugarRole].minBankToStart > 0 ? [{ label: 'Min cash', value: money(sugarRoleSpecs[sugarRole].minBankToStart) }] : []),
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-sugar-start', role: sugarRole })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-start', role: sugarRole })}
            onClick={() => void dispatch({ type: 'adult-sugar-start', role: sugarRole }).then((ok) => { if (ok) close(); })}
          >
            Find Match
          </Button>
        </DetailDialog>
      )}

      {/* Sugar Manage Dialog */}
      {canInteract && dialog?.kind === 'sugar-manage' && activeSugarItem && activeSugarPerson && (
        <DetailDialog
          title={`${sugarRoleSpecs[activeSugarItem.role].label} · ${activeSugarPerson.name}`}
          description="Keep satisfaction high to maintain your allowance."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={sugarRoleSpecs[activeSugarItem.role].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <PageMeter label="Satisfaction" value={activeSugarItem.satisfaction} tone="metric" />
          <PageMeter label="Discretion" value={activeSugarItem.discretion} tone="metric" />
          <PageMeter label="Attachment" value={activeSugarItem.attachment} tone="inverse" />
          <Feedback error={problem} />
          <div className="popup-actions">
            <Button
              kind="primary"
              disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-date', person: activeSugarItem.person, upscale: false })}
              onClick={() => void dispatch({ type: 'adult-sugar-date', person: activeSugarItem.person, upscale: false }).then((ok) => { if (ok) close(); })}
            >
              Private Date{activeSugarItem.role === 'benefactor' ? ` (${money(sugarDateCost(life, false))})` : ''}
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-date', person: activeSugarItem.person, upscale: true })}
              onClick={() => void dispatch({ type: 'adult-sugar-date', person: activeSugarItem.person, upscale: true }).then((ok) => { if (ok) close(); })}
            >
              Penthouse Date{activeSugarItem.role === 'benefactor' ? ` (${money(sugarDateCost(life, true))})` : ''}
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-gift', person: activeSugarItem.person })}
              onClick={() => void dispatch({ type: 'adult-sugar-gift', person: activeSugarItem.person }).then((ok) => { if (ok) close(); })}
            >
              {activeSugarItem.role === 'benefactor'
                ? `Luxury Gift (${money(sugarGiftCost(life))})`
                : 'Ask for Shopping Spree'}
            </Button>
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'adult-sugar-end', person: activeSugarItem.person }).then((ok) => { if (ok) close(); })}
            >
              End Arrangement
            </Button>
          </div>
        </DetailDialog>
      )}
    </>
  );
}
