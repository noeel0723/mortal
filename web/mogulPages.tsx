import { useState } from 'react';
import { mogulProjectSpecs, mogulStudioSpecs } from '../src/data/mogul';
import {
  activeMogulStudio,
  maxMogulRoster,
  mogulActionIssue,
  mogulProjectBudget,
  mogulStartupCost,
} from '../src/engine/mogul';
import { mogulProjectTiers, mogulStudioKinds } from '../src/engine/mogulTypes';
import type { MogulProjectTier, MogulStudioKind } from '../src/engine/mogulTypes';
import { characterName } from '../src/engine/personNames';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const mogulPageTitles = {
  mogul: 'Media Mogul',
} as const;

type MogulDialog =
  | { kind: 'found'; studioKind: MogulStudioKind }
  | { kind: 'greenlight' }
  | { kind: 'sell' };

export function MogulPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, setDialog] = useState<MogulDialog | null>(null);
  const [studioName, setStudioName] = useState(() => `${characterName(life.character).split(' ').at(-1) ?? 'Star'} Entertainment`);
  const [tier, setTier] = useState<MogulProjectTier>('indie');
  const [title, setTitle] = useState('Neon Horizon');
  const [leadId, setLeadId] = useState('');

  const studio = activeMogulStudio(life);
  const canInteract = canOpenCatalogDetails(life) && !life.character.causeOfDeath;
  const open = (next: MogulDialog) => { clearMessage(); setDialog(next); };
  const close = () => setDialog(null);

  if (!studio) {
    return (
      <>
        <CatalogProfile
          life={life}
          label="Media Mogul"
          title="Own an Entertainment Empire"
          icon="movie"
          detail="Film Studio · Record Label · Talent Agency"
          category="Special Career"
          description="Found your own studio, sign A-list NPC stars, greenlight blockbusters, and build a billion-dollar media empire. Can be run alongside Fame or CEO roles."
          details={<Rows items={[
            { label: 'Unlock age', value: '21+' },
            { label: 'Your balance', value: money(life.character.bank) },
          ]} />}
        />

        <PageGroup title="Found a Media Company">
          {mogulStudioKinds.map((kind) => {
            const spec = mogulStudioSpecs[kind];
            const cost = mogulStartupCost(life, kind);
            const issue = mogulActionIssue(life, { type: 'mogul-found', kind, name: studioName });
            return (
              <MenuRow
                key={kind}
                icon={spec.icon}
                title={spec.title}
                detail={issue ?? spec.tagline}
                value={money(cost)}
                opensDialog
                disabled={!canInteract || busy}
                onClick={() => {
                  const last = characterName(life.character).split(' ').at(-1) ?? 'Apex';
                  setStudioName(kind === 'film-studio' ? `${last} Pictures` : kind === 'record-label' ? `${last} Records` : `${last} Talent Group`);
                  open({ kind: 'found', studioKind: kind });
                }}
              />
            );
          })}
        </PageGroup>

        {canInteract && dialog?.kind === 'found' && (() => {
          const spec = mogulStudioSpecs[dialog.studioKind];
          const cost = mogulStartupCost(life, dialog.studioKind);
          const issue = mogulActionIssue(life, { type: 'mogul-found', kind: dialog.studioKind, name: studioName });
          return (
            <DetailDialog
              title={`Found ${spec.title}`}
              description={spec.tagline}
              eventCategory="Media Mogul"
              titleIcon={<Icon name={spec.icon} />}
              variant="activity"
              mode="selection"
              dismissDisabled={busy}
              onDismiss={close}
            >
              <label className="gift-picker">
                Company name
                <input type="text" maxLength={40} value={studioName} onChange={(e) => setStudioName(e.target.value)} />
              </label>
              <Rows items={[
                { label: 'Startup Cost', value: money(cost) },
                { label: 'Your Balance', value: money(life.character.bank) },
              ]} />
              <Feedback problem={issue ?? problem} />
              <Button
                kind="primary"
                disabled={busy || !!issue}
                onClick={() => void dispatch({ type: 'mogul-found', kind: dialog.studioKind, name: studioName }).then((ok) => { if (ok) close(); })}
              >
                Found Studio ({money(cost)})
              </Button>
            </DetailDialog>
          );
        })()}
      </>
    );
  }

  const studioSpec = mogulStudioSpecs[studio.kind];
  const signIssue = mogulActionIssue(life, { type: 'mogul-sign-talent' });
  const chosenLead = studio.roster.some((t) => t.id === leadId) ? leadId : (studio.roster[0]?.id ?? '');

  return (
    <>
      <CatalogProfile
        life={life}
        label={studioSpec.title}
        title={studio.name}
        icon={studioSpec.icon}
        detail={`Valuation ${money(studio.valuation)} · ${studio.awards} awards · ${studio.roster.length}/${maxMogulRoster} stars`}
        category="Media Mogul"
        description={`Founded ${studio.foundedYear}. Sign rising stars, greenlight ${studioSpec.projectNoun.toLowerCase()}s, and grow your valuation.`}
        details={(
          <>
            <PageMeter label="Studio Reputation" value={studio.reputation} tone="metric" />
            <Rows items={[
              { label: 'Valuation', value: money(studio.valuation) },
              { label: 'Lifetime Profit', value: money(studio.lifetimeProfit) },
              { label: 'Industry Awards', value: studio.awards },
            ]} />
          </>
        )}
      />

      <PageGroup title="Studio Operations">
        <MenuRow
          icon={studioSpec.icon}
          title={`Greenlight ${studioSpec.projectNoun}`}
          detail={studio.roster.length === 0
            ? 'Sign at least 1 star to your roster first'
            : studio.lastProjectYear === life.year
              ? `Already released a ${studioSpec.projectNoun.toLowerCase()} this year`
              : `Produce an Indie, Mainstream, or Global Blockbuster ${studioSpec.projectNoun.toLowerCase()}`}
          opensDialog
          disabled={!canInteract || busy || studio.roster.length === 0 || studio.lastProjectYear === life.year}
          onClick={() => {
            setTitle(studioSpec.defaultTitles[studio.productions.length % studioSpec.defaultTitles.length]!);
            setLeadId(studio.roster[0]?.id ?? '');
            open({ kind: 'greenlight' });
          }}
        />
        <MenuRow
          icon="star"
          title="Scout & Sign New Talent"
          detail={signIssue ?? `Recruit a new ${studioSpec.talentRole} to your roster`}
          disabled={!canInteract || busy || !!signIssue}
          onClick={() => void dispatch({ type: 'mogul-sign-talent' })}
        />
        <MenuRow
          icon="bank"
          title="Sell Media Company"
          detail={`Exit buyout valuation ~${money(studio.valuation)}`}
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => open({ kind: 'sell' })}
        />
      </PageGroup>

      <PageGroup title={`Signed Roster (${studio.roster.length}/${maxMogulRoster})`}>
        {studio.roster.length === 0 ? (
          <p className="play-empty">No signed stars yet. Scout talent to start producing hits.</p>
        ) : (
          studio.roster.map((star) => (
            <MenuRow
              key={star.id}
              icon="person"
              title={star.name}
              detail={`${star.role} · Talent ${star.talentRating}% · Star Power ${star.starPower}%`}
              value="Drop"
              disabled={!canInteract || busy}
              onClick={() => void dispatch({ type: 'mogul-drop-talent', talentId: star.id })}
            />
          ))
        )}
      </PageGroup>

      {studio.productions.length > 0 && (
        <PageGroup title="Recent Releases">
          {[...studio.productions].reverse().slice(0, 6).map((prod) => (
            <MenuRow
              key={prod.id}
              icon={prod.awardWon ? 'trophy' : studioSpec.icon}
              title={prod.title}
              detail={`${prod.year} · ${prod.leadTalent} · ${prod.reception}% score${prod.awardWon ? ' · Award Winner' : ''}`}
              value={`${prod.netProfit >= 0 ? '+' : '−'}${money(Math.abs(prod.netProfit))}`}
            />
          ))}
        </PageGroup>
      )}

      {canInteract && dialog?.kind === 'greenlight' && (() => {
        const budget = mogulProjectBudget(life, tier);
        const greenlightAction = { type: 'mogul-greenlight' as const, tier, title, talentId: chosenLead };
        const err = mogulActionIssue(life, greenlightAction);
        return (
          <DetailDialog
            title={`Greenlight ${studioSpec.projectNoun}`}
            description="Choose production tier, title, and lead star."
            eventCategory="Media Mogul"
            titleIcon={<Icon name={studioSpec.icon} />}
            variant="activity"
            mode="selection"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <label className="gift-picker">
              Title
              <input type="text" maxLength={48} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="gift-picker">
              Budget Tier
              <select value={tier} disabled={busy} onChange={(e) => setTier(e.target.value as MogulProjectTier)}>
                {mogulProjectTiers.map((t) => (
                  <option key={t} value={t}>
                    {mogulProjectSpecs[t].label} ({money(mogulProjectBudget(life, t))})
                  </option>
                ))}
              </select>
            </label>
            <label className="gift-picker">
              Lead Star
              <select value={chosenLead} disabled={busy} onChange={(e) => setLeadId(e.target.value)}>
                {studio.roster.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Talent {s.talentRating}% · Star {s.starPower}%)
                  </option>
                ))}
              </select>
            </label>
            <Rows items={[
              { label: 'Production Budget', value: money(budget) },
              { label: 'Your Balance', value: money(life.character.bank) },
            ]} />
            <Feedback problem={err ?? problem} />
            <Button
              kind="primary"
              disabled={busy || !!err}
              onClick={() => void dispatch(greenlightAction).then((ok) => { if (ok) close(); })}
            >
              Produce & Release ({money(budget)})
            </Button>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'sell' && (
        <DetailDialog
          title={`Sell ${studio.name}?`}
          description="Accept a conglomerate buyout offer and cash out your equity."
          eventCategory="Media Mogul"
          titleIcon={<Icon name="bank" />}
          variant="activity"
          mode="confirmation"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <Rows items={[
            { label: 'Gross Buyout Valuation', value: money(studio.valuation) },
            { label: 'Lifetime Profit', value: money(studio.lifetimeProfit) },
          ]} />
          <div className="event-options">
            <Button
              kind="primary"
              disabled={busy}
              onClick={() => void dispatch({ type: 'mogul-sell' }).then((ok) => { if (ok) close(); })}
            >
              Sell Studio
            </Button>
          </div>
        </DetailDialog>
      )}
    </>
  );
}
