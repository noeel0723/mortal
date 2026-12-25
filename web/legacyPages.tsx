import { useState } from 'react';
import { countries } from '../src/data/geography';
import { assetById } from '../src/data/shops';
import {
  eligibleHeirs,
  estateDistribution,
  legacyInfo,
  willIssue,
} from '../src/engine/legacy';
import type { EligibleHeir } from '../src/engine/legacy';
import type { WillMode } from '../src/engine/legacyTypes';
import type { Life } from '../src/engine/types';
import { characterName } from '../src/engine/personNames';
import { money } from '../src/i18n/en';
import { playSfx } from './audio';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, MenuRow, PageGroup } from './playDirectory';
import type { Navigate } from './playPages';
import { Portrait } from './portraits';
import { Button, Feedback, Icon, Rows } from './ui';

export const legacyPageTitles = {
  legacy: 'Family Legacy',
  will: 'Will & Testament',
} as const;

export type LegacyPageId = keyof typeof legacyPageTitles;

function willSummaryText(life: Life): string {
  const will = life.legacy?.will;
  if (!will || will.mode === 'equal') return 'Divided equally among heirs';
  if (will.mode === 'charity') return 'Donated to charity';
  const heir = eligibleHeirs(life).find((item) => item.id === will.heirId);
  return heir ? `Sole heir: ${heir.person.name}` : 'Sole heir (unavailable — defaults to equal split)';
}

function estateSummaryRows(life: Life, heirId?: string) {
  const preview = estateDistribution(life, heirId);
  return {
    preview,
    rows: [
      { label: 'Liquid wealth', value: money(preview.grossLiquid) },
      { label: 'Physical assets', value: money(preview.grossPhysical) },
      { label: 'Debts & liabilities', value: preview.liabilitiesSettled > 0 ? `−${money(preview.liabilitiesSettled)}` : money(0) },
      { label: 'Estimated estate tax', value: preview.estateTax > 0 ? `−${money(preview.estateTax)}` : '$0 (exempt under $25k)' },
      { label: 'Net distributable estate', value: money(preview.netEstateAfterTax) },
    ],
  };
}

export function WillDialog({ life, close }: { life: Life; close: () => void }) {
  const { busy, dispatch } = useGame();
  const heirs = eligibleHeirs(life);
  const currentWill = life.legacy?.will;
  const [mode, setMode] = useState<WillMode>(currentWill?.mode ?? 'equal');
  const [heirId, setHeirId] = useState<string>(currentWill?.heirId ?? heirs[0]?.id ?? '');
  const activeHeirId = mode === 'sole-heir' ? (heirs.some((item) => item.id === heirId) ? heirId : heirs[0]?.id) : undefined;
  const { preview } = estateSummaryRows(life, activeHeirId);
  const action = { type: 'set-will' as const, mode, ...(mode === 'sole-heir' && activeHeirId ? { heirId: activeHeirId } : {}) };
  const issue = willIssue(life, action);

  return <DetailDialog
    title="Will & Testament"
    description="Choose how your net estate and physical assets are distributed."
    eventCategory="Finances"
    titleIcon={<Icon name="bonds" />}
    mode="selection"
    variant="activity"
    dismissDisabled={busy}
    onDismiss={() => { if (!busy) close(); }}
    actions={<Button kind="primary" disabled={busy || !!issue}
      onClick={() => void dispatch(action).then((ok) => { if (ok) { playSfx('positive'); close(); } })}>
      Save Will & Testament
    </Button>}>
    <Rows items={[
      { label: 'Current plan', value: willSummaryText(life) },
      ...(currentWill ? [{ label: 'Last updated', value: `Year ${currentWill.updatedYear}` }] : []),
      { label: 'Net distributable estate', value: money(preview.netEstateAfterTax) },
      { label: 'Eligible heirs', value: heirs.length },
    ]} />
    <div className="will-mode-list" role="radiogroup" aria-label="Will distribution mode">
      <MenuRow
        icon="court"
        title="Divide Equally"
        detail="Split net estate evenly across all living children or grandchildren."
        pressed={mode === 'equal'}
        disabled={busy}
        onClick={() => { playSfx('tap'); setMode('equal'); }}
      />
      <MenuRow
        icon="crown"
        title="Sole Heir"
        detail={heirs.length ? 'Leave 100% of your net estate and assets to one descendant.' : 'Requires at least one living child or grandchild.'}
        pressed={mode === 'sole-heir'}
        disabled={busy || !heirs.length}
        onClick={() => { playSfx('tap'); setMode('sole-heir'); if (!heirId && heirs[0]) setHeirId(heirs[0].id); }}
      />
      <MenuRow
        icon="support"
        title="Donate to Charity"
        detail="Donate your entire net estate to charity while keeping the family name."
        pressed={mode === 'charity'}
        disabled={busy}
        onClick={() => { playSfx('tap'); setMode('charity'); }}
      />
    </div>
    {mode === 'sole-heir' && heirs.length > 0 && (
      <div className="legacy-heir-picker">
        <label htmlFor="will-sole-heir">Designated sole heir</label>
        <select id="will-sole-heir" disabled={busy} value={activeHeirId ?? ''} onChange={(event) => setHeirId(event.target.value)}>
          {heirs.map((item) => (
            <option key={item.id} value={item.id}>
              {item.person.name} ({item.relation}, Age {item.age} · {item.city})
            </option>
          ))}
        </select>
      </div>
    )}
    {issue && <p className="healthcare-hint">{issue}</p>}
  </DetailDialog>;
}

