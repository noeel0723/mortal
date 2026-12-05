import { useState } from 'react';
import { isPetSpecies, petBreedFor, petBreeds, petSpecies, petSpeciesIds } from '../src/data/petBreeds';
import type { PetBreed } from '../src/data/petBreeds';
import { petConditions } from '../src/data/petConditions';
import { activePetConditions, petAge, petBond, petLifeStage } from '../src/engine/petCare';
import { petInteractionIssue } from '../src/engine/petInteractions';
import { petAnnualCare, petMarket, suggestedPetName } from '../src/engine/petMarket';
import { ownedPets, petAcquisitionIssue, petForId, petHistory } from '../src/engine/pets';
import { normalizePetName, petBehaviors, petInteractionLimits, petNameLimit, petNeeds, petSourceNames } from '../src/engine/petTypes';
import type { Pet, PetBehavior, PetInteraction, PetListing, PetSource } from '../src/engine/petTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import type { Emoji } from '../src/theme/tokens';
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
  'pet-history': 'Pet History',
  'pet-profile': 'Pet Profile',
} as const;

export function petPageTitle(life: Life, page: string, detail?: string) {
  if (page === 'shelter-pets' && isPetSpecies(detail)) return `Available ${petSpecies[detail].plural}`;
  if (page === 'store-pets' && isPetSpecies(detail)) return petSpecies[detail].plural;
  if (page === 'pet-breed') return petBreedFor(detail)?.name;
  if (page === 'pet-profile') return petForId(life, detail?.split('~')[0])?.name;
  return undefined;
}

const ageLabel = (age: number) => age === 0 ? 'Under 1 year' : `${age} ${age === 1 ? 'year' : 'years'} old`;
const animalDetails = (life: Life, animal: Pet | PetListing) => `${animal.sex} · ${ageLabel(petAge(life, animal))}`;
const ownershipPeriod = (pet: Pet) => pet.ending && pet.ending.year !== pet.acquisition.year ?
  `${pet.acquisition.year}–${pet.ending.year}` : String(pet.acquisition.year);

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

const interactions = {
  feed: { label: 'Feed', icon: 'food' },
  play: { label: 'Play', icon: 'pet' },
  'spend-time': { label: 'Spend Time', icon: 'together' },
  walk: { label: 'Walk', icon: 'dogWalk' },
  enrichment: { label: 'Enrichment', icon: 'gift' },
  train: { label: 'Train', icon: 'guidance' },
  groom: { label: 'Groom', icon: 'wash' },
} as const satisfies Record<PetInteraction, { label: string; icon: Emoji }>;

function TrainPetDialog({ life, pet, close, act }: {
  life: Life; pet: Pet; close: () => void; act: (interaction: PetInteraction, behavior?: PetBehavior) => Promise<boolean>;
}) {
  const { busy, problem } = useGame();
  const choices = petBehaviors[pet.species].filter((behavior) => pet.care.training[behavior] !== 100);
  const [behavior, choose] = useState<PetBehavior | undefined>(choices[0]);
  const issue = petInteractionIssue(life, pet, 'train');
  return <DetailDialog title={`Train ${pet.name}`} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue && behavior) void act('train', behavior).then((saved) => { if (saved) close(); });
    }}>
      <label>Behavior
        <select value={behavior ?? ''} onChange={(event) => choose(choices.find((option) => option === event.target.value))}>
          {choices.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      {behavior && <PageMeter label="Progress" value={pet.care.training[behavior] ?? 0} />}
      {issue && <p role="status">{issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!issue || !behavior}>Practice</Button>
    </form>
  </DetailDialog>;
}

function RehomePetDialog({ pet, close }: { pet: Pet; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  return <DetailDialog title={`Rehome ${pet.name}?`} variant="activity" onDismiss={close}>
    <p>This will transfer {pet.name} to a new home and end your ownership. You can still revisit the profile in Pet History.</p>
    <Feedback error={problem} />
    <div className="pet-management">
      <Button disabled={busy} onClick={close}>Keep Pet</Button>
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'rehome-pet', pet: pet.id, confirmed: true }).then((saved) => { if (saved) close(); });
      }}>Confirm Rehoming</Button>
    </div>
  </DetailDialog>;
}

