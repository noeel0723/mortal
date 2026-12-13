import { useState } from 'react';
import type { ReactNode } from 'react';
import { domesticPetSpeciesIds, isDomesticSpecies, isExoticSpecies, isPetSpecies, petBreedDisplayName, petBreedFor, petBreeds, petSpecies } from '../src/data/petBreeds';
import type { PetBreed } from '../src/data/petBreeds';
import { petConditions } from '../src/data/petConditions';
import { petAge, petBond, petCareStatus, petConditionSeverity, petHealthStatus, petLifeStage, petSeverityLabels, preventiveUntil, prioritizedPetConditions } from '../src/engine/petCare';
import { askParentApprovalChance, askParentPetIssue } from '../src/engine/petHousehold';
import { contactRole } from '../src/contactView';
import { relationshipSatisfaction } from '../src/engine/relationships';
import { petInteractionAge, petInteractionIcons, petInteractionIssue, petInteractionTitles } from '../src/engine/petInteractions';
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
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { PetPortrait } from './petPortrait';
import { canOpenCatalogDetails, FlatDirectory, MenuRow, PageMeter, PrimaryCatalog } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';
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

export function OwnedPetRows({ life, open, pets = ownedPets(life) }: {
  life: Life; open: (id: string) => void; pets?: readonly Pet[]; showOwner?: boolean;
}) {
  return pets.map((pet) =>
    <MenuRow key={pet.id} title={pet.name}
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
  const activeParent = parents.some((person) => person.id === parent) ? parent : parents[0]?.id ?? '';
  const listings = petMarket(life, source);
  const selected = listings.find((listing) => listing.id === id) ?? listings[0];
  const rawName = name ?? (selected ? suggestedPetName(life, selected) : '');
  const nameLength = [...rawName].length;
  const petName = normalizePetName(rawName);
  const issue = askParentPetIssue(life) ?? (selected ? petPlacementIssue(life, selected, activeParent) : 'No pets are available from this source.');
  const chance = selected && activeParent ? askParentApprovalChance(life, activeParent, selected, allowAlternate) : 0;
  return <form className="ask-pet-page" onSubmit={(event) => {
    event.preventDefault();
    if (busy || issue || !selected || !petName || !activeParent) return;
    void dispatch({ type: 'ask-parent-pet', parent: activeParent, source, listing: selected.id, name: petName, price: selected.price, allowAlternate }).then((ok) => {
      if (!ok) return;
      const current = useGame.getState().slot?.life;
      const newest = current?.pets?.records.at(-1);
      if (newest && newest.ownership.origin === 'parent-market' && newest.acquisition.year === life.year &&
        !petForId(life, newest.id)) go('pet-profile', `${newest.id}~family-pets`);
      else setAnswer(current?.journal.at(-1)?.text);
    });
  }}>
    <div className="ask-pet-body">
      <section className="ask-pet-section" aria-label="Caregiver">
        <span className="ask-pet-label">Caregiver</span>
        <div className="ask-pet-caregivers" role="radiogroup" aria-label="Caregiver">
          {parents.map((person) => {
            const active = person.id === activeParent;
            const bond = relationshipSatisfaction(life, person);
            const tone = bond >= 65 ? 'high' : bond >= 40 ? 'mid' : 'low';
            return <button key={person.id} type="button" role="radio" aria-checked={active}
              className={`ask-pet-caregiver${active ? ' ask-pet-caregiver--active' : ''}`}
              onClick={() => setParent(person.id)}>
              <strong>{person.name}</strong>
              <span>{contactRole(person, life)}</span>
              <span className="ask-pet-bond-track" aria-hidden="true">
                <span className={`ask-pet-bond-fill ask-pet-bond--${tone}`} style={{ width: `${bond}%` }} />
              </span>
            </button>;
          })}
        </div>
      </section>

      <section className="ask-pet-section" aria-label="Source">
        <span className="ask-pet-label">Source</span>
        <div className="ask-pet-segmented" role="tablist" aria-label="Pet source">
          {(['shelter', 'store'] as const).map((option) => {
            const active = source === option;
            return <button key={option} type="button" role="tab" aria-selected={active}
              className={`ask-pet-segment${active ? ' ask-pet-segment--active' : ''}`}
              onClick={() => { setSource(option); setId(''); setName(undefined); }}>
              {option === 'shelter' ? 'Animal Shelter' : 'Pet Store'}
            </button>;
          })}
        </div>
      </section>

      <section className="ask-pet-section" aria-label="Pet">
        <span className="ask-pet-label">Pet</span>
        {listings.length ? <div className="ask-pet-list" role="radiogroup" aria-label="Available pets">
          {listings.map((listing) => {
            const active = selected?.id === listing.id;
            return <button key={listing.id} type="button" role="radio" aria-checked={active}
              className={`ask-pet-card${active ? ' ask-pet-card--active' : ''}`}
              onClick={() => { setId(listing.id); setName(undefined); }}>
              <span className="ask-pet-thumb">
                <PetPortrait species={listing.species} breedId={listing.breedId} sex={listing.sex} variant={listing.variant} size="compact" />
              </span>
              <span className="ask-pet-card-main">
                <strong>{breedTitle(listing)}</strong>
                <span>{petSpecies[listing.species].name} · {animalDetails(life, listing)}</span>
              </span>
              <span className="ask-pet-price">{money(listing.price)}</span>
            </button>;
          })}
        </div> : <p className="play-empty">No pets are available from this source.</p>}
      </section>

      {selected && <section className="ask-pet-section" aria-label="Pet name">
        <label className="ask-pet-name-field">
          <span className="ask-pet-label">Pet Name</span>
          <input value={rawName} maxLength={petNameLimit} onChange={(event) => setName(event.target.value)} required autoComplete="off" />
          <span className="ask-pet-counter">{nameLength}/{petNameLimit}</span>
        </label>
        {rawName && !petName && <p role="status" className="pet-hint">Use up to {petNameLimit} characters, including at least one letter or number.</p>}
      </section>}

      <label className="ask-pet-toggle">
        <input type="checkbox" className="ask-pet-switch" checked={allowAlternate}
          onChange={(event) => setAllowAlternate(event.target.checked)} />
        <span>Accept a cheaper shelter pet of the same species.</span>
      </label>

      {issue && <p role="status" className="pet-hint">{issue}</p>}
      <Feedback error={problem} notice={answer} />
    </div>

    <footer className="ask-pet-footer">
      <div className="ask-pet-chance">
        <span>Chance of approval</span>
        <strong>{chance}%</strong>
      </div>
      <Button type="submit" kind="primary" className="ask-pet-submit" disabled={busy || !!issue || !petName}>Ask Caregiver</Button>
    </footer>
  </form>;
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
  return <DetailDialog title={sanctuary ? 'Sponsor Exotic Animal' : source === 'shelter' ? 'Adopt a Pet' : 'Buy a Pet'}
    description={sanctuary ? `Review what it costs to support this ${displayName.toLowerCase()} through the sanctuary.` : source === 'shelter' ? `This ${displayName.toLowerCase()} is available through the shelter. Review the fee and ongoing care before adopting.` : `Review the purchase price and ongoing care for this ${displayName.toLowerCase()}.`} mode="confirmation" eventCategory="Pets" titleIcon={<Icon name="pet" />} variant="activity" onDismiss={close}>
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
  return <DetailDialog title={isExoticSpecies(pet.species) ? 'Rename Animal' : 'Rename Pet'}
    description={`Choose the name that will appear on ${pet.name}’s profile and future records.`} eventCategory="Pets" titleIcon={<Icon name="pet" />} variant="activity" onDismiss={close}>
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

function TrainPetDialog({ life, pet, close, act }: {
  life: Life; pet: Pet; close: () => void; act: (interaction: PetInteraction, behavior?: PetBehavior) => Promise<boolean>;
}) {
  const { busy, problem } = useGame();
  const choices = (petBehaviors[pet.species] as readonly PetBehavior[]).filter((behavior) => pet.care.training[behavior] !== 100);
  const [behavior, choose] = useState<PetBehavior | undefined>(choices[0]);
  const issue = petInteractionIssue(life, pet, 'train');
  return <DetailDialog title={`Train ${pet.name}`}
    description={`Pick one behavior to practice with ${pet.name} and check their current progress.`} eventCategory="Pets" titleIcon={<Icon name="pet" />} variant="activity" onDismiss={close}>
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
  return <DetailDialog title={exotic ? `End care for ${pet.name}?` : `Rehome ${pet.name}?`}
    description={exotic ? `This will end your wildlife sanctuary sponsorship for ${pet.name}. The sanctuary will continue caring for them, and you can still revisit this profile in Pet History.` : `This will transfer ${pet.name} to a new home and end your ownership. You can still revisit the profile in Pet History.`} mode="confirmation" eventCategory="Pets" titleIcon={<Icon name="pet" />} variant="activity" onDismiss={close}>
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

function PetSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="play-group"><h2>{title}</h2><div className="play-group-content">{children}</div></section>;
}

function OwnedPetProfile({ life, pet, detail, go }: { life: Life; pet: Pet; detail: string; go: Navigate }) {
  const { dispatch, busy, problem } = useGame();
  const [dialog, setDialog] = useState<'details' | 'rename' | 'rehome' | 'train' | 'transfer'>();
  const [recipient, setRecipient] = useState('self');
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
  const allowedActions = petSpeciesInteractions[pet.species].filter((interaction) =>
    interaction !== 'enrichment' && life.character.age >= petInteractionAge[interaction] &&
    (exotic ? owner === 'self' : (inHousehold || interaction === 'play' || interaction === 'spend-time')));
  const act = async (interaction: PetInteraction, behavior?: PetBehavior) =>
    dispatch({ type: 'interact-pet', pet: pet.id, interaction, ...(behavior ? { behavior } : {}) });
  const close = () => setDialog(undefined);
  const summaryDetail = owned
    ? `${breedTitle(pet)} · ${ageLabel(petAge(life, pet))}${exotic ? ' · Wildlife Sanctuary' : ''}${owner !== 'self' ? ` · ${petOwnerName(life, pet)}` : ''}`
    : `${breedTitle(pet)} · ${status}`;
  const showVeterinarySection = exotic
    ? (owned || conditions.length > 0)
    : (Boolean(veterinary) || conditions.length > 0 || pet.ownership.medical.length > 0);
  const urgentHealthNote = owned && (status === 'Critical' || status === 'Serious')
    ? (exotic ? `${pet.name} is receiving specialist veterinary care at the sanctuary.` :
      status === 'Critical' ? `${pet.name} needs rest and veterinary care. Offer food or stay nearby.` :
        `${pet.name} needs gentler care while recovering. Strenuous activities are paused.`)
    : undefined;

  return <>
    <PrimaryCatalog
      label="Pet profile"
      title={pet.name}
      detail={summaryDetail}
      avatar={<PetPortrait species={pet.species} breedId={pet.breedId} sex={pet.sex} variant={pet.variant} size="compact" label={`Portrait of ${pet.name}`} />}
      opensDialog
      disabled={!canOpenCatalogDetails(life)}
      onClick={() => setDialog('details')}>
      {owned && <PageMeter label="Relationship" value={pet.relationship} />}
    </PrimaryCatalog>
    {urgentHealthNote && <p className="pet-profile-alert" role="status">{urgentHealthNote}</p>}

    {owned && actionable && local && allowedActions.length > 0 && <PetSection title={exotic ? 'Sanctuary Visits' : 'Interactions'}>
      {allowedActions.map((interaction) => {
        const issue = petInteractionIssue(life, pet, interaction) ??
          (interaction === 'train' && learned.length === behaviors.length ? 'All behaviors learned.' : null);
        return <MenuRow
          key={interaction}
          title={petInteractionTitles[interaction]}
          icon={petInteractionIcons[interaction]}
          disabled={!actionable || busy || !!issue}
          detail={issue ?? undefined}
          opensDialog={interaction === 'train'}
          onClick={() => { if (interaction === 'train') setDialog('train'); else void act(interaction); }}
        />;
      })}
    </PetSection>}

    {showVeterinarySection && <PetSection title={exotic ? 'Managed Sanctuary Care' : 'Veterinary Care'}>
      {exotic && <p className="pet-profile-note">Food, habitat maintenance, enrichment, and veterinary care are handled automatically by the licensed wildlife sanctuary.</p>}
      {!exotic && veterinary && <MenuRow icon="medical" title="Veterinarian"
        detail={conditions.length > 0 ? 'Get diagnosis and recommended treatment' : 'Checkup and routine care'}
        chevron onClick={() => go('veterinarian', `${pet.id}~profile~${detail}`)} />}
      {!exotic && (owned || pet.ownership.medical.length > 0) && <MenuRow icon="files" title="Medical Records"
        detail={pet.ownership.medical.length ? `${pet.ownership.medical.length} recorded ${pet.ownership.medical.length === 1 ? 'visit' : 'visits'}` : 'No veterinary visits recorded yet'}
        chevron onClick={() => go('pet-medical', detail)} />}
    </PetSection>}

    {(manage || transfer) && <PetSection title="Management">
      {manage && <MenuRow icon="custom" title="Rename" detail={`Change ${pet.name}’s name.`}
        disabled={busy} opensDialog onClick={() => setDialog('rename')} />}
      {transfer && <MenuRow icon="support" title="Transfer Ownership"
        detail={owner === 'self' ? 'Transfer care to an eligible family member.' : `Request ownership transfer from ${petOwnerName(life, pet)}.`}
        disabled={busy} opensDialog onClick={() => {
          setRecipient(owner === 'self' ? recipients[0]!.id : 'self');
          setDialog('transfer');
        }} />}
      {manage && <MenuRow icon="home" title={exotic ? 'End Care' : 'Rehome'}
        detail={exotic ? 'End your wildlife sanctuary sponsorship.' : `Arrange a new home for ${pet.name}.`}
        disabled={busy} opensDialog onClick={() => setDialog('rehome')} />}
    </PetSection>}

    {dialog === 'details' && canOpenCatalogDetails(life) && <DetailDialog title={`${pet.name} · Profile`}
      description={`Review ${pet.name}’s care, ownership, and history.`} mode="details" eventCategory="Pets" titleIcon={<Icon name="pet" />} onDismiss={close}>
      <div className="detail-identity contact-profile-identity">
        <PetPortrait species={pet.species} breedId={pet.breedId} sex={pet.sex} variant={pet.variant} size="standard" label={`Portrait of ${pet.name}`} />
        <div><strong>{pet.name}</strong><p>{breedTitle(pet)} · {petSpecies[pet.species].name}</p></div>
      </div>
      <Rows items={[
        { label: 'Species', value: petSpecies[pet.species].name },
        { label: 'Breed', value: breedTitle(pet) },
        { label: 'Sex and age', value: `${animalDetails(life, pet)} · ${petLifeStage(life, pet)}` },
        { label: 'Personality', value: pet.personality.join(' · ') },
        ...(exotic ? [{ label: 'Facility', value: `Wildlife Sanctuary · ${petCity(pet)}` }] : []),
        { label: owned ? 'Owner' : 'Last owner', value: petOwnerName(life, pet) },
        ...(owned ? [{ label: 'Care status', value: petCareStatus(pet) }] : []),
        { label: owned ? 'Health status' : 'Final status', value: status },
        ...(vaccinated !== undefined ? [{ label: 'Vaccination', value: owned && vaccinated > life.year ? `Valid until ${vaccinated}` : `Ended in ${vaccinated}` }] : []),
        ...(history && owned ? [{ label: 'History', value: 'Transferred · Current health and age shown' }] : []),
        ...(pet.status === 'deceased' ? [
          { label: 'Died', value: `${pet.ending.year} · ${ageLabel(pet.ending.age)}` },
          { label: 'Cause', value: pet.ending.cause },
        ] : pet.status === 'rehomed' ? [
          { label: pet.ending.reason === 'Care ended' ? 'Care ended' : 'Rehomed', value: `${pet.ending.year} · ${ageLabel(pet.ending.age)}` },
          ...(pet.ending.reason === 'No eligible caregiver' ? [{ label: 'Reason', value: pet.ending.reason }] : []),
        ] : []),
      ]} />
      <section className="detail-bond">
        <h3>Health & Bond</h3>
        <PageMeter label="Health" value={pet.health} />
        <PageMeter label="Happiness" value={pet.happiness} />
        <PageMeter label={`Relationship · ${petBond(pet.relationship)}`} value={pet.relationship} />
      </section>
      {!!conditions.length && <section className="detail-bond">
        <h3>Current Conditions</h3>
        {conditions.map((condition) => <div className="pet-condition-banner" key={condition.id}>
          <span className="pet-hint">{petConditions[condition.id].label} · {petSeverityLabels[petConditionSeverity(condition)]} · Since {condition.onsetYear}</span>
          <PageMeter label="Recovery" value={condition.recovery} />
        </div>)}
      </section>}
      {owned && <section className="detail-bond">
        <h3>Care Needs</h3>
        {(Object.keys(petNeeds) as (keyof typeof petNeeds)[]).map((need) =>
          <PageMeter key={need} label={petNeeds[need]} value={pet.care.needs[need]} />)}
      </section>}
      {behaviors.length > 0 && (learned.length > 0 || training.length > 0 || (owned && inHousehold)) && <section className="detail-bond">
        <h3>{learned.length === behaviors.length ? 'Training · All learned' : `Training · ${learned.length}/${behaviors.length} learned`}</h3>
        <Rows items={behaviors.map((behavior) => {
          const progress = pet.care.training[behavior] ?? 0;
          return { label: behavior, value: progress === 100 ? 'Learned' : progress > 0 ? `In progress · ${progress}%` : 'Available' };
        })} />
      </section>}
      <section className="detail-bond">
        <h3>Acquisition & Care</h3>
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
      </section>
      <section className="detail-bond">
        <h3>Ownership History</h3>
        <Rows items={periods.map(({ from, until, owner: periodOwner }, index) => ({
          key: String(index),
          label: periodOwner === 'self' ? (exotic ? 'Your sponsorship' : 'Your ownership') : `${findContact(life, periodOwner)?.name ?? 'Caregiver'}’s ownership`,
          value: periodLabel(from, until),
        }))} />
      </section>
    </DetailDialog>}

    {transfer && dialog === 'transfer' && canOpenCatalogDetails(life) && <DetailDialog title={`Transfer ownership of ${pet.name}?`}
      description={owner === 'self' ? 'Your chosen family member will become the owner and pay for future care.' : `${petOwnerName(life, pet)} will transfer ownership to you. You’ll be responsible for future care costs.`} mode="confirmation" eventCategory="Pets" titleIcon={<Icon name="pet" />} onDismiss={close}>
      {owner === 'self' && <label className="pet-recipient">New owner<select value={recipient} onChange={(event) => setRecipient(event.target.value)}>
        {recipients.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>}
      <Feedback error={problem} />
      <Button kind="primary" disabled={busy} onClick={() => {
        void dispatch({ type: 'transfer-pet', pet: pet.id, recipient, confirmed: true }).then((ok) => { if (ok) close(); });
      }}>Confirm Transfer</Button>
    </DetailDialog>}
    {manage && dialog === 'rename' && canOpenCatalogDetails(life) && <RenamePetDialog pet={pet} close={close} />}
    {manage && dialog === 'rehome' && canOpenCatalogDetails(life) && <RehomePetDialog pet={pet} close={close} />}
    {actionable && dialog === 'train' && canOpenCatalogDetails(life) && <TrainPetDialog life={life} pet={pet} close={close} act={act} />}
  </>;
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
