import { useState } from 'react';
import { domesticPetSpeciesIds, isDomesticSpecies, isExoticSpecies, isPetSpecies, petBreedDisplayName, petBreedFor, petBreeds, petSpecies } from '../src/data/petBreeds';
import type { PetBreed } from '../src/data/petBreeds';
import { petConditions } from '../src/data/petConditions';
import { petAge, petBond, petCareStatus, petConditionSeverity, petHealthStatus, petLifeStage, petSeverityLabels, preventiveUntil, prioritizedPetConditions } from '../src/engine/petCare';
import { askParentPetIssue } from '../src/engine/petHousehold';
import { petInteractionAge, petInteractionIssue } from '../src/engine/petInteractions';
import { petAnnualCare, petMarket, suggestedPetName } from '../src/engine/petMarket';
import { exoticEligibilityIssue, petAcquisitionIssue, petTransferIssue, petTransferRecipients } from '../src/engine/pets';
import { familyPets, householdOwnerIds, knownNpcPets, ownedPets, petCanMeet, petCaregivers, petCity, petForId, petHistory, petLocal,
  petOwner, petOwnerName, petOwnershipPeriods, petPlacementIssue, petRecords } from '../src/engine/petOwnership';
import { veterinaryPayer } from '../src/engine/petVeterinary';
import { findContact } from '../src/engine/school';
import { normalizePetName, petBehaviors, petInteractionAllowed, petNameLimit, petNeeds, petSourceNames, petSpeciesInteractions } from '../src/engine/petTypes';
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
import { VeterinaryPage, VeterinaryRecords } from './veterinaryPages';

export const petPages = {
  pets: 'Pets',
  'animal-shelter': 'Animal Shelter',
  'shelter-pets': 'Available Pets',
  'pet-store': 'Pet Store',
  'store-pets': 'Breed Catalog',
  'pet-breed': 'Breed Details',
  'exotic-animals': 'Exotic Animals',
  'my-pets': 'My Pets',
  'pet-history': 'Pet History',
  'pet-profile': 'Pet Profile',
  'family-pets': 'Family Pets',
  'npc-pets': 'Pets',
  'ask-pet': 'Ask for a Pet',
  veterinarian: 'Veterinarian',
  'pet-medical': 'Veterinary Records',
} as const;

export function petPageTitle(life: Life, page: string, detail?: string) {
  if (page === 'shelter-pets' && isPetSpecies(detail)) return `Available ${petSpecies[detail].plural}`;
  if (page === 'store-pets' && isPetSpecies(detail)) return petSpecies[detail].plural;
  if (page === 'pet-breed') return petBreedFor(detail)?.name;
  if (page === 'pet-profile') {
    const pet = petForId(life, detail?.split('~')[0]);
    return pet?.ownership.known ? pet.name : undefined;
  }
  return undefined;
}

const ageLabel = (age: number) => age === 0 ? 'Under 1 year' : `${age} ${age === 1 ? 'year' : 'years'} old`;
const animalDetails = (life: Life, animal: Pet | PetListing) => `${animal.sex} · ${ageLabel(petAge(life, animal))}`;
const periodLabel = (from: number, until?: number) => until === undefined ? `Since ${from}` :
  until === from ? String(from) : `${from}–${until}`;
const breedTitle = (animal: Pick<Pet | PetListing, 'breedId' | 'variant'>) => {
  const breed = petBreedFor(animal.breedId);
  return breed ? petBreedDisplayName(breed, animal.variant) : '';
};

function petHistorySummary(pet: Pet) {
  const period = petOwnershipPeriods(pet).findLast(({ owner }) => owner === 'self');
  const status = pet.status === 'deceased' ? `Deceased in ${pet.ending.year}` : pet.status === 'rehomed' ?
    (pet.ending.reason === 'Care ended' ? `Care ended in ${pet.ending.year}` : `Rehomed in ${pet.ending.year}`) :
    `Transferred in ${period?.until ?? pet.ownership.transfers.at(-1)?.year ?? pet.acquisition.year}`;
  return period ? `${status} · ${isExoticSpecies(pet.species) ? 'Sanctuary sponsorship' : 'Your ownership'} ${periodLabel(period.from, period.until)}` : status;
}

