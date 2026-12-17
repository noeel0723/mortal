import { useState } from 'react';
import { carCategoryLabels, isCarCategory } from '../src/data/cars';
import { houseCategoryLabels, isHouseCategory } from '../src/data/houses';
import { isMotorcycleCategory, motorcycleCategoryLabels } from '../src/data/motorcycles';
import { assetById } from '../src/data/shops';
import type { AssetKind, AssetListing } from '../src/data/shops';
import { propertyIssue, propertyQuote, vehicleConditionLabel, vehicleConditionTone } from '../src/engine/property';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { carDealershipGroups, motorcycleDealershipGroups, realEstateGroups } from '../src/propertyView';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, MenuRow, PageGroup } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Rows } from './ui';
import { VehicleArtwork } from './vehicleArtwork';

const shopBannerTitles: Record<AssetKind, string> = {
  houses: 'Real Estate',
  cars: 'Car Dealership',
  motorcycles: 'Motorcycle Dealership',
};

const purchaseButtonLabels: Record<AssetKind, string> = {
  houses: 'Buy Property',
  cars: 'Buy Car',
  motorcycles: 'Buy Motorcycle',
};

const assetNouns: Record<AssetKind, string> = {
  houses: 'property',
  cars: 'car',
  motorcycles: 'motorcycle',
};

function listingCategoryLabel(listing: AssetListing) {
  if (listing.kind === 'houses' && isHouseCategory(listing.category)) return houseCategoryLabels[listing.category];
  if (listing.kind === 'cars' && isCarCategory(listing.category)) return carCategoryLabels[listing.category];
  if (listing.kind === 'motorcycles' && isMotorcycleCategory(listing.category)) return motorcycleCategoryLabels[listing.category];
  return undefined;
}

export function ProductPreviewStage({ listing }: { listing: AssetListing }) {
  return <div className="product-preview-stage">
    <VehicleArtwork listing={listing} large />
  </div>;
}

export function ProductConditionMeter({ value = 100, label }: { value?: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const tone = vehicleConditionTone(clamped);
  const status = vehicleConditionLabel(clamped);
  return <div className="product-condition">
    <div className="product-condition-head">
      <span>{label ?? 'Condition'}</span>
      <strong>{status} · {clamped}%</strong>
    </div>
    <div className="vehicle-condition-track" role="progressbar" aria-label="Condition" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <span className={`vehicle-condition-fill vehicle-condition--${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  </div>;
}

export function ProductDetailDialog({ life, listing, onDismiss }: {
  life: Life;
  listing: AssetListing;
  onDismiss: () => void;
}) {
  const { busy, dispatch, problem } = useGame();
  const [submitting, setSubmitting] = useState(false);

  const action = { type: 'buy-asset', id: listing.id } as const;
  const price = propertyQuote(life, listing).price;
  const issue = propertyIssue(life, action);
  const balance = life.character.bank;
  const affordable = balance >= price;
  const shortfall = Math.max(0, price - balance);
  const balanceAfter = balance - price;
  const categoryLabel = listingCategoryLabel(listing);
  const metadata = [categoryLabel, listing.detail].filter(Boolean).join(' · ');
  const description = listing.description ?? listing.detail;
  const locked = busy || submitting;

  const isInsufficientOnly = !affordable && issue === 'Your balance does not cover this purchase.';
  const blockingError = problem ?? (!isInsufficientOnly ? issue : null);

  const infoRows = listing.kind === 'houses'
    ? [{ label: 'Location', value: `${life.character.city}, ${life.character.country}` }]
    : [];

  async function purchase() {
    if (locked || !!issue) return;
    setSubmitting(true);
    try {
      const saved = await dispatch(action);
      if (saved) onDismiss();
    } finally {
      setSubmitting(false);
    }
  }

  return <DetailDialog
    title={listing.name}
    description={metadata || description}
    mode="selection"
    eventCategory={shopBannerTitles[listing.kind]}
    variant="product"
    dismissDisabled={locked}
    onDismiss={onDismiss}
  >
    <div className="product-dialog-content">
      <ProductPreviewStage listing={listing} />

      <div className="product-price-block">
        <strong className="product-price">{money(price)}</strong>
        {description && description !== metadata && <p className="product-summary">{description}</p>}
      </div>

      <div className="product-meta-section">
        {infoRows.length > 0 && <Rows items={infoRows} />}
        <ProductConditionMeter value={100} />
      </div>

      <div className="product-finance-summary" aria-label="Balance summary">
        <div className="product-finance-row">
          <span>Current balance</span>
          <strong>{money(balance)}</strong>
        </div>
        {affordable ? (
          <div className="product-finance-row">
            <span>Balance after purchase</span>
            <strong>{money(balanceAfter)}</strong>
          </div>
        ) : (!issue || isInsufficientOnly) ? (
          <p className="product-shortfall" role="status">
            Insufficient balance — {money(shortfall)} more needed for this {assetNouns[listing.kind]}.
          </p>
        ) : null}
      </div>

      {blockingError && <Feedback error={blockingError} />}

      <div className="product-buy-actions">
        <Button
          kind="primary"
          disabled={locked || !!issue}
          onClick={() => void purchase()}
        >
          {submitting ? 'Purchasing...' : purchaseButtonLabels[listing.kind]}
        </Button>
      </div>
    </div>
  </DetailDialog>;
}

export function ShopCatalogPage({ life, kind, initialItemId, go }: {
  life: Life;
  kind: AssetKind;
  initialItemId?: string;
  go: Navigate;
}) {
  const { clearMessage } = useGame();
  const [selectedId, setSelectedId] = useState<string | undefined>(initialItemId);
  const groups = kind === 'houses'
    ? realEstateGroups()
    : kind === 'cars'
      ? carDealershipGroups()
      : motorcycleDealershipGroups();
  const available = canOpenCatalogDetails(life);
  const selected = selectedId ? assetById.get(selectedId) : undefined;
  const dismiss = () => {
    setSelectedId(undefined);
    if (initialItemId) go('shop-category', kind, true);
  };

  return <>
    {groups.map((group) => (
      <PageGroup key={group.id} title={group.label}>
        {group.listings.map((listing) => (
          <MenuRow
            key={listing.id}
            avatar={<VehicleArtwork listing={listing} />}
            title={listing.name}
            detail={listing.detail}
            value={money(propertyQuote(life, listing).price)}
            opensDialog
            disabled={!available}
            onClick={() => {
              clearMessage();
              setSelectedId(listing.id);
            }}
          />
        ))}
      </PageGroup>
    ))}
    {selected && !selected.legacy && selected.kind === kind && available && (
      <ProductDetailDialog
        key={selected.id}
        life={life}
        listing={selected}
        onDismiss={dismiss}
      />
    )}
  </>;
}
