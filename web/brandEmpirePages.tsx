import { useState } from 'react';
import {
  brandDealSpecs,
  personalBrandSpecs,
  publicistSpecs,
} from '../src/data/brandEmpire';
import {
  activeBrandDeals,
  activePersonalBrands,
  brandDealAnnualQuote,
  brandEmpireIssue,
  maxActiveBrandDeals,
  maxActivePersonalBrands,
  personalBrandAnnualRevenue,
  personalBrandCampaignCost,
  personalBrandLaunchCost,
  personalBrandValuation,
  publicistAnnualCost,
  totalBrandEmpireAnnualEstimate,
} from '../src/engine/brandEmpire';
import {
  brandDealCategories,
  personalBrandCategories,
  publicistTiers,
} from '../src/engine/brandEmpireTypes';
import type {
  BrandDealCategory,
  PersonalBrandCategory,
  PublicistTier,
} from '../src/engine/brandEmpireTypes';
import { famousRoleLabel, isOfficiallyFamous } from '../src/engine/fame';
import { characterName } from '../src/engine/personNames';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const brandEmpirePageTitles = {
  'brand-empire': 'Fame & Brand Empire',
} as const;

type BrandDialog =
  | { kind: 'deal'; category: BrandDealCategory }
  | { kind: 'launch'; category: PersonalBrandCategory }
  | { kind: 'manage-brand'; id: string }
  | { kind: 'publicist' };

