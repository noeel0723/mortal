import { useState } from 'react';
import { isPetSpecies, petBreedFor, petBreeds, petSpecies, petSpeciesIds } from '../src/data/petBreeds';
import type { PetBreed } from '../src/data/petBreeds';
import { petAnnualCare, petMarket, suggestedPetName } from '../src/engine/petMarket';
import { ownedPets, petAcquisitionIssue, petAge, petForId } from '../src/engine/pets';
import { normalizePetName, petNameLimit, petSourceNames } from '../src/engine/petTypes';
import type { Pet, PetListing, PetSource } from '../src/engine/petTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { PetPortrait } from './petPortrait';
import { FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Rows } from './ui';

export const petPages = {
  pets: 'Pets',
  'animal-shelter': 'Animal Shelter',
  'shelter-pets': 'Available Pets',
  'pet-store': 'Pet Store',
  'store-pets': 'Breed Catalog',
  'pet-breed': 'Breed Details',
  'my-pets': 'My Pets',
  'pet-profile': 'Pet Profile',
} as const;

export function petPageTitle(life: Life, page: string, detail?: string) {
  if (page === 'shelter-pets' && isPetSpecies(detail)) return `Available ${petSpecies[detail].plural}`;
  if (page === 'store-pets' && isPetSpecies(detail)) return petSpecies[detail].plural;
  if (page === 'pet-breed') return petBreedFor(detail)?.name;
  if (page === 'pet-profile') return petForId(life, detail?.split('~')[0])?.name;
  return undefined;
}

function animalDetails(life: Life, animal: Pet | PetListing) {
  const age = petAge(life, animal);
  return `${animal.sex} · ${age === 0 ? 'Under 1 year' : `${age} ${age === 1 ? 'year' : 'years'} old`}`;
}

export function OwnedPetRows({ life, open }: { life: Life; open: (id: string) => void }) {
  return ownedPets(life).map((pet) =>
    <MenuRow key={pet.id} title={pet.name} detail={`${petBreedFor(pet.breedId)?.name} · ${animalDetails(life, pet)}`}
      avatar={<PetPortrait species={pet.species} breedId={pet.breedId} size="compact" />} chevron onClick={() => open(pet.id)}>
      <PageMeter label="Relationship" value={pet.relationship} />
    </MenuRow>);
}

const groomingNeeds = (breed: PetBreed) =>
  breed.tendencies.grooming >= 65 ? 'Frequent' : breed.tendencies.grooming >= 40 ? 'Regular' : 'Basic';

function CareDetails({ life, breed }: { life: Life; breed: PetBreed }) {
  return <Rows items={[
    { label: 'Size', value: breed.size },
    { label: 'Typical lifespan', value: `${breed.lifespan[0]}–${breed.lifespan[1]} years` },
    { label: 'Grooming', value: groomingNeeds(breed) },
    { label: 'Estimated yearly care', value: money(petAnnualCare(life, breed)) },
  ]} />;
}

function PetListings({ life, listings, source, open }: {
  life: Life; listings: PetListing[]; source: PetSource; open: (listing: PetListing) => void;
}) {
  return <FlatDirectory label={source === 'shelter' ? 'Pets available for adoption' : 'Pets available for purchase'}>
    {listings.map((listing) => {
      const breed = petBreedFor(listing.breedId)!;
      return <MenuRow key={listing.id} title={source === 'shelter' ? breed.name : 'Available pet'}
        detail={`${animalDetails(life, listing)} · ${listing.personality.join(', ')}`}
        avatar={<PetPortrait species={listing.species} breedId={listing.breedId} />} opensDialog onClick={() => open(listing)}>
        <span className="play-row-detail">{source === 'shelter' ? 'Adoption fee' : 'Purchase price'} {money(listing.price)}</span>
        <PageMeter label="Health" value={listing.health} />
      </MenuRow>;
    })}
  </FlatDirectory>;
}

function PetNameField({ value, change }: { value: string; change: (name: string) => void }) {
  return <label>Pet name
    <input value={value} onChange={(event) => change(event.target.value)} required autoComplete="off" />
    <small>Up to {petNameLimit} characters.</small>
  </label>;
}

