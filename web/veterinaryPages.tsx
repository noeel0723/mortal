import { useState } from 'react';
import { petConditions } from '../src/data/petConditions';
import { veterinaryCatalog } from '../src/data/veterinaryServices';
import { petHealthStatus, petSeverityLabels, preventiveUntil } from '../src/engine/petCare';
import { petCity, petForId, petOwnerName, petRecords } from '../src/engine/petOwnership';
import { veterinaryServices } from '../src/engine/petTypes';
import type { Pet, VeterinaryService } from '../src/engine/petTypes';
import { veterinaryPayer, veterinaryProviders, veterinaryQuote } from '../src/engine/petVeterinary';
import { findContact } from '../src/engine/school';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { PetPortrait } from './petPortrait';
import { Button, Feedback, Rows } from './ui';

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

function VetDialog({ life, pet, service, close, done }: {
  life: Life; pet: Pet; service: VeterinaryService; close: () => void; done: (message: string | undefined) => void;
}) {
  const clinics = veterinaryProviders(life, petCity(pet));
  const [provider, choose] = useState(() => clinics.find(({ id }) => !veterinaryQuote(life, pet, id, service).issue)?.id ?? clinics[0]!.id);
  const { busy, dispatch, problem } = useGame();
  const quote = veterinaryQuote(life, pet, provider, service);
  const active = quote.condition;
  const condition = (service === 'procedure' || service === 'treatment') && active ? { id: active.id, onsetYear: active.onsetYear } : undefined;
  const payer = quote.payer === 'self' ? 'You' : findContact(life, quote.payer)?.name ?? 'Caregiver';
  return <DetailDialog title={quote.title} variant="activity" onDismiss={close}>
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
      <p>{service === 'procedure' && quote.procedure ? quote.procedure.benefit : veterinaryCatalog[service].detail}</p>
      {service === 'procedure' && <p>{Math.round(quote.procedureRisk * 100)}% in-game chance of a temporary health setback.</p>}
      <label>Clinic<select value={provider} onChange={(event) => choose(event.target.value)}>
        {clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>
          {clinic.name} · {money(veterinaryQuote(life, pet, clinic.id, service).price)}
        </option>)}
      </select></label>
      <Rows items={[
        { label: 'Patient', value: pet.name },
        { label: 'Clinic quality', value: `${quote.provider?.quality ?? 0}%` },
        ...(active ? [{ label: 'Condition', value: `${petConditions[active.id].label} · ${petSeverityLabels[quote.severity]}` }] : []),
        { label: 'Payer', value: payer }, { label: 'Fee', value: money(quote.price) },
      ]} />
      {active && <PageMeter label="Recovery" value={active.recovery} />}
      {quote.issue && <p role="status">{quote.issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!quote.issue}>Confirm · {money(quote.price)}</Button>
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
      avatar={<PetPortrait species={candidate.species} breedId={candidate.breedId} size="compact" />}
      chevron onClick={() => go('veterinarian', candidate.id)} />)}
    {!patients.length && <p className="play-empty">No pets are currently available for veterinary care.</p>}
  </FlatDirectory>;
  const payer = pet && veterinaryPayer(life, pet);
  if (!pet || !payer) return <p className="play-empty">You don't currently have authority for this pet’s veterinary care.</p>;
  const clinics = veterinaryProviders(life, petCity(pet));
  const preventive = preventiveUntil(pet);
  const recordsBack = origin === 'treatment' ? [id, 'profile', ...(detail?.split('~').slice(2) ?? [])].join('~') : detail;
  return <>
    <FlatDirectory label="Veterinary services">
      <MenuRow title={pet.name} detail={`${petHealthStatus(pet)} · ${petCity(pet)} · ${payer === 'self' ? 'You pay' :
        `${findContact(life, payer)?.name ?? 'Caregiver'} pays`}`}
        avatar={<PetPortrait species={pet.species} breedId={pet.breedId} />} />
      {veterinaryServices.map((type) => {
        const quotes = clinics.map(({ id }) => veterinaryQuote(life, pet, id, type)).sort((a, b) => a.price - b.price);
        const quote = quotes[0]!;
        if (type === 'procedure' && (!quote.procedure || quote.severity < 2 || life.character.age < 18) ||
          type === 'treatment' && !quote.condition) return null;
        const available = quotes.some(({ issue }) => !issue);
        return <MenuRow key={type} icon="medical" title={quote.title}
          detail={type === 'preventive' && preventive !== undefined && preventive > life.year ? `Valid until ${preventive}` :
            available ? `From ${money(quote.price)} · ${veterinaryCatalog[type].detail}` : quote.issue ?? veterinaryCatalog[type].detail}
          opensDialog={available} disabled={!available} onClick={() => chooseService(type)} />;
      })}
      <MenuRow icon="files" title="Medical Records" chevron
        onClick={() => go('pet-medical', `${pet.id}~veterinarian${recordsBack?.includes('~') ? `~${recordsBack}` : ''}`)} />
    </FlatDirectory>
    <Feedback notice={message} />
    {service && !life.pending && !life.notices.length && <VetDialog life={life} pet={pet} service={service} close={() => chooseService(undefined)} done={setMessage} />}
  </>;
}
