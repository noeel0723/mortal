import { useState } from 'react';
import { petSpecies } from '../src/data/petBreeds';
import { petConditions } from '../src/data/petConditions';
import { veterinaryCatalog } from '../src/data/veterinaryServices';
import { petHealthStatus, petSeverityLabels, preventiveUntil } from '../src/engine/petCare';
import { petCity, petForId, petOwnerName, petRecords } from '../src/engine/petOwnership';
import type { Pet, VeterinaryService } from '../src/engine/petTypes';
import { veterinaryPayer, veterinaryProviders, veterinaryQuote, veterinaryRecommendation } from '../src/engine/petVeterinary';
import { findContact } from '../src/engine/school';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { PetPortrait } from './petPortrait';
import { Button, Feedback, Icon, Rows } from './ui';

export function VeterinaryRecords({ life, pet }: { life: Life; pet: Pet }) {
  const visits = [...pet.ownership.medical].reverse();
  return visits.length ? <FlatDirectory label="Veterinary records">
    {visits.map((visit) => {
      const label = veterinaryCatalog[visit.service].label;
      const clinic = veterinaryProviders(life, visit.city).find(({ id }) => id === visit.provider);
      const payer = visit.payer === 'self' ? 'You' : findContact(life, visit.payer)?.name ?? 'Caregiver';
      return <MenuRow key={visit.id} title={`${visit.year} · ${label}`}
        detail={`${clinic?.name ?? visit.city} · ${visit.city} · ${visit.result}`}>
        <span className="play-row-detail">
          {visit.condition ? `${petConditions[visit.condition.id].label} · ` : ''}{money(visit.price)} · Paid by {payer}
          {visit.initiatedBy === 'npc' ? ' · Arranged by the owner' : ''}
          {visit.recoveryChange > 0 ? ` · Recovery +${visit.recoveryChange}%` : ''}
          {visit.healthChange ? ` · Health ${visit.healthChange > 0 ? '+' : ''}${visit.healthChange}%` : ''}
        </span>
      </MenuRow>;
    })}
  </FlatDirectory> : <p className="play-empty">No veterinary visits recorded.</p>;
}

function serviceTitle(service: VeterinaryService, quoteTitle: string, severity: number, chronic: boolean) {
  if (service === 'treatment') {
    return severity === 1 && !chronic ? 'Simple Treatment' : chronic ? 'Ongoing Management' : 'Follow-up Treatment';
  }
  return quoteTitle;
}

function VetDialog({ life, pet, service, diagnosis, severity, chronic, close, done }: {
  life: Life; pet: Pet; service: VeterinaryService; diagnosis: string; severity: number; chronic: boolean;
  close: () => void; done: (message: string | undefined) => void;
}) {
  const clinics = veterinaryProviders(life, petCity(pet));
  const [provider, choose] = useState(() => clinics.find(({ id }) => !veterinaryQuote(life, pet, id, service).issue)?.id ?? clinics[0]!.id);
  const { busy, dispatch, problem } = useGame();
  const quote = veterinaryQuote(life, pet, provider, service);
  const active = quote.condition;
  const condition = (service === 'procedure' || service === 'treatment') && active ? { id: active.id, onsetYear: active.onsetYear } : undefined;
  const payer = quote.payer === 'self' ? 'You' : findContact(life, quote.payer)?.name ?? 'Caregiver';
  const heading = serviceTitle(service, quote.title, severity, chronic);
  return <DetailDialog title={heading}
    description={`Review veterinary care for ${pet.name}. ${service === 'procedure' && quote.procedure ? quote.procedure.benefit : veterinaryCatalog[service].detail}`} eventCategory="Pets" titleIcon={<Icon name="medical" />} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (busy || quote.issue) return;
      void dispatch({ type: 'pet-vet', pet: pet.id, provider, service, price: quote.price, condition, confirmed: true })
        .then((ok) => {
          if (!ok) return;
          done(useGame.getState().slot?.life.journal.at(-1)?.text);
          close();
        });
    }}>
      {service === 'procedure' && <p>{Math.round(quote.procedureRisk * 100)}% in-game chance of a temporary health setback.</p>}
      <label>Clinic<select value={provider} onChange={(event) => choose(event.target.value)}>
        {clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>
          {clinic.name} · {money(veterinaryQuote(life, pet, clinic.id, service).price)}
        </option>)}
      </select></label>
      <Rows items={[
        { label: 'Patient', value: pet.name },
        { label: 'Diagnosis', value: diagnosis },
        { label: 'Clinic quality', value: `${quote.provider?.quality ?? 0}%` },
        { label: 'Payer', value: payer },
        { label: 'Treatment cost', value: money(quote.price) },
      ]} />
      {active && <PageMeter label="Recovery" value={active.recovery} />}
      {quote.issue && <p role="status">{quote.issue}</p>}
      <Feedback error={problem} />
      <div className="pet-management">
        <Button type="submit" kind="primary" disabled={busy || !!quote.issue}>Accept · {money(quote.price)}</Button>
      </div>
    </form>
  </DetailDialog>;
}