function latestCare(life: Life, pet: Pet) {
  for (let index = life.transactions.length - 1; index >= 0; index -= 1) {
    const { amount, detail } = life.transactions[index]!;
    if (detail?.kind === 'pet' && detail.purpose === 'annual-care' && detail.ref === pet.id) {
      return { year: detail.careYear, paid: -amount, due: detail.due };
    }
  }
  return undefined;
}

function OwnedPetProfile({ life, pet }: { life: Life; pet: Pet }) {
  const { dispatch, busy } = useGame();
  const [dialog, setDialog] = useState<'rename' | 'rehome' | 'train'>();
  const [result, setResult] = useState<string>();
  const breed = petBreedFor(pet.breedId)!;
  const owned = pet.status === 'owned';
  const actionable = owned && !life.character.causeOfDeath && !life.pending && life.notices.length === 0;
  const conditions = activePetConditions(pet);
  const care = latestCare(life, pet);
  const behaviors: readonly PetBehavior[] = petBehaviors[pet.species];
  const learned = behaviors.filter((behavior) => pet.care.training[behavior] === 100);
  const training = behaviors.filter((behavior) => {
    const progress = pet.care.training[behavior] ?? 0;
    return progress > 0 && progress < 100;
  });
  const status = pet.status === 'deceased' ? 'Deceased' : pet.status === 'rehomed' ? 'Rehomed' : conditions.length ?
    conditions.map(({ id }) => petConditions[id].label).join(', ') : 'No active conditions';
  const act = async (interaction: PetInteraction, behavior?: PetBehavior) => {
    setResult(undefined);
    if (!await dispatch({ type: 'interact-pet', pet: pet.id, interaction, ...(behavior ? { behavior } : {}) })) return false;
    setResult(useGame.getState().slot?.life.journal.at(-1)?.text);
    return true;
  };
  const close = () => setDialog(undefined);
  return <article className="pet-profile">
    <div className="pet-profile-art"><PetPortrait species={pet.species} breedId={pet.breedId} size="large" label={`Portrait of ${pet.name}`} /></div>
    <Rows items={[
      { label: petSpecies[pet.species].name, value: breed.name },
      { label: 'Sex and age', value: `${animalDetails(life, pet)} · ${petLifeStage(life, pet)}` },
      { label: 'Personality', value: pet.personality.join(' · ') },
      { label: owned ? 'Health status' : 'Final status', value: status },
      ...(pet.status === 'deceased' ? [
        { label: 'Died', value: `${pet.ending.year} · ${ageLabel(pet.ending.age)}` },
        { label: 'Cause', value: pet.ending.cause },
      ] : pet.status === 'rehomed' ? [
        { label: 'Rehomed', value: `${pet.ending.year} · ${ageLabel(pet.ending.age)}` },
      ] : []),
    ]} />
    <div className="pet-meters">
      <PageMeter label="Health" value={pet.health} />
      <PageMeter label="Happiness" value={pet.happiness} />
      <PageMeter label={`Relationship · ${petBond(pet.relationship)}`} value={pet.relationship} />
    </div>
    {owned && <>
      <section className="pet-profile-section">
        <h2>Needs</h2>
        <div className="pet-meters">
          {(Object.keys(petNeeds) as (keyof typeof petNeeds)[]).map((need) =>
            <PageMeter key={need} label={petNeeds[need]} value={pet.care.needs[need]} />)}
        </div>
      </section>
      <section className="pet-profile-section">
        <h2>Interactions</h2>
        <div className="pet-interactions">
          {(Object.keys(interactions) as PetInteraction[])
            .filter((interaction) => interaction === 'walk' ? pet.species === 'dog' : interaction !== 'enrichment' || pet.species === 'cat')
            .map((interaction) => {
              const { label, icon } = interactions[interaction];
              const limit = petInteractionLimits[interaction];
              const used = pet.care.sessions[interaction] ?? 0;
              const issue = petInteractionIssue(life, pet, interaction) ??
                (interaction === 'train' && learned.length === behaviors.length ? 'All behaviors learned.' : null);
              return <MenuRow key={interaction} title={label} icon={icon} disabled={!actionable || busy || !!issue}
                detail={issue ?? `${used} of ${limit} sessions used this year`} opensDialog={interaction === 'train'}
                onClick={() => { if (interaction === 'train') setDialog('train'); else void act(interaction); }} />;
            })}
        </div>
        <Feedback notice={result} />
      </section>
    </>}
    {(learned.length > 0 || training.length > 0 || owned) && <section className="pet-profile-section">
      <h2>Training</h2>
      <Rows items={[{ label: 'Learned behaviors', value: learned.length ? learned.join(' · ') : 'None yet' }]} />
      {training.length > 0 && <div className="pet-meters">
        {training.map((behavior) => <PageMeter key={behavior} label={behavior} value={pet.care.training[behavior] ?? 0} />)}
      </div>}
    </section>}
    {conditions.length > 0 && <section className="pet-profile-section">
      <h2>Health conditions</h2>
      <Rows items={conditions.map(({ id, onsetYear, severity }) => ({
        label: petConditions[id].label, value: `${severity === 3 ? 'Severe' : severity === 2 ? 'Moderate' : 'Mild'} · Since ${onsetYear}`,
      }))} />
      {actionable && (pet.health < 35 || conditions.some(({ severity }) => severity === 3)) &&
        <p className="pet-hint">Keep care gentle while your pet recovers. Walks and training are paused.</p>}
    </section>}
    <section className="pet-profile-section">
      <h2>Ownership</h2>
      <Rows items={[
        { label: owned ? 'With you since' : 'Ownership period', value: ownershipPeriod(pet) },
        { label: 'Source', value: `${petSourceNames[pet.acquisition.source]} · ${pet.acquisition.city}` },
        { label: 'Acquisition price', value: money(pet.acquisition.price) },
        ...(owned ? [{ label: 'Estimated yearly care', value: money(petAnnualCare(life, breed)) }] : []),
        ...(care ? [{ label: `Care paid for ${care.year}`, value: `${money(care.paid)} of ${money(care.due)}` }] : []),
      ]} />
    </section>
    {owned && <div className="pet-management">
      <Button icon="custom" disabled={!actionable || busy} onClick={() => setDialog('rename')}>Rename</Button>
      <Button icon="home" disabled={!actionable || busy} onClick={() => setDialog('rehome')}>Rehome</Button>
    </div>}
    {actionable && dialog === 'rename' && <RenamePetDialog pet={pet} close={close} />}
    {actionable && dialog === 'rehome' && <RehomePetDialog pet={pet} close={close} />}
    {actionable && dialog === 'train' && <TrainPetDialog life={life} pet={pet} close={close} act={act} />}
  </article>;
}

