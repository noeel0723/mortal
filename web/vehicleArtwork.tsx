import { useState } from 'react';
import type { AssetListing } from '../src/data/shops';
import { assetArt } from '../src/portraits/assetArt';

const vehicleOriginals = import.meta.glob<string>('../assets/vehicles/{economy,utility,luxury,sports,motorcycles}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});
const vehicleOptimized = import.meta.glob<string>('../assets/vehicles/web/{economy,utility,luxury,sports,motorcycles}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});
const houseOriginals = import.meta.glob<string>('../assets/house/{entry-level,mid-class,upper-middle,upper-class,luxury,ultra-luxury}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});
const houseOptimized = import.meta.glob<string>('../assets/house/web/{entry-level,mid-class,upper-middle,upper-class,luxury,ultra-luxury}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});

function vehicleSources(listing: AssetListing) {
  if (!listing.assetPath) return [assetArt(listing)];
  if (listing.kind === 'houses') {
    return [
      houseOptimized[`../assets/house/web/${listing.assetPath}`],
      houseOriginals[`../assets/house/${listing.assetPath}`],
      assetArt(listing),
    ].filter((source): source is string => typeof source === 'string' && source.length > 0);
  }
  return [
    vehicleOptimized[`../assets/vehicles/web/${listing.assetPath}`],
    vehicleOriginals[`../assets/vehicles/${listing.assetPath}`],
    assetArt(listing),
  ].filter((source): source is string => typeof source === 'string' && source.length > 0);
}

function VehicleImage({ sources, alt, large, pixel }: { sources: string[]; alt: string; large: boolean; pixel: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  if (!source) {
    return <span className={`vehicle-art-missing${large ? ' vehicle-art-missing--large' : ''}`} role="img" aria-label={alt || 'Vehicle image unavailable'}>No image</span>;
  }
  const isPixel = pixel || attempt === sources.length - 1 && sources.length > 1;
  return <img
    key={source}
    className={isPixel ? `asset-art${large ? ' asset-art--large' : ''}` : `vehicle-art-img${large ? ' vehicle-art-img--large' : ''}`}
    src={source}
    alt={alt}
    loading="lazy"
    decoding="async"
    onError={() => setAttempt((current) => current + 1)}
  />;
}

export function VehicleArtwork({ listing, large = false }: { listing: AssetListing; large?: boolean }) {
  const sources = vehicleSources(listing);
  const alt = large ? `${listing.name}` : '';
  const hasPhoto = Boolean(listing.assetPath);
  if (!hasPhoto) {
    return <img className={`asset-art${large ? ' asset-art--large' : ''}`} src={sources[0]} alt={alt} width="72" height="72" />;
  }
  return <span className={`vehicle-art${large ? ' vehicle-art--large' : ''}`}>
    <VehicleImage key={listing.id} sources={sources} alt={alt} large={large} pixel={false} />
  </span>;
}
