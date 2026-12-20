import { useEffect, useState } from 'react';
import { ribbonCatalog } from '../src/data/ribbons';
import type { RibbonId, RibbonSpec } from '../src/data/ribbons';
import { evaluateLifeRibbon } from '../src/engine/ribbons';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { readCemeteryRecords, useGame } from './browserStore';
import type { CemeteryRecord } from './browserStore';
import { DetailDialog } from './detailDialog';
import { MenuRow } from './playDirectory';
import { Portrait } from './portraits';
import { Button, Heading, Icon, Rows } from './ui';

export function RibbonBanner({ life }: { life: Life }) {
  const [open, setOpen] = useState(false);
  const award = evaluateLifeRibbon(life);
  return <>
    <button
      type="button"
      className="ribbon-banner"
      style={{ '--ribbon-accent': award.accent } as React.CSSProperties}
      onClick={() => setOpen(true)}
    >
      <span className="ribbon-banner-icon" aria-hidden="true"><Icon name={award.icon} /></span>
      <span className="ribbon-banner-body">
        <small>Life Ribbon Earned</small>
        <strong>{award.title}</strong>
        <span>{award.tagline}</span>
      </span>
      <span className="ribbon-banner-tag"><Icon name="ribbon" /></span>
    </button>
    {open && <DetailDialog
      title={`${award.title} Ribbon`}
      description={award.tagline}
      eventCategory="Life Ribbon"
      titleIcon={<Icon name={award.icon} />}
      mode="details"
      showCategory
      variant="activity"
      onDismiss={() => setOpen(false)}
    >
      <Rows items={[
        { label: 'Why earned', value: award.reason },
        { label: 'Requirement', value: award.requirement },
      ]} />
    </DetailDialog>}
  </>;
}

export function RibbonsCollectionSection({ earnedIds }: { earnedIds: ReadonlySet<RibbonId> }) {
  const [selected, setSelected] = useState<RibbonSpec | null>(null);
  return <>
    <div className="ribbon-collection-head">
      <strong>Life Ribbons</strong>
      <span>{earnedIds.size} / {ribbonCatalog.length} collected</span>
    </div>
    <div className="achievement-catalog">
      {ribbonCatalog.map((spec) => {
        const earned = earnedIds.has(spec.id);
        return <MenuRow
          key={spec.id}
          icon={earned ? spec.icon : 'ribbon'}
          title={spec.title}
          detail={earned ? spec.tagline : spec.requirement}
          value={earned ? 'Collected' : 'Locked'}
          opensDialog
          onClick={() => setSelected(spec)}
        />;
      })}
    </div>
    {selected && <DetailDialog
      title={`${selected.title} Ribbon`}
      description={selected.tagline}
      eventCategory="Life Ribbons"
      titleIcon={<Icon name={selected.icon} />}
      mode="details"
      showCategory
      variant="activity"
      onDismiss={() => setSelected(null)}
    >
      <Rows items={[
        { label: 'Status', value: earnedIds.has(selected.id) ? 'Collected' : 'Locked' },
        { label: 'Requirement', value: selected.requirement },
      ]} />
    </DetailDialog>}
  </>;
}

export function CemeteryPage({ open }: { open: (id: string) => void }) {
  const saves = useGame((state) => state.saves);
  const [records, setRecords] = useState<CemeteryRecord[] | null>(null);
  const [selected, setSelected] = useState<CemeteryRecord | null>(null);

  useEffect(() => {
    let active = true;
    void readCemeteryRecords().then((list) => {
      if (active) setRecords(list);
    }).catch(() => {
      if (active) setRecords([]);
    });
    return () => { active = false; };
  }, [saves]);

  const earnedRibbons = new Set((records ?? []).map((entry) => entry.ribbon.id));

  return (
    <main className="inner" id="main">
      <Heading
        title="Cemetery"
        detail={records ? `${records.length} ${records.length === 1 ? 'life' : 'lives'} remembered · ${earnedRibbons.size}/${ribbonCatalog.length} Ribbons` : 'Loading records…'}
      />
      <section className="surface cemetery-list" aria-label="Hall of Lives">
        {records && records.length === 0 && (
          <p className="cemetery-empty">No completed lives yet. Finish a life to earn a Ribbon and place a memorial here.</p>
        )}
        {(records ?? []).map((entry) => (
          <button
            type="button"
            className="cemetery-card"
            key={entry.id}
            onClick={() => setSelected(entry)}
          >
            <div className="cemetery-portrait" aria-hidden="true">
              {entry.portrait ? <Portrait {...entry.portrait} /> : <Icon name="headstone" />}
            </div>
            <div className="cemetery-body">
              <div className="cemetery-top">
                <strong>
                  {entry.name}
                  {entry.generation > 1 && <span className="gen-badge">Gen {entry.generation}</span>}
                </strong>
                <span
                  className="ribbon-pill"
                  style={{ '--ribbon-accent': entry.ribbon.accent } as React.CSSProperties}
                >
                  <Icon name={entry.ribbon.icon} /> {entry.ribbon.title}
                </span>
              </div>
              <span className="cemetery-meta">
                {entry.birthYear}–{entry.deathYear} · Age {entry.age} · {entry.city}
              </span>
              <span className="cemetery-sub">
                {entry.causeOfDeath} · Net worth {money(entry.netWorth)}
              </span>
            </div>
          </button>
        ))}
      </section>

      {selected && (
        <DetailDialog
          title={selected.name}
          description={`${selected.ribbon.title} — ${selected.ribbon.tagline}`}
          eventCategory="Cemetery"
          titleIcon={<Icon name={selected.ribbon.icon} />}
          mode="details"
          showCategory
          variant="activity"
          onDismiss={() => setSelected(null)}
        >
          <Rows items={[
            { label: 'Lifespan', value: `${selected.birthYear}–${selected.deathYear} (Age ${selected.age})` },
            { label: 'Cause of death', value: selected.causeOfDeath },
            { label: 'Location', value: `${selected.city}, ${selected.country}` },
            { label: 'Final net worth', value: money(selected.netWorth) },
            { label: 'Life Ribbon', value: selected.ribbon.title },
            { label: 'Ribbon reason', value: selected.ribbon.reason },
            ...(selected.generation > 1 ? [{ label: 'Dynasty', value: `Generation ${selected.generation}` }] : []),
          ]} />
          <div className="dialog-primary-cta">
            <Button kind="primary" icon="history" onClick={() => {
              const id = selected.id;
              setSelected(null);
              open(id);
            }}>
              Open Full Life Summary
            </Button>
          </div>
        </DetailDialog>
      )}
    </main>
  );
}
