import { useState } from 'react';
import {
  businessById,
  businessCatalog,
  businessStageLabels,
  marketingLabels,
  pricingLabels,
} from '../src/data/businesses';
import type { BusinessTemplate } from '../src/data/businesses';
import { countries } from '../src/data/geography';
import {
  activeCompany,
  businessActionIssue,
  businessMarketMetrics,
  ceoSalaryCap,
  ceoWeeklyHours,
  closedCompanies,
  enterpriseValue,
  exitOfferQuote,
  hasUsedBusinessAction,
  investmentActionCost,
  ipoIssue,
  ipoRequirements,
  isRemoteHq,
  marketingAnnualCost,
  playerBusinessEquity,
  relocateHqCost,
  startupCostQuote,
} from '../src/engine/business';
import type {
  BusinessInvestmentKind,
  MarketingTier,
  PricingStrategy,
} from '../src/engine/businessTypes';
import { marketingTiers, pricingStrategies } from '../src/engine/businessTypes';
import { skillAt } from '../src/engine/skills';
import type { Life } from '../src/engine/types';
import { national } from '../src/engine/world';
import { money } from '../src/i18n/en';
import { regimeLabels } from '../src/worldView';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

export const businessPageTitles = {
  business: 'Business & CEO',
  'business-found': 'Found a Company',
  'business-reports': 'Financial Reports',
  'business-history': 'Business History',
} as const;

export type BusinessPageId = keyof typeof businessPageTitles;

function opportunityTone(label: ReturnType<typeof businessMarketMetrics>['opportunity']) {
  if (label === 'Hot Market' || label === 'Strong Opportunity') return 'good';
  if (label === 'Balanced') return 'warn';
  return 'danger';
}

function MarketRadarDialog({ life, close, onPick }: {
  life: Life;
  close: () => void;
  onPick?: (template: BusinessTemplate) => void;
}) {
  const ranked = businessCatalog
    .map((template) => ({
      template,
      metrics: businessMarketMetrics(life, template.id),
      cost: startupCostQuote(life, template.id),
    }))
    .sort((a, b) => (b.metrics.demand - b.metrics.competition * 0.55) - (a.metrics.demand - a.metrics.competition * 0.55));

  return (
    <DetailDialog
      title={`Market Demand Radar · ${life.character.city}`}
      description={`Live sector demand and competition in ${life.character.city} (${regimeLabels[national(life.world).regime]}).`}
      eventCategory="Business"
      titleIcon={<Icon name="stats" />}
      mode="details"
      showCategory
      variant="activity"
      onDismiss={close}
    >
      <div className="biz-radar-list">
        {ranked.map(({ template, metrics, cost }) => (
          <MenuRow
            key={template.id}
            icon={template.icon}
            title={template.name}
            detail={`${template.industry} · ${metrics.opportunity}`}
            value={money(cost)}
            opensDialog={!!onPick}
            onClick={onPick ? () => { close(); onPick(template); } : undefined}
          >
            <span className="biz-row-meters">
              <PageMeter label="Demand" value={metrics.demand} tone="metric" />
              <PageMeter label="Competition" value={metrics.competition} tone="inverse" />
            </span>
          </MenuRow>
        ))}
      </div>
    </DetailDialog>
  );
}

function PastVenturesDialog({ life, close }: { life: Life; close: () => void }) {
  const past = closedCompanies(life);
  return (
    <DetailDialog
      title="Past Ventures"
      description={past.length
        ? `Recorded exits, sales, and closed ventures across your entrepreneurial career.`
        : 'You have not exited or closed any companies yet. Build and sell a company to record your legacy as a founder.'}
      eventCategory="Business"
      titleIcon={<Icon name="history" />}
      mode="details"
      showCategory
      variant="activity"
      onDismiss={close}
    >
      {past.length > 0 && (
        <div className="travel-history-list">
          {[...past].reverse().map((company) => (
            <section className="travel-history-entry" key={company.id}>
              <h3 className="travel-history-entry-title">
                <Icon name={businessById.get(company.type)?.icon ?? 'leadership'} />
                <span>{company.name} ({company.foundedYear}–{company.closed?.year})</span>
              </h3>
              <Rows items={[
                { label: 'Sector & HQ', value: `${businessById.get(company.type)?.name ?? company.industry} · ${company.city}` },
                { label: 'Outcome', value: company.closed?.reason ?? 'Closed' },
                { label: 'Peak stage', value: businessStageLabels[company.stage] },
                { label: 'Total revenue', value: money(company.totalRevenue) },
                { label: 'Exit / liquidation proceeds', value: money(company.closed?.proceeds ?? 0) },
              ]} />
            </section>
          ))}
        </div>
      )}
    </DetailDialog>
  );
}