export function BrandEmpirePage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, setDialog] = useState<BrandDialog | null>(null);
  const [brandName, setBrandName] = useState(() => `${characterName(life.character).split(' ')[0]} Signature`);

  const fame = life.fame?.fame ?? 0;
  const image = life.fame?.publicImage ?? 55;
  const scandal = life.fame?.scandalHeat ?? 0;
  const deals = activeBrandDeals(life);
  const brands = activePersonalBrands(life);
  const publicist = life.brandEmpire?.publicist ?? 'none';
  const estAnnual = totalBrandEmpireAnnualEstimate(life);
  const canInteract = canOpenCatalogDetails(life) && !life.character.causeOfDeath;

  const open = (next: BrandDialog) => { clearMessage(); setDialog(next); };
  const close = () => setDialog(null);

  if (!isOfficiallyFamous(life) && !deals.length && !brands.length) {
    return (
      <CatalogProfile
        life={life}
        label="Fame & Brand Empire"
        title="Fame & Brand Empire"
        icon="star"
        detail={`Fame ${fame}% · Unlocks at 25% Fame`}
        category="Fame"
        description="Reach 25% Fame in any career (Sports, Entertainment, Politics, CEO, Social Media, or Royalty) to sign brand deals and launch personal lines."
        details={<Rows items={[
          { label: 'Current Fame', value: `${fame}%` },
          { label: 'Required Fame', value: '25%' },
        ]} />}
      />
    );
  }

  return (
    <>
      <CatalogProfile
        life={life}
        label="Fame & Brand Empire"
        title={famousRoleLabel(life)}
        icon="star"
        detail={`${deals.length}/${maxActiveBrandDeals} Brand Deals · ${brands.length}/${maxActivePersonalBrands} Personal Lines`}
        category="Fame"
        description="Turn your fame into sponsor contracts, personal product lines, and press management."
        details={(
          <>
            <PageMeter label="Fame" value={fame} tone="metric" />
            <PageMeter label="Public Image" value={image} tone="metric" />
            <PageMeter label="Scandal Heat" value={scandal} tone="inverse" />
            <Rows items={[
              { label: 'Projected Annual Income', value: estAnnual > 0 ? `${money(estAnnual)}/yr` : '$0/yr' },
              { label: 'Publicist', value: publicistSpecs[publicist].title },
            ]} />
          </>
        )}
      />

      {deals.length > 0 && (
        <PageGroup title="Active Brand Deals">
          {deals.map((deal) => (
            <MenuRow
              key={deal.id}
              icon={brandDealSpecs[deal.category].icon}
              title={deal.brandName}
              detail={`${brandDealSpecs[deal.category].title} · Ends ${deal.endsYear}`}
              value={`${money(deal.annualPay)}/yr`}
            />
          ))}
        </PageGroup>
      )}

      <PageGroup title="Sponsor Deals">
        {brandDealCategories.map((cat) => {
          const spec = brandDealSpecs[cat];
          const quote = brandDealAnnualQuote(life, cat);
          const issue = brandEmpireIssue(life, { type: 'brand-sign-deal', category: cat });
          return (
            <MenuRow
              key={cat}
              icon={spec.icon}
              title={spec.title}
              detail={issue ?? `${spec.tagline} · ${spec.years} yrs`}
              value={`${money(quote)}/yr`}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'deal', category: cat })}
            />
          );
        })}
      </PageGroup>

      <PageGroup title="Personal Brand Lines">
        {brands.map((brand) => {
          const est = personalBrandAnnualRevenue(life, brand);
          return (
            <MenuRow
              key={brand.id}
              icon={personalBrandSpecs[brand.category].icon}
              title={brand.name}
              detail={`${personalBrandSpecs[brand.category].title} · Est. ${money(est)}/yr`}
              value={money(personalBrandValuation(life, brand))}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => open({ kind: 'manage-brand', id: brand.id })}
            />
          );
        })}
        {personalBrandCategories
          .filter((cat) => !brands.some((b) => b.category === cat))
          .map((cat) => {
            const spec = personalBrandSpecs[cat];
            const cost = personalBrandLaunchCost(life, cat);
            const issue = brandEmpireIssue(life, { type: 'brand-launch', category: cat, name: brandName });
            return (
              <MenuRow
                key={cat}
                icon={spec.icon}
                title={`Launch ${spec.title}`}
                detail={issue ?? spec.tagline}
                value={money(cost)}
                opensDialog
                disabled={!canInteract || busy}
                onClick={() => {
                  const first = characterName(life.character).split(' ')[0] ?? 'Star';
                  const defaultLabel = cat === 'fragrance'
                    ? `${first} Noir`
                    : cat === 'fashion'
                      ? `${first} Atelier`
                      : cat === 'cosmetics'
                        ? `${first} Glow`
                        : `${first} Reserve`;
                  setBrandName(defaultLabel);
                  open({ kind: 'launch', category: cat });
                }}
              />
            );
          })}
      </PageGroup>

      <PageGroup title="PR & Publicist">
        <MenuRow
          icon="star"
          title={publicistSpecs[publicist].title}
          detail={publicist === 'none'
            ? 'Hire a publicist to cool down scandals & protect sponsor deals'
            : `${publicistSpecs[publicist].tagline} · ${money(publicistAnnualCost(life, publicist))}/yr`}
          opensDialog
          disabled={!canInteract || busy}
          onClick={() => open({ kind: 'publicist' })}
        />
      </PageGroup>

      {canInteract && dialog?.kind === 'deal' && (() => {
        const spec = brandDealSpecs[dialog.category];
        const annualPay = brandDealAnnualQuote(life, dialog.category);
        const bonus = Math.round(annualPay * 0.25 / 100) * 100;
        const issue = brandEmpireIssue(life, { type: 'brand-sign-deal', category: dialog.category });
        return (
          <DetailDialog
            title={spec.title}
            description={spec.tagline}
            eventCategory="Brand Deal"
            titleIcon={<Icon name={spec.icon} />}
            variant="activity"
            mode="confirmation"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <Rows items={[
              { label: 'Annual Retainer', value: `${money(annualPay)}/yr` },
              { label: 'Signing Bonus', value: money(bonus) },
              { label: 'Term', value: `${spec.years} years` },
              { label: 'Morals Clause', value: 'Dropped if Scandal ≥ 60%' },
            ]} />
            <Feedback problem={issue ?? problem} />
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!issue}
                onClick={() => void dispatch({ type: 'brand-sign-deal', category: dialog.category }).then((ok) => { if (ok) close(); })}
              >
                Sign Ambassador Deal
              </Button>
            </div>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'launch' && (() => {
        const spec = personalBrandSpecs[dialog.category];
        const cost = personalBrandLaunchCost(life, dialog.category);
        const est = personalBrandAnnualRevenue(life, { category: dialog.category });
        const issue = brandEmpireIssue(life, { type: 'brand-launch', category: dialog.category, name: brandName });
        return (
          <DetailDialog
            title={`Launch ${spec.title}`}
            description={spec.tagline}
            eventCategory="Personal Brand"
            titleIcon={<Icon name={spec.icon} />}
            variant="activity"
            mode="selection"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <label className="gift-picker">
              Brand name
              <input
                type="text"
                maxLength={36}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
            </label>
            <Rows items={[
              { label: 'Launch Cost', value: money(cost) },
              { label: 'Est. Annual Sales', value: `${money(est)}/yr` },
              { label: 'Your Balance', value: money(life.character.bank) },
            ]} />
            <Feedback problem={issue ?? problem} />
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!issue}
                onClick={() => void dispatch({ type: 'brand-launch', category: dialog.category, name: brandName }).then((ok) => { if (ok) close(); })}
              >
                Launch Brand ({money(cost)})
              </Button>
            </div>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'manage-brand' && (() => {
        const brand = brands.find((b) => b.id === dialog.id);
        if (!brand) return null;
        const spec = personalBrandSpecs[brand.category];
        const campaignCost = personalBrandCampaignCost(life, brand.category);
        const campaignIssue = brandEmpireIssue(life, { type: 'brand-campaign', id: brand.id });
        const valuation = personalBrandValuation(life, brand);
        return (
          <DetailDialog
            title={brand.name}
            description={`${spec.title} · Launched ${brand.launchedYear}`}
            eventCategory="Personal Brand"
            titleIcon={<Icon name={spec.icon} />}
            variant="activity"
            mode="selection"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <Rows items={[
              { label: 'Projected Annual Sales', value: `${money(personalBrandAnnualRevenue(life, brand))}/yr` },
              { label: 'Lifetime Net Profit', value: money(brand.lifetimeProfit) },
              { label: 'Buyout Valuation', value: money(valuation) },
            ]} />
            <Feedback problem={problem} />
            <div className="event-options">
              <Button
                kind="primary"
                disabled={busy || !!campaignIssue}
                onClick={() => void dispatch({ type: 'brand-campaign', id: brand.id }).then((ok) => { if (ok) close(); })}
              >
                {campaignIssue ? 'Campaign Active This Year' : `Run Promo Campaign (${money(campaignCost)})`}
              </Button>
              <Button
                kind="danger"
                disabled={busy}
                onClick={() => void dispatch({ type: 'brand-sell', id: brand.id }).then((ok) => { if (ok) close(); })}
              >
                Sell Brand Equity (~{money(valuation)})
              </Button>
            </div>
          </DetailDialog>
        );
      })()}

      {canInteract && dialog?.kind === 'publicist' && (
        <DetailDialog
          title="PR & Publicist Retainer"
          description="Keep a publicist on retainer to cool scandals annually and shield brand deals."
          eventCategory="Celebrity PR"
          titleIcon={<Icon name="star" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <Feedback problem={problem} />
          <div className="event-options">
            {publicistTiers.map((tier: PublicistTier) => {
              const spec = publicistSpecs[tier];
              const fee = publicistAnnualCost(life, tier);
              const issue = brandEmpireIssue(life, { type: 'brand-publicist', tier });
              const current = publicist === tier;
              return (
                <Button
                  key={tier}
                  kind={current ? 'plain' : tier === 'crisis-fixer' ? 'primary' : 'secondary'}
                  disabled={busy || current || !!issue}
                  onClick={() => void dispatch({ type: 'brand-publicist', tier }).then((ok) => { if (ok) close(); })}
                >
                  {spec.title}{fee > 0 ? ` (${money(fee)}/yr)` : ''}
                </Button>
              );
            })}
          </div>
        </DetailDialog>
      )}
    </>
  );
}
