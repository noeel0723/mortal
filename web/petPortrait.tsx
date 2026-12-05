import { useState } from 'react';
import { petBreedFor, petSpecies } from '../src/data/petBreeds';
import type { PetBreedId, PetSpecies } from '../src/data/petBreeds';

const originals = import.meta.glob<string>('../assets/pets/{cats,dogs}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});
const optimized = import.meta.glob<string>('../assets/pets/web/{cats,dogs}/*.png', {
  eager: true, import: 'default', query: '?url&no-inline',
});

function portraitSources(species: PetSpecies, breedId: PetBreedId) {
  const breed = petBreedFor(breedId);
  if (!breed || breed.species !== species) return [];
  const file = `${petSpecies[species].folder}/${breed.portraitKey}.png`;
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

export function PetPortrait({ species, breedId, size = 'standard', label }: {
  species: PetSpecies; breedId: PetBreedId; size?: 'compact' | 'standard' | 'large'; label?: string;
}) {
  const sources = portraitSources(species, breedId);
  return <span className={`pet-portrait pet-portrait--${size}`}>
    <PortraitImage key={`${species}:${breedId}`} sources={sources}
      label={label ?? `${petBreedFor(breedId)?.name ?? 'Pet'} portrait`} />
  </span>;
}
