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
  closedCompanies,
  exitOfferQuote,
  hasUsedBusinessAction,
  investmentActionCost,
  ipoIssue,
  ipoRequirements,
  marketingAnnualCost,
  playerBusinessEquity,
  startupCostQuote,
} from '../src/engine/business';
import type {
  BusinessInvestmentKind,
  MarketingTier,
  PricingStrategy,
} from '../src/engine/businessTypes';
import { marketingTiers, pricingStrategies } from '../src/engine/businessTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { regimeLabels } from '../src/worldView';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

export const businessPageTitles = {
  business: 'Business & CEO',
  'business-found': 'Found a Company',
  'business-reports': 'Financial Reports',
  'business-history': 'Business History',
} as const;

export type BusinessPageId = keyof typeof businessPageTitles;

export function FoundBusinessPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem } = useGame();
  const [selected, setSelected] = useState<BusinessTemplate | null>(null);
  const [name, setName] = useState('');
  const [extraCapital, setExtraCapital] = useState(0);
  const current = activeCompany(life);

  function openTemplate(template: BusinessTemplate) {
    setSelected(template);
    setName(template.defaultNames[0] ?? template.name);
    setExtraCapital(0);
  }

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

  const selectedDemand = selected
    ? (life.world.cities[life.character.city]?.industryDemand?.[selected.industry] ??
      life.world.industries[selected.industry]?.demand ?? 55)
    : undefined;

  return <div className="biz-page">
    <section className="play-group">
      <h2 className="play-group-title">Available Sectors · {life.character.city}</h2>
      <div className="play-group-list">
        {current && (
          <p className="play-empty">
            You already run {current.name}. Sell or close it before founding another company.
          </p>
        )}
        {businessCatalog.map((template) => {
          const minCost = startupCostQuote(life, template.id);
          const demand = life.world.cities[life.character.city]?.industryDemand?.[template.industry] ??
            life.world.industries[template.industry]?.demand ?? 55;
          return (
            <MenuRow
              key={template.id}
              icon={template.icon}
              title={template.name}
              detail={life.character.age < 18 ? 'Available at age 18' : `${template.industry} · Demand ${demand}%`}
              value={money(minCost)}
              opensDialog
              disabled={busy || !!current}
              onClick={() => openTemplate(template)}
            />
          );
        })}
      </div>
    </section>

    {selected && action && (
      <DetailDialog
        title={`Found ${selected.name}`}
        description={selected.description}
        mode="selection"
        eventCategory={selected.industry}
        titleIcon={<Icon name={selected.icon} />}
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setSelected(null)}
        actions={
          <Button kind="primary" disabled={busy || !!issue} onClick={() => void launch()}>
            Launch Company ({money(totalCapital)})
          </Button>
        }
      >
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
          <label htmlFor="biz-extra-capital">Extra working reserve (optional)</label>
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
          { label: 'Industry', value: selected.industry },
          ...(selectedDemand !== undefined ? [{ label: 'Local demand', value: `${selectedDemand}%` }] : []),
          { label: 'Setup fees (35%)', value: money(Math.round(minCapital * 0.35)) },
          { label: 'Starting treasury', value: money(Math.max(0, totalCapital - Math.round(minCapital * 0.35))) },
          { label: 'Your balance', value: money(life.character.bank) },
        ]} />
        {issue && <p className="healthcare-hint">{issue}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}
  </div>;
}

