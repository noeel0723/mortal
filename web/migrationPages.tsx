import { useState } from 'react';
import { cityInfo, countries, countryCities, countryIds, countryOf } from '../src/data/geography';
import type { City, CountryId } from '../src/data/geography';
import { professions } from '../src/data/professions';
import { assetById } from '../src/data/shops';
import { emigrationQuote, immigrationQuote } from '../src/engine/migration';
import { migrationPathLabels, migrationPaths } from '../src/engine/migrationTypes';
import type { ImmigrationApplication, MigrationPath } from '../src/engine/migrationTypes';
import { recognitionQuote, regulatedProfessions } from '../src/engine/qualificationRecognition';
import { citizenships, currentResidency, isCitizen, naturalizationQuote, residenceServiceQuote } from '../src/engine/residency';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

type MigrationPageId = 'emigrate' | 'move-abroad' | 'immigration-applications' | 'residency' | 'citizenship' | 'migration-history';
const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function ApplyDialog({ life, destination, returning, close }: { life: Life; destination: City; returning: boolean; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const [pathway, setPathway] = useState<MigrationPath>(returning && isCitizen(life, countryOf(destination)) ? 'returning' : 'employment');
  const quote = immigrationQuote(life, destination, pathway);
  return <DetailDialog title={`Move to ${destination}`} titleIcon={<Icon name="world" />} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !quote.issue) void dispatch({ type: 'immigration-apply', city: destination, pathway }).then((ok) => { if (ok) close(); });
    }}>
      <label>Immigration pathway<select value={pathway} onChange={(event) => setPathway(event.target.value as MigrationPath)}>
        {migrationPaths.map((path) => <option key={path} value={path}>{migrationPathLabels[path]}</option>)}
      </select></label>
      <Rows items={[
        { label: 'Destination', value: countries[quote.country].name }, { label: 'Application fee', value: money(quote.fee) },
        { label: 'Minimum reserves after fees', value: money(quote.funds) },
        ...(quote.family ? [{ label: 'Sponsor', value: quote.family.name }] : []),
        ...(quote.prospect ? [{ label: pathway === 'education' ? 'Eligible program' : 'Matching vacancy', value: quote.prospect }] : []),
      ]} />
      {(pathway === 'employment' || pathway === 'education') && <p>Make a separate job or school application after settling in.</p>}
      {quote.issue && <p role="status">{quote.issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!quote.issue}>Submit Application</Button>
    </form>
  </DetailDialog>;
}

function MoveAbroad({ life, returning }: { life: Life; returning: boolean }) {
  const [country, setCountry] = useState<CountryId>();
  const [city, setCity] = useState<City>();
  const regions = countryIds.filter((id) => id !== countryOf(life.character.city));
  return <>
    <div className="migration-form field-grid"><label>Destination country
      <select value={country ?? ''} onChange={(event) => { setCountry(regions.find((id) => id === event.target.value)); setCity(undefined); }}>
        <option value="">Choose a country</option>
        {regions.map((id) => <option key={id} value={id}>{countries[id].name}</option>)}
      </select></label></div>
    {country && <FlatDirectory label="Destination cities">
      {countryCities(country).map((destination) => <MenuRow key={destination} icon="location" title={destination}
        detail={cityInfo(destination).description} opensDialog onClick={() => setCity(destination)} />)}
    </FlatDirectory>}
    {city && !life.notices.length && !life.pending && <ApplyDialog life={life} destination={city} returning={returning} close={() => setCity(undefined)} />}
  </>;
}

function ConfirmMove({ life, application, close }: { life: Life; application: ImmigrationApplication; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const [members, setMembers] = useState<string[]>([]);
  const [vehicles, setVehicles] = useState<string[]>([]);
  const quote = emigrationQuote(life, application, members, vehicles);
  const pick = (ids: string[], id: string, checked: boolean) => checked ? [...ids, id] : ids.filter((entry) => entry !== id);
  return <DetailDialog title={`Confirm Move to ${application.city}`} titleIcon={<Icon name="world" />} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!quote.issue && !busy) void dispatch({ type: 'emigrate', id: application.id, members, vehicles }).then((ok) => { if (ok) close(); });
    }}>
      {quote.family.length > 0 && <fieldset className="vacation-companions"><legend>Family traveling with you</legend>
        {quote.family.map(({ person, reason }) => <label key={person.id}>
          <input type="checkbox" disabled={!!reason} checked={members.includes(person.id)} onChange={(event) => setMembers(pick(members, person.id, event.target.checked))} />
          <span>{person.name}<small>{reason ?? (members.includes(person.id) ? 'Will move with you' : 'Will stay in their current city')}</small></span>
        </label>)}
      </fieldset>}
      {quote.vehicles.length > 0 && <fieldset className="vacation-companions"><legend>Vehicles to import</legend>
        {quote.vehicles.map((asset) => <label key={asset.ownershipId}><input type="checkbox" checked={vehicles.includes(asset.ownershipId)}
          onChange={(event) => setVehicles(pick(vehicles, asset.ownershipId, event.target.checked))} />
          <span>{assetById.get(asset.id)?.name}</span></label>)}
        <small>Unselected vehicles stay in their current city and can be sold through Assets.</small>
      </fieldset>}
      <Rows items={[
        { label: 'Moving and travel', value: money(quote.moving) },
        { label: 'Administrative costs', value: money(quote.administration) },
        { label: 'Initial housing', value: quote.housing ? 'Owned home' : money(quote.rent) },
        { label: 'Vehicle import costs', value: money(quote.imports) },
        { label: 'Total due', value: money(quote.total) },
      ]} />
      {quote.issue && <p role="status">{quote.issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!quote.issue}>Complete Move</Button>
    </form>
  </DetailDialog>;
}