export function OwnedPetRows({ life, open, pets = ownedPets(life), showOwner = false }: {
  life: Life; open: (id: string) => void; pets?: readonly Pet[]; showOwner?: boolean;
}) {
  return pets.map((pet) =>
    <MenuRow key={pet.id} title={pet.name}
      detail={`${breedTitle(pet)} · ${animalDetails(life, pet)}${isExoticSpecies(pet.species) ? ' · Wildlife Sanctuary' : ''}${showOwner ? ` · ${petOwnerName(life, pet)}` : ''}`}
      avatar={<PetPortrait species={pet.species} breedId={pet.breedId} sex={pet.sex} variant={pet.variant} size="compact" />}
      chevron onClick={() => open(pet.id)}>
      <PageMeter label="Relationship" value={pet.relationship} />
    </MenuRow>);
}

const groomingNeeds = (breed: PetBreed) =>
  breed.tendencies.grooming >= 65 ? 'Frequent' : breed.tendencies.grooming >= 40 ? 'Regular' : 'Basic';

function CareDetails({ life, breed }: { life: Life; breed: PetBreed }) {
  const spec = petSpecies[breed.species];
  return <Rows items={[
    { label: 'Size', value: breed.size },
    { label: 'Typical lifespan', value: `${breed.lifespan[0]}–${breed.lifespan[1]} years` },
    ...(petInteractionAllowed(breed.species, 'groom') ? [{ label: 'Grooming', value: groomingNeeds(breed) }] : []),
    { label: 'Habitat', value: spec.habitatLabel },
    { label: 'Estimated yearly care', value: money(petAnnualCare(life, breed)) },
  ]} />;
}

function PetListings({ life, listings, source, open }: {
  life: Life; listings: PetListing[]; source: PetSource; open: (listing: PetListing) => void;
}) {
  const directoryLabel = source === 'sanctuary' ? 'Exotic animals available for sanctuary sponsorship' :
    source === 'shelter' ? 'Pets available for adoption' : 'Pets available for purchase';
  const feeLabel = source === 'sanctuary' ? 'Sponsorship fee' : source === 'shelter' ? 'Adoption fee' : 'Purchase price';
  return <FlatDirectory label={directoryLabel}>
    {listings.map((listing) => {
      const breed = petBreedFor(listing.breedId)!;
      const displayName = petBreedDisplayName(breed, listing.variant);
      const yearlyCare = source === 'sanctuary' ? ` · ${money(petAnnualCare(life, breed))}/yr care` : '';
      return <MenuRow key={listing.id} title={source === 'store' ? 'Available pet' : displayName}
        detail={`${animalDetails(life, listing)} · ${listing.personality.join(', ')}`}
        avatar={<PetPortrait species={listing.species} breedId={listing.breedId} sex={listing.sex} variant={listing.variant} />}
        opensDialog onClick={() => open(listing)}>
        <span className="play-row-detail">{feeLabel} {money(listing.price)}{yearlyCare}</span>
        <PageMeter label="Health" value={listing.health} />
      </MenuRow>;
    })}
  </FlatDirectory>;
}

function PetNameField({ value, change, label = 'Pet name' }: { value: string; change: (name: string) => void; label?: string }) {
  return <label>{label}
    <input value={value} onChange={(event) => change(event.target.value)} required autoComplete="off" />
    <small>Up to {petNameLimit} characters.</small>
  </label>;
}

