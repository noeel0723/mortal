import { useState } from 'react';
import { countryOf } from '../src/data/geography';
import {
  syndicateFamilyForCountry,
  syndicateOperationSpecs,
  syndicateRankSpecs,
} from '../src/data/syndicate';
import {
  activeSyndicate,
  nextSyndicateRank,
  syndicateActionIssue,
  syndicateOperationHaul,
  syndicateOperationSuccessChance,
} from '../src/engine/syndicate';
import { syndicateOperations } from '../src/engine/syndicateTypes';
import type { SyndicateOperation } from '../src/engine/syndicateTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const syndicatePageTitles = {
  syndicate: 'Syndicate',
} as const;

export function SyndicatePage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, setDialog] = useState<'operation' | 'informant' | 'leave' | null>(null);
  const [operation, setOperation] = useState<SyndicateOperation>('extortion');

  const member = activeSyndicate(life);
  const country = countryOf(life.character.city);
  const localFamily = syndicateFamilyForCountry(country);
  const canInteract = canOpenCatalogDetails(life);

  const close = () => {
    clearMessage();
    setDialog(null);
  };

  const joinIssue = syndicateActionIssue(life, { type: 'syndicate-join' });
  const opAction = { type: 'syndicate-operation', operation } as const;
  const opIssue = syndicateActionIssue(life, opAction);
  const workIssue = syndicateActionIssue(life, { type: 'syndicate-work' });
  const promoteIssue = syndicateActionIssue(life, { type: 'syndicate-promote' });
  const informantIssue = syndicateActionIssue(life, { type: 'syndicate-informant' });
  const leaveIssue = syndicateActionIssue(life, { type: 'syndicate-leave' });

  const nextRank = member ? nextSyndicateRank(member.rank) : null;
  const opHaul = syndicateOperationHaul(life, operation);
  const opChance = syndicateOperationSuccessChance(life, operation);

  return <>
    <CatalogProfile
      life={life}
      label="Syndicate overview"
      title={member ? `${syndicateRankSpecs[member.rank].title} · ${member.familyName}` : localFamily}
      icon={member ? syndicateRankSpecs[member.rank].icon : 'fist'}
      detail={member
        ? `${member.missionsDone} ops · ${syndicateRankSpecs[member.rank].cutPercent}% cut · ${money(member.lifetimeTake)} take`
        : `${life.character.city} · Organized Crime`}
      category="Syndicate"
      description={member
        ? `Active ${syndicateRankSpecs[member.rank].title} in ${member.familyName}.${member.informant ? ' Secretly feeding intel to federal agents.' : ''}`
        : `Join ${localFamily} as an Associate and climb to Godfather through high-stakes operations.`}
      details={<Rows items={[
        { label: 'Syndicate', value: member ? member.familyName : localFamily },
        { label: 'Rank', value: member ? syndicateRankSpecs[member.rank].title : 'Outsider' },
        ...(member ? [
          { label: 'Standing', value: `${member.standing}%` },
          { label: 'Notoriety', value: `${member.notoriety}%` },
          { label: 'Operation Cut', value: `${syndicateRankSpecs[member.rank].cutPercent}%` },
          { label: 'Operations Completed', value: member.missionsDone },
          { label: 'Lifetime Take', value: money(member.lifetimeTake) },
          { label: 'Informant Status', value: member.informant ? 'Wearing a wire' : 'Loyal' },
        ] : []),
      ]} />}
    >
      {member && (
        <>
          <PageMeter label="Standing" value={member.standing} tone="metric" />
          <PageMeter label="Notoriety" value={member.notoriety} tone="inverse" />
        </>
      )}
    </CatalogProfile>

    {member ? (
      <PageGroup title="Underworld Actions">
        <MenuRow
          icon={syndicateOperationSpecs[operation].icon}
          title="Run Syndicate Operation"
          detail={opIssue ?? 'Extortion, smuggling, vault heist & intimidation'}
          opensDialog
          disabled={busy || !!opIssue}
          onClick={() => { clearMessage(); setDialog('operation'); }}
        />
        <MenuRow
          icon="fist"
          title="Work Harder for the Family"
          detail={workIssue ?? 'Boost Standing without police risk (1x/yr)'}
          disabled={busy || !!workIssue}
          onClick={() => void dispatch({ type: 'syndicate-work' })}
        />
        {nextRank && (
          <MenuRow
            icon={syndicateRankSpecs[nextRank].icon}
            title={`Request Promotion (${syndicateRankSpecs[nextRank].title})`}
            detail={promoteIssue ?? `Unlock ${syndicateRankSpecs[nextRank].cutPercent}% cut & leadership perks`}
            disabled={busy || !!promoteIssue}
            onClick={() => void dispatch({ type: 'syndicate-promote' })}
          />
        )}
        <MenuRow
          icon="court"
          title="Go to Police (Turn Informant)"
          detail={informantIssue ?? 'Secretly wear a wire for federal investigators'}
          opensDialog
          disabled={busy || !!informantIssue}
          onClick={() => { clearMessage(); setDialog('informant'); }}
        />
        <MenuRow
          icon="exit"
          title="Leave Syndicate"
          detail="Step away from organized crime"
          opensDialog
          disabled={busy || !!leaveIssue}
          onClick={() => { clearMessage(); setDialog('leave'); }}
        />
      </PageGroup>
    ) : (
      <PageGroup title="Underworld Entry">
        <MenuRow
          icon="fist"
          title={`Join ${localFamily}`}
          detail={joinIssue ?? 'Start as Associate (35% cut) · Combat Talent shines'}
          disabled={busy || !!joinIssue}
          onClick={() => void dispatch({ type: 'syndicate-join' })}
        />
      </PageGroup>
    )}

    {canInteract && dialog === 'operation' && member && (
      <DetailDialog
        title="Run Syndicate Operation"
        description={`Pick an operation for ${member.familyName}.`}
        eventCategory="Syndicate"
        titleIcon={<Icon name={syndicateOperationSpecs[operation].icon} />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={close}
      >
        <label className="gift-picker">
          Operation
          <select value={operation} disabled={busy} onChange={(e) => setOperation(e.target.value as SyndicateOperation)}>
            {syndicateOperations.map((id) => (
              <option key={id} value={id}>
                {syndicateOperationSpecs[id].label}
              </option>
            ))}
          </select>
        </label>
        <Rows items={[
          { label: 'Role', value: syndicateOperationSpecs[operation].tagline },
          { label: 'Est. Your Cut', value: money(opHaul.playerCut) },
          { label: 'Success Chance', value: `${opChance}%` },
        ]} />
        <Feedback error={problem ?? opIssue} />
        <Button
          kind="primary"
          disabled={busy || !!opIssue}
          onClick={() => void dispatch(opAction).then((ok) => { if (ok) close(); })}
        >
          Execute Operation
        </Button>
      </DetailDialog>
    )}

    {canInteract && dialog === 'informant' && member && (
      <DetailDialog
        title="Turn Federal Informant"
        description={`Secretly wear a wire inside ${member.familyName}? If caught, the family will show no mercy.`}
        eventCategory="Syndicate"
        titleIcon={<Icon name="court" />}
        variant="activity"
        mode="confirmation"
        dismissDisabled={busy}
        onDismiss={close}
      >
        <Feedback error={problem ?? informantIssue} />
        <Button
          kind="primary"
          disabled={busy || !!informantIssue}
          onClick={() => void dispatch({ type: 'syndicate-informant' }).then((ok) => { if (ok) close(); })}
        >
          Agree to Wear Wire
        </Button>
      </DetailDialog>
    )}

    {canInteract && dialog === 'leave' && member && (
      <DetailDialog
        title={`Leave ${member.familyName}`}
        description="Walk away from the syndicate and return to civilian life?"
        eventCategory="Syndicate"
        titleIcon={<Icon name="exit" />}
        variant="activity"
        mode="confirmation"
        dismissDisabled={busy}
        onDismiss={close}
      >
        <Feedback error={problem ?? leaveIssue} />
        <Button
          kind="primary"
          disabled={busy || !!leaveIssue}
          onClick={() => void dispatch({ type: 'syndicate-leave' }).then((ok) => { if (ok) close(); })}
        >
          Confirm Exit
        </Button>
      </DetailDialog>
    )}
  </>;
}