function Applications({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const [selected, setSelected] = useState<string>();
  const entries = life.international?.applications ?? [];
  const application = entries.find((entry) => entry.id === selected);
  return <>
    {!entries.length && <p className="play-empty">You haven’t submitted an immigration application.</p>}
    {[...entries].reverse().map((entry) => <section key={entry.id} className="play-group">
      <h2>{entry.city}, {countries[countryOf(entry.city)].name}</h2>
      <div className="play-group-content">
        <Rows items={[
          { label: 'Pathway', value: migrationPathLabels[entry.pathway] }, { label: 'Submitted', value: entry.year },
          { label: 'Status', value: titleCase(entry.status) }, { label: 'Fee paid', value: money(entry.fee) },
          ...(entry.reason ? [{ label: 'Decision', value: entry.reason }] : []),
          ...(entry.status === 'approved' && entry.decisionYear !== undefined ? [{ label: 'Approval valid through', value: entry.decisionYear + 2 }] : []),
        ]} />
        {entry.status === 'pending' && <MenuRow title="Request Decision" detail="Or wait until next year’s review" icon="files" disabled={busy}
          onClick={() => void dispatch({ type: 'immigration-decide', id: entry.id })} />}
        {entry.status === 'approved' && <MenuRow title="Review Move" icon="world" opensDialog onClick={() => setSelected(entry.id)} />}
        {(entry.status === 'pending' || entry.status === 'approved') && <MenuRow title="Withdraw Application" icon="decline" disabled={busy}
          onClick={() => void dispatch({ type: 'immigration-withdraw', id: entry.id })} />}
      </div>
    </section>)}
    {application?.status === 'approved' && !life.pending && !life.notices.length && <ConfirmMove life={life} application={application} close={() => setSelected(undefined)} />}
  </>;
}

function ResidencyPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch } = useGame();
  const current = currentResidency(life);
  const residentOptions = (['renew', 'permanent'] as const).map((service) => ({ service, ...residenceServiceQuote(life, service) }));
  const recognition = regulatedProfessions.map((profession) => ({ profession, ...recognitionQuote(life, profession) })).filter(({ relevant }) => relevant);
  return <>
    <section className="play-group"><h2>{countries[current.country].name}</h2><div className="play-group-content"><Rows items={[
      { label: 'Status', value: current.type }, { label: 'Continuous residence', value: `${current.years} years` },
      { label: 'Arrival year', value: current.residence?.arrived ?? life.character.birthYear },
      ...(current.residence?.expires ? [{ label: 'Permit expires', value: current.residence.expires }] : []),
    ]} />
    {current.residence?.type === 'temporary' && current.type !== 'Citizen' && residentOptions.map(({ service, fee, issue }) =>
      <MenuRow key={service} title={service === 'renew' ? 'Renew or Regularize Permit' : 'Apply for Permanent Residency'} icon="passport"
        detail={issue ?? `Fee ${money(fee)}`} disabled={busy || !!issue} onClick={() => void dispatch({ type: 'residency-service', service })} />)}
    {current.type === 'Expired Residency' && <MenuRow title="Plan a Voluntary Return" icon="world" chevron onClick={() => go('move-abroad', 'residency')} />}
    </div></section>
    {!!recognition.length && <section className="play-group"><h2>Credential Recognition</h2><div className="play-group-content">
      {recognition.map(({ profession, fee, issue, recognized }) => <MenuRow key={profession} title={professions[profession].title} icon="university"
        detail={recognized ? 'Recognized' : issue ?? `Review fee ${money(fee)}`} disabled={busy || !!issue}
        onClick={() => void dispatch({ type: 'recognize-qualification', profession })} />)}
    </div></section>}
  </>;
}

function CitizenshipPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem } = useGame();
  const [open, show] = useState(false);
  const [release, setRelease] = useState(false);
  const quote = naturalizationQuote(life);
  return <>
    <section className="play-group"><h2>Citizenship Records</h2><div className="play-group-content">
      <Rows items={citizenships(life).map(({ country, method, year, releasedYear }, index) => ({ key: String(index), label: countries[country].name,
        value: `${titleCase(method)} · ${year}${releasedYear === undefined ? ' · Active' : ` · Released ${releasedYear}`}` }))} />
      <MenuRow title="Apply for Citizenship" icon="world" opensDialog detail={quote.issue ?? `Fee ${money(quote.fee)}`} disabled={busy || !!quote.issue}
        onClick={() => { setRelease(false); show(true); }} />
      <MenuRow title="Manage Passports" icon="passport" chevron onClick={() => go('passport', 'citizenship')} />
    </div></section>
    {open && !life.notices.length && <DetailDialog title={`Citizenship in ${countries[quote.country].name}`} variant="activity" onDismiss={() => show(false)}>
      <form className="activity-form field-grid" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !quote.issue) void dispatch({ type: 'naturalize', release }).then((ok) => { if (ok) show(false); });
      }}>
        <Rows items={[{ label: 'Fee', value: money(quote.fee) }, { label: 'Integration assessment', value: `${quote.score}/100` }]} />
        {quote.release.length > 0 && <fieldset className="vacation-companions"><legend>Citizenship release</legend>
          <p>To complete naturalization, you must release citizenship in {quote.release.map(({ country }) => countries[country].name).join(', ')}.</p>
          <label><input type="checkbox" checked={release} onChange={(event) => setRelease(event.target.checked)} /> I agree to release the listed citizenships.</label>
        </fieldset>}
        <Feedback error={problem} />
        <Button type="submit" kind="primary" disabled={busy || !!quote.issue || !!quote.release.length && !release}>Confirm Naturalization</Button>
      </form>
    </DetailDialog>}
  </>;
}

function MigrationHistory({ life }: { life: Life }) {
  const moves = life.international?.moves ?? [];
  const changes = life.international?.residencyHistory ?? [];
  const naturalizations = citizenships(life).filter(({ method }) => method === 'naturalization');
  return <>
    {!moves.length && <p className="play-empty">You haven’t moved countries yet.</p>}
    {[...moves].reverse().map((move) => <section key={move.application} className="play-group"><h2>{move.destination}, {countries[countryOf(move.destination)].name}</h2>
      <div className="play-group-content"><Rows items={[
        { label: 'From', value: `${move.origin}, ${countries[countryOf(move.origin)].name}` }, { label: 'Year and Age', value: `${move.year} · Age ${move.age}` },
        { label: 'Pathway', value: migrationPathLabels[move.pathway] }, { label: 'Arrival status', value: titleCase(move.residence) },
        { label: 'Family who moved', value: move.members.map(({ name }) => name).join(', ') || 'None' },
        ...(move.vehicles.length ? [{ label: 'Vehicles imported', value: move.vehicles.map((id) => {
          const vehicle = life.property.owned.find(({ ownershipId }) => ownershipId === id);
          return (vehicle && assetById.get(vehicle.id)?.name) ?? id;
        }).join(', ') }] : []),
        { label: 'Relocation expenses', value: money(move.cost) },
      ]} /></div></section>)}
    {!!(changes.length || naturalizations.length) && <section className="play-group"><h2>Status Changes</h2><div className="play-group-content"><Rows items={[
      ...changes.map(({ country, year, kind }) => ({ key: `${country}-${year}-${kind}`, label: countries[country].name,
        value: `${year} · ${kind === 'renewal' ? 'Permit renewed' : 'Permanent residency'}` })),
      ...naturalizations.map(({ country, year }) => ({ key: `${country}-${year}-acquired`, label: countries[country].name, value: `${year} · Citizenship acquired` })),
      ...citizenships(life).flatMap(({ country, releasedYear }) => releasedYear === undefined ? [] : [{ key: `${country}-${releasedYear}-released`,
        label: countries[country].name, value: `${releasedYear} · Citizenship released` }]),
    ]} /></div></section>}
  </>;
}

export function MigrationPage({ life, page, detail, go }: { life: Life; page: MigrationPageId; detail?: string; go: Navigate }) {
  switch (page) {
    case 'move-abroad': return <MoveAbroad life={life} returning={detail === 'residency'} />;
    case 'immigration-applications': return <Applications life={life} />;
    case 'residency': return <ResidencyPage life={life} go={go} />;
    case 'citizenship': return <CitizenshipPage life={life} go={go} />;
    case 'migration-history': return <MigrationHistory life={life} />;
    case 'emigrate': return <FlatDirectory label="Emigrate menu">
      <MenuRow title="Move Abroad" detail="Choose a country, city, and immigration pathway" icon="world" chevron onClick={() => go('move-abroad')} />
      <MenuRow title="Immigration Applications" detail="Review decisions and complete an approved move" icon="files" chevron onClick={() => go('immigration-applications')} />
      <MenuRow title="Residency" detail={currentResidency(life).type} icon="home" chevron onClick={() => go('residency')} />
      <MenuRow title="Citizenship" detail="Review nationality records and naturalization" icon="passport" chevron onClick={() => go('citizenship')} />
      <MenuRow title="Migration History" detail="Review moves between countries" icon="history" chevron onClick={() => go('migration-history')} />
    </FlatDirectory>;
  }
}