function AskPetPage({ life, go }: { life: Life; go: Navigate }) {
  const parents = petCaregivers(life);
  const { dispatch, busy, problem } = useGame();
  const [parent, setParent] = useState(parents[0]?.id ?? '');
  const [source, setSource] = useState<'shelter' | 'store'>('shelter');
  const [id, setId] = useState('');
  const [name, setName] = useState<string>();
  const [answer, setAnswer] = useState<string>();
  const [allowAlternate, setAllowAlternate] = useState(false);
  const listings = petMarket(life, source);
  const selected = listings.find((listing) => listing.id === id) ?? listings[0];
  const petName = normalizePetName(name ?? (selected ? suggestedPetName(life, selected) : ''));
  const issue = askParentPetIssue(life) ?? (selected ? petPlacementIssue(life, selected, parent) : 'No pets are available from this source.');
  return <div className="pet-profile">
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (busy || issue || !selected || !petName) return;
      void dispatch({ type: 'ask-parent-pet', parent, source, listing: selected.id, name: petName, price: selected.price, allowAlternate }).then((ok) => {
        if (!ok) return;
        const current = useGame.getState().slot?.life;
        const newest = current?.pets?.records.at(-1);
        if (newest && newest.ownership.origin === 'parent-market' && newest.acquisition.year === life.year &&
          !petForId(life, newest.id)) go('pet-profile', `${newest.id}~family-pets`);
        else setAnswer(current?.journal.at(-1)?.text);
      });
    }}>
      <label>Caregiver<select value={parent} onChange={(event) => setParent(event.target.value)}>
        {parents.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <label>Source<select value={source} onChange={(event) => { setSource(event.target.value === 'store' ? 'store' : 'shelter'); setId(''); setName(undefined); }}>
        <option value="shelter">Animal Shelter</option><option value="store">Pet Store</option>
      </select></label>
      <label>Pet<select value={selected?.id ?? ''} onChange={(event) => { setId(event.target.value); setName(undefined); }}>
        {listings.map((listing) => <option key={listing.id} value={listing.id}>{breedTitle(listing)} · {animalDetails(life, listing)} · {money(listing.price)}</option>)}
      </select></label>
      {selected && <>
        <div className="pet-dialog-profile">
          <PetPortrait species={selected.species} breedId={selected.breedId} sex={selected.sex} variant={selected.variant} size="large" />
          <div><strong>{breedTitle(selected)}</strong><p>{animalDetails(life, selected)}</p></div>
        </div>
        <PetNameField value={name ?? suggestedPetName(life, selected)} change={setName} />
      </>}
      <label className="pet-checkbox"><input type="checkbox" checked={allowAlternate}
        onChange={(event) => setAllowAlternate(event.target.checked)} /> Accept a cheaper shelter pet of the same species.</label>
      {issue && <p role="status">{issue}</p>}
      <Feedback error={problem} notice={answer} />
      <Button type="submit" kind="primary" disabled={busy || !!issue || !petName}>Ask Caregiver</Button>
    </form>
  </div>;
}

function AcquirePetDialog({ life, listing, source, current, close, go }: {
  life: Life; listing: PetListing; source: PetSource; current: PetListing | undefined; close: () => void; go: Navigate;
}) {
  const { dispatch, busy, problem } = useGame();
  const [name, setName] = useState(() => suggestedPetName(life, listing));
  const breed = petBreedFor(listing.breedId)!;
  const sanctuary = source === 'sanctuary';
  const displayName = petBreedDisplayName(breed, listing.variant);
  const action = sanctuary ? 'Sponsor' : source === 'shelter' ? 'Adopt' : 'Buy';
  const issue = current?.price === listing.price ? petAcquisitionIssue(life, listing) : 'This listing or price has changed.';
  const validName = normalizePetName(name);
  return <DetailDialog title={sanctuary ? 'Sponsor Exotic Animal' : source === 'shelter' ? 'Adopt a Pet' : 'Buy a Pet'} variant="activity" onDismiss={close}>
    <div className="pet-dialog-profile">
      <PetPortrait species={listing.species} breedId={listing.breedId} sex={listing.sex} variant={listing.variant} size="large" />
      <div><strong>{displayName}</strong><p>{animalDetails(life, listing)}</p><p>{listing.personality.join(' · ')}</p></div>
    </div>
    <div className="pet-meters">
      <PageMeter label="Health" value={listing.health} />
      <PageMeter label="Happiness" value={listing.happiness} />
      <PageMeter label="Energy" value={listing.energy} />
      <PageMeter label="Friendliness" value={listing.friendliness} />
    </div>
    {sanctuary && <p className="pet-hint">Food, habitat, and veterinary care are managed automatically by the licensed wildlife sanctuary in {life.character.city}.</p>}
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (busy || issue || !validName) return;
      void dispatch({ type: 'acquire-pet', source, listing: listing.id, name: validName, price: listing.price })
        .then((saved) => { if (saved) { close(); go('pet-profile', listing.id); } });
    }}>
      <Rows items={[
        { label: sanctuary ? 'Sponsorship fee' : source === 'shelter' ? 'Adoption fee' : 'Purchase price', value: money(listing.price) },
        { label: sanctuary ? 'Annual sanctuary care' : 'Estimated yearly care', value: money(petAnnualCare(life, breed)) },
      ]} />
      <PetNameField value={name} change={setName} label={sanctuary ? 'Animal name' : 'Pet name'} />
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
  return <DetailDialog title={isExoticSpecies(pet.species) ? 'Rename Animal' : 'Rename Pet'} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && canRename) void dispatch({ type: 'rename-pet', pet: pet.id, name: newName }).then((saved) => { if (saved) close(); });
    }}>
      <PetNameField value={name} change={setName} label={isExoticSpecies(pet.species) ? 'Animal name' : 'Pet name'} />
      {name && !newName && <p role="status">Use up to {petNameLimit} characters, including at least one letter or number.</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !canRename}>Save Name</Button>
    </form>
  </DetailDialog>;
}