export function WillPage({ life, go }: { life: Life; go: Navigate }) {
  return <LegacyPage life={life} go={go} initialModal="will" />;
}

type LegacyModal = 'will' | 'estate' | 'heirs' | 'history' | 'received';

export function LegacyPage({ life, go, initialModal }: { life: Life; go: Navigate; initialModal?: LegacyModal }) {
  const [modal, setModal] = useState<LegacyModal | null>(initialModal ?? null);
  const info = legacyInfo(life);
  const heirs = eligibleHeirs(life);
  const combinedAncestorsWealth = info.ancestors.reduce((sum, item) => sum + Math.max(0, item.netWorth), 0);
  const { preview, rows: estateRows } = estateSummaryRows(life, life.legacy?.will?.heirId);
  const canEditWill = life.character.age >= 18 && !life.character.causeOfDeath;

  function closeModal() {
    setModal(null);
    if (initialModal === 'will') go('legacy', undefined, true);
  }

  return <>
    <CatalogProfile
      life={life}
      label={`${info.familyName} Dynasty`}
      title={`${info.familyName} Dynasty`}
      icon="crown"
      detail={`Generation ${info.generation} · ${characterName(life.character)} · ${heirs.length} living ${heirs.length === 1 ? 'heir' : 'heirs'}`}
      category="Family"
      description={`Review generational overview and lineage records for the ${info.familyName} family.`}
      details={<Rows items={[
        { label: 'Current generation', value: `Generation ${info.generation}` },
        { label: 'Current torchbearer', value: characterName(life.character) },
        { label: 'Previous generations recorded', value: info.ancestors.length },
        { label: 'Living descendants (heirs)', value: heirs.length },
        { label: 'Will status', value: willSummaryText(life) },
        ...(info.ancestors.length > 0 ? [{ label: 'Historical peak estates sum', value: money(combinedAncestorsWealth) }] : []),
      ]} />}
    />

    <PageGroup title="Visual Dynasty Tree">
      {(() => {
        const dynastyRank = info.generation >= 5
          ? 'Legendary Empire'
          : info.generation >= 3
            ? 'Established Dynasty'
            : info.generation >= 2
              ? 'Rising House'
              : 'Founding Line';
        const totalLineageWealth = info.ancestors.reduce((sum, a) => sum + a.netWorth, 0) + preview.netEstateAfterTax;
        return (
          <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Rows items={[
              { label: 'Dynasty Rank', value: dynastyRank },
              { label: 'Bloodline Generations', value: `Generation ${info.generation}` },
              { label: 'Cumulative Dynasty Wealth', value: money(totalLineageWealth) },
            ]} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
              {info.ancestors.map((anc) => (
                <div key={`gen-${anc.generation}-${anc.birthYear}`} style={{ borderLeft: '3px solid #2563eb', paddingLeft: 10, paddingTop: 2, paddingBottom: 2 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>Gen {anc.generation} · {anc.name} ({anc.age} yrs)</div>
                  <div style={{ fontSize: 12, opacity: 0.78 }}>{anc.career} · {anc.city} · Net Worth {money(anc.netWorth)}</div>
                </div>
              ))}
              <div style={{ borderLeft: '3px solid #16a34a', paddingLeft: 10, paddingTop: 2, paddingBottom: 2 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>Gen {info.generation} (Current) · {characterName(life.character)} ({life.character.age} yrs)</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>{life.character.city} · Estate {money(preview.netEstateAfterTax)}</div>
              </div>
            </div>
          </div>
        );
      })()}
    </PageGroup>

    <PageGroup title="Estate & Lineage">
      {canEditWill && (
        <MenuRow
          icon="bonds"
          title="Will & Testament"
          detail={willSummaryText(life)}
          opensDialog
          onClick={() => setModal('will')}
        />
      )}
      <MenuRow
        icon="bank"
        title="Estate Breakdown"
        detail={`Net distributable estate · ${money(preview.netEstateAfterTax)}`}
        opensDialog
        onClick={() => setModal('estate')}
      />
      <MenuRow
        icon="classroom"
        title="Living Heirs"
        detail={heirs.length ? `${heirs.length} eligible ${heirs.length === 1 ? 'descendant' : 'descendants'}` : 'No living children or grandchildren yet'}
        opensDialog
        onClick={() => setModal('heirs')}
      />
      <MenuRow
        icon="history"
        title="Generational History"
        detail={info.ancestors.length ? `${info.ancestors.length} past ${info.ancestors.length === 1 ? 'generation' : 'generations'} recorded` : `Generation ${info.generation} · No past generations yet`}
        opensDialog
        onClick={() => setModal('history')}
      />
      {info.received && (
        <MenuRow
          icon="gift"
          title="Inheritance Received"
          detail={`From ${info.received.fromName} (Gen ${info.received.fromGeneration}) · ${money(info.received.netCash)}`}
          opensDialog
          onClick={() => setModal('received')}
        />
      )}
    </PageGroup>

    {modal === 'will' && canEditWill && !life.pending && !life.notices.length && (
      <WillDialog life={life} close={closeModal} />
    )}

    {modal === 'estate' && !life.pending && !life.notices.length && (
      <DetailDialog
        title="Estate Breakdown"
        description="Estimated liquid wealth, physical assets, liabilities, and estate tax."
        eventCategory="Finances"
        titleIcon={<Icon name="bank" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={closeModal}>
        <Rows items={estateRows} />
      </DetailDialog>
    )}

    {modal === 'heirs' && !life.pending && !life.notices.length && (
      <DetailDialog
        title="Living Heirs"
        description={heirs.length ? `Eligible descendants who can inherit the ${info.familyName} estate.` : `You have no living children or grandchildren yet.`}
        eventCategory="Family"
        titleIcon={<Icon name="classroom" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={closeModal}>
        {heirs.length > 0 && <div className="legacy-heirs-dialog-list">
          {heirs.map((heir) => {
            const dist = estateDistribution(life, heir.id);
            const shareText = dist.effectiveMode === 'charity'
              ? 'Estate donated to charity'
              : `Est. ${money(dist.netCash)}${dist.transferableAssets.length ? ` + ${dist.transferableAssets.length} ${dist.transferableAssets.length === 1 ? 'asset' : 'assets'}` : ''}`;
            return <MenuRow
              key={heir.id}
              avatar={<Portrait appearance={heir.person.appearance} age={heir.age} gender={heir.person.gender} focusFace label={`Portrait of ${heir.person.name}`} />}
              title={heir.person.name}
              detail={`${heir.relation} · Age ${heir.age} · ${shareText}`}
            />;
          })}
        </div>}
      </DetailDialog>
    )}

    {modal === 'history' && !life.pending && !life.notices.length && (
      <DetailDialog
        title="Generational History"
        description={info.ancestors.length
          ? `Recorded generations of the ${info.familyName} dynasty.`
          : `You are Generation ${info.generation} of the ${info.familyName} legacy. Raise children and continue as an heir after this life ends to build a multi-generational history.`}
        eventCategory="Family"
        titleIcon={<Icon name="history" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={closeModal}>
        {!!info.ancestors.length && <div className="travel-history-list">
          {[...info.ancestors].reverse().map((ancestor) => (
            <section className="travel-history-entry" key={`${ancestor.generation}-${ancestor.birthYear}`}>
              <h3 className="travel-history-entry-title">
                <Icon name="crown" />
                <span>Gen {ancestor.generation} · {ancestor.name} ({ancestor.birthYear}–{ancestor.deathYear})</span>
              </h3>
              <Rows items={[
                { label: 'Location', value: `${ancestor.city}, ${ancestor.country}` },
                { label: 'Career', value: ancestor.career },
                { label: 'Cause of death', value: ancestor.causeOfDeath },
                { label: 'Education', value: ancestor.education },
                { label: 'Final net worth', value: money(ancestor.netWorth) },
                { label: 'Estate transferred', value: money(ancestor.estateTransferred) },
                ...(ancestor.heirName ? [{ label: 'Succeeded by', value: ancestor.heirName }] : []),
              ]} />
            </section>
          ))}
        </div>}
      </DetailDialog>
    )}

    {modal === 'received' && info.received && !life.pending && !life.notices.length && (
      <DetailDialog
        title="Inheritance Received"
        description={`Assets and wealth transferred from Generation ${info.received.fromGeneration}.`}
        eventCategory="Finances"
        titleIcon={<Icon name="gift" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={closeModal}>
        <Rows items={[
          { label: 'Inherited from', value: `${info.received.fromName} (Gen ${info.received.fromGeneration})` },
          { label: 'Year transferred', value: info.received.year },
          { label: 'Estate share', value: `${info.received.sharePercent}%` },
          { label: 'Cash received', value: money(info.received.netCash) },
          { label: 'Properties & vehicles inherited', value: info.received.assetsInherited },
          ...(info.received.estateTax > 0 ? [{ label: 'Estate tax paid', value: money(info.received.estateTax) }] : []),
        ]} />
      </DetailDialog>
    )}
  </>;
}

export function ContinueLegacySection({ life, openSlot }: {
  life: Life;
  openSlot?: (slotId: string) => void;
}) {
  const { busy, problem, continueAsHeir, saves } = useGame();
  const [selectedHeir, setSelectedHeir] = useState<EligibleHeir | null>(null);
  const heirs = eligibleHeirs(life);
  const info = legacyInfo(life);
  const existingContinuation = info.continuedTo?.slotId && saves.some((item) => item.id === info.continuedTo?.slotId)
    ? info.continuedTo
    : undefined;

  const selectedDist = selectedHeir ? estateDistribution(life, selectedHeir.id) : null;

  async function confirmContinue(heir: EligibleHeir) {
    const nextSlotId = await continueAsHeir(heir.id);
    if (nextSlotId) {
      playSfx('positive');
      setSelectedHeir(null);
      openSlot?.(nextSlotId);
    }
  }

  return <>
    <section className="play-group">
      <h2 className="play-group-title">Generational Legacy · Gen {info.generation}</h2>
      <div className="play-group-list">
        {existingContinuation && openSlot && (
          <MenuRow
            icon="crown"
            title={`Continue as ${existingContinuation.heirName}`}
            detail={`Generation ${info.generation + 1} is already in progress.`}
            chevron
            onClick={() => { playSfx('tap'); openSlot(existingContinuation.slotId!); }}
          />
        )}

        {heirs.length === 0 ? (
          <p className="play-empty">
            No living children or grandchildren remain to continue the {info.familyName} dynasty.
          </p>
        ) : (
          <>
            <p className="legacy-intro">
              Choose a living descendant to carry the {info.familyName} family into Generation {info.generation + 1}.
            </p>
            {heirs.map((heir) => {
              const dist = estateDistribution(life, heir.id);
              const detailParts = [
                `${heir.relation} · Age ${heir.age} · ${heir.city}, ${countries[heir.countryId].name}`,
                dist.effectiveMode === 'charity'
                  ? 'Estate donated to charity'
                  : `Inherits ${money(dist.netCash)}${dist.transferableAssets.length ? ` + ${dist.transferableAssets.length} ${dist.transferableAssets.length === 1 ? 'asset' : 'assets'}` : ''}`,
              ];
              return (
                <button
                  key={heir.id}
                  type="button"
                  className="legacy-heir-row"
                  disabled={busy}
                  onClick={() => { playSfx('popup'); setSelectedHeir(heir); }}
                >
                  <div className="legacy-heir-portrait">
                    <Portrait appearance={heir.person.appearance} age={heir.age} gender={heir.person.gender} focusFace />
                  </div>
                  <div className="legacy-heir-copy">
                    <strong>
                      {heir.person.name}
                      {heir.designated && <span className="legacy-heir-badge">Sole Heir</span>}
                    </strong>
                    <span>{detailParts[0]}</span>
                    <span className="legacy-heir-share">{detailParts[1]}</span>
                  </div>
                  <span className="menu-row-chevron" aria-hidden="true">›</span>
                </button>
              );
            })}
          </>
        )}
      </div>
    </section>

    {selectedHeir && selectedDist && (
      <DetailDialog
        title={`Continue as ${selectedHeir.person.name}`}
        description={`Step into Generation ${info.generation + 1} of the ${info.familyName} family in ${selectedHeir.city}, ${countries[selectedHeir.countryId].name}.`}
        mode="decision"
        eventCategory="Generational Legacy"
        titleIcon={<Icon name="crown" />}
        dismissDisabled={busy}
        onDismiss={() => setSelectedHeir(null)}
        actions={
          <div className="event-options">
            <Button icon="crown" kind="primary" disabled={busy} onClick={() => void confirmContinue(selectedHeir)}>
              Continue as {selectedHeir.person.name}
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setSelectedHeir(null)}>
              Cancel
            </Button>
          </div>
        }
      >
        <div className="event-identity">
          <Portrait appearance={selectedHeir.person.appearance} age={selectedHeir.age} gender={selectedHeir.person.gender} focusFace />
          <div>
            <strong>{selectedHeir.person.name}</strong>
            <span>{selectedHeir.relation} · Age {selectedHeir.age} · {selectedHeir.education}</span>
          </div>
        </div>
        <Rows items={[
          { label: 'Will plan', value: selectedDist.effectiveMode === 'charity' ? 'Charity donation' : selectedDist.effectiveMode === 'sole-heir' ? 'Sole heir' : `Equal split (${selectedDist.beneficiaryCount})` },
          { label: 'Estate share', value: `${selectedDist.sharePercent}%` },
          { label: 'Cash inherited', value: money(selectedDist.netCash) },
          { label: 'Estate tax deducted', value: money(selectedDist.estateTax) },
          { label: 'Assets inherited', value: selectedDist.transferableAssets.length
            ? selectedDist.transferableAssets.map((item) => assetById.get(item.id)?.name ?? item.id).join(', ')
            : 'None' },
          ...(selectedDist.inheritedCompany ? [{ label: 'Company inherited', value: `${selectedDist.inheritedCompany.name} (CEO)` }] : []),
        ]} />
        <Feedback error={problem} />
      </DetailDialog>
    )}
  </>;
}
