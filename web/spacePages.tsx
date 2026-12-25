import { useState } from 'react';
import { countryOf } from '../src/data/geography';
import {
  astronautRankSpecs,
  spaceAgencyByCountry,
  spaceMissionSpecs,
  spaceTourismSpecs,
  spaceTrainingSpecs,
} from '../src/data/space';
import {
  activeAstronaut,
  astronautHeadline,
  nextAstronautRank,
  spaceApplyIssue,
  spaceTourismCost,
  spaceTourismIssue,
} from '../src/engine/space';
import {
  astronautRanks,
  spaceMissionKinds,
  spaceTourismPackages,
  spaceTrainingKinds,
} from '../src/engine/spaceTypes';
import type {
  SpaceMissionKind,
  SpaceTourismPackage,
  SpaceTrainingKind,
} from '../src/engine/spaceTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const spacePageTitles = {
  space: 'Space Agency & Tourism',
} as const;

type SpaceDialog =
  | { kind: 'train'; training: SpaceTrainingKind }
  | { kind: 'mission'; mission: SpaceMissionKind }
  | { kind: 'tourism'; pkg: SpaceTourismPackage }
  | { kind: 'retire' };

export function SpacePage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, setDialog] = useState<SpaceDialog | null>(null);
  const astro = activeAstronaut(life);
  const canInteract = canOpenCatalogDetails(life) && !life.character.causeOfDeath;
  const localAgency = spaceAgencyByCountry[countryOf(life.character.city)] ?? 'National Space Agency';
  const applyErr = spaceApplyIssue(life);
  const nextRank = astro ? nextAstronautRank(astro.rank) : null;

  const open = (next: SpaceDialog) => { clearMessage(); setDialog(next); };
  const close = () => setDialog(null);

  return (
    <>
      <CatalogProfile
        life={life}
        label="Space Program"
        title={astro ? astronautHeadline(astro) : localAgency}
        icon="globe"
        detail={astro
          ? `${money(astro.salary)}/yr · ${astro.missionsCompleted} missions · ${astro.medals} medals`
          : `Astronaut Corps & Billionaire Space Tourism`}
        category="Space Agency"
        description={astro
          ? `Serving in ${astro.agencyName}. Train for flight readiness and lead orbital, Lunar, or Mars expeditions.`
          : `Apply to ${localAgency} (requires Smarts 75%+, Health 70%+, STEM degree or Military veteran edge), or book private Space Tourism.`}
        details={astro ? (
          <>
            <PageMeter label="Flight Readiness" value={astro.readiness} tone="metric" />
            <PageMeter label="Performance" value={astro.performance} tone="metric" />
            <Rows items={[
              { label: 'Rank', value: astronautRankSpecs[astro.rank].title },
              { label: 'Annual Salary', value: money(astro.salary) },
              { label: 'Moon Walks / Mars Landings', value: `${astro.moonWalks} / ${astro.marsLandings}` },
              { label: 'Space Tourism Flights', value: life.space?.tourismFlights ?? 0 },
            ]} />
          </>
        ) : (
          <Rows items={[
            { label: 'Local Agency', value: localAgency },
            { label: 'Eligibility', value: applyErr ?? 'Eligible to apply' },
            { label: 'Space Tourism Flights', value: life.space?.tourismFlights ?? 0 },
          ]} />
        )}
      />

      {!astro && (
        <PageGroup title="Astronaut Career">
          <MenuRow
            icon="globe"
            title={`Apply to ${localAgency}`}
            detail={applyErr ?? 'Full-time Astronaut Corps · Orbital, Lunar & Mars missions'}
            disabled={!canInteract || busy || !!applyErr}
            onClick={() => void dispatch({ type: 'space-apply' })}
          />
        </PageGroup>
      )}

      {astro && (
        <>
          <PageGroup title="Astronaut Training">
            {spaceTrainingKinds.map((kind) => {
              const spec = spaceTrainingSpecs[kind];
              const done = life.space?.lastTrainYear === life.year;
              return (
                <MenuRow
                  key={kind}
                  icon="athleticism"
                  title={spec.title}
                  detail={done ? 'Completed training this year' : spec.tagline}
                  opensDialog
                  disabled={!canInteract || busy || done}
                  onClick={() => open({ kind: 'train', training: kind })}
                />
              );
            })}
          </PageGroup>

          <PageGroup title="Space Missions">
            {spaceMissionKinds.map((mission) => {
              const spec = spaceMissionSpecs[mission];
              const rankIdx = astronautRanks.indexOf(astro.rank);
              const locked = rankIdx < spec.minRankIndex;
              const done = life.space?.lastMissionYear === life.year;
              return (
                <MenuRow
                  key={mission}
                  icon={spec.icon}
                  title={spec.title}
                  detail={locked
                    ? `Unlocks at ${astronautRankSpecs[astronautRanks[spec.minRankIndex]!].title}`
                    : done
                      ? 'Already flew a mission this year'
                      : spec.tagline}
                  value={`+${spec.fameGain} Fame`}
                  opensDialog
                  disabled={!canInteract || busy || locked || done}
                  onClick={() => open({ kind: 'mission', mission })}
                />
              );
            })}
          </PageGroup>

          <PageGroup title="Career Advancement">
            {nextRank && (
              <MenuRow
                icon="trophy"
                title={`Request Promotion → ${astronautRankSpecs[nextRank].title}`}
                detail={`Requires ${astronautRankSpecs[nextRank].minYears} yrs, ${astronautRankSpecs[nextRank].minPerf}% perf & ${astronautRankSpecs[nextRank].minMissions} missions`}
                disabled={!canInteract || busy}
                onClick={() => void dispatch({ type: 'space-promote' })}
              />
            )}
            <MenuRow
              icon="exit"
              title="Retire from Space Agency"
              detail="Step down with honor and return to civilian life"
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'retire' })}
            />
          </PageGroup>
        </>
      )}

      <PageGroup title="Billionaire Space Tourism">
        {spaceTourismPackages.map((pkg) => {
          const spec = spaceTourismSpecs[pkg];
          const cost = spaceTourismCost(life, pkg);
          const issue = spaceTourismIssue(life, pkg);
          return (
            <MenuRow
              key={pkg}
              icon="sparkle"
              title={spec.title}
              detail={issue ?? `${spec.tagline} · +${spec.fameGain} Fame`}
              value={money(cost)}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'tourism', pkg })}
            />
          );
        })}
      </PageGroup>

      {canInteract && dialog?.kind === 'train' && (() => {
        const spec = spaceTrainingSpecs[dialog.training];
        return (
          <DetailDialog
            title={spec.title}
            description={spec.tagline}
            eventCategory="Space Agency"
            titleIcon={<Icon name="globe" />}
            variant="activity"
            mode="confirmation"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <Rows items={[
              { label: 'Readiness Boost', value: `+${spec.readinessGain}%` },
              { label: 'Performance Boost', value: `+${spec.perfGain}%` },
            ]} />
            <Feedback problem={problem} />
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy}
                onClick={() => void dispatch({ type: 'space-train', kind: dialog.training }).then((ok) => { if (ok) close(); })}
              >
                Start Training
              </Button>
            </div>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'mission' && (() => {
        const spec = spaceMissionSpecs[dialog.mission];
        return (
          <DetailDialog
            title={spec.title}
            description={spec.tagline}
            eventCategory="Space Mission"
            titleIcon={<Icon name={spec.icon} />}
            variant="activity"
            mode="confirmation"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <Rows items={[
              { label: 'Difficulty', value: `${spec.difficulty}%` },
              { label: 'Fame Reward', value: `+${spec.fameGain} Fame` },
              { label: 'Hazard Risk', value: `${Math.round(spec.kiaRisk * 100)}% fatal risk` },
            ]} />
            <Feedback problem={problem} />
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy}
                onClick={() => void dispatch({ type: 'space-mission', mission: dialog.mission }).then((ok) => { if (ok) close(); })}
              >
                Launch Mission
              </Button>
            </div>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'tourism' && (() => {
        const spec = spaceTourismSpecs[dialog.pkg];
        const cost = spaceTourismCost(life, dialog.pkg);
        const issue = spaceTourismIssue(life, dialog.pkg);
        return (
          <DetailDialog
            title={spec.title}
            description={spec.tagline}
            eventCategory="Space Tourism"
            titleIcon={<Icon name="sparkle" />}
            variant="activity"
            mode="confirmation"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <Rows items={[
              { label: 'Ticket Price', value: money(cost) },
              { label: 'Fame Boost', value: `+${spec.fameGain}` },
              { label: 'Your Balance', value: money(life.character.bank) },
            ]} />
            <Feedback problem={issue ?? problem} />
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!issue}
                onClick={() => void dispatch({ type: 'space-tourism', pkg: dialog.pkg }).then((ok) => { if (ok) close(); })}
              >
                Book Launch ({money(cost)})
              </Button>
            </div>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'retire' && astro && (
        <DetailDialog
          title="Retire from Space Agency?"
          description={`Step down from ${astro.agencyName} after ${astro.missionsCompleted} missions.`}
          eventCategory="Space Agency"
          titleIcon={<Icon name="exit" />}
          variant="activity"
          mode="confirmation"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <div className="event-options">
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => void dispatch({ type: 'space-retire' }).then((ok) => { if (ok) close(); })}
            >
              Confirm Retirement
            </Button>
          </div>
        </DetailDialog>
      )}
    </>
  );
}