const interactions = {
  'spend-time': { label: 'Spend Time Together', icon: 'together' },
  play: { label: 'Play', icon: 'pet' },
  feed: { label: 'Feed', icon: 'food' },
  groom: { label: 'Groom', icon: 'wash' },
  'clean-habitat': { label: 'Clean Habitat', icon: 'home' },
  walk: { label: 'Walk', icon: 'dogWalk' },
  train: { label: 'Train', icon: 'guidance' },
  visit: { label: 'Visit', icon: 'location' },
  observe: { label: 'Observe', icon: 'eye' },
  'support-care': { label: 'Support Care', icon: 'support' },
} as const satisfies Record<Exclude<PetInteraction, 'enrichment'>, { label: string; icon: Emoji }>;

function TrainPetDialog({ life, pet, close, act }: {
  life: Life; pet: Pet; close: () => void; act: (interaction: PetInteraction, behavior?: PetBehavior) => Promise<boolean>;
}) {
  const { busy, problem } = useGame();
  const choices = (petBehaviors[pet.species] as readonly PetBehavior[]).filter((behavior) => pet.care.training[behavior] !== 100);
  const [behavior, choose] = useState<PetBehavior | undefined>(choices[0]);
  const issue = petInteractionIssue(life, pet, 'train');
  return <DetailDialog title={`Train ${pet.name}`} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue && behavior) void act('train', behavior).then((saved) => { if (saved) close(); });
    }}>
      <label>Behavior
        <select value={behavior ?? ''} onChange={(event) => choose(choices.find((option) => option === event.target.value))}>
          {choices.map((option) => {
            const progress = pet.care.training[option] ?? 0;
            return <option key={option} value={option}>{option} · {progress ? `${progress}%` : 'Available'}</option>;
          })}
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
  const exotic = isExoticSpecies(pet.species);
  return <DetailDialog title={exotic ? `End care for ${pet.name}?` : `Rehome ${pet.name}?`} variant="activity" onDismiss={close}>
    <p>{exotic ?
      `This will end your wildlife sanctuary sponsorship for ${pet.name}. The sanctuary will continue caring for them, and you can still revisit this profile in Pet History.` :
      `This will transfer ${pet.name} to a new home and end your ownership. You can still revisit the profile in Pet History.`}</p>
    <Feedback error={problem} />
    <div className="pet-management">
      <Button disabled={busy} onClick={close}>{exotic ? 'Keep Sponsorship' : 'Keep Pet'}</Button>
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'rehome-pet', pet: pet.id, confirmed: true }).then((saved) => { if (saved) close(); });
      }}>{exotic ? 'End Care' : 'Confirm Rehoming'}</Button>
    </div>
  </DetailDialog>;
}

function latestCare(life: Life, pet: Pet) {
  const npc = pet.ownership.npcCare.at(-1);
  for (let index = life.transactions.length - 1; index >= 0; index -= 1) {
    const { amount, detail } = life.transactions[index]!;
    if (detail?.kind === 'pet' && detail.purpose === 'annual-care' && detail.ref === pet.id) {
      if (!npc || detail.careYear > npc.year) return { year: detail.careYear, paid: -amount, due: detail.due, owner: 'self' };
      break;
    }
  }
  return npc;
}

