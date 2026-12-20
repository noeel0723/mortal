import { useState } from 'react';
import {
  adultMinimumAge,
  allureStyleSpecs,
  creatorPostSpecs,
  creatorTierSpecs,
  fwbRuleSpecs,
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
  allureStyleCost,
  creatorPostCost,
  eligibleFwbContacts,
  estimatedCreatorAnnualRevenue,
  fwbGetawayCost,
  fwbProposeIssue,
  projectedAdultIncome,
  sugarDateCost,
  sugarGiftCost,
  vipVenueCost,
} from '../src/engine/adultLife';
import {
  allureStyles,
  creatorPostKinds,
  creatorSubscriptionTiers,
  fwbRules,
  sugarRoles,
  vipVenues,
} from '../src/engine/adultTypes';
import type {
  AllureStyleId,
  CreatorPostKind,
  CreatorSubscriptionTier,
  FwbRule,
  SugarRole,
  VipVenueId,
} from '../src/engine/adultTypes';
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
  | { kind: 'fwb-propose' }
  | { kind: 'fwb-search' }
  | { kind: 'vip'; venue: VipVenueId }
  | { kind: 'allure'; style: AllureStyleId }
  | { kind: 'creator-start' }
  | { kind: 'creator-post' }
  | { kind: 'creator-tier' }
  | { kind: 'creator-close' }
  | { kind: 'sugar-start' }
  | { kind: 'sugar-manage'; personId: string };

