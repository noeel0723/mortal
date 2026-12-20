import { useState } from 'react';
import { countries, countryOf } from '../src/data/geography';
import {
  budgetSpecs,
  localizedOfficeTitle,
  officeSpecs,
  platformSpecs,
  policySpecs,
  strategySpecs,
} from '../src/data/politics';
import {
  activePoliticalOffice,
  campaignBudgetCost,
  electionWinChance,
  officeAnnualSalary,
  officeEligibilityIssue,
  politicsActionIssue,
} from '../src/engine/politics';
import {
  campaignBudgets,
  campaignStrategies,
  officeTiers,
  policyFocuses,
  politicalPlatforms,
} from '../src/engine/politicsTypes';
import type {
  CampaignBudget,
  CampaignStrategy,
  OfficeTier,
  PolicyFocus,
  PoliticalPlatform,
} from '../src/engine/politicsTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const politicsPageTitles = {
  politics: 'Politics',
} as const;

export function PoliticsPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, setDialog] = useState<'run' | 'policy' | 'resign' | null>(null);
  const [tier, setTier] = useState<OfficeTier>('council');
  const [platform, setPlatform] = useState<PoliticalPlatform>('economy');
  const [budget, setBudget] = useState<CampaignBudget>('standard');
  const [strategy, setStrategy] = useState<CampaignStrategy>('honest');
  const [policy, setPolicy] = useState<PolicyFocus>('healthcare');

  const active = activePoliticalOffice(life);
  const state = life.politics;
  const history = state?.history ?? [];
  const country = countryOf(life.character.city);
  const countryName = countries[country].name;
  const canInteract = canOpenCatalogDetails(life);

  const openRun = (initialTier?: OfficeTier) => {
    clearMessage();
    if (initialTier) setTier(initialTier);
    else if (active) {
      const nextTier = officeTiers.find((id) => officeSpecs[id].rank > officeSpecs[active.tier].rank);
      if (nextTier) setTier(nextTier);
    }
    setDialog('run');
  };

  const close = () => {
    clearMessage();
    setDialog(null);
  };

  const runAction = { type: 'politics-run', tier, platform, budget, strategy } as const;
  const runIssue = politicsActionIssue(life, runAction);
  const runCost = campaignBudgetCost(life, tier, budget);
  const runSalary = officeAnnualSalary(life, tier);
  const runChance = electionWinChance(life, tier, platform, budget, strategy);

  const policyAction = { type: 'politics-policy', focus: policy } as const;
  const policyIssue = politicsActionIssue(life, policyAction);
  const rallyIssue = politicsActionIssue(life, { type: 'politics-rally' });
  const mediaIssue = politicsActionIssue(life, { type: 'politics-media' });
  const resignIssue = politicsActionIssue(life, { type: 'politics-resign' });

  const canRunHigher = active ? officeSpecs[active.tier].rank < 4 : true;

  return <>
    <CatalogProfile
      life={life}
      label="Politics profile"
      title={active ? active.title : 'Politics & Public Office'}
      icon={active ? officeSpecs[active.tier].icon : 'court'}
      detail={active
        ? `Year ${active.yearsServed + 1} of ${active.termLength} · ${money(active.salary)}/yr`
        : `${countryName} · Run for local or national office`}
      category="Politics"
      description={active
        ? `Serving ${countryName} on a ${platformSpecs[active.platform].label} platform.`
        : `Campaign for public office in ${countryName} from local council to national leadership.`}
      details={<Rows items={[
        { label: 'Status', value: active ? active.title : 'Private citizen' },
        ...(active ? [
          { label: 'Platform', value: platformSpecs[active.platform].label },
          { label: 'Approval', value: `${active.approval}%` },
          { label: 'Annual Salary', value: `${money(active.salary)}/yr` },
          { label: 'Term Progress', value: `${active.yearsServed} / ${active.termLength} yrs` },
          { label: 'Policies Passed', value: active.policiesPassed },
          { label: 'Vote Share Won', value: `${active.voteShare}%` },
        ] : []),
        { label: 'Elections Won', value: state?.electionsWon ?? 0 },
        { label: 'Elections Lost', value: state?.electionsLost ?? 0 },
        { label: 'Scandals', value: state?.scandalCount ?? 0 },
      ]} />}
    >
      {active && <PageMeter label="Approval" value={active.approval} tone="metric" />}
    </CatalogProfile>

    {active ? (
      <PageGroup title="Public Duties">
        <MenuRow
          icon={policySpecs[policy].icon}
          title="Pass Policy Directive"
          detail={policyIssue ?? 'Enact a policy to boost approval & Fame'}
          opensDialog
          disabled={busy || !!policyIssue}
          onClick={() => { clearMessage(); setDialog('policy'); }}
        />
        <MenuRow
          icon="megaphone"
          title="Public Rally & Town Hall"
          detail={rallyIssue ?? 'Speak to voters & raise Approval'}
          disabled={busy || !!rallyIssue}
          onClick={() => void dispatch({ type: 'politics-rally' })}
        />
        <MenuRow
          icon="news"
          title="Media Interview"
          detail={mediaIssue ?? 'Boost Fame, public image & followers'}
          disabled={busy || !!mediaIssue}
          onClick={() => void dispatch({ type: 'politics-media' })}
        />
        {canRunHigher && (
          <MenuRow
            icon="crown"
            title="Run for Higher Office"
            detail="Campaign for the next tier of government"
            opensDialog
            disabled={busy}
            onClick={() => openRun()}
          />
        )}
        <MenuRow
          icon="exit"
          title="Resign from Office"
          detail="Step down from your current seat"
          opensDialog
          disabled={busy || !!resignIssue}
          onClick={() => { clearMessage(); setDialog('resign'); }}
        />
      </PageGroup>
    ) : (
      <PageGroup title={`Offices in ${countryName}`}>
        {officeTiers.map((officeId) => {
          const title = localizedOfficeTitle(officeId, country, life.character.city);
          const salary = officeAnnualSalary(life, officeId);
          const issue = officeEligibilityIssue(life, officeId);
          return (
            <MenuRow
              key={officeId}
              icon={officeSpecs[officeId].icon}
              title={title}
              detail={issue ?? `Salary ${money(salary)}/yr · Eligible`}
              opensDialog
              disabled={busy}
              onClick={() => openRun(officeId)}
            />
          );
        })}
      </PageGroup>
    )}

    {history.length > 0 && (
      <PageGroup title="Political History">
        {[...history].reverse().map((term) => (
          <MenuRow
            key={term.id}
            icon={officeSpecs[term.tier].icon}
            title={term.title}
            detail={`${term.startYear}–${term.endYear ?? term.startYear} · ${term.approval}% approval · ${term.endReason ?? 'ended'}`}
          />
        ))}
      </PageGroup>
    )}

    {canInteract && dialog === 'run' && (
      <DetailDialog
        title="Run for Office"
        description={`Launch an election campaign in ${countryName}.`}
        eventCategory="Politics"
        titleIcon={<Icon name={officeSpecs[tier].icon} />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={close}
      >
        <label className="gift-picker">
          Office
          <select value={tier} disabled={busy} onChange={(e) => setTier(e.target.value as OfficeTier)}>
            {officeTiers.map((officeId) => (
              <option key={officeId} value={officeId}>
                {localizedOfficeTitle(officeId, country, life.character.city)}
              </option>
            ))}
          </select>
        </label>
        <label className="gift-picker">
          Platform
          <select value={platform} disabled={busy} onChange={(e) => setPlatform(e.target.value as PoliticalPlatform)}>
            {politicalPlatforms.map((item) => (
              <option key={item} value={item}>
                {platformSpecs[item].label}
              </option>
            ))}
          </select>
        </label>
        <label className="gift-picker">
          Campaign Budget
          <select value={budget} disabled={busy} onChange={(e) => setBudget(e.target.value as CampaignBudget)}>
            {campaignBudgets.map((item) => (
              <option key={item} value={item}>
                {budgetSpecs[item].label} ({money(campaignBudgetCost(life, tier, item))})
              </option>
            ))}
          </select>
        </label>
        <label className="gift-picker">
          Strategy
          <select value={strategy} disabled={busy} onChange={(e) => setStrategy(e.target.value as CampaignStrategy)}>
            {campaignStrategies.map((item) => (
              <option key={item} value={item}>
                {strategySpecs[item].label}
              </option>
            ))}
          </select>
        </label>
        <Rows items={[
          { label: 'Campaign Cost', value: money(runCost) },
          { label: 'Annual Salary', value: `${money(runSalary)}/yr` },
          { label: 'Est. Win Chance', value: `${runChance}%` },
        ]} />
        <Feedback error={problem ?? runIssue} />
        <Button
          kind="primary"
          disabled={busy || !!runIssue}
          onClick={() => void dispatch(runAction).then((ok) => { if (ok) close(); })}
        >
          Launch Campaign
        </Button>
      </DetailDialog>
    )}

    {canInteract && dialog === 'policy' && active && (
      <DetailDialog
        title="Pass Policy Directive"
        description={`Choose this year’s priority policy as ${active.title}.`}
        eventCategory="Politics"
        titleIcon={<Icon name={policySpecs[policy].icon} />}
        variant="activity"
        mode="selection"
        dismissDisabled={busy}
        onDismiss={close}
      >
        <label className="gift-picker">
          Policy Focus
          <select value={policy} disabled={busy} onChange={(e) => setPolicy(e.target.value as PolicyFocus)}>
            {policyFocuses.map((item) => (
              <option key={item} value={item}>
                {policySpecs[item].label}
              </option>
            ))}
          </select>
        </label>
        <Rows items={[
          { label: 'Focus', value: policySpecs[policy].tagline },
          { label: 'Platform Match', value: platformSpecs[active.platform].preferredPolicy === policy ? 'Aligned (+bonus)' : 'Standard' },
        ]} />
        <Feedback error={problem ?? policyIssue} />
        <Button
          kind="primary"
          disabled={busy || !!policyIssue}
          onClick={() => void dispatch(policyAction).then((ok) => { if (ok) close(); })}
        >
          Enact Policy
        </Button>
      </DetailDialog>
    )}

    {canInteract && dialog === 'resign' && active && (
      <DetailDialog
        title="Resign from Office"
        description={`Step down from ${active.title}? You can still campaign again later.`}
        eventCategory="Politics"
        titleIcon={<Icon name="exit" />}
        variant="activity"
        mode="confirmation"
        dismissDisabled={busy}
        onDismiss={close}
      >
        <Feedback error={problem ?? resignIssue} />
        <Button
          kind="primary"
          disabled={busy || !!resignIssue}
          onClick={() => void dispatch({ type: 'politics-resign' }).then((ok) => { if (ok) close(); })}
        >
          Confirm Resignation
        </Button>
      </DetailDialog>
    )}
  </>;
}