export function PetsPage({ life, page, detail, go }: { life: Life; page: keyof typeof petPages; detail?: string; go: Navigate }) {
  const [selected, setSelected] = useState<PetListing>();
  if (page === 'pet-history') {
    const history = petHistory(life).sort((a, b) => b.ending.year - a.ending.year);
    return <FlatDirectory label="Previous companions">
      {!history.length && <p className="play-empty">No previous companions to show yet.</p>}
      {history.map((pet) => <MenuRow key={pet.id} title={pet.name} chevron
        detail={`${petBreedFor(pet.breedId)?.name} · ${ageLabel(pet.ending.age)}`}
        avatar={<PetPortrait species={pet.species} breedId={pet.breedId} size="compact" />}
        onClick={() => go('pet-profile', `${pet.id}~pet-history`)}>
        <span className="play-row-detail">{pet.status === 'deceased' ? 'Deceased' : 'Rehomed'} · {ownershipPeriod(pet)}</span>
      </MenuRow>)}
    </FlatDirectory>;
  }
  if (page === 'pets' || page === 'my-pets') {
    const myPets = page === 'my-pets';
    const hasPets = ownedPets(life).length > 0;
    return <FlatDirectory label={myPets ? 'Owned pets' : 'Pets activities'}>
      {myPets && <h2 className="pet-list-heading">Current Pets</h2>}
      {myPets && hasPets && <OwnedPetRows life={life} open={(id) => go('pet-profile', id)} />}
      {myPets && !hasPets && <p className="play-empty">You don’t have any pets in your care.</p>}
      {myPets && <MenuRow icon="history" title="Pet History" detail="Revisit your previous companions."
        chevron onClick={() => go('pet-history')} />}
      {(!myPets || !hasPets) && <>
        <MenuRow icon="pet" title="Animal Shelter" detail="Meet local pets available for adoption." chevron onClick={() => go('animal-shelter')} />
        <MenuRow icon="cart" title="Pet Store" detail="Browse dog and cat breeds." chevron onClick={() => go('pet-store')} />
      </>}
      {!myPets && <MenuRow icon="dogWalk" title="My Pets" detail="Care for your pets and revisit previous companions." chevron onClick={() => go('my-pets')} />}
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
