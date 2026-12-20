import { luxuryById } from '../src/data/luxury';
import { Icon } from './ui';

const luxurySprites = import.meta.glob<string>('../assets/luxury/{yachts,jets}/*.png', {
  eager: true,
  import: 'default',
});

export function LuxuryArt({ catalogId, size = 'row' }: { catalogId: string; size?: 'row' | 'large' }) {
  const spec = luxuryById.get(catalogId);
  const src = spec ? luxurySprites[`../assets/luxury/${spec.assetPath}`] : undefined;
  if (!src) {
    return <Icon name={spec?.icon ?? 'yacht'} />;
  }
  return (
    <span className={`vehicle-art${size === 'large' ? ' vehicle-art--large' : ''}`}>
      <img
        src={src}
        alt={spec?.name ?? 'Luxury asset'}
        className={`asset-art${size === 'large' ? ' vehicle-art-img--large' : ''}`}
        loading="lazy"
      />
    </span>
  );
}