function OwnedPetProfile({ life, pet, detail, go }: { life: Life; pet: Pet; detail: string; go: Navigate }) {
  const { dispatch, busy, problem } = useGame();
  const [dialog, setDialog] = useState<'rename' | 'rehome' | 'train' | 'transfer'>();
  const [recipient, setRecipient] = useState('self');
  const [result, setResult] = useState<string>();
  const breed = petBreedFor(pet.breedId)!;
  const exotic = isExoticSpecies(pet.species);
  const owned = pet.status === 'owned';
  const history = detail.split('~')[1] === 'pet-history';
  const actionable = owned && !history && !life.character.causeOfDeath && !life.pending && life.notices.length === 0;
  const local = petLocal(life, pet);
  const owner = petOwner(pet);
  const inHousehold = householdOwnerIds(life).has(owner);
  const manage = actionable && owner === 'self' && local;
  const recipients = manage && !exotic ? petTransferRecipients(life, pet) : [];
  const transfer = actionable && !exotic && (owner === 'self' ? recipients.length > 0 : !petTransferIssue(life, pet));
  const veterinary = !history && !exotic && veterinaryPayer(life, pet);
  const vaccinated = preventiveUntil(pet);
  const conditions = prioritizedPetConditions(pet);
  const care = latestCare(life, pet);
  const periods = petOwnershipPeriods(pet);
  const playerPeriods = periods.filter(({ owner }) => owner === 'self');
  const knownSince = pet.ownership.knownSince;
  const earlyFamilyPet = pet.ownership.origin === 'childhood' || pet.ownership.origin === 'parent-market';
  const behaviors: readonly PetBehavior[] = petBehaviors[pet.species];
  const learned = behaviors.filter((behavior) => pet.care.training[behavior] === 100);
  const training = behaviors.filter((behavior) => {
    const progress = pet.care.training[behavior] ?? 0;
    return progress > 0 && progress < 100;
  });
  const status = pet.status === 'rehomed' ? (pet.ending.reason === 'Care ended' ? 'Care ended' : 'Rehomed') : petHealthStatus(pet);
  const allowedActions = petSpeciesInteractions[pet.species].filter((interaction): interaction is keyof typeof interactions =>
    interaction !== 'enrichment' && life.character.age >= petInteractionAge[interaction] &&
    (exotic ? owner === 'self' : (inHousehold || interaction === 'play' || interaction === 'spend-time')));
  const act = async (interaction: PetInteraction, behavior?: PetBehavior) => {
    setResult(undefined);
    if (!await dispatch({ type: 'interact-pet', pet: pet.id, interaction, ...(behavior ? { behavior } : {}) })) return false;
    setResult(useGame.getState().slot?.life.journal.at(-1)?.text);
    return true;
  };
  const close = () => setDialog(undefined);
  return <article className="pet-profile">
    <div className="pet-profile-art">
      <PetPortrait species={pet.species} breedId={pet.breedId} sex={pet.sex} variant={pet.variant} size="large" label={`Portrait of ${pet.name}`} />
    </div>
    <Rows items={[
      { label: petSpecies[pet.species].name, value: breedTitle(pet) },
      { label: 'Sex and age', value: `${animalDetails(life, pet)} · ${petLifeStage(life, pet)}` },
      { label: 'Personality', value: pet.personality.join(' · ') },
      ...(exotic ? [{ label: 'Facility', value: `Wildlife Sanctuary · ${petCity(pet)}` }] : []),
      ...(!owned || owner !== 'self' ? [{ label: owned ? 'Current owner' : 'Last owner', value: petOwnerName(life, pet) }] : []),
      ...(owned ? [{ label: 'Care status', value: petCareStatus(pet) }] : []),
      { label: owned ? 'Health status' : 'Final status', value: status },
      ...(history && owned ? [{ label: 'History', value: 'Transferred · Current health and age shown' }] : []),
      ...(pet.status === 'deceased' ? [
        { label: 'Died', value: `${pet.ending.year} · ${ageLabel(pet.ending.age)}` },
        { label: 'Cause', value: pet.ending.cause },
      ] : pet.status === 'rehomed' ? [
        { label: pet.ending.reason === 'Care ended' ? 'Care ended' : 'Rehomed', value: `${pet.ending.year} · ${ageLabel(pet.ending.age)}` },
        ...(pet.ending.reason === 'No eligible caregiver' ? [{ label: 'Reason', value: pet.ending.reason }] : []),
      ] : []),
    ]} />
    <div className="pet-meters">
      <PageMeter label="Health" value={pet.health} />
      <PageMeter label="Happiness" value={pet.happiness} />
      <PageMeter label={`Relationship · ${petBond(pet.relationship)}`} value={pet.relationship} />
    </div>
    {actionable && (status === 'Critical' || status === 'Serious') && <p className="pet-hint">
      {exotic ? `${pet.name} is receiving specialist veterinary care at the sanctuary.` :
        status === 'Critical' ? `${pet.name} needs rest and veterinary care. Offer food or stay nearby.` :
          `${pet.name} needs gentler care while recovering. Strenuous activities are paused.`}
    </p>}
    {owned && actionable && local && allowedActions.length > 0 && <section className="pet-profile-section">
      <h2>{exotic ? 'Sanctuary Visits' : 'Interactions'}</h2>
      <div className="pet-interactions">
        {allowedActions.map((interaction) => {
          const { label, icon } = interactions[interaction];
          const issue = petInteractionIssue(life, pet, interaction) ??
            (interaction === 'train' && learned.length === behaviors.length ? 'All behaviors learned.' : null);
          return <MenuRow key={interaction} title={label} icon={icon} disabled={!actionable || busy || !!issue}
            detail={issue ?? undefined} opensDialog={interaction === 'train'}
            onClick={() => { if (interaction === 'train') setDialog('train'); else void act(interaction); }} />;
        })}
      </div>
      <Feedback notice={result} />
    </section>}
    {exotic ? (owned || conditions.length > 0) && <section className="pet-profile-section">
      <h2>Managed Sanctuary Care</h2>
      <p className="pet-hint">Food, habitat maintenance, enrichment, and veterinary care are handled automatically by the licensed wildlife sanctuary.</p>
      {conditions.map((condition) => <div className="pet-meters" key={condition.id}>
        <span className="pet-hint">{petConditions[condition.id].label} · {petSeverityLabels[petConditionSeverity(condition)]} · Since {condition.onsetYear}</span>
        <PageMeter label="Recovery" value={condition.recovery} />
      </div>)}
    </section> : (owned || conditions.length > 0 || pet.ownership.medical.length > 0) && <section className="pet-profile-section">
      <h2>Veterinary care</h2>
      {conditions.map((condition) => <div className="pet-meters" key={condition.id}>
        <span className="pet-hint">{petConditions[condition.id].label} · {petSeverityLabels[petConditionSeverity(condition)]} · Since {condition.onsetYear}</span>
        <PageMeter label="Recovery" value={condition.recovery} />
      </div>)}
      {vaccinated !== undefined && <p className="pet-hint">
        {owned && vaccinated > life.year ? `Preventive care valid until ${vaccinated}.` : `Last preventive coverage ended in ${vaccinated}.`}
      </p>}
      <div className="pet-interactions">
        {veterinary && <MenuRow icon="medical" title="Veterinarian"
          detail={conditions.length > 0 ? 'Get diagnosis and recommended treatment' : 'Checkup and routine care'}
          chevron onClick={() => go('veterinarian', `${pet.id}~profile~${detail}`)} />}
        <MenuRow icon="files" title="Medical Records" chevron onClick={() => go('pet-medical', detail)} />
      </div>
    </section>}
    {behaviors.length > 0 && (learned.length > 0 || training.length > 0 || owned && inHousehold) && <details className="pet-disclosure">
      <summary>{learned.length === behaviors.length ? 'Training · All behaviors learned' : `Training · ${learned.length}/${behaviors.length} learned`}</summary>
      <Rows items={behaviors.map((behavior) => {
        const progress = pet.care.training[behavior] ?? 0;
        return { label: behavior, value: progress === 100 ? 'Learned' : progress > 0 ? `In progress · ${progress}%` : 'Available' };
      })} />
    </details>}
    <details className="pet-disclosure" open={history || !owned}>
      <summary>More Details</summary>
      {owned && <div className="pet-meters">
        {(Object.keys(petNeeds) as (keyof typeof petNeeds)[]).map((need) =>
          <PageMeter key={need} label={petNeeds[need]} value={pet.care.needs[need]} />)}
      </div>}
      <Rows items={[
        { label: exotic ? 'Sponsorship started' : 'Original acquisition', value: String(pet.acquisition.year) },
        { label: 'Source', value: `${pet.acquisition.source === 'existing' ? 'Family home' : petSourceNames[pet.acquisition.source]} · ${pet.acquisition.city}` },
        ...(knownSince === undefined ? [] : [{ label: 'First known', value: String(knownSince) }]),
        ...(earlyFamilyPet ? [{ label: 'Family companion', value: periodLabel(pet.acquisition.year, playerPeriods[0]?.from ?? pet.ending?.year) }] : []),
        { label: exotic ? 'Sanctuary city' : owned ? 'Current residence' : 'Last residence', value: petCity(pet) },
        { label: exotic ? 'Sponsorship fee' : 'Acquisition price', value: money(pet.acquisition.price) },
        ...(owned && !life.character.causeOfDeath ? [{ label: exotic ? 'Annual sanctuary care' : 'Estimated yearly care', value: money(petAnnualCare(life, breed, petCity(pet))) }] : []),
        ...(care ? [{ label: `Care paid for ${care.year}`, value: `${money(care.paid)} of ${money(care.due)} · ${care.owner === 'self' ? 'You' : findContact(life, care.owner)?.name ?? 'Caregiver'}` }] : []),
      ]} />
      <Rows items={periods.map(({ from, until, owner: periodOwner }, index) => ({
        key: String(index), label: periodOwner === 'self' ? (exotic ? 'Your sponsorship' : 'Your ownership') : `${findContact(life, periodOwner)?.name ?? 'Caregiver'}’s ownership`,
        value: periodLabel(from, until),
      }))} />
    </details>
    {manage && <div className="pet-management">
      <Button icon="custom" disabled={busy} onClick={() => setDialog('rename')}>Rename</Button>
      <Button icon="home" disabled={busy} onClick={() => setDialog('rehome')}>{exotic ? 'End Care' : 'Rehome'}</Button>
    </div>}
    {transfer && <Button icon="home" disabled={busy} onClick={() => {
      setRecipient(owner === 'self' ? recipients[0]!.id : 'self');
      setDialog('transfer');
    }}>Transfer Ownership</Button>}
    {transfer && dialog === 'transfer' && <DetailDialog title={`Transfer ownership of ${pet.name}?`} onDismiss={close}>
      <p>{owner === 'self' ? 'Your chosen family member will become the owner and pay for future care.' :
        `${petOwnerName(life, pet)} will transfer ownership to you. You’ll be responsible for future care costs.`}</p>
      {owner === 'self' && <label className="pet-recipient">New owner<select value={recipient} onChange={(event) => setRecipient(event.target.value)}>
        {recipients.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>}
      <Feedback error={problem} />
      <Button kind="primary" disabled={busy} onClick={() => {
        void dispatch({ type: 'transfer-pet', pet: pet.id, recipient, confirmed: true }).then((ok) => { if (ok) close(); });
      }}>Confirm Transfer</Button>
    </DetailDialog>}
    {manage && dialog === 'rename' && <RenamePetDialog pet={pet} close={close} />}
    {manage && dialog === 'rehome' && <RehomePetDialog pet={pet} close={close} />}
    {actionable && dialog === 'train' && <TrainPetDialog life={life} pet={pet} close={close} act={act} />}
  </article>;
}

export function PetsPage({ life, page, detail, go }: { life: Life; page: keyof typeof petPages; detail?: string; go: Navigate }) {
  const [selected, setSelected] = useState<PetListing>();
  const { dispatch, busy } = useGame();
  if (page === 'ask-pet') return <AskPetPage life={life} go={go} />;
  if (page === 'veterinarian') return <VeterinaryPage life={life} detail={detail} go={go} />;
  if (page === 'pet-medical') {
    const pet = petForId(life, detail?.split('~')[0]);
    return pet?.ownership.known ? <VeterinaryRecords life={life} pet={pet} /> : <p className="play-empty">Pet records unavailable.</p>;
  }
  if (page === 'family-pets' || page === 'npc-pets') {
    const owner = detail?.split('~')[0];
    const discoverable = owner && page === 'npc-pets' ? petRecords(life).filter((pet) => petOwner(pet) === owner && petCanMeet(life, pet)) : [];
    const pets = page === 'family-pets' ? familyPets(life) : owner ? knownNpcPets(life, owner) : [];
    return <FlatDirectory label={page === 'family-pets' ? 'Family pets' : 'Known pets'}>
      <OwnedPetRows life={life} pets={pets} showOwner open={(id) => go('pet-profile', page === 'family-pets' ? `${id}~family-pets` : `${id}~npc-pets~${detail}`)} />
      {discoverable.map((pet) => <MenuRow key={pet.id} icon="pet" title="Meet their pet" disabled={busy}
        onClick={() => { void dispatch({ type: 'meet-pet', pet: pet.id }); }} />)}
      {!pets.length && !discoverable.length && <p className="play-empty">No pets to show right now.</p>}
    </FlatDirectory>;
  }
  if (page === 'pet-history') {
    const date = (pet: Pet) => pet.ending?.year ?? pet.ownership.transfers.at(-1)?.year ?? pet.acquisition.year;
    const history = petHistory(life).sort((a, b) => date(b) - date(a));
    return <FlatDirectory label="Previous companions">
      {!history.length && <p className="play-empty">No previous companions to show yet.</p>}
      {history.map((pet) => <MenuRow key={pet.id} title={pet.name} chevron
        detail={`${breedTitle(pet)} · ${ageLabel(petAge(life, pet))}`}
        avatar={<PetPortrait species={pet.species} breedId={pet.breedId} sex={pet.sex} variant={pet.variant} size="compact" />}
        onClick={() => go('pet-profile', `${pet.id}~pet-history`)}>
        <span className="play-row-detail">{petHistorySummary(pet)}</span>
      </MenuRow>)}
    </FlatDirectory>;
  }
  if (page === 'exotic-animals') {
    const listings = petMarket(life, 'sanctuary');
    const eligibility = exoticEligibilityIssue(life);
    return <>
      <section className="pet-profile">
        <p>Sponsor a lion or tiger through a licensed wildlife sanctuary in {life.character.city}. Food, habitat, and veterinary care are managed automatically by wildlife specialists.</p>
        {eligibility && <p role="status" className="pet-hint">{eligibility}</p>}
      </section>
      {listings.length ? <PetListings life={life} listings={listings} source="sanctuary" open={setSelected} /> :
        <p className="play-empty">No exotic animals are currently open for sanctuary sponsorship here this year.</p>}
      {selected && !life.pending && !life.notices.length && <AcquirePetDialog key={selected.id} life={life}
        listing={selected} current={listings.find((item) => item.id === selected.id)} source="sanctuary"
        close={() => setSelected(undefined)} go={go} />}
    </>;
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
        <MenuRow icon="cart" title="Pet Store" detail="Browse dogs, cats, rabbits, hamsters, birds, and guinea pigs." chevron onClick={() => go('pet-store')} />
      </>}
      {!myPets && <MenuRow icon="lion" title="Exotic Animals" detail="Licensed wildlife sanctuary sponsorship for lions and tigers." chevron onClick={() => go('exotic-animals')} />}
      {!myPets && <MenuRow icon="dogWalk" title="My Pets" detail="Care for your pets and revisit previous companions." chevron onClick={() => go('my-pets')} />}
      {!myPets && familyPets(life).length > 0 && <MenuRow icon="family" title="Family Pets" detail="Meet your household’s pets." chevron onClick={() => go('family-pets')} />}
      {!myPets && !askParentPetIssue(life) &&
        <MenuRow icon="support" title="Ask for a Pet" detail="Ask a caregiver about adopting or buying a pet." chevron onClick={() => go('ask-pet')} />}
      {!myPets && petRecords(life).some((pet) => veterinaryPayer(life, pet)) &&
        <MenuRow icon="medical" title="Veterinarian" detail="Find veterinary care for your pets." chevron onClick={() => go('veterinarian')} />}
    </FlatDirectory>;
  }
  if (page === 'pet-profile') {
    const pet = petForId(life, detail?.split('~')[0]);
    return pet?.ownership.known ? <OwnedPetProfile key={pet.id} life={life} pet={pet} detail={detail ?? pet.id} go={go} /> :
      <p className="play-empty">Pet profile unavailable.</p>;
  }
  if (page === 'animal-shelter' || page === 'pet-store') {
    const shelter = page === 'animal-shelter';
    const listings = shelter ? petMarket(life, 'shelter') : [];
    return <FlatDirectory label={petPages[page]}>
      {domesticPetSpeciesIds.map((id) => {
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
  if (!species || !isDomesticSpecies(species) || (page === 'pet-breed' && !breed)) return <p className="play-empty">Pet catalog unavailable.</p>;
  const source: PetSource = page === 'shelter-pets' ? 'shelter' : 'store';
  const listings = petMarket(life, source, species);
  if (page === 'store-pets') return <FlatDirectory label={`${petSpecies[species].name} breeds`}>
    {petBreeds.filter((item) => item.species === species).map((item) => {
      const listing = listings.find(({ breedId }) => breedId === item.id);
      const groomingText = petInteractionAllowed(species, 'groom') ? ` · ${groomingNeeds(item)} grooming` : '';
      return <MenuRow key={item.id} title={item.name} detail={item.description}
        avatar={<PetPortrait species={species} breedId={item.id} />} chevron onClick={() => go('pet-breed', item.id)}>
        <span className="play-row-detail">{listing ? money(listing.price) : 'Unavailable'} · {item.lifespan.join('–')} years{groomingText}</span>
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