/** Compact 21+ FWB & Sugar shortcut section rendered directly inside PersonPage. */
export function PersonAdultSection({ life, person }: { life: Life; person: Contact }) {
  const { busy, dispatch, problem, clearMessage, mature } = useGame();
  const [modal, setModal] = useState<'propose' | 'fwb' | 'fwb-rules' | 'sugar' | null>(null);
  const [rule, setRule] = useState<FwbRule>('no-strings');
  const [protection, setProtection] = useState<'barrier' | 'no-barrier'>('barrier');

  if (!mature || life.character.age < adultMinimumAge || person.age < adultMinimumAge || !person.alive) return null;

  const fwb = activeFwbFor(life, person.id);
  const sugar = activeSugarFor(life, person.id);
  const canPropose = !fwb && !sugar && !fwbProposeIssue(life, person);
  if (!fwb && !sugar && !canPropose) return null;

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
            detail={`${fwb.encounters} ${fwb.encounters === 1 ? 'encounter' : 'encounters'}`}
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => { setRule(fwb.rule); open('fwb'); }}
          >
            <PageMeter label="Chemistry" value={fwb.chemistry} tone="metric" />
            <PageMeter label="Catching Feelings" value={fwb.attachment} tone="inverse" />
          </MenuRow>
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
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-invite', person: person.id, protection })}
              onClick={() => void dispatch({ type: 'fwb-invite', person: person.id, protection }).then((ok) => { if (ok) close(); })}
            >
              Late-Night Invite
            </Button>
            <Button
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-getaway', person: person.id, protection })}
              onClick={() => void dispatch({ type: 'fwb-getaway', person: person.id, protection }).then((ok) => { if (ok) close(); })}
            >
              Private Getaway ({money(fwbGetawayCost(life))})
            </Button>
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
  const [selectedPerson, setSelectedPerson] = useState('');
  const [selectedRule, setSelectedRule] = useState<FwbRule>('no-strings');
  const [protection, setProtection] = useState<'barrier' | 'no-barrier'>('barrier');
  const [handleInput, setHandleInput] = useState(() => `${life.character.firstName.toLowerCase()}.vip`);
  const [creatorTier, setCreatorTier] = useState<CreatorSubscriptionTier>('premium');
  const [postKind, setPostKind] = useState<CreatorPostKind>('glamour-set');
  const [sugarRole, setSugarRole] = useState<SugarRole>('sugar-baby');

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

      <PageGroup title="Friends with Benefits (FWB)">
        {activeFwbs.map((item) => {
          const person = findContact(life, item.person);
          if (!person) return null;
          return (
            <MenuRow
              key={item.person}
              title={person.name}
              detail={`${fwbRuleSpecs[item.rule].label} · ${item.encounters} meets`}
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
              <PageMeter label="Discretion" value={item.discretion} tone="metric" />
            </MenuRow>
          );
        })}
        <MenuRow
          icon="fire"
          title="Propose FWB"
          detail={eligibleFriends.length ? `${eligibleFriends.length} eligible contacts` : 'Meet adult singles first'}
          opensDialog
          disabled={!canInteract || busy || !eligibleFriends.length}
          onClick={() => {
            setSelectedPerson(eligibleFriends[0]?.id ?? '');
            setSelectedRule('no-strings');
            open({ kind: 'fwb-propose' });
          }}
        />
        <MenuRow
          icon="datingPhone"
          title="21+ Casual Mixer"
          detail="Match with a new FWB partner"
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => {
            setSelectedRule('no-strings');
            open({ kind: 'fwb-search' });
          }}
        />
      </PageGroup>

      <PageGroup title="VIP Nightlife (21+)">
        {vipVenues.map((venueId) => {
          const spec = vipVenueSpecs[venueId];
          return (
            <MenuRow
              key={venueId}
              icon={spec.icon}
              title={spec.name}
              detail={spec.tagline}
              value={money(vipVenueCost(life, venueId))}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'vip', venue: venueId })}
            />
          );
        })}
      </PageGroup>

      <PageGroup title="Allure Styling (21+)">
        {allureStyles.map((styleId) => {
          const spec = allureStyleSpecs[styleId];
          const active = life.adult?.allure?.style === styleId;
          return (
            <MenuRow
              key={styleId}
              icon={spec.icon}
              title={spec.name}
              detail={active ? `Active (+${life.adult!.allure!.bonus} Allure)` : spec.tagline}
              value={money(allureStyleCost(life, styleId))}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'allure', style: styleId })}
            />
          );
        })}
      </PageGroup>

      <PageGroup title="Private Subscription Creator">
        {creator?.active ? (
          <>
            <MenuRow
              icon="sparkle"
              title={creator.handle}
              detail={`${creator.subscribers.toLocaleString()} subs · ${creator.posts} drops`}
              value={`${money(estimatedCreatorAnnualRevenue(life))}/yr`}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => { setPostKind('glamour-set'); open({ kind: 'creator-post' }); }}
            >
              <PageMeter label="Allure" value={creator.allure} tone="metric" />
              <PageMeter label="Career Stigma" value={creator.stigma} tone="inverse" />
            </MenuRow>
            <MenuRow
              icon="star"
              title="Publish Drop"
              detail="Glamour, cosplay, or VIP exclusive"
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => { setPostKind('glamour-set'); open({ kind: 'creator-post' }); }}
            />
            <MenuRow
              icon="files"
              title="Subscription Tier"
              detail={creatorTierSpecs[creator.tier].label}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => { setCreatorTier(creator.tier); open({ kind: 'creator-tier' }); }}
            />
            <MenuRow
              icon="exit"
              title="Close Page"
              detail={`Earned ${money(creator.lifetimeEarnings)} total`}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'creator-close' })}
            />
          </>
        ) : (
          <MenuRow
            icon="sparkle"
            title="Launch Creator Page"
            detail="Sell glamour sets & VIP drops"
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => { setCreatorTier('premium'); open({ kind: 'creator-start' }); }}
          />
        )}
      </PageGroup>

      <PageGroup title="Sugar Dating (21+)">
        {activeSugars.map((item) => {
          const person = findContact(life, item.person);
          if (!person) return null;
          return (
            <MenuRow
              key={item.person}
              title={person.name}
              detail={`${sugarRoleSpecs[item.role].label} · ${item.dates} dates`}
              value={`${item.role === 'sugar-baby' ? '+' : '-'}${money(item.allowance)}/yr`}
              avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'sugar-manage', personId: item.person })}
            >
              <PageMeter label="Satisfaction" value={item.satisfaction} tone="metric" />
              <PageMeter label="Discretion" value={item.discretion} tone="metric" />
              <PageMeter label="Attachment" value={item.attachment} tone="inverse" />
            </MenuRow>
          );
        })}
        <MenuRow
          icon="gem"
          title="Find a Sugar Match"
          detail="Sugar Baby or Benefactor"
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => { setSugarRole('sugar-baby'); open({ kind: 'sugar-start' }); }}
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
              disabled={busy || !!adultActionIssue(life, { type: 'fwb-invite', person: activeFwbItem.person, protection })}
              onClick={() => void dispatch({ type: 'fwb-invite', person: activeFwbItem.person, protection }).then((ok) => { if (ok) close(); })}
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

      {/* Propose FWB Dialog */}
      {canInteract && dialog?.kind === 'fwb-propose' && (
        <DetailDialog
          title="Propose FWB"
          description="Ask an eligible contact to start a casual FWB arrangement."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Contact
            <select value={selectedPerson} disabled={busy} onChange={(e) => setSelectedPerson(e.target.value)}>
              {eligibleFriends.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.age} · {p.bond.affection}%)</option>
              ))}
            </select>
          </label>
          <label className="gift-picker">
            Ground rules
            <select value={selectedRule} disabled={busy} onChange={(e) => setSelectedRule(e.target.value as FwbRule)}>
              {fwbRules.map((rule) => <option key={rule} value={rule}>{fwbRuleSpecs[rule].label}</option>)}
            </select>
          </label>
          <Feedback error={problem ?? (selectedPerson ? adultActionIssue(life, { type: 'fwb-propose', person: selectedPerson, rule: selectedRule }) : null)} />
          <Button
            kind="primary"
            disabled={busy || !selectedPerson || !!adultActionIssue(life, { type: 'fwb-propose', person: selectedPerson, rule: selectedRule })}
            onClick={() => void dispatch({ type: 'fwb-propose', person: selectedPerson, rule: selectedRule }).then((ok) => { if (ok) close(); })}
          >
            Propose FWB
          </Button>
        </DetailDialog>
      )}

      {/* FWB Search Dialog */}
      {canInteract && dialog?.kind === 'fwb-search' && (
        <DetailDialog
          title="21+ Casual Mixer"
          description="Match with a local adult looking for FWB."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="datingPhone" />}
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
          <Feedback error={problem ?? adultActionIssue(life, { type: 'fwb-search', rule: selectedRule })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'fwb-search', rule: selectedRule })}
            onClick={() => void dispatch({ type: 'fwb-search', rule: selectedRule }).then((ok) => { if (ok) close(); })}
          >
            Find Match
          </Button>
        </DetailDialog>
      )}

      {/* VIP Nightlife Dialog */}
      {canInteract && dialog?.kind === 'vip' && (
        <DetailDialog
          title={vipVenueSpecs[dialog.venue].name}
          description={vipVenueSpecs[dialog.venue].description}
          eventCategory="VIP Nightlife (21+)"
          titleIcon={<Icon name={vipVenueSpecs[dialog.venue].icon} />}
          variant="activity"
          mode="confirmation"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <PageMeter label="Social Buzz" value={Math.round(vipVenueSpecs[dialog.venue].meetingChance * 100)} tone="metric" />
          <PageMeter label="Scandal Risk" value={Math.round(vipVenueSpecs[dialog.venue].scandalRisk * 100)} tone="inverse" />
          <Rows
            items={[
              { label: 'Cover & service', value: money(vipVenueCost(life, dialog.venue)) },
              { label: 'Effects', value: `+${vipVenueSpecs[dialog.venue].happiness} Happy · +${vipVenueSpecs[dialog.venue].charismaGain} Charisma` },
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-vip-nightlife', venue: dialog.venue })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-vip-nightlife', venue: dialog.venue })}
            onClick={() => void dispatch({ type: 'adult-vip-nightlife', venue: dialog.venue }).then((ok) => { if (ok) close(); })}
          >
            Attend ({money(vipVenueCost(life, dialog.venue))})
          </Button>
        </DetailDialog>
      )}

      {/* Allure Styling Dialog */}
      {canInteract && dialog?.kind === 'allure' && (
        <DetailDialog
          title={allureStyleSpecs[dialog.style].name}
          description={allureStyleSpecs[dialog.style].description}
          eventCategory="Allure Styling (21+)"
          titleIcon={<Icon name={allureStyleSpecs[dialog.style].icon} />}
          variant="activity"
          mode="confirmation"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <Rows
            items={[
              { label: 'Allure bonus', value: `+${allureStyleSpecs[dialog.style].bonus}` },
              { label: 'Cost', value: money(allureStyleCost(life, dialog.style)) },
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-allure-style', style: dialog.style })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-allure-style', style: dialog.style })}
            onClick={() => void dispatch({ type: 'adult-allure-style', style: dialog.style }).then((ok) => { if (ok) close(); })}
          >
            Style Look ({money(allureStyleCost(life, dialog.style))})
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

      {/* Publish Drop Dialog */}
      {canInteract && dialog?.kind === 'creator-post' && creator?.active && (
        <DetailDialog
          title="Publish Drop"
          description="Pick a drop to grow subscribers and earn fan tips."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={creatorPostSpecs[postKind].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Drop type
            <select value={postKind} disabled={busy} onChange={(e) => setPostKind(e.target.value as CreatorPostKind)}>
              {creatorPostKinds.map((kind) => (
                <option key={kind} value={kind}>{creatorPostSpecs[kind].name} ({money(creatorPostCost(life, kind))})</option>
              ))}
            </select>
          </label>
          <PageMeter label="Allure" value={creator.allure} tone="metric" />
          <PageMeter label="Career Stigma" value={creator.stigma} tone="inverse" />
          <Rows items={[{ label: 'Impact', value: `+${creatorPostSpecs[postKind].allureGain} Allure · +${creatorPostSpecs[postKind].stigmaGain} Stigma` }]} />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-post', kind: postKind })} />
          <Button
            kind="primary"
            disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-post', kind: postKind })}
            onClick={() => void dispatch({ type: 'adult-creator-post', kind: postKind }).then((ok) => { if (ok) close(); })}
          >
            Publish ({money(creatorPostCost(life, postKind))})
          </Button>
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