export function VeterinaryPage({ life, detail, go }: { life: Life; detail?: string; go: Navigate }) {
  const [id, origin] = detail?.split('~') ?? [];
  const [service, chooseService] = useState<VeterinaryService | undefined>(origin === 'treatment' ? 'treatment' : undefined);
  const [message, setMessage] = useState<string>();
  const pet = petForId(life, id);
  const patients = petRecords(life).filter((candidate) => veterinaryPayer(life, candidate));
  if (!id) return <FlatDirectory label="Veterinary patients">
    {patients.map((candidate) => <MenuRow key={candidate.id} title={candidate.name} detail={`${petHealthStatus(candidate)} · ${petOwnerName(life, candidate)}`}
      avatar={<PetPortrait species={candidate.species} breedId={candidate.breedId} sex={candidate.sex} variant={candidate.variant} size="compact" />}
      chevron onClick={() => go('veterinarian', candidate.id)} />)}
    {!patients.length && <p className="play-empty">No pets are currently available for veterinary care.</p>}
  </FlatDirectory>;
  const payer = pet && veterinaryPayer(life, pet);
  if (!pet || !payer) return <p className="play-empty">You don't currently have authority for this pet’s veterinary care.</p>;
  const clinics = veterinaryProviders(life, petCity(pet));
  const preventive = preventiveUntil(pet);
  const plan = veterinaryRecommendation(life, pet);
  const options = [plan.recommended, ...(plan.alternative ? [plan.alternative] : [])];
  const recordsBack = origin === 'treatment' ? [id, 'profile', ...(detail?.split('~').slice(2) ?? [])].join('~') : detail;
  return <div className="pet-profile">
    <div className="pet-dialog-profile">
      <PetPortrait species={pet.species} breedId={pet.breedId} sex={pet.sex} variant={pet.variant} />
      <div>
        <strong>{pet.name}</strong>
        <p>{petHealthStatus(pet)} · {petCity(pet)} · {payer === 'self' ? 'You pay' : `${findContact(life, payer)?.name ?? 'Caregiver'} pays`}</p>
      </div>
    </div>
    <div className="pet-meters">
      <Rows items={[
        { label: 'Diagnosis', value: plan.diagnosis },
        ...(plan.condition ? [{ label: 'Severity', value: petSeverityLabels[plan.severity as 1 | 2 | 3] }] : []),
        ...(petSpecies[pet.species].preventiveEligible && !plan.condition && preventive !== undefined && preventive > life.year ? [{ label: 'Vaccination', value: `Valid until ${preventive}` }] : []),
      ]} />
      {plan.condition && <PageMeter label="Recovery" value={plan.condition.recovery} />}
      <p className="pet-hint">{plan.summary}</p>
    </div>
    <section className="pet-profile-section">
      <h2>Recommended care</h2>
      <div className="pet-interactions">
        {options.map((type) => {
          const quotes = clinics.map(({ id: clinicId }) => veterinaryQuote(life, pet, clinicId, type)).sort((a, b) => a.price - b.price);
          const quote = quotes[0]!;
          const available = quotes.some(({ issue }) => !issue);
          const title = serviceTitle(type, quote.title, plan.severity, plan.chronic);
          return <MenuRow key={type} icon="medical" title={title}
            detail={available ? `From ${money(quote.price)} · ${type === 'procedure' && quote.procedure ? quote.procedure.benefit : veterinaryCatalog[type].detail}` :
              quote.issue ?? veterinaryCatalog[type].detail}
            opensDialog={available} disabled={!available} onClick={() => chooseService(type)} />;
        })}
        <MenuRow icon="files" title="Medical Records" chevron
          onClick={() => go('pet-medical', `${pet.id}~veterinarian${recordsBack?.includes('~') ? `~${recordsBack}` : ''}`)} />
      </div>
    </section>
    <Feedback notice={message} />
    {service && !life.pending && !life.notices.length && <VetDialog life={life} pet={pet} service={service}
      diagnosis={plan.diagnosis} severity={plan.severity} chronic={plan.chronic}
      close={() => chooseService(undefined)} done={setMessage} />}
  </div>;
}