export function BusinessPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem } = useGame();
  const company = activeCompany(life);
  const past = closedCompanies(life);
  const [dialog, setDialog] = useState<'team' | 'strategy' | 'invest' | 'finance' | 'ipo' | 'exit' | null>(null);
  const [financeMode, setFinanceMode] = useState<'inject' | 'dividend'>('dividend');
  const [financeDollars, setFinanceDollars] = useState('5000');
  const [ceoSalaryDollars, setCeoSalaryDollars] = useState('');

  if (!company) {
    return <FlatDirectory label="Entrepreneurship">
      <MenuRow
        icon="leadership"
        title="Found a Company"
        detail={life.character.age < 18 ? 'Available from age 18.' : `Browse 10 industries in ${life.character.city}.`}
        chevron
        disabled={busy || life.character.age < 18}
        onClick={() => go('business-found')}
      />
      {past.length > 0 && (
        <MenuRow
          icon="history"
          title="Past Ventures"
          detail={`${past.length} former ${past.length === 1 ? 'company' : 'companies'}`}
          chevron
          onClick={() => go('business-history')}
        />
      )}
    </FlatDirectory>;
  }

  const template = businessById.get(company.type)!;
  const latest = company.history.at(-1);
  const equity = playerBusinessEquity(life);
  const ipoCheck = ipoIssue(life, company);
  const buyoutOffer = exitOfferQuote(life, company);
  const parsedAmountCents = Math.max(0, Math.round(Number(financeDollars || '0') * 100));
  const financeAction = { type: 'business-finance' as const, mode: financeMode, amount: parsedAmountCents };
  const financeProblem = businessActionIssue(life, financeAction);

  return <div className="biz-page">
    <section className="play-group">
      <h2 className="play-group-title">
        {company.name} · {businessStageLabels[company.stage]}
      </h2>
      <div className="play-group-list">
        <Rows items={[
          { label: 'Sector & HQ', value: `${template.name} · ${company.city}, ${countries[company.country].name}` },
          { label: 'Valuation', value: money(company.valuation) },
          { label: `Your stake (${company.ownershipPercent}%)`, value: money(equity) },
          { label: 'Company treasury', value: money(company.cash) },
          { label: 'Team size', value: `${company.employees} staff (${money(company.salaryPerEmployee)}/yr avg)` },
          { label: 'CEO annual salary', value: money(company.ceoSalary) },
          ...(company.inheritedFrom ? [{ label: 'Inherited from', value: company.inheritedFrom }] : []),
          ...(company.public && company.ipoYear ? [{ label: 'Publicly traded since', value: `Year ${company.ipoYear}` }] : []),
        ]} />
        <div className="biz-meters">
          <PageMeter label="Product Quality" value={company.quality} />
          <PageMeter label="Team Morale" value={company.morale} />
          <PageMeter label="Brand Reputation" value={company.reputation} />
        </div>
      </div>
    </section>

    {latest && (
      <section className="play-group">
        <h2 className="play-group-title">Latest Annual Performance ({latest.year})</h2>
        <div className="play-group-list">
          <Rows items={[
            { label: 'Revenue', value: money(latest.revenue) },
            { label: 'Net profit', value: latest.netProfit >= 0 ? money(latest.netProfit) : `−${money(Math.abs(latest.netProfit))}` },
            { label: 'Payroll & CEO pay', value: money(latest.payroll) },
            { label: 'Economic climate', value: `${regimeLabels[latest.regime]} · Demand ${latest.demand}%` },
          ]} />
        </div>
      </section>
    )}

    <section className="play-group">
      <h2 className="play-group-title">Executive Controls</h2>
      <FlatDirectory label="CEO management controls">
        <MenuRow icon="classroom" title="Team & Compensation" detail={`${company.employees} staff · Avg pay ${money(company.salaryPerEmployee)}/yr`} opensDialog onClick={() => { setCeoSalaryDollars(String(Math.round(company.ceoSalary / 100))); setDialog('team'); }} />
        <MenuRow icon="harder" title="Pricing & Marketing" detail={`${pricingLabels[company.pricing].label} pricing · ${marketingLabels[company.marketing].label}`} opensDialog onClick={() => setDialog('strategy')} />
        <MenuRow icon="build" title="Growth & Investments" detail="R&D quality, team culture, and PR campaigns." opensDialog onClick={() => setDialog('invest')} />
        <MenuRow icon="savings" title="Treasury & Dividends" detail={`Treasury ${money(company.cash)} · Paid out ${money(company.totalDividendsPaid)}`} opensDialog onClick={() => setDialog('finance')} />
        {!company.public && (
          <MenuRow icon="crown" title="Go Public (IPO)" detail={ipoCheck ?? 'Ready to file for Initial Public Offering!'} opensDialog onClick={() => setDialog('ipo')} />
        )}
        <MenuRow icon="bank" title="Sell or Close Company" detail={`Current buyout offer: ${money(buyoutOffer)}`} opensDialog onClick={() => setDialog('exit')} />
      </FlatDirectory>
    </section>

    <section className="play-group">
      <h2 className="play-group-title">Records</h2>
      <FlatDirectory label="Company records">
        <MenuRow icon="stats" title="Financial Reports" detail={`${company.history.length} annual ${company.history.length === 1 ? 'report' : 'reports'}`} chevron onClick={() => go('business-reports')} />
        {past.length > 0 && (
          <MenuRow icon="history" title="Past Ventures" detail={`${past.length} former ${past.length === 1 ? 'company' : 'companies'}`} chevron onClick={() => go('business-history')} />
        )}
      </FlatDirectory>
    </section>

    {dialog === 'team' && (
      <DetailDialog
        title="Team & Compensation"
        description={`Manage staffing, employee pay, and your CEO salary at ${company.name}.`}
        mode="decision"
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
          <label htmlFor="biz-ceo-salary">Annual CEO salary ($)</label>
          <div className="biz-inline-form">
            <input id="biz-ceo-salary" type="number" min={0} max={5000000} step={5000}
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
        mode="decision"
        eventCategory="Business"
        titleIcon={<Icon name="harder" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="biz-section-label">Pricing Strategy</div>
        <div className="legacy-mode-grid">
          {pricingStrategies.map((tier: PricingStrategy) => (
            <button key={tier} type="button"
              className={`legacy-mode-option${company.pricing === tier ? ' is-selected' : ''}`}
              disabled={busy}
              onClick={() => void dispatch({ type: 'business-strategy', pricing: tier })}>
              <strong>{pricingLabels[tier].label}</strong>
              <span>{pricingLabels[tier].detail}</span>
            </button>
          ))}
        </div>
        <div className="biz-section-label">Annual Marketing Tier</div>
        <div className="legacy-mode-grid">
          {marketingTiers.map((tier: MarketingTier) => (
            <button key={tier} type="button"
              className={`legacy-mode-option${company.marketing === tier ? ' is-selected' : ''}`}
              disabled={busy}
              onClick={() => void dispatch({ type: 'business-strategy', marketing: tier })}>
              <strong>{marketingLabels[tier].label} · {money(marketingAnnualCost(life, company, tier))}/yr</strong>
              <span>{marketingLabels[tier].detail}</span>
            </button>
          ))}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'invest' && (
      <DetailDialog
        title="Growth & Investments"
        description="Spend company treasury once per year per initiative to strengthen your firm."
        mode="decision"
        eventCategory="Business"
        titleIcon={<Icon name="build" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <Rows items={[{ label: 'Company treasury', value: money(company.cash) }]} />
        <div className="event-options">
          {([
            { kind: 'r-and-d', title: 'Invest in Product R&D (+8% Quality)', icon: 'laptop' },
            { kind: 'culture', title: 'Boost Team Culture (+12% Morale)', icon: 'thanks' },
            { kind: 'pr', title: 'Run Brand PR Campaign (+8% Reputation)', icon: 'megaphone' },
          ] as const).map(({ kind, title, icon }) => {
            const cost = investmentActionCost(life, company, kind as BusinessInvestmentKind);
            const used = hasUsedBusinessAction(company, life.year, `invest:${kind}`);
            const err = businessActionIssue(life, { type: 'business-invest', kind });
            return (
              <Button key={kind} icon={icon} kind="primary" disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'business-invest', kind })}>
                {used ? `${title} (Done this year)` : `${title} · ${money(cost)}`}
              </Button>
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
        mode="decision"
        eventCategory="Finances"
        titleIcon={<Icon name="savings" />}
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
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
          <input id="biz-fin-amount" type="number" min={100} step={1000}
            value={financeDollars} onChange={(e) => setFinanceDollars(e.target.value)} />
          <div className="biz-presets">
            {[5000, 25000, 100000].map((val) => (
              <button key={val} type="button" className="biz-chip" onClick={() => setFinanceDollars(String(val))}>
                ${val.toLocaleString()}
              </button>
            ))}
          </div>
        </div>
        {financeProblem && <p className="play-empty">{financeProblem}</p>}
        <Button icon="accept" kind="primary" disabled={busy || !!financeProblem}
          onClick={() => void dispatch(financeAction).then((ok) => { if (ok) setDialog(null); })}>
          {financeMode === 'dividend' ? `Distribute ${money(parsedAmountCents)}` : `Inject ${money(parsedAmountCents)}`}
        </Button>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'ipo' && (
      <DetailDialog
        title={`Take ${company.name} Public`}
        description="Offer 25% of your company on the public exchange to raise capital, unlock a public valuation premium, and claim founder proceeds."
        mode="decision"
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
          { label: 'Valuation target', value: `${money(company.valuation)} / ${money(ipoRequirements.minValuation)}` },
          { label: 'Employees target', value: `${company.employees} / ${ipoRequirements.minEmployees}` },
          { label: 'Brand reputation target', value: `${company.reputation}% / ${ipoRequirements.minReputation}%` },
          { label: 'Latest year profitable', value: latest && latest.netProfit > 0 ? 'Yes' : 'Not yet' },
        ]} />
        {ipoCheck && <p className="play-empty">{ipoCheck}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'exit' && (
      <DetailDialog
        title={`Exit ${company.name}`}
        description="Sell your ownership stake to acquirers (15% capital gains tax) or wind down operations."
        mode="decision"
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
  </div>;
}

export function BusinessReportsPage({ life }: { life: Life }) {
  const company = activeCompany(life);
  if (!company) return <p className="play-empty">No active company.</p>;
  return <div className="biz-page">
    <section className="play-group">
      <h2 className="play-group-title">{company.name} · Lifetime Totals</h2>
      <div className="play-group-list">
        <Rows items={[
          { label: 'Total revenue', value: money(company.totalRevenue) },
          { label: 'Cumulative net profit', value: company.totalProfit >= 0 ? money(company.totalProfit) : `−${money(Math.abs(company.totalProfit))}` },
          { label: 'Total dividends received', value: money(company.totalDividendsPaid) },
        ]} />
      </div>
    </section>

    <section className="play-group">
      <h2 className="play-group-title">Annual Statements</h2>
      <div className="play-group-list">
        {!company.history.length ? (
          <p className="play-empty">Advance a year to publish your first annual financial report.</p>
        ) : (
          [...company.history].reverse().map((report) => (
            <article className="legacy-ancestor-card" key={report.year}>
              <div className="legacy-ancestor-header">
                <strong>Year {report.year} · {regimeLabels[report.regime]}</strong>
                <span>{report.employees} staff · Demand {report.demand}%</span>
              </div>
              <Rows items={[
                { label: 'Revenue', value: money(report.revenue) },
                { label: 'Payroll & CEO pay', value: `−${money(report.payroll)}` },
                { label: 'Operating & marketing', value: `−${money(report.operatingCost + report.marketingCost)}` },
                { label: 'Corporate tax', value: `−${money(report.tax)}` },
                { label: 'Net profit', value: report.netProfit >= 0 ? money(report.netProfit) : `−${money(Math.abs(report.netProfit))}` },
                { label: 'Ending treasury', value: money(report.cashAfter) },
                { label: 'Valuation', value: money(report.valuation) },
              ]} />
            </article>
          ))
        )}
      </div>
    </section>
  </div>;
}

export function BusinessHistoryPage({ life }: { life: Life }) {
  const past = closedCompanies(life);
  return <div className="biz-page">
    <section className="play-group">
      <h2 className="play-group-title">Past Ventures</h2>
      <div className="play-group-list">
        {!past.length ? (
          <p className="play-empty">No past ventures recorded yet.</p>
        ) : (
          [...past].reverse().map((company) => (
            <article className="legacy-ancestor-card" key={company.id}>
              <div className="legacy-ancestor-header">
                <strong>{company.name}</strong>
                <span>{company.foundedYear}–{company.closed?.year}</span>
              </div>
              <p className="legacy-ancestor-meta">
                {businessById.get(company.type)?.name ?? company.industry} · {company.city} · {company.closed?.reason}
              </p>
              <Rows items={[
                { label: 'Peak stage', value: businessStageLabels[company.stage] },
                { label: 'Total revenue', value: money(company.totalRevenue) },
                { label: 'Exit / liquidation proceeds', value: money(company.closed?.proceeds ?? 0) },
              ]} />
            </article>
          ))
        )}
      </div>
    </section>
  </div>;
}
