import { useState } from 'react';
import { countryOf } from '../src/data/geography';
import {
  agencyNameByCountry,
  agencyPensionMinYears,
  agencyRankSpecs,
  espionageMissionSpecs,
  militaryBranchSpecs,
  militaryPensionMinYears,
} from '../src/data/service';
import {
  activeAgency,
  activeMilitary,
  agencyApplyIssue,
  hasHigherDegree,
  hasMilitaryVeteranEdge,
  militaryEnlistIssue,
  militaryRankSpec,
  militaryRankTitle,
  nextAgencyRank,
  nextMilitaryRank,
  serviceHeadline,
} from '../src/engine/service';
import {
  agencyRanks,
  espionageMissionKinds,
  militaryBranches,
  militaryTracks,
} from '../src/engine/serviceTypes';
import type { EspionageMissionKind, MilitaryBranch, MilitaryTrack } from '../src/engine/serviceTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, FlatDirectory, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const servicePageTitles = {
  service: 'Military & Secret Agency',
} as const;

export function ServicePage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [enlistOpen, setEnlistOpen] = useState(false);
  const [branch, setBranch] = useState<MilitaryBranch>('army');
  const [track, setTrack] = useState<MilitaryTrack>('enlisted');
  const [missionOpen, setMissionOpen] = useState(false);
  const [missionKind, setMissionKind] = useState<EspionageMissionKind>('intel');
  const [retireOpen, setRetireOpen] = useState(false);

  const military = activeMilitary(life);
  const agency = activeAgency(life);
  const state = life.service;
  const country = countryOf(life.character.city);
  const localAgency = agencyNameByCountry[country] ?? 'National Intelligence Agency';
  const veteran = hasMilitaryVeteranEdge(life);
  const combatEdge = life.character.talent === 'combat';
  const sportsEdge = life.character.talent === 'sports';

  if (military) {
    const branchSpec = militaryBranchSpecs[military.branch];
    const rankTitle = militaryRankTitle(military.rank);
    const nextRank = nextMilitaryRank(military);
    const nextSpec = nextRank ? militaryRankSpec(nextRank) : null;
    const canPromote = nextSpec !== null && military.yearsServed >= nextSpec.minYears && military.performance >= nextSpec.minPerf;
    const drilled = state?.lastDrillYear === life.year;
    const deployed = state?.lastDeployYear === life.year;
    const agencyIssue = agencyApplyIssue(life);
    const earnsPension = military.yearsServed >= militaryPensionMinYears;

    return <>
      <CatalogProfile
        life={life}
        label="Active military service"
        title={`${rankTitle} · ${branchSpec.name}`}
        icon={branchSpec.icon}
        detail={`${military.track === 'officer' ? 'Officer' : 'Enlisted'} · ${money(military.salary)}/yr`}
        category="Military"
        description={`Serving in the ${branchSpec.name}. Complete drills, deployments, and earn promotions.`}
        details={<Rows items={[
          { label: 'Branch', value: branchSpec.name },
          { label: 'Track', value: military.track === 'officer' ? 'Officer' : 'Enlisted' },
          { label: 'Rank', value: rankTitle },
          { label: 'Annual salary', value: money(military.salary) },
          { label: 'Years served', value: `${military.yearsServed} yr${military.yearsServed === 1 ? '' : 's'}` },
          { label: 'Deployments', value: military.deployments },
          { label: 'Medals', value: military.medals },
          { label: 'Performance', value: `${military.performance}%` },
          { label: 'Pension status', value: earnsPension ? 'Eligible (40% salary)' : `${militaryPensionMinYears - military.yearsServed} yrs until pension` },
        ]} />}
      />

      <PageGroup title="Status">
        <MenuRow icon="medal" title="Service Performance" detail={`${military.deployments} deployments · ${military.medals} medals`}>
          <PageMeter label="Performance" value={military.performance} tone="metric" />
        </MenuRow>
      </PageGroup>

      <PageGroup title="Duties">
        <MenuRow
          icon="fitness"
          title="Drills & Training"
          detail={drilled ? 'Completed this year.' : 'Boost Performance, Athleticism & Discipline.'}
          disabled={busy || drilled}
          onClick={() => void dispatch({ type: 'military-drill' })}
        />
        <MenuRow
          icon="shield"
          title="Volunteer Deployment"
          detail={deployed ? 'Completed this year.' : 'Earn hazard pay & medals. Carries injury or KIA risk.'}
          disabled={busy || deployed}
          onClick={() => void dispatch({ type: 'military-deploy' })}
        />
        <MenuRow
          icon="harder"
          title="Request Promotion"
          detail={nextSpec
            ? (canPromote ? `Eligible for ${nextSpec.title}.` : `Next: ${nextSpec.title} (${nextSpec.minYears} yrs, ${nextSpec.minPerf}% perf).`)
            : 'Top rank reached.'}
          disabled={busy || !canPromote}
          onClick={() => void dispatch({ type: 'military-promote' })}
        />
        {veteran && (
          <MenuRow
            icon="spy"
            title={`Transfer to ${localAgency}`}
            detail={agencyIssue ?? 'Veteran fast-track (+20% vetting chance).'}
            disabled={busy || !!agencyIssue}
            onClick={() => void dispatch({ type: 'agency-apply' })}
          />
        )}
        <MenuRow
          icon="retire"
          title={earnsPension ? 'Retire with Pension' : 'Honorable Discharge'}
          detail={earnsPension ? 'Qualifies for lifetime military pension.' : 'Leave service early (no pension).'}
          opensDialog
          disabled={busy}
          onClick={() => { clearMessage(); setRetireOpen(true); }}
        />
      </PageGroup>

      <Feedback error={problem} />

      {retireOpen && (
        <DetailDialog
          title={earnsPension ? 'Retire from Military' : 'Honorable Discharge'}
          description={earnsPension
            ? `Retire as ${rankTitle} and collect a lifetime annual pension.`
            : `Leave the ${branchSpec.name} after ${military.yearsServed} years of service?`}
          eventCategory="Military"
          titleIcon={<Icon name="medal" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={() => setRetireOpen(false)}
        >
          <Button
            kind="primary"
            disabled={busy}
            onClick={() => void dispatch({ type: 'military-retire' }).then((ok) => { if (ok) setRetireOpen(false); })}
          >
            Confirm Discharge
          </Button>
        </DetailDialog>
      )}
    </>;
  }

  if (agency) {
    const rankSpec = agencyRankSpecs[agency.rank];
    const nextRank = nextAgencyRank(agency.rank);
    const nextSpec = nextRank ? agencyRankSpecs[nextRank] : null;
    const canPromote = nextSpec !== null && agency.missionsDone >= nextSpec.minMissions && agency.standing >= nextSpec.minStanding;
    const rankIdx = agencyRanks.indexOf(agency.rank);
    const ranMission = state?.lastMissionYear === life.year;
    const refreshedCover = state?.lastCoverYear === life.year;
    const drilled = state?.lastDrillYear === life.year;
    const earnsPension = agency.yearsServed >= agencyPensionMinYears;
    const chosenMission = espionageMissionSpecs[missionKind];
    const missionLocked = rankIdx < chosenMission.minRankIndex;

    return <>
      <CatalogProfile
        life={life}
        label="Active intelligence operative"
        title={`${rankSpec.title} · "${agency.codename}"`}
        icon="spy"
        detail={`${agency.agencyName} · ${money(agency.salary)}/yr`}
        category="Secret Agency"
        description={`Classified operative for ${agency.agencyName}. Guard your cover and execute missions.`}
        details={<Rows items={[
          { label: 'Agency', value: agency.agencyName },
          { label: 'Codename', value: `"${agency.codename}"` },
          { label: 'Rank', value: rankSpec.title },
          { label: 'Annual salary', value: money(agency.salary) },
          { label: 'Years served', value: `${agency.yearsServed} yr${agency.yearsServed === 1 ? '' : 's'}` },
          { label: 'Missions completed', value: agency.missionsDone },
          { label: 'Intelligence stars', value: agency.medals },
          { label: 'Cover integrity', value: `${agency.cover}%` },
          { label: 'Agency standing', value: `${agency.standing}%` },
          { label: 'Pension status', value: earnsPension ? 'Eligible (45% salary)' : `${agencyPensionMinYears - agency.yearsServed} yrs until pension` },
        ]} />}
      />

      <PageGroup title="Operative Metrics">
        <MenuRow icon="eye" title="Cover Integrity" detail={agency.cover < 35 ? 'Dangerously exposed!' : 'Identity security.'}>
          <PageMeter label="Cover" value={agency.cover} tone="metric" />
        </MenuRow>
        <MenuRow icon="spy" title="Agency Standing" detail={`${agency.missionsDone} missions · ${agency.medals} stars`}>
          <PageMeter label="Standing" value={agency.standing} tone="metric" />
        </MenuRow>
      </PageGroup>

      <PageGroup title="Operations">
        <MenuRow
          icon="spy"
          title="Run Espionage Mission"
          detail={ranMission ? 'Completed a mission this year.' : 'Select a classified op for bonus pay & Standing.'}
          opensDialog
          disabled={busy || ranMission}
          onClick={() => { clearMessage(); setMissionOpen(true); }}
        />
        <MenuRow
          icon="shield"
          title="Maintain Cover"
          detail={refreshedCover ? 'Refreshed this year.' : 'Restore Cover Integrity & lower stress.'}
          disabled={busy || refreshedCover}
          onClick={() => void dispatch({ type: 'agency-cover' })}
        />
        <MenuRow
          icon="fitness"
          title="Combat & Tradecraft Drill"
          detail={drilled ? 'Completed this year.' : 'Sharpen Smarts, Discipline & Standing.'}
          disabled={busy || drilled}
          onClick={() => void dispatch({ type: 'agency-drill' })}
        />
        <MenuRow
          icon="harder"
          title="Request Promotion"
          detail={nextSpec
            ? (canPromote ? `Eligible for ${nextSpec.title}.` : `Next: ${nextSpec.title} (${nextSpec.minMissions} ops, ${nextSpec.minStanding}% standing).`)
            : 'Agency Director reached.'}
          disabled={busy || !canPromote}
          onClick={() => void dispatch({ type: 'agency-promote' })}
        />
        <MenuRow
          icon="retire"
          title={earnsPension ? 'Retire from Agency' : 'Resign from Agency'}
          detail={earnsPension ? 'Qualifies for lifetime intelligence pension.' : 'Step out of active duty.'}
          opensDialog
          disabled={busy}
          onClick={() => { clearMessage(); setRetireOpen(true); }}
        />
      </PageGroup>

      <Feedback error={problem} />

      {missionOpen && (
        <DetailDialog
          title="Run Espionage Mission"
          description="Pick a covert assignment. Higher tiers pay more but carry Cover and KIA risk."
          eventCategory="Secret Agency"
          titleIcon={<Icon name="spy" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={() => setMissionOpen(false)}
        >
          <form
            className="activity-form field-grid"
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy && !missionLocked) {
                void dispatch({ type: 'agency-mission', mission: missionKind }).then((ok) => {
                  if (ok) setMissionOpen(false);
                });
              }
            }}
          >
            <label>
              Mission type
              <select
                value={missionKind}
                onChange={(event) => setMissionKind(event.target.value as EspionageMissionKind)}
              >
                {espionageMissionKinds.map((id) => {
                  const spec = espionageMissionSpecs[id];
                  const reqRank = agencyRankSpecs[agencyRanks[spec.minRankIndex]!].title;
                  return (
                    <option key={id} value={id}>
                      {spec.title}{rankIdx < spec.minRankIndex ? ` (Requires ${reqRank})` : ''}
                    </option>
                  );
                })}
              </select>
            </label>
            <Rows items={[
              { label: 'Briefing', value: chosenMission.shortDesc },
              { label: 'Standing gain', value: `+${chosenMission.standingGain}%` },
              { label: 'Cover risk', value: `-${chosenMission.coverRisk}%` },
              ...(combatEdge ? [{ label: 'Combat Talent', value: '+12% success · lower KIA risk' }] : []),
            ]} />
            {missionLocked && (
              <p className="healthcare-hint" role="status">
                Requires rank {agencyRankSpecs[agencyRanks[chosenMission.minRankIndex]!].title}.
              </p>
            )}
            <Button type="submit" kind="primary" disabled={busy || missionLocked}>
              Deploy on Mission
            </Button>
          </form>
        </DetailDialog>
      )}

      {retireOpen && (
        <DetailDialog
          title={earnsPension ? 'Retire from Agency' : 'Resign from Agency'}
          description={earnsPension
            ? `Retire as ${rankSpec.title} with a lifetime government pension.`
            : 'Leave intelligence service and return to civilian life?'}
          eventCategory="Secret Agency"
          titleIcon={<Icon name="spy" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={() => setRetireOpen(false)}
        >
          <Button
            kind="primary"
            disabled={busy}
            onClick={() => void dispatch({ type: 'agency-retire' }).then((ok) => { if (ok) setRetireOpen(false); })}
          >
            Confirm Departure
          </Button>
        </DetailDialog>
      )}
    </>;
  }

  // Not currently serving: show recruitment hub
  const enlistIssue = militaryEnlistIssue(life, branch, track);
  const agencyIssue = agencyApplyIssue(life);
  const branchSpec = militaryBranchSpecs[branch];
  const history = state?.history ?? [];

  return <>
    <CatalogProfile
      life={life}
      label="Military and Secret Agency"
      title="Military & Secret Agency"
      icon="medal"
      detail={state?.pensionAnnual ? `Retired · Pension ${money(state.pensionAnnual)}/yr` : `Armed Forces & ${localAgency}`}
      category="Career"
      description="Enlist in the Armed Forces or apply to your nation's Secret Agency for covert operations."
      details={<Rows items={[
        { label: 'National agency', value: localAgency },
        { label: 'Veteran fast-track', value: veteran ? 'Active (+20% agency vetting)' : 'Serve as Sergeant/Officer to unlock' },
        ...(combatEdge ? [{ label: 'Combat Talent', value: '+15% vetting · +12% mission success' }] : []),
        ...(sportsEdge ? [{ label: 'Sports Talent', value: '+10% military enlistment' }] : []),
        ...(state?.pensionAnnual ? [{ label: 'Annual pension', value: `${money(state.pensionAnnual)}/yr` }] : []),
      ]} />}
    />

    <FlatDirectory label="Service paths">
      <MenuRow
        icon="medal"
        title="Enlist in Armed Forces"
        detail="Army, Navy, or Air Force (Enlisted 18+ · Officer 21+ with degree)."
        opensDialog
        disabled={busy}
        onClick={() => { clearMessage(); setEnlistOpen(true); }}
      />
      <MenuRow
        icon="spy"
        title={`Apply to ${localAgency}`}
        detail={agencyIssue ?? (veteran ? 'Veteran fast-track (+20% vetting chance).' : 'Covert intelligence career (Age 21+ · Smarts 68%+).')}
        disabled={busy || !!agencyIssue}
        onClick={() => void dispatch({ type: 'agency-apply' })}
      />
    </FlatDirectory>

    {history.length > 0 && (
      <PageGroup title="Service Record">
        {history.slice().reverse().map((item, idx) => (
          <MenuRow
            key={`${item.startYear}-${idx}`}
            icon={item.kind === 'military' ? 'medal' : 'spy'}
            title={serviceHeadline(item)}
            detail={`${item.startYear}–${item.endYear ?? life.year} · ${item.yearsServed} yrs · ${item.medals} medals`}
          />
        ))}
      </PageGroup>
    )}

    <Feedback error={problem} />

    {enlistOpen && (
      <DetailDialog
        title="Enlist in Armed Forces"
        description="Choose your branch and entry track."
        eventCategory="Military"
        titleIcon={<Icon name="medal" />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={() => setEnlistOpen(false)}
      >
        <form
          className="activity-form field-grid"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && !enlistIssue) {
              void dispatch({ type: 'military-enlist', branch, track }).then((ok) => {
                if (ok) setEnlistOpen(false);
              });
            }
          }}
        >
          <label>
            Branch
            <select value={branch} onChange={(event) => setBranch(event.target.value as MilitaryBranch)}>
              {militaryBranches.map((id) => (
                <option key={id} value={id}>{militaryBranchSpecs[id].name}</option>
              ))}
            </select>
          </label>
          <label>
            Entry track
            <select value={track} onChange={(event) => setTrack(event.target.value as MilitaryTrack)}>
              {militaryTracks.map((id) => (
                <option key={id} value={id}>
                  {id === 'officer' ? `Officer (Age 21+ · Degree${hasHigherDegree(life) ? '' : ' required'})` : 'Enlisted (Age 18+)'}
                </option>
              ))}
            </select>
          </label>
          <Rows items={[
            { label: 'Focus', value: branchSpec.shortDesc },
            { label: 'Minimums', value: `Health ${branchSpec.minHealth}% · Smarts ${branchSpec.minSmarts}%` },
            ...(combatEdge ? [{ label: 'Combat Talent', value: '+15% recruitment & lower KIA risk' }] : []),
            ...(sportsEdge ? [{ label: 'Sports Talent', value: '+10% recruitment chance' }] : []),
          ]} />
          {enlistIssue && <p className="healthcare-hint" role="status">{enlistIssue}</p>}
          <Button type="submit" kind="primary" disabled={busy || !!enlistIssue}>
            Submit Enlistment
          </Button>
        </form>
      </DetailDialog>
    )}
  </>;
}