function AcquirePetDialog({ life, listing, source, current, close, go }: {
  life: Life; listing: PetListing; source: PetSource; current: PetListing | undefined; close: () => void; go: Navigate;
}) {
  const { dispatch, busy, problem } = useGame();
  const [name, setName] = useState(() => suggestedPetName(life, listing));
  const breed = petBreedFor(listing.breedId)!;
  const action = source === 'shelter' ? 'Adopt' : 'Buy';
  const issue = current?.price === listing.price ? petAcquisitionIssue(life, listing) : 'This listing or price has changed.';
  const validName = normalizePetName(name);
  return <DetailDialog title={source === 'shelter' ? 'Adopt a Pet' : 'Buy a Pet'} variant="activity" onDismiss={close}>
    <div className="pet-dialog-profile">
      <PetPortrait species={listing.species} breedId={listing.breedId} size="large" />
      <div><strong>{breed.name}</strong><p>{animalDetails(life, listing)}</p><p>{listing.personality.join(' · ')}</p></div>
    </div>
    <div className="pet-meters">
      <PageMeter label="Health" value={listing.health} />
      <PageMeter label="Happiness" value={listing.happiness} />
      <PageMeter label="Energy" value={listing.energy} />
      <PageMeter label="Friendliness" value={listing.friendliness} />
    </div>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (busy || issue || !validName) return;
      void dispatch({ type: 'acquire-pet', source, listing: listing.id, name: validName, price: listing.price })
        .then((saved) => { if (saved) { close(); go('pet-profile', listing.id); } });
    }}>
      <Rows items={[
        { label: source === 'shelter' ? 'Adoption fee' : 'Purchase price', value: money(listing.price) },
        { label: 'Estimated yearly care', value: money(petAnnualCare(life, breed)) },
      ]} />
      <PetNameField value={name} change={setName} />
      {name && !validName && <p role="status">Use up to {petNameLimit} characters, including at least one letter or number.</p>}
      {issue && <p role="status">{issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!issue || !validName}>{action} for {money(listing.price)}</Button>
    </form>
  </DetailDialog>;
}

function RenamePetDialog({ pet, close }: { pet: Pet; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const [name, setName] = useState(pet.name);
  const newName = normalizePetName(name);
  const canRename = newName && newName !== pet.name;
  return <DetailDialog title="Rename Pet" variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && canRename) void dispatch({ type: 'rename-pet', pet: pet.id, name: newName }).then((saved) => { if (saved) close(); });
    }}>
      <PetNameField value={name} change={setName} />
      {name && !newName && <p role="status">Use up to {petNameLimit} characters, including at least one letter or number.</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !canRename}>Save Name</Button>
    </form>
  </DetailDialog>;
}

function OwnedPetProfile({ life, pet }: { life: Life; pet: Pet }) {
  const [renaming, setRenaming] = useState(false);
  const breed = petBreedFor(pet.breedId)!;
  return <article className="pet-profile">
    <div className="pet-profile-art"><PetPortrait species={pet.species} breedId={pet.breedId} size="large" label={`Portrait of ${pet.name}`} /></div>
    <Rows items={[
      { label: 'Species', value: petSpecies[pet.species].name },
      { label: 'Breed', value: breed.name },
      { label: 'Sex and age', value: animalDetails(life, pet) },
      { label: 'Personality', value: pet.personality.join(' · ') },
      { label: pet.acquisition.source === 'shelter' ? 'Adopted' : 'Purchased', value: `${pet.acquisition.year} · ${pet.acquisition.city}` },
      { label: 'Source', value: petSourceNames[pet.acquisition.source] },
      { label: 'Acquisition price', value: money(pet.acquisition.price) },
      { label: 'Estimated yearly care', value: money(petAnnualCare(life, breed)) },
    ]} />
    <div className="pet-meters">
      <PageMeter label="Health" value={pet.health} />
      <PageMeter label="Happiness" value={pet.happiness} />
      <PageMeter label="Relationship" value={pet.relationship} />
    </div>
    <Button icon="history" disabled={!!life.character.causeOfDeath} onClick={() => setRenaming(true)}>Rename</Button>
    {renaming && !life.pending && !life.notices.length && <RenamePetDialog pet={pet} close={() => setRenaming(false)} />}
  </article>;
}