function FinancialReportsDialog({ life, close }: { life: Life; close: () => void }) {
  const company = activeCompany(life);
  return (
    <DetailDialog
      title={company ? `${company.name} · Financial Reports` : 'Financial Reports'}
      description={company && company.history.length
        ? `Annual profit & loss statements for ${company.name}.`
        : 'Advance a year to publish your first annual financial statement.'}
      eventCategory="Finances"
      titleIcon={<Icon name="stats" />}
      mode="details"
      showCategory
      variant="activity"
      onDismiss={close}
    >
      {company && (
        <>
          <Rows items={[
            { label: 'Lifetime revenue', value: money(company.totalRevenue) },
            { label: 'Cumulative net profit', value: company.totalProfit >= 0 ? money(company.totalProfit) : `−${money(Math.abs(company.totalProfit))}` },
            { label: 'Total dividends paid', value: money(company.totalDividendsPaid) },
          ]} />
          {company.history.length > 0 && (
            <div className="travel-history-list">
              {[...company.history].reverse().map((report) => (
                <section className="travel-history-entry" key={report.year}>
                  <h3 className="travel-history-entry-title">
                    <Icon name="stats" />
                    <span>Year {report.year} · {regimeLabels[report.regime]}</span>
                  </h3>
                  <Rows items={[
                    { label: 'Revenue', value: money(report.revenue) },
                    { label: 'Payroll & CEO pay', value: `−${money(report.payroll)}` },
                    { label: 'Operating & marketing', value: `−${money(report.operatingCost + report.marketingCost)}` },
                    { label: 'Corporate tax', value: `−${money(report.tax)}` },
                    { label: 'Net profit', value: report.netProfit >= 0 ? money(report.netProfit) : `−${money(Math.abs(report.netProfit))}` },
                    { label: 'Ending treasury', value: money(report.cashAfter) },
                    { label: 'Valuation', value: money(report.valuation) },
                  ]} />
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </DetailDialog>
  );
}

export function FoundBusinessPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem } = useGame();
  const [selected, setSelected] = useState<BusinessTemplate | null>(null);
  const [name, setName] = useState('');
  const [extraCapital, setExtraCapital] = useState(0);
  const current = activeCompany(life);
  const macro = national(life.world);

  const rankedSectors = businessCatalog.map((template) => ({
    template,
    metrics: businessMarketMetrics(life, template.id),
    minCost: startupCostQuote(life, template.id),
  }));
  const topSector = [...rankedSectors].sort(
    (a, b) => (b.metrics.demand - b.metrics.competition * 0.55) - (a.metrics.demand - a.metrics.competition * 0.55),
  )[0]!;

  function openTemplate(template: BusinessTemplate) {
    setSelected(template);
    setName(template.defaultNames[0] ?? template.name);
    setExtraCapital(0);
  }

  const selectedMetrics = selected ? businessMarketMetrics(life, selected.id) : null;
  const minCapital = selected ? startupCostQuote(life, selected.id) : 0;
  const totalCapital = minCapital + extraCapital;
  const action = selected
    ? { type: 'found-business' as const, businessType: selected.id, name, capital: totalCapital }
    : undefined;
  const issue = action ? businessActionIssue(life, action) : null;

  async function launch() {
    if (!action) return;
    if (await dispatch(action)) {
      setSelected(null);
      go('business', undefined, true);
    }
  }

  return <>
    <CatalogProfile
      life={life}
      label={`Startup market in ${life.character.city}`}
      title={`Startup Market · ${life.character.city}`}
      icon="leadership"
      detail={`${regimeLabels[macro.regime]} · Top sector: ${topSector.template.name}`}
      value={money(life.character.bank)}
      category="Business"
      description={`Compare local demand, competition, and startup capital across 10 industries in ${life.character.city}.`}
      details={<Rows items={[
        { label: 'Available personal cash', value: money(life.character.bank) },
        { label: 'City & country', value: `${life.character.city}, ${life.character.country}` },
        { label: 'Economic climate', value: regimeLabels[macro.regime] },
        { label: 'Hottest sector right now', value: `${topSector.template.name} (${topSector.metrics.demand}% demand)` },
        { label: 'Leadership skill', value: `${skillAt(life, 'leadership').proficiency}%` },
      ]} />}
    />

    <PageGroup title="Choose a Business Sector">
      {current && (
        <MenuRow
          icon="leadership"
          title={`Manage ${current.name}`}
          detail="Sell or close your active company before founding a new one."
          chevron
          onClick={() => go('business')}
        />
      )}
      {rankedSectors.map(({ template, metrics, minCost }) => {
        const affordable = life.character.bank >= minCost && !current && life.character.age >= 18;
        const tone = opportunityTone(metrics.opportunity);
        return (
          <MenuRow
            key={template.id}
            icon={template.icon}
            title={template.name}
            detail={`${template.industry} · ${template.description}`}
            value={money(minCost)}
            opensDialog
            disabled={busy || !!current}
            onClick={() => openTemplate(template)}
          >
            <span className="biz-catalog-meta">
              <span className={`biz-opp-badge biz-opp-badge--${tone}`}>{metrics.opportunity}</span>
              {!affordable && !current && (
                <span className="biz-afford-note">
                  {life.character.age < 18 ? 'Age 18+' : `Need ${money(minCost)}`}
                </span>
              )}
            </span>
            <span className="biz-row-meters">
              <PageMeter label="Demand" value={metrics.demand} tone="metric" />
              <PageMeter label="Competition" value={metrics.competition} tone="inverse" />
            </span>
          </MenuRow>
        );
      })}
    </PageGroup>

    {selected && selectedMetrics && action && (
      <DetailDialog
        title={`Found ${selected.name}`}
        description={selected.description}
        mode="selection"
        variant="activity"
        eventCategory={selected.industry}
        titleIcon={<Icon name={selected.icon} />}
        dismissDisabled={busy}
        onDismiss={() => setSelected(null)}
        actions={
          <div className="event-options">
            <Button icon="accept" kind="primary" disabled={busy || !!issue} onClick={() => void launch()}>
              Launch Company ({money(totalCapital)})
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setSelected(null)}>
              Cancel
            </Button>
          </div>
        }
      >
        <div className="biz-dialog-meters">
          <PageMeter label="Market Demand" value={selectedMetrics.demand} tone="metric" />
          <PageMeter label="Competition" value={selectedMetrics.competition} tone="inverse" />
          <PageMeter label="Profit Margin" value={selectedMetrics.margin} tone="metric" />
          <PageMeter label="Market Volatility" value={selectedMetrics.risk} tone="inverse" />
        </div>
        <div className="biz-form">
          <label htmlFor="biz-company-name">Company name</label>
          <input
            id="biz-company-name"
            type="text"
            maxLength={48}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter company name"
          />
          <div className="biz-presets">
            {selected.defaultNames.map((suggestion) => (
              <button key={suggestion} type="button" className="biz-chip" onClick={() => setName(suggestion)}>
                {suggestion}
              </button>
            ))}
          </div>
          <label htmlFor="biz-extra-capital">Working reserve (optional)</label>
          <select
            id="biz-extra-capital"
            value={extraCapital}
            onChange={(event) => setExtraCapital(Number(event.target.value))}
          >
            <option value={0}>Minimum startup ({money(minCapital)})</option>
            <option value={Math.round(minCapital * 0.5)}>+50% Cushion ({money(Math.round(minCapital * 1.5))})</option>
            <option value={minCapital}>+100% Strong Runway ({money(minCapital * 2)})</option>
            <option value={minCapital * 2}>+200% Aggressive Runway ({money(minCapital * 3)})</option>
          </select>
        </div>
        <Rows items={[
          { label: 'Market rating', value: selectedMetrics.opportunity },
          { label: 'Setup fees (35%)', value: money(Math.round(minCapital * 0.35)) },
          { label: 'Starting treasury', value: money(Math.max(0, totalCapital - Math.round(minCapital * 0.35))) },
          { label: 'Personal balance', value: money(life.character.bank) },
        ]} />
        {issue && <p className="healthcare-hint">{issue}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}
  </>;
}

export function BusinessPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem } = useGame();
  const company = activeCompany(life);
  const past = closedCompanies(life);
  const [dialog, setDialog] = useState<'radar' | 'past' | 'reports' | 'market' | 'team' | 'strategy' | 'invest' | 'finance' | 'ipo' | 'exit' | 'relocate' | null>(null);
  const [financeMode, setFinanceMode] = useState<'inject' | 'dividend'>('dividend');
  const [financeDollars, setFinanceDollars] = useState('500');
  const [ceoSalaryDollars, setCeoSalaryDollars] = useState('');

  if (!company) {
    const macro = national(life.world);
    const leadership = skillAt(life, 'leadership').proficiency;
    const allMetrics = businessCatalog.map((template) => ({
      template,
      metrics: businessMarketMetrics(life, template.id),
    }));
    const hotCount = allMetrics.filter(({ metrics }) =>
      metrics.opportunity === 'Hot Market' || metrics.opportunity === 'Strong Opportunity',
    ).length;
    const best = [...allMetrics].sort(
      (a, b) => (b.metrics.demand - b.metrics.competition * 0.55) - (a.metrics.demand - a.metrics.competition * 0.55),
    )[0]!;

    return <>
      <CatalogProfile
        life={life}
        label="Entrepreneurship overview"
        title="Entrepreneurship"
        icon="leadership"
        detail={`${life.character.city} · ${regimeLabels[macro.regime]} · ${hotCount} hot ${hotCount === 1 ? 'sector' : 'sectors'}`}
        value={money(life.character.bank)}
        category="Business"
        description="Build your own company across 10 industries, navigate booms and recessions, go public via IPO, or pass the business to your heir."
        details={<Rows items={[
          { label: 'Available personal cash', value: money(life.character.bank) },
          { label: 'City & market climate', value: `${life.character.city} · ${regimeLabels[macro.regime]}` },
          { label: 'Top opportunity right now', value: `${best.template.name} (${best.metrics.demand}% demand · ${best.metrics.competition}% comp.)` },
          { label: 'Leadership skill', value: `${leadership}%` },
          { label: 'Past ventures recorded', value: past.length },
        ]} />}
      >
        <span className="biz-row-meters">
          <PageMeter label="Leadership" value={leadership} tone="metric" />
          <PageMeter label={`Top Demand (${best.template.name})`} value={best.metrics.demand} tone="metric" />
        </span>
      </CatalogProfile>

      <PageGroup title="Start & Explore">
        <MenuRow
          icon="leadership"
          title="Found a Company"
          detail={life.character.age < 18
            ? 'Available from age 18.'
            : `${hotCount} strong-demand sectors in ${life.character.city} · Starting from ${money(startupCostQuote(life, 'cafe'))}`}
          chevron
          disabled={busy || life.character.age < 18}
          onClick={() => go('business-found')}
        />
        <MenuRow
          icon="stats"
          title="Market Demand Radar"
          detail={`Inspect live demand & competition across all 10 sectors in ${life.character.city}.`}
          opensDialog
          onClick={() => setDialog('radar')}
        />
        <MenuRow
          icon="history"
          title="Past Ventures"
          detail={past.length ? `${past.length} former ${past.length === 1 ? 'company' : 'companies'} recorded` : 'No former companies yet'}
          opensDialog
          onClick={() => setDialog('past')}
        />
      </PageGroup>

      {dialog === 'radar' && <MarketRadarDialog life={life} close={() => setDialog(null)} />}
      {dialog === 'past' && <PastVenturesDialog life={life} close={() => setDialog(null)} />}
    </>;
  }

  const template = businessById.get(company.type)!;
  const market = businessMarketMetrics(life, company.type, company.city);
  const latest = company.history.at(-1);
  const equity = playerBusinessEquity(life);
  const ev = enterpriseValue(company);
  const salaryCap = ceoSalaryCap(company);
  const remoteStatus = isRemoteHq(life, company);
  const relocateCost = relocateHqCost(life, company);
  const relocateErr = businessActionIssue(life, { type: 'business-relocate' });
  const ipoCheck = ipoIssue(life, company);
  const buyoutOffer = exitOfferQuote(life, company);
  const parsedAmountCents = Math.max(0, Math.round(Number(financeDollars || '0') * 100));
  const financeAction = { type: 'business-finance' as const, mode: financeMode, amount: parsedAmountCents };
  const financeProblem = businessActionIssue(life, financeAction);

  return <>
    <CatalogProfile
      life={life}
      label={`${company.name} executive summary`}
      title={company.name}
      icon={template.icon}
      detail={`${businessStageLabels[company.stage]} · ${company.employees} staff · ${company.city}${remoteStatus !== 'same-city' ? ' (Remote)' : ''}`}
      value={money(company.valuation)}
      category="Business"
      description={`${template.name} in ${company.city}, ${countries[company.country].name}.`}
      details={<Rows items={[
        { label: 'Sector & HQ', value: `${template.name} · ${company.city}, ${countries[company.country].name}${remoteStatus !== 'same-city' ? ' (Remote)' : ''}` },
        { label: 'Total valuation', value: money(company.valuation) },
        { label: 'Operating value (EV)', value: money(ev) },
        { label: `Your stake (${company.ownershipPercent}%)`, value: money(equity) },
        { label: 'Company treasury', value: money(company.cash) },
        { label: 'Team size', value: `${company.employees} staff (${money(company.salaryPerEmployee)}/yr avg)` },
        { label: 'CEO pay & hours', value: `${money(company.ceoSalary)}/yr · ${ceoWeeklyHours(company)} hr/wk` },
        ...(latest ? [{ label: `Year ${latest.year} net profit`, value: latest.netProfit >= 0 ? money(latest.netProfit) : `−${money(Math.abs(latest.netProfit))}` }] : []),
        ...(company.inheritedFrom ? [{ label: 'Inherited from', value: company.inheritedFrom }] : []),
        ...(company.public && company.ipoYear ? [{ label: 'Publicly traded since', value: `Year ${company.ipoYear}` }] : []),
      ]} />}
    >
      <span className="biz-row-meters">
        <PageMeter label="Market Demand" value={market.demand} tone="metric" />
        <PageMeter label="Competition" value={market.competition} tone="inverse" />
        <PageMeter label="Product Quality" value={company.quality} tone="metric" />
        <PageMeter label="Team Morale" value={company.morale} tone="metric" />
        <PageMeter label="Brand Reputation" value={company.reputation} tone="metric" />
      </span>
    </CatalogProfile>

    <PageGroup title="Executive Controls">
      <MenuRow icon="stats" title="Market Conditions"
        detail={`${market.opportunity} · Demand ${market.demand}% · Competition ${market.competition}% · ${regimeLabels[market.regime]}`}
        opensDialog onClick={() => setDialog('market')} />
      <MenuRow icon="classroom" title="Team & Compensation"
        detail={`${company.employees} staff · Avg ${money(company.salaryPerEmployee)}/yr · CEO ${money(company.ceoSalary)}/yr`}
        opensDialog onClick={() => { setCeoSalaryDollars(String(Math.round(company.ceoSalary / 100))); setDialog('team'); }} />
      <MenuRow icon="harder" title="Pricing & Marketing"
        detail={`${pricingLabels[company.pricing].label} pricing · ${marketingLabels[company.marketing].label}`}
        opensDialog onClick={() => setDialog('strategy')} />
      <MenuRow icon="build" title="Growth & Investments"
        detail="Product R&D, team culture, and PR brand campaigns."
        opensDialog onClick={() => setDialog('invest')} />
      <MenuRow icon="savings" title="Treasury & Dividends"
        detail={`Treasury ${money(company.cash)} · Paid out ${money(company.totalDividendsPaid)}`}
        opensDialog onClick={() => setDialog('finance')} />
      {remoteStatus !== 'same-city' && (
        <MenuRow icon="location" title={`Relocate HQ to ${life.character.city}`}
          detail={`Running remotely (−${remoteStatus === 'international-remote' ? '15%' : '10%'} efficiency) · ${money(relocateCost)}`}
          opensDialog onClick={() => setDialog('relocate')} />
      )}
      {!company.public && (
        <MenuRow icon="crown" title="Go Public (IPO)"
          detail={ipoCheck ?? 'Eligible to file for Initial Public Offering!'}
          opensDialog onClick={() => setDialog('ipo')} />
      )}
      <MenuRow icon="bank" title="Sell or Close Company"
        detail={`Current buyout offer: ${money(buyoutOffer)}`}
        opensDialog onClick={() => setDialog('exit')} />
    </PageGroup>

    <PageGroup title="Reports & History">
      <MenuRow icon="stats" title="Financial Reports"
        detail={latest ? `Latest (${latest.year}): ${latest.netProfit >= 0 ? money(latest.netProfit) : `−${money(Math.abs(latest.netProfit))}`} net` : 'No annual report published yet'}
        opensDialog onClick={() => setDialog('reports')} />
      <MenuRow icon="history" title="Past Ventures"
        detail={past.length ? `${past.length} former ${past.length === 1 ? 'company' : 'companies'}` : 'No past ventures yet'}
        opensDialog onClick={() => setDialog('past')} />
    </PageGroup>

    {dialog === 'market' && (
      <DetailDialog
        title={`Market Conditions · ${company.city}`}
        description={`Live market outlook for ${template.name} (${company.industry}) in ${company.city}.`}
        mode="details"
        showCategory
        variant="activity"
        eventCategory="Market"
        titleIcon={<Icon name="stats" />}
        onDismiss={() => setDialog(null)}
      >
        <div className="biz-dialog-meters">
          <PageMeter label="Market Demand" value={market.demand} tone="metric" />
          <PageMeter label="Competition" value={market.competition} tone="inverse" />
          <PageMeter label="Margin Potential" value={market.margin} tone="metric" />
          <PageMeter label="Sector Volatility" value={market.risk} tone="inverse" />
        </div>
        <Rows items={[
          { label: 'Market rating', value: market.opportunity },
          { label: 'Economic regime', value: regimeLabels[market.regime] },
          { label: 'HQ status', value: remoteStatus === 'same-city' ? `On-site (${company.city})` : `Remote from ${life.character.city}` },
          { label: 'Current pricing', value: pricingLabels[company.pricing].label },
          { label: 'Current marketing', value: `${marketingLabels[company.marketing].label} (${money(marketingAnnualCost(life, company))}/yr)` },
        ]} />
      </DetailDialog>
    )}

    {dialog === 'team' && (
      <DetailDialog
        title="Team & Compensation"
        description={`Manage staffing, employee pay, and your CEO salary at ${company.name}.`}
        mode="selection"
        variant="activity"
        eventCategory="Business"
        titleIcon={<Icon name="classroom" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <Rows items={[
          { label: 'Employees', value: `${company.employees} / ${template.maxEmployees}` },
          { label: 'Average employee pay', value: `${money(company.salaryPerEmployee)}/yr` },
          { label: 'Onboarding cost per hire', value: money(Math.round(company.salaryPerEmployee * 0.15)) },
          { label: 'Company treasury', value: money(company.cash) },
        ]} />
        <div className="biz-button-grid">
          {[1, 5, 10].map((count) => {
            const act = { type: 'business-staff' as const, mode: 'hire' as const, count };
            const err = businessActionIssue(life, act);
            return (
              <Button key={`hire-${count}`} icon="age" kind="primary" disabled={busy || !!err}
                onClick={() => void dispatch(act)}>Hire +{count}</Button>
            );
          })}
          {[1, 5].map((count) => {
            const act = { type: 'business-staff' as const, mode: 'layoff' as const, count };
            const err = businessActionIssue(life, act);
            return (
              <Button key={`cut-${count}`} icon="decline" kind="quiet" disabled={busy || !!err}
                onClick={() => void dispatch(act)}>Lay off −{count}</Button>
            );
          })}
        </div>
        <div className="biz-button-grid">
          <Button icon="harder" kind="quiet"
            disabled={busy || !!businessActionIssue(life, { type: 'business-pay', direction: 'raise' })}
            onClick={() => void dispatch({ type: 'business-pay', direction: 'raise' })}>
            Raise Pay (+10%)
          </Button>
          <Button icon="decline" kind="quiet"
            disabled={busy || !!businessActionIssue(life, { type: 'business-pay', direction: 'cut' })}
            onClick={() => void dispatch({ type: 'business-pay', direction: 'cut' })}>
            Cut Pay (−10%)
          </Button>
        </div>
        <div className="biz-form">
          <label htmlFor="biz-ceo-salary">Annual CEO salary ($, cap {money(salaryCap)} · personal income tax applies)</label>
          <div className="biz-inline-form">
            <input id="biz-ceo-salary" type="number" min={0} max={Math.floor(salaryCap / 100)} step={50}
              value={ceoSalaryDollars} onChange={(e) => setCeoSalaryDollars(e.target.value)} />
            <Button icon="accept" kind="primary" disabled={busy}
              onClick={() => void dispatch({ type: 'business-ceo-salary', amount: Math.max(0, Math.round(Number(ceoSalaryDollars || '0') * 100)) })}>
              Set Pay
            </Button>
          </div>
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'strategy' && (
      <DetailDialog
        title="Pricing & Marketing"
        description="Tune how your company positions products and attracts customers each year."
        mode="selection"
        variant="activity"
        eventCategory="Business"
        titleIcon={<Icon name="harder" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="biz-section-label">Pricing Strategy</div>
        <div className="will-mode-list">
          {pricingStrategies.map((tier: PricingStrategy) => (
            <MenuRow
              key={tier}
              icon="bank"
              title={pricingLabels[tier].label}
              detail={pricingLabels[tier].detail}
              pressed={company.pricing === tier}
              disabled={busy}
              onClick={() => void dispatch({ type: 'business-strategy', pricing: tier })}
            />
          ))}
        </div>
        <div className="biz-section-label">Annual Marketing Tier</div>
        <div className="will-mode-list">
          {marketingTiers.map((tier: MarketingTier) => (
            <MenuRow
              key={tier}
              icon="megaphone"
              title={marketingLabels[tier].label}
              detail={marketingLabels[tier].detail}
              value={`${money(marketingAnnualCost(life, company, tier))}/yr`}
              pressed={company.marketing === tier}
              disabled={busy}
              onClick={() => void dispatch({ type: 'business-strategy', marketing: tier })}
            />
          ))}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'invest' && (
      <DetailDialog
        title="Growth & Investments"
        description="Spend company treasury once per year per initiative to strengthen your firm."
        mode="selection"
        variant="activity"
        eventCategory="Business"
        titleIcon={<Icon name="build" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <Rows items={[{ label: 'Company treasury', value: money(company.cash) }]} />
        <div className="will-mode-list">
          {([
            { kind: 'r-and-d', title: 'Product R&D', detail: 'Improve product quality (+8% Quality).', icon: 'laptop' },
            { kind: 'culture', title: 'Team Culture & Perks', detail: 'Lift employee satisfaction (+12% Morale).', icon: 'thanks' },
            { kind: 'pr', title: 'Brand PR Campaign', detail: 'Grow brand & CEO reputation (+8% Brand).', icon: 'megaphone' },
          ] as const).map(({ kind, title, detail, icon }) => {
            const cost = investmentActionCost(life, company, kind as BusinessInvestmentKind);
            const used = hasUsedBusinessAction(company, life.year, `invest:${kind}`);
            const err = businessActionIssue(life, { type: 'business-invest', kind });
            return (
              <MenuRow
                key={kind}
                icon={icon}
                title={title}
                detail={used ? 'Completed this year' : err ?? detail}
                value={money(cost)}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'business-invest', kind })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'finance' && (
      <DetailDialog
        title="Treasury & Dividends"
        description="Inject personal funds to keep reserves healthy or pay yourself dividends (15% dividend tax applies)."
        mode="selection"
        variant="activity"
        eventCategory="Finances"
        titleIcon={<Icon name="savings" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <Button icon="accept" kind="primary" disabled={busy || !!financeProblem}
            onClick={() => void dispatch(financeAction).then((ok) => { if (ok) setDialog(null); })}>
            {financeMode === 'dividend' ? `Distribute ${money(parsedAmountCents)}` : `Inject ${money(parsedAmountCents)}`}
          </Button>
        }
      >
        <Rows items={[
          { label: 'Personal bank balance', value: money(life.character.bank) },
          { label: 'Company treasury', value: money(company.cash) },
          { label: 'Your ownership', value: `${company.ownershipPercent}%` },
        ]} />
        <div className="biz-button-grid">
          <Button icon="bank" kind={financeMode === 'dividend' ? 'primary' : 'quiet'}
            onClick={() => setFinanceMode('dividend')}>Pay Dividend</Button>
          <Button icon="savings" kind={financeMode === 'inject' ? 'primary' : 'quiet'}
            onClick={() => setFinanceMode('inject')}>Inject Capital</Button>
        </div>
        <div className="biz-form">
          <label htmlFor="biz-fin-amount">Amount ($)</label>
          <input id="biz-fin-amount" type="number" min={10} step={50}
            value={financeDollars} onChange={(e) => setFinanceDollars(e.target.value)} />
          <div className="biz-presets">
            {[100, 500, 2500].map((val) => (
              <button key={val} type="button" className="biz-chip" onClick={() => setFinanceDollars(String(val))}>
                ${val.toLocaleString()}
              </button>
            ))}
          </div>
        </div>
        {financeProblem && <p className="healthcare-hint">{financeProblem}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'ipo' && (
      <DetailDialog
        title={`Take ${company.name} Public`}
        description="Offer 25% of your company on the public exchange to raise capital, unlock a public valuation premium, and claim founder proceeds."
        mode="selection"
        variant="activity"
        eventCategory="IPO"
        titleIcon={<Icon name="crown" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <div className="event-options">
            <Button icon="crown" kind="primary" disabled={busy || !!ipoCheck}
              onClick={() => void dispatch({ type: 'business-ipo' }).then((ok) => { if (ok) setDialog(null); })}>
              Complete IPO
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
          </div>
        }
      >
        <Rows items={[
          { label: 'Years operating', value: `${life.year - company.foundedYear} / ${ipoRequirements.minYears} yrs` },
          { label: 'Operating value (EV) target', value: `${money(ev)} / ${money(ipoRequirements.minEnterpriseValue)}` },
          { label: 'Employees target', value: `${company.employees} / ${ipoRequirements.minEmployees}` },
          { label: 'Brand reputation target', value: `${company.reputation}% / ${ipoRequirements.minReputation}%` },
          { label: 'Latest year profitable', value: latest && latest.netProfit > 0 ? 'Yes' : 'Not yet' },
        ]} />
        {ipoCheck && <p className="healthcare-hint">{ipoCheck}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'relocate' && (
      <DetailDialog
        title={`Relocate HQ to ${life.character.city}`}
        description={`Move ${company.name}’s headquarters from ${company.city} to your current city (${life.character.city}) to eliminate remote management penalties.`}
        mode="selection"
        variant="activity"
        eventCategory="Business"
        titleIcon={<Icon name="location" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <div className="event-options">
            <Button icon="location" kind="primary" disabled={busy || !!relocateErr}
              onClick={() => void dispatch({ type: 'business-relocate' }).then((ok) => { if (ok) setDialog(null); })}>
              Relocate HQ ({money(relocateCost)})
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
          </div>
        }
      >
        <Rows items={[
          { label: 'Current HQ', value: `${company.city}, ${countries[company.country].name}` },
          { label: 'New HQ', value: `${life.character.city}, ${life.character.country}` },
          { label: 'Relocation cost (treasury)', value: money(relocateCost) },
          { label: 'Company treasury', value: money(company.cash) },
        ]} />
        {relocateErr && <p className="healthcare-hint">{relocateErr}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'exit' && (
      <DetailDialog
        title={`Exit ${company.name}`}
        description="Sell your ownership stake to acquirers (15% capital gains tax) or wind down operations."
        mode="selection"
        variant="activity"
        eventCategory="Business Exit"
        titleIcon={<Icon name="bank" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <div className="event-options">
            <Button icon="bank" kind="primary" disabled={busy}
              onClick={() => void dispatch({ type: 'business-exit', mode: 'sell' }).then((ok) => { if (ok) setDialog(null); })}>
              Sell Company ({money(Math.round(buyoutOffer * 0.85))} net)
            </Button>
            <Button icon="close" kind="danger" disabled={busy}
              onClick={() => void dispatch({ type: 'business-exit', mode: 'close' }).then((ok) => { if (ok) setDialog(null); })}>
              Close & Liquidate
            </Button>
          </div>
        }
      >
        <Rows items={[
          { label: 'Gross acquisition offer', value: money(buyoutOffer) },
          { label: 'Est. net proceeds (after 15% tax)', value: money(Math.round(buyoutOffer * 0.85)) },
          { label: 'Liquidation cash recovery', value: money(Math.max(0, Math.round((Math.max(0, company.cash) * company.ownershipPercent) / 100))) },
        ]} />
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'reports' && <FinancialReportsDialog life={life} close={() => setDialog(null)} />}
    {dialog === 'past' && <PastVenturesDialog life={life} close={() => setDialog(null)} />}
  </>;
}

export function BusinessReportsPage({ life, go }: { life: Life; go: Navigate }) {
  return <BusinessPage life={life} go={go} />;
}

export function BusinessHistoryPage({ life, go }: { life: Life; go: Navigate }) {
  return <BusinessPage life={life} go={go} />;
}
