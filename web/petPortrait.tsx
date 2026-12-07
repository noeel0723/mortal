import { useState } from 'react';
import { petBreedDisplayName, petBreedFor, petPortraitKey, petSpecies } from '../src/data/petBreeds';
import type { PetBreedId, PetCoatVariant, PetSpecies } from '../src/data/petBreeds';

const originals = import.meta.glob<string>('../assets/pets/{birds,cats,dogs,guinea-pigs,hamsters,lions,rabbits,tigers}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});
const optimized = import.meta.glob<string>('../assets/pets/web/{birds,cats,dogs,guinea-pigs,hamsters,lions,rabbits,tigers}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});

function portraitSources(species: PetSpecies, breedId: PetBreedId, sex?: 'Female' | 'Male', variant?: PetCoatVariant) {
  const breed = petBreedFor(breedId);
  if (!breed || breed.species !== species) return [];
  const key = petPortraitKey(species, breedId, sex, variant);
  const file = `${petSpecies[species].folder}/${key}.png`;
  return [optimized[`../assets/pets/web/${file}`], originals[`../assets/pets/${file}`]]
    .filter((source): source is string => typeof source === 'string' && source.length > 0);
}

function PortraitImage({ sources, label }: { sources: string[]; label: string }) {
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  return source ? <img key={source} src={source} alt={label} loading="lazy" decoding="async"
    onError={() => setAttempt(attempt + 1)} /> :
    <span className="pet-portrait-missing" role="img" aria-label={`${label} unavailable`}>No portrait</span>;
}

export function PetPortrait({ species, breedId, sex, variant, size = 'standard', label }: {
  species: PetSpecies; breedId: PetBreedId; sex?: 'Female' | 'Male'; variant?: PetCoatVariant;
  size?: 'compact' | 'standard' | 'large'; label?: string;
}) {
  const breed = petBreedFor(breedId);
  const sources = portraitSources(species, breedId, sex, variant);
  const framing = breed?.framing ?? 'head';
  const defaultLabel = `${breed ? petBreedDisplayName(breed, variant) : 'Pet'} portrait`;
  return <span className={`pet-portrait pet-portrait--${size} pet-portrait--${framing}`}>
    <PortraitImage key={`${species}:${breedId}:${sex ?? ''}:${variant ?? ''}`} sources={sources}
      label={label ?? defaultLabel} />
  </span>;
}
