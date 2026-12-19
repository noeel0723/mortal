import { useState } from 'react';
import {
  adultMinimumAge,
  creatorPostSpecs,
  creatorTierSpecs,
  fwbRuleSpecs,
  sugarRoleSpecs,
  vipVenueSpecs,
} from '../src/data/adultLife';
import {
  activeFwbList,
  activeSugarList,
  adultActionIssue,
  creatorPostCost,
  eligibleFwbContacts,
  estimatedCreatorAnnualRevenue,
  fwbGetawayCost,
  projectedAdultIncome,
  sugarDateCost,
  sugarGiftCost,
  vipVenueCost,
} from '../src/engine/adultLife';
import {
  creatorPostKinds,
  creatorSubscriptionTiers,
  fwbRules,
  sugarRoles,
  vipVenues,
} from '../src/engine/adultTypes';
import type {
  CreatorPostKind,
  CreatorSubscriptionTier,
  FwbRule,
  SugarRole,
  VipVenueId,
} from '../src/engine/adultTypes';
import { barrierFee } from '../src/engine/reproductiveHealth';
import { findContact } from '../src/engine/school';
import type { Life } from '../src/engine/types';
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
  | { kind: 'fwb-propose' }
  | { kind: 'fwb-search' }
  | { kind: 'vip'; venue: VipVenueId }
  | { kind: 'creator-start' }
  | { kind: 'creator-post' }
  | { kind: 'creator-tier' }
  | { kind: 'creator-close' }
  | { kind: 'sugar-start' }
  | { kind: 'sugar-manage'; personId: string };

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
  const open = (next: AdultDialog) => {
    clearMessage();
    setDialog(next);
  };
  const close = () => setDialog(null);

  if (!mature) {
    return (
      <>
        <CatalogProfile
          life={life}
          label="Mature Content (21+)"
          title="After Dark (21+)"
          icon="fire"
          detail="Turned off in Settings"
          category="Activities"
          description="Enable 21+ Mature Content to access FWB, VIP Nightlife, Private Creator, and Sugar Dating."
          details={
            <Rows
              items={[
                { label: 'Status', value: 'Hidden' },
                { label: 'Required age', value: `${adultMinimumAge}+` },
              ]}
            />
          }
        />
        <PageGroup title="Content Preferences">
          <MenuRow
            icon="fire"
            title="Enable 21+ Mature Content"
            detail="Unlock After Dark activities"
            disabled={busy}
            onClick={() => void toggleMature()}
          />
          <MenuRow icon="nightlife" title="Back to Nightlife" detail="Standard 18+ venues" chevron onClick={() => go('nightlife')} />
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
          detail={`Unlocks at age ${adultMinimumAge}`}
          category="Activities"
          description="21+ nightlife, FWB, Private Creator, and Sugar Dating unlock when you turn 21."
          details={
            <Rows
              items={[
                { label: 'Current age', value: life.character.age },
                { label: 'Unlock age', value: `${adultMinimumAge} (${remaining} ${remaining === 1 ? 'yr' : 'yrs'} left)` },
              ]}
            />
          }
        />
        <PageGroup title="Available Now">
          <MenuRow icon="nightlife" title="Standard Nightlife" detail="Bars, clubs & hangouts" chevron onClick={() => go('nightlife')} />
          <MenuRow icon="rose" title="Love & Dating" detail="Dating apps & romance" chevron onClick={() => go('love')} />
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

  const activeFwbItem = dialog?.kind === 'fwb-manage' ? activeFwbs.find((f) => f.person === dialog.personId) : undefined;
  const activeFwbPerson = activeFwbItem ? findContact(life, activeFwbItem.person) : undefined;
  const activeSugarItem = dialog?.kind === 'sugar-manage' ? activeSugars.find((s) => s.person === dialog.personId) : undefined;
  const activeSugarPerson = activeSugarItem ? findContact(life, activeSugarItem.person) : undefined;

  const hubSummary = [
    `${activeFwbs.length} FWB`,
    `${activeSugars.length} Sugar`,
    ...(creator?.active ? [`${creator.subscribers.toLocaleString()} subs`] : []),
  ].join(' · ');

  return (
    <>
      <CatalogProfile
        life={life}
        label="After Dark (21+)"
        title="After Dark"
        icon="cocktail"
        detail={hubSummary}
        value={annualNetSummary !== 0 ? `${annualNetSummary > 0 ? '+' : ''}${money(annualNetSummary)}/yr` : undefined}
        category="After Dark (21+)"
        description="21+ nightlife, casual arrangements, and private creator tools."
        details={
          <Rows
            items={[
              { label: 'Active FWB', value: activeFwbs.length },
              { label: 'Active sugar', value: activeSugars.length },
              { label: 'Creator page', value: creator?.active ? `${creator.handle} (${creator.subscribers.toLocaleString()} subs)` : 'Inactive' },
              { label: 'Est. creator income', value: money(estimatedCreatorAnnualRevenue(life)) },
              { label: 'Est. sugar net', value: money(projected.sugarNet) },
            ]}
          />
        }
      />

      <PageGroup title="Friends with Benefits">
        {activeFwbs.map((item) => {
          const person = findContact(life, item.person);
          if (!person) return null;
          return (
            <MenuRow
              key={item.person}
              title={person.name}
              detail={fwbRuleSpecs[item.rule].label}
              value={`${item.chemistry}%`}
              avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => {
                setSelectedRule(item.rule);
                open({ kind: 'fwb-manage', personId: item.person });
              }}
            />
          );
        })}
        <MenuRow
          icon="fire"
          title="Propose FWB"
          detail={eligibleFriends.length ? `${eligibleFriends.length} eligible contacts` : 'No eligible contacts yet'}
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
          title="Casual Singles Mixer"
          detail="Meet a new casual match"
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => {
            setSelectedRule('no-strings');
            open({ kind: 'fwb-search' });
          }}
        />
      </PageGroup>

      <PageGroup title="VIP Nightlife">
        {vipVenues.map((venueId) => {
          const spec = vipVenueSpecs[venueId];
          const fee = vipVenueCost(life, venueId);
          return (
            <MenuRow
              key={venueId}
              icon={spec.icon}
              title={spec.name}
              detail={spec.tagline}
              value={money(fee)}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'vip', venue: venueId })}
            />
          );
        })}
      </PageGroup>

      <PageGroup title="Private Creator">
        {creator?.active ? (
          <>
            <MenuRow
              icon="sparkle"
              title={creator.handle}
              detail={`${creator.subscribers.toLocaleString()} subs · ${creator.posts} drops`}
              value={`${money(estimatedCreatorAnnualRevenue(life))}/yr`}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => {
                setPostKind('glamour-set');
                open({ kind: 'creator-post' });
              }}
            />
            <MenuRow
              icon="star"
              title="Publish Exclusive Drop"
              detail="Grow subscribers & earn tips"
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => {
                setPostKind('glamour-set');
                open({ kind: 'creator-post' });
              }}
            />
            <MenuRow
              icon="files"
              title="Subscription Tier"
              detail={creatorTierSpecs[creator.tier].label}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => {
                setCreatorTier(creator.tier);
                open({ kind: 'creator-tier' });
              }}
            />
            <MenuRow
              icon="exit"
              title="Close Creator Page"
              detail={`Lifetime: ${money(creator.lifetimeEarnings)}`}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'creator-close' })}
            />
          </>
        ) : (
          <MenuRow
            icon="sparkle"
            title="Launch Creator Page"
            detail="Earn recurring fan income"
            opensDialog
            disabled={!canInteract || busy}
            onClick={() => {
              setCreatorTier('premium');
              open({ kind: 'creator-start' });
            }}
          />
        )}
      </PageGroup>

      <PageGroup title="Sugar Dating">
        {activeSugars.map((item) => {
          const person = findContact(life, item.person);
          if (!person) return null;
          const roleSpec = sugarRoleSpecs[item.role];
          return (
            <MenuRow
              key={item.person}
              title={person.name}
              detail={roleSpec.label}
              value={`${item.role === 'sugar-baby' ? '+' : '-'}${money(item.allowance)}/yr`}
              avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'sugar-manage', personId: item.person })}
            />
          );
        })}
        <MenuRow
          icon="gem"
          title="Find a Sugar Match"
          detail="Sugar Baby or Benefactor"
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => {
            setSugarRole('sugar-baby');
            open({ kind: 'sugar-start' });
          }}
        />
      </PageGroup>

      {/* FWB Manage Dialog */}
      {canInteract && dialog?.kind === 'fwb-manage' && activeFwbItem && activeFwbPerson && (
        <DetailDialog
          title={activeFwbPerson.name}
          description={`${fwbRuleSpecs[activeFwbItem.rule].label} · ${activeFwbItem.encounters} ${activeFwbItem.encounters === 1 ? 'encounter' : 'encounters'}`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          identity={<Portrait appearance={activeFwbPerson.appearance} age={activeFwbPerson.age} gender={activeFwbPerson.gender} focusFace />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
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
              {selectedRule !== activeFwbItem.rule && (
                <Button
                  disabled={busy}
                  onClick={() => void dispatch({ type: 'fwb-rules', person: activeFwbItem.person, rule: selectedRule }).then((ok) => { if (ok) close(); })}
                >
                  Update Ground Rules
                </Button>
              )}
              <Button
                disabled={busy}
                onClick={() => void dispatch({ type: 'fwb-dtr', person: activeFwbItem.person, intent: 'date' }).then((ok) => { if (ok) close(); })}
              >
                Ask to Date Officially
              </Button>
              {activeFwbItem.attachment >= 35 && (
                <Button
                  kind="plain"
                  disabled={busy}
                  onClick={() => void dispatch({ type: 'fwb-dtr', person: activeFwbItem.person, intent: 'cool-off' }).then((ok) => { if (ok) close(); })}
                >
                  Cool Off Boundaries
                </Button>
              )}
              <Button
                kind="danger"
                disabled={busy}
                onClick={() => void dispatch({ type: 'fwb-end', person: activeFwbItem.person }).then((ok) => { if (ok) close(); })}
              >
                End Arrangement
              </Button>
            </div>
          }
        >
          <div className="biz-dialog-meters">
            <PageMeter label="Chemistry" value={activeFwbItem.chemistry} tone="metric" />
            <PageMeter label="Attachment" value={activeFwbItem.attachment} tone="inverse" />
            <PageMeter label="Discretion" value={activeFwbItem.discretion} tone="metric" />
          </div>
          <div className="biz-form">
            <label htmlFor="fwb-protection">Protection</label>
            <select id="fwb-protection" value={protection} disabled={busy} onChange={(e) => setProtection(e.target.value as 'barrier' | 'no-barrier')}>
              <option value="barrier">Barrier protection ({money(barrierFee(life))})</option>
              <option value="no-barrier">No protection (higher risk)</option>
            </select>
            <label htmlFor="fwb-rule">Ground rules</label>
            <select id="fwb-rule" value={selectedRule} disabled={busy} onChange={(e) => setSelectedRule(e.target.value as FwbRule)}>
              {fwbRules.map((rule) => (
                <option key={rule} value={rule}>{fwbRuleSpecs[rule].label}</option>
              ))}
            </select>
          </div>
          <Feedback error={problem} />
        </DetailDialog>
      )}

      {/* Propose FWB Dialog */}
      {canInteract && dialog?.kind === 'fwb-propose' && (
        <DetailDialog
          title="Propose FWB"
          description="Pick an eligible 21+ contact and set your ground rules."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="fire" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !selectedPerson || !!adultActionIssue(life, { type: 'fwb-propose', person: selectedPerson, rule: selectedRule })}
                onClick={() => void dispatch({ type: 'fwb-propose', person: selectedPerson, rule: selectedRule }).then((ok) => { if (ok) close(); })}
              >
                Propose FWB
              </Button>
            </div>
          }
        >
          <div className="biz-form">
            <label htmlFor="fwb-contact">Contact</label>
            <select id="fwb-contact" value={selectedPerson} disabled={busy} onChange={(e) => setSelectedPerson(e.target.value)}>
              {eligibleFriends.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.age} · {p.bond.affection}%)</option>
              ))}
            </select>
            <label htmlFor="fwb-propose-rule">Ground rules</label>
            <select id="fwb-propose-rule" value={selectedRule} disabled={busy} onChange={(e) => setSelectedRule(e.target.value as FwbRule)}>
              {fwbRules.map((rule) => (
                <option key={rule} value={rule}>{fwbRuleSpecs[rule].label}</option>
              ))}
            </select>
          </div>
          <Feedback error={problem ?? (selectedPerson ? adultActionIssue(life, { type: 'fwb-propose', person: selectedPerson, rule: selectedRule }) : null)} />
        </DetailDialog>
      )}

      {/* FWB Search Dialog */}
      {canInteract && dialog?.kind === 'fwb-search' && (
        <DetailDialog
          title="Casual Singles Mixer"
          description="Match with a 21+ local single looking for a casual arrangement."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="datingPhone" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!adultActionIssue(life, { type: 'fwb-search', rule: selectedRule })}
                onClick={() => void dispatch({ type: 'fwb-search', rule: selectedRule }).then((ok) => { if (ok) close(); })}
              >
                Search Matches
              </Button>
            </div>
          }
        >
          <div className="biz-form">
            <label htmlFor="fwb-search-rule">Preferred ground rules</label>
            <select id="fwb-search-rule" value={selectedRule} disabled={busy} onChange={(e) => setSelectedRule(e.target.value as FwbRule)}>
              {fwbRules.map((rule) => (
                <option key={rule} value={rule}>{fwbRuleSpecs[rule].label}</option>
              ))}
            </select>
          </div>
          <Feedback error={problem ?? adultActionIssue(life, { type: 'fwb-search', rule: selectedRule })} />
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
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!adultActionIssue(life, { type: 'adult-vip-nightlife', venue: dialog.venue })}
                onClick={() => void dispatch({ type: 'adult-vip-nightlife', venue: dialog.venue }).then((ok) => { if (ok) close(); })}
              >
                Attend ({money(vipVenueCost(life, dialog.venue))})
              </Button>
            </div>
          }
        >
          <div className="biz-dialog-meters">
            <PageMeter label="Meeting Odds" value={Math.round(vipVenueSpecs[dialog.venue].meetingChance * 100)} tone="metric" />
            <PageMeter label="Scandal Risk" value={Math.round(vipVenueSpecs[dialog.venue].scandalRisk * 100)} tone="inverse" />
          </div>
          <Rows
            items={[
              { label: 'Cover fee', value: money(vipVenueCost(life, dialog.venue)) },
              { label: 'Happiness / Stress', value: `+${vipVenueSpecs[dialog.venue].happiness} / ${vipVenueSpecs[dialog.venue].stress}` },
              { label: 'Charisma / Energy', value: `+${vipVenueSpecs[dialog.venue].charismaGain} / -${vipVenueSpecs[dialog.venue].energyCost}` },
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-vip-nightlife', venue: dialog.venue })} />
        </DetailDialog>
      )}

      {/* Private Subscription Creator Start Dialog */}
      {canInteract && dialog?.kind === 'creator-start' && (
        <DetailDialog
          title="Launch Creator Page"
          description="Set your handle and membership tier to start earning from subscribers."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="sparkle" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-start', handle: handleInput, tier: creatorTier })}
                onClick={() => void dispatch({ type: 'adult-creator-start', handle: handleInput, tier: creatorTier }).then((ok) => { if (ok) close(); })}
              >
                Launch Page
              </Button>
            </div>
          }
        >
          <div className="biz-form">
            <label htmlFor="creator-handle">Creator handle</label>
            <input id="creator-handle" type="text" maxLength={32} value={handleInput} disabled={busy} onChange={(e) => setHandleInput(e.target.value)} />
            <label htmlFor="creator-tier">Membership tier</label>
            <select id="creator-tier" value={creatorTier} disabled={busy} onChange={(e) => setCreatorTier(e.target.value as CreatorSubscriptionTier)}>
              {creatorSubscriptionTiers.map((tier) => (
                <option key={tier} value={tier}>{creatorTierSpecs[tier].label} ({creatorTierSpecs[tier].monthlyDisplay})</option>
              ))}
            </select>
          </div>
          {life.fame && (
            <Rows items={[{ label: 'Fame boost', value: `${life.fame.fame}% Fame` }]} />
          )}
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-start', handle: handleInput, tier: creatorTier })} />
        </DetailDialog>
      )}

      {/* Publish Drop Dialog */}
      {canInteract && dialog?.kind === 'creator-post' && creator?.active && (
        <DetailDialog
          title="Publish Exclusive Drop"
          description="Pick a shoot format to grow subscribers and collect tips."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={creatorPostSpecs[postKind].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-post', kind: postKind })}
                onClick={() => void dispatch({ type: 'adult-creator-post', kind: postKind }).then((ok) => { if (ok) close(); })}
              >
                Publish ({money(creatorPostCost(life, postKind))})
              </Button>
            </div>
          }
        >
          <div className="biz-dialog-meters">
            <PageMeter label="Allure" value={creator.allure} tone="metric" />
            <PageMeter label="Career Stigma" value={creator.stigma} tone="inverse" />
          </div>
          <div className="biz-form">
            <label htmlFor="creator-post-kind">Drop format</label>
            <select id="creator-post-kind" value={postKind} disabled={busy} onChange={(e) => setPostKind(e.target.value as CreatorPostKind)}>
              {creatorPostKinds.map((kind) => (
                <option key={kind} value={kind}>{creatorPostSpecs[kind].name} ({money(creatorPostCost(life, kind))})</option>
              ))}
            </select>
          </div>
          <Rows
            items={[
              { label: 'Production cost', value: money(creatorPostCost(life, postKind)) },
              { label: 'Allure / Stigma', value: `+${creatorPostSpecs[postKind].allureGain} / +${creatorPostSpecs[postKind].stigmaGain}` },
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-post', kind: postKind })} />
        </DetailDialog>
      )}

      {/* Change Creator Tier Dialog */}
      {canInteract && dialog?.kind === 'creator-tier' && creator?.active && (
        <DetailDialog
          title="Subscription Tier"
          description="Adjust your membership price and audience growth rate."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="files" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!adultActionIssue(life, { type: 'adult-creator-tier', tier: creatorTier })}
                onClick={() => void dispatch({ type: 'adult-creator-tier', tier: creatorTier }).then((ok) => { if (ok) close(); })}
              >
                Update Tier
              </Button>
            </div>
          }
        >
          <div className="biz-form">
            <label htmlFor="creator-tier-update">Tier</label>
            <select id="creator-tier-update" value={creatorTier} disabled={busy} onChange={(e) => setCreatorTier(e.target.value as CreatorSubscriptionTier)}>
              {creatorSubscriptionTiers.map((tier) => (
                <option key={tier} value={tier}>{creatorTierSpecs[tier].label} ({creatorTierSpecs[tier].monthlyDisplay})</option>
              ))}
            </select>
          </div>
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-creator-tier', tier: creatorTier })} />
        </DetailDialog>
      )}

      {/* Close Creator Page Dialog */}
      {canInteract && dialog?.kind === 'creator-close' && creator?.active && (
        <DetailDialog
          title="Close Creator Page"
          description={`Stop recurring payouts for ${creator.handle}. Past earnings stay in your bank.`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name="exit" />}
          variant="activity"
          mode="confirmation"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="danger"
                disabled={busy}
                onClick={() => void dispatch({ type: 'adult-creator-close' }).then((ok) => { if (ok) close(); })}
              >
                Close Page
              </Button>
            </div>
          }
        >
          <Rows items={[{ label: 'Lifetime earnings', value: money(creator.lifetimeEarnings) }]} />
          <Feedback error={problem} />
        </DetailDialog>
      )}

      {/* Sugar Match Dialog */}
      {canInteract && dialog?.kind === 'sugar-start' && (
        <DetailDialog
          title="Find a Sugar Match"
          description="Choose your role to match with a local partner."
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={sugarRoleSpecs[sugarRole].icon} />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!adultActionIssue(life, { type: 'adult-sugar-start', role: sugarRole })}
                onClick={() => void dispatch({ type: 'adult-sugar-start', role: sugarRole }).then((ok) => { if (ok) close(); })}
              >
                Match as {sugarRoleSpecs[sugarRole].label}
              </Button>
            </div>
          }
        >
          <div className="biz-form">
            <label htmlFor="sugar-role">Your role</label>
            <select id="sugar-role" value={sugarRole} disabled={busy} onChange={(e) => setSugarRole(e.target.value as SugarRole)}>
              {sugarRoles.map((role) => (
                <option key={role} value={role}>{sugarRoleSpecs[role].label}</option>
              ))}
            </select>
          </div>
          <Rows
            items={[
              { label: 'Annual allowance', value: `${money(sugarRoleSpecs[sugarRole].minAllowance)}–${money(sugarRoleSpecs[sugarRole].maxAllowance)}/yr` },
              ...(sugarRoleSpecs[sugarRole].minBankToStart > 0 ? [{ label: 'Min. balance', value: money(sugarRoleSpecs[sugarRole].minBankToStart) }] : []),
            ]}
          />
          <Feedback error={problem ?? adultActionIssue(life, { type: 'adult-sugar-start', role: sugarRole })} />
        </DetailDialog>
      )}

      {/* Sugar Manage Dialog */}
      {canInteract && dialog?.kind === 'sugar-manage' && activeSugarItem && activeSugarPerson && (
        <DetailDialog
          title={activeSugarPerson.name}
          description={`${sugarRoleSpecs[activeSugarItem.role].label} · ${activeSugarItem.role === 'sugar-baby' ? '+' : '-'}${money(activeSugarItem.allowance)}/yr`}
          eventCategory="After Dark (21+)"
          titleIcon={<Icon name={sugarRoleSpecs[activeSugarItem.role].icon} />}
          identity={<Portrait appearance={activeSugarPerson.appearance} age={activeSugarPerson.age} gender={activeSugarPerson.gender} focusFace />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
          actions={
            <div className="event-options">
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
                  ? `Send Luxury Gift (${money(sugarGiftCost(life))})`
                  : 'Request Shopping Spree'}
              </Button>
              <Button
                kind="danger"
                disabled={busy}
                onClick={() => void dispatch({ type: 'adult-sugar-end', person: activeSugarItem.person }).then((ok) => { if (ok) close(); })}
              >
                End Arrangement
              </Button>
            </div>
          }
        >
          <div className="biz-dialog-meters">
            <PageMeter label="Satisfaction" value={activeSugarItem.satisfaction} tone="metric" />
            <PageMeter label="Discretion" value={activeSugarItem.discretion} tone="metric" />
            <PageMeter label="Attachment" value={activeSugarItem.attachment} tone="inverse" />
          </div>
          <Rows
            items={[
              { label: 'Annual allowance', value: `${activeSugarItem.role === 'sugar-baby' ? '+' : '-'}${money(activeSugarItem.allowance)}/yr` },
              { label: 'Completed dates', value: activeSugarItem.dates },
            ]}
          />
          <Feedback error={problem} />
        </DetailDialog>
      )}
    </>
  );
}