export function PetsPage({ life, page, detail, go }: { life: Life; page: keyof typeof petPages; detail?: string; go: Navigate }) {
  const [selected, setSelected] = useState<PetListing>();
  if (page === 'pets' || page === 'my-pets') {
    const myPets = page === 'my-pets';
    const hasPets = ownedPets(life).length > 0;
    return <FlatDirectory label={myPets ? 'Owned pets' : 'Pets activities'}>
      {myPets && hasPets && <OwnedPetRows life={life} open={(id) => go('pet-profile', id)} />}
      {myPets && !hasPets && <p className="play-empty">You don’t have any pets yet.</p>}
      {(!myPets || !hasPets) && <>
        <MenuRow icon="pet" title="Animal Shelter" detail="Meet local pets available for adoption." chevron onClick={() => go('animal-shelter')} />
        <MenuRow icon="cart" title="Pet Store" detail="Browse dog and cat breeds." chevron onClick={() => go('pet-store')} />
      </>}
      {!myPets && <MenuRow icon="dogWalk" title="My Pets" detail="View and rename your pets." chevron onClick={() => go('my-pets')} />}
    </FlatDirectory>;
  }
  if (page === 'pet-profile') {
    const pet = petForId(life, detail?.split('~')[0]);
    return pet ? <OwnedPetProfile key={pet.id} life={life} pet={pet} /> : <p className="play-empty">Pet profile unavailable.</p>;
  }
  if (page === 'animal-shelter' || page === 'pet-store') {
    const shelter = page === 'animal-shelter';
    const listings = shelter ? petMarket(life, 'shelter') : [];
    return <FlatDirectory label={petPages[page]}>
      {petSpeciesIds.map((id) => {
        const species = petSpecies[id];
        const count = listings.filter((listing) => listing.species === id).length;
        return <MenuRow key={id} icon={species.icon} title={shelter ? `Available ${species.plural}` : species.plural}
          detail={shelter ? `${count} available for adoption` : 'Browse breeds and see current availability'} chevron
          onClick={() => go(shelter ? 'shelter-pets' : 'store-pets', id)} />;
      })}
    </FlatDirectory>;
  }
  const breed = page === 'pet-breed' ? petBreedFor(detail) : undefined;
  const species = breed?.species ?? (isPetSpecies(detail) ? detail : undefined);
  if (!species || (page === 'pet-breed' && !breed)) return <p className="play-empty">Pet catalog unavailable.</p>;
  const source: PetSource = page === 'shelter-pets' ? 'shelter' : 'store';
  const listings = petMarket(life, source, species);
  if (page === 'store-pets') return <FlatDirectory label={`${petSpecies[species].name} breeds`}>
    {petBreeds.filter((item) => item.species === species).map((item) => {
      const listing = listings.find(({ breedId }) => breedId === item.id);
      return <MenuRow key={item.id} title={item.name} detail={item.description}
        avatar={<PetPortrait species={species} breedId={item.id} />} chevron onClick={() => go('pet-breed', item.id)}>
        <span className="play-row-detail">{listing ? money(listing.price) : 'Unavailable'} · {item.lifespan.join('–')} years · {groomingNeeds(item)} grooming</span>
      </MenuRow>;
    })}
  </FlatDirectory>;
  const available = breed ? listings.filter(({ breedId }) => breedId === breed.id) : listings;
  return <>
    {breed && <section className="pet-profile">
      <div className="pet-profile-art"><PetPortrait species={species} breedId={breed.id} size="large" /></div>
      <p>{breed.description}.</p>
      <CareDetails life={life} breed={breed} />
    </section>}
    {available.length ? <PetListings life={life} listings={available} source={source} open={setSelected} /> :
      <p className="play-empty">{breed ? 'This breed isn’t in stock this year.' : 'There are no more pets of this species available here this year.'}</p>}
    {selected && !life.pending && !life.notices.length && <AcquirePetDialog key={selected.id} life={life}
      listing={selected} current={available.find((item) => item.id === selected.id)} source={source}
      close={() => setSelected(undefined)} go={go} />}
  </>;
}
