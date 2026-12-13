import { useState } from 'react';
import { cityInfo, countries, countryCities, countryIds, countryOf } from '../src/data/geography';
import type { City, CountryId } from '../src/data/geography';
import { professions } from '../src/data/professions';
import { institutionById, programById, schoolCampusById } from '../src/data/academics';
import { employerById } from '../src/data/employers';
import { jobById } from '../src/data/jobs';
import { assetById } from '../src/data/shops';
import { emigrationQuote, immigrationQuote } from '../src/engine/migration';
import { petForId } from '../src/engine/petOwnership';
import { migrationPathLabels, migrationPaths } from '../src/engine/migrationTypes';
import type { ImmigrationApplication, MigrationPath } from '../src/engine/migrationTypes';
import type { ImmigrationTuitionFunding } from '../src/engine/migrationTypes';
import { hasMoveDecision, immigrationEvidenceIssue, immigrationPrograms, immigrationVacancies, requiresEvidence } from '../src/engine/immigrationEvidence';
import { scholarshipFor } from '../src/engine/scholarships';
import { scholarshipKinds } from '../src/engine/academicTypes';
import type { ScholarshipKind } from '../src/engine/academicTypes';
import { policyForCity } from '../src/data/nationalPolicies';
import { recognitionQuote, regulatedProfessions } from '../src/engine/qualificationRecognition';
import { citizenships, currentResidency, dependentResidenceQuote, isCitizen, naturalizationQuote, residenceServiceQuote } from '../src/engine/residency';
import { allContacts } from '../src/engine/npcs';
import { passportStatus } from '../src/engine/vacations';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

type MigrationPageId = 'emigrate' | 'move-abroad' | 'immigration-applications' | 'residency' | 'citizenship' | 'migration-history';
const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function MoveAbroadDialog({ life, returning, close }: { life: Life; returning: boolean; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const regions = countryIds.filter((id) => id !== countryOf(life.character.city));
  const defaultCountry = (returning ? regions.find((id) => isCitizen(life, id)) : undefined) ?? regions[0];
  const [selectedCountry, setSelectedCountry] = useState<CountryId | undefined>(defaultCountry);
  const country = selectedCountry && regions.includes(selectedCountry) ? selectedCountry : defaultCountry;
  const cities = country ? countryCities(country) : [];
  const [selectedCity, setSelectedCity] = useState<City | undefined>(cities[0]);
  const destination = selectedCity && cities.includes(selectedCity) ? selectedCity : cities[0];
  const [pathway, setPathway] = useState<MigrationPath>(
    returning && country && isCitizen(life, country) ? 'returning' : 'employment',
  );
  if (!country || !destination) return null;
  const quote = immigrationQuote(life, destination, pathway);
  return <DetailDialog
    title={returning ? 'Plan a Voluntary Return' : 'Move Abroad'}
    description={returning ? 'Choose where to return and how you’ll apply to live there.' : `Plan a move from ${life.character.city} and choose the basis for your application.`}
    eventCategory="Immigration"
    titleIcon={<Icon name="world" />}
    variant="activity"
    dismissDisabled={busy} onDismiss={() => { if (!busy) close(); }}
  >
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !quote.issue) void dispatch({ type: 'immigration-apply', city: destination, pathway }).then((ok) => { if (ok) close(); });
    }}>
      <label>Destination country
        <select value={country} onChange={(event) => {
          const nextCountry = regions.find((id) => id === event.target.value);
          if (!nextCountry) return;
          setSelectedCountry(nextCountry);
          setSelectedCity(countryCities(nextCountry)[0]);
          if (returning && isCitizen(life, nextCountry)) setPathway('returning');
          else if (pathway === 'returning' && !isCitizen(life, nextCountry)) setPathway('employment');
        }}>
          {regions.map((id) => <option key={id} value={id}>{countries[id].name}</option>)}
        </select>
      </label>
      <label>Destination city
        <select value={destination} onChange={(event) => {
          const nextCity = cities.find((item) => item === event.target.value);
          if (nextCity) setSelectedCity(nextCity);
        }}>
          {cities.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <small>{cityInfo(destination).description}</small>
      </label>
      <label>Immigration pathway
        <select value={pathway} onChange={(event) => setPathway(event.target.value as MigrationPath)}>
          {migrationPaths.map((path) => <option key={path} value={path}>{migrationPathLabels[path]}</option>)}
        </select>
      </label>
      <Rows items={[
        { label: 'Application fee', value: money(quote.fee) },
        { label: 'Minimum reserves after fees', value: money(quote.funds) },
        ...(quote.family ? [{ label: 'Sponsor', value: quote.family.name }] : []),
        ...(quote.prospect ? [{ label: pathway === 'education' ? 'Eligible program' : 'Matching vacancy', value: quote.prospect }] : []),
      ]} />
      {requiresEvidence({ pathway }) && <p className="healthcare-hint">{pathway === 'employment' ?
        'Secure a conditional job offer and any required credential recognition before moving.' :
        'Secure an admission offer and verify your tuition funding before moving.'}</p>}
      {quote.issue && <p className="healthcare-hint" role="status">{quote.issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" icon="world" kind="primary" disabled={busy || !!quote.issue}>Submit Application</Button>
    </form>
  </DetailDialog>;
}

function ConfirmMove({ life, application, close }: { life: Life; application: ImmigrationApplication; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const [members, setMembers] = useState<string[]>([]);
  const [vehicles, setVehicles] = useState<string[]>([]);
  const [excludedPets, setExcludedPets] = useState<string[]>([]);
  const fullQuote = emigrationQuote(life, application, members, vehicles);
  const pets = fullQuote.pets.items.filter(({ pet }) => !excludedPets.includes(pet.id)).map(({ pet }) => pet.id);
  const quote = excludedPets.length ? emigrationQuote(life, application, members, vehicles, pets) : fullQuote;
  const pick = (ids: string[], id: string, checked: boolean) => checked ? [...ids, id] : ids.filter((entry) => entry !== id);
  return <DetailDialog title={`Confirm Move to ${application.city}`}
    description={`Review the cost of moving to ${application.city} and who or what can come with you.`} mode="confirmation" eventCategory="Immigration" titleIcon={<Icon name="world" />} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!quote.issue && !busy) void dispatch({ type: 'emigrate', id: application.id, members, vehicles, pets }).then((ok) => { if (ok) close(); });
    }}>
      {quote.family.length > 0 && <fieldset className="vacation-companions"><legend>Family traveling with you</legend>
        {quote.family.map(({ person, reason, plan }) => <label key={person.id}>
          <input type="checkbox" disabled={!!reason} checked={members.includes(person.id)} onChange={(event) => {
            const next = pick(members, person.id, event.target.checked);
            setMembers(next);
            setVehicles(emigrationQuote(life, application, next, vehicles).validVehicles.map(({ ownershipId }) => ownershipId));
          }} />
          <span>{person.name}<small>{reason ?? plan}</small></span>
        </label>)}
      </fieldset>}
      {quote.vehicles.length > 0 && <fieldset className="vacation-companions"><legend>Vehicles to import</legend>
        {quote.vehicles.map((asset) => <label key={asset.ownershipId}><input type="checkbox" checked={vehicles.includes(asset.ownershipId)}
          onChange={(event) => setVehicles(pick(vehicles, asset.ownershipId, event.target.checked))} />
          <span>{assetById.get(asset.id)?.name}</span></label>)}
        <small>Unselected vehicles stay in their current city and can be sold through Assets.</small>
      </fieldset>}
      {quote.pets.items.length > 0 && <fieldset className="vacation-companions"><legend>Pets moving with their owners</legend>
        {quote.pets.items.map(({ pet, issue, transport, documents }) => <label key={pet.id}>
          <input type="checkbox" checked={pets.includes(pet.id)}
            onChange={(event) => setExcludedPets(pick(excludedPets, pet.id, !event.target.checked))} />
          <span>{pet.name}<small>{issue ?? `Transport ${money(transport)} · Documents ${money(documents)}`}</small></span>
        </label>)}
        <small>Mortal’s international moves require suitable housing and travel clearance. Pets whose owners stay behind stay with them.</small>
      </fieldset>}
      <Rows items={[
        { label: 'Moving and travel', value: money(quote.moving) },
        { label: 'Administrative costs', value: money(quote.administration) },
        { label: 'Initial housing', value: quote.housing ? 'Owned home' : money(quote.rent) },
        { label: 'Vehicle import costs', value: money(quote.imports) },
        ...(quote.validVehicles.length ? [{ label: 'Import method', value: quote.importMethod }] : []),
        ...(quote.pets.items.length ? [{ label: 'Pet transport and documents', value: money(quote.pets.total) }] : []),
        { label: 'Total due', value: money(quote.total) },
      ]} />
      {quote.issue && <p role="status">{quote.issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!quote.issue}>Complete Move</Button>
    </form>
  </DetailDialog>;
}

function EvidenceDialog({ life, entry, close }: { life: Life; entry: ImmigrationApplication; close: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const employment = entry.pathway === 'employment';
  const vacancies = employment ? immigrationVacancies(life, entry.city).filter((item) =>
    !entry.jobs?.some(({ id }) => id === item.id)) : [];
  const programs = employment ? [] : immigrationPrograms(life, entry.city);
  const [id, setId] = useState('');
  const [response, setResponse] = useState('');
  const [funding, setFunding] = useState<ImmigrationTuitionFunding>(entry.study?.funding ?? 'cash');
  const [scholarship, setScholarship] = useState<ScholarshipKind>();
  const vacancy = vacancies.find((item) => item.id === id);
  const program = programs.find((item) => item.id === id);
  const destination = policyForCity(entry.city).education;
  return <DetailDialog title={employment ? 'Interview for a Conditional Offer' : 'Admission & Tuition Funding'}
    description={employment ? `Choose a vacancy in ${entry.city} and review its interview question.` : `Choose a program in ${entry.city} and check how you could fund your tuition after moving.`}
    eventCategory={employment ? 'Career' : 'Education'}
    titleIcon={<Icon name={employment ? 'work' : 'university'} />} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (busy) return;
      if (vacancy && response) void dispatch({ type: 'immigration-interview', id: entry.id, vacancy: id, response }).then((ok) => { if (ok) close(); });
      else if (program) void dispatch({ type: 'immigration-study', id: entry.id, program: id, funding,
        ...(destination.scholarships && program.scholarshipScore && scholarship ? { scholarship } : {}) }).then((ok) => { if (ok) close(); });
    }}>
      <label>{employment ? 'Local vacancy' : 'Local program'}
        <select value={id} onChange={(event) => { setId(event.target.value); setResponse(''); }}>
          <option value="">{employment ? 'Choose a vacancy' : 'Choose a program'}</option>
          {vacancies.map((item) => <option key={item.id} value={item.id}>{item.job.title} · {item.employer.name}</option>)}
          {programs.map((item) => <option key={item.id} value={item.id}>{item.title} · {institutionById.get(item.institutionId)?.name}</option>)}
        </select>
      </label>
      {employment && !vacancies.length && <p>No matching vacancy is open for a new interview in this city this year.</p>}
      {!employment && !programs.length && <p>No program with current eligibility or an active offer is available in this city.</p>}
      {vacancy && <>
        <Rows items={[{ label: 'Quoted annual salary', value: money(vacancy.salary) }]} />
        <fieldset className="vacation-companions"><legend>{vacancy.interview.prompt}</legend>
          {vacancy.interview.options.map((option) => <label key={option.id}>
            <input type="radio" name="interview-response" checked={response === option.id} onChange={() => setResponse(option.id)} />
            <span>{option.label}</span>
          </label>)}
        </fieldset>
      </>}
      {program && <>
        <label>Tuition funding<select value={funding} onChange={(event) => setFunding(event.target.value === 'student-loan' ? 'student-loan' : 'cash')}>
          <option value="cash">Cash after relocation</option>
          <option value="student-loan" disabled={!destination.loans}>Student loan</option>
        </select></label>
        {destination.scholarships && !!program.scholarshipScore && <label>Scholarship application
          <select value={scholarship ?? ''} onChange={(event) => setScholarship(scholarshipKinds.find((kind) => kind === event.target.value))}>
            <option value="">Keep current award or continue without applying</option>
            <option value="academic">Academic</option><option value="athletic">Athletic</option><option value="need-based">Need-Based</option>
          </select>
        </label>}
        <p>Admission and funding are reviewed here. Tuition and enrollment are handled through Education after moving.</p>
      </>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || (employment ? !vacancy || !response : !program)}>
        {employment ? 'Submit Interview' : 'Review Admission & Funding'}
      </Button>
    </form>
  </DetailDialog>;
}

function RecognitionChoices({ life, application }: { life: Life; application?: string }) {
  const { busy, dispatch } = useGame();
  const options = regulatedProfessions.flatMap((profession) => life.academic.qualifications.flatMap(({ programId }) => {
    const quote = recognitionQuote(life, profession, programId, application);
    return quote.relevant ? [{ ...quote, profession, programId }] : [];
  }));
  if (!options.length) return null;
  return <section className="play-group"><h2>Credential Recognition</h2><div className="play-group-content">
    {options.map(({ profession, programId, credential, fee, issue, recognized, assessment, minimum }) =>
      <MenuRow key={`${profession}-${programId}`} title={`${professions[profession].title} · ${credential?.title}`} icon="university"
        detail={recognized ? 'Recognized in this country' : issue ?? `Review fee ${money(fee)} · Assessment ${assessment}/${minimum}`} disabled={busy || !!issue}
        onClick={() => void dispatch({ type: 'recognize-qualification', profession, credential: programId, application })} />)}
  </div></section>;
}

function Applications({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const [selected, setSelected] = useState<string>();
  const [evidence, setEvidence] = useState<string>();
  const entries = life.international?.applications ?? [];
  const application = entries.find((entry) => entry.id === selected);
  const editing = entries.find((entry) => entry.id === evidence);
  return <>
    {!entries.length && <p className="play-empty">You haven’t submitted an immigration application.</p>}
    {[...entries].reverse().map((entry) => {
      const open = hasMoveDecision(entry);
      const remaining = open && entry.pathway === 'education' ? life.character.bank - emigrationQuote(life, entry, [], []).total : life.character.bank;
      const evidenceIssue = open && requiresEvidence(entry) ? immigrationEvidenceIssue(life, entry, remaining) : null;
      const admission = life.academic.applications.find(({ id }) => id === entry.study?.admission);
      const program = admission && programById.get(admission.programId);
      const aid = admission ? scholarshipFor(life, admission.id)?.annualAmount : undefined;
      return <section key={entry.id} className="play-group">
      <h2>{entry.city}, {countries[countryOf(entry.city)].name}</h2>
      <div className="play-group-content">
        <Rows items={[
          { label: 'Pathway', value: migrationPathLabels[entry.pathway] }, { label: 'Submitted', value: entry.year },
          { label: 'Status', value: open ? evidenceIssue ? 'Conditional Approval' : 'Approved' : titleCase(entry.status) },
          { label: 'Fee paid', value: money(entry.fee) },
          ...(entry.reason ? [{ label: 'Decision', value: entry.reason }] : []),
          ...(open && entry.decisionYear !== undefined ? [{ label: 'Approval valid through', value: entry.decisionYear + 2 }] : []),
          ...(entry.study && program ? [
            { label: 'Admission offer', value: `${program.title} · Valid through ${entry.study.expires}` },
            { label: 'First-year tuition after scholarship', value: money((admission?.tuition ?? program.tuition) - (aid ?? 0)) },
            { label: 'Tuition funding', value: entry.study.funding === 'cash' ? 'Cash' : 'Student loan' },
          ] : []),
          ...(entry.jobs ?? []).map((item) => ({ key: item.id, label: jobById.get(item.jobId)?.title ?? item.jobId,
            value: `${employerById.get(item.employerId)?.name ?? item.employerId} · ${item.result === 'offered' ?
              (open && item.expires < life.year ? 'Expired offer' : `${money(item.salary)} / year · Valid through ${item.expires}`) : 'Interview declined'}` })),
        ]} />
        {entry.status === 'pending' && <MenuRow title="Request Decision" detail="Or wait until next year’s review" icon="files" disabled={busy}
          onClick={() => void dispatch({ type: 'immigration-decide', id: entry.id })} />}
        {open && requiresEvidence(entry) && <MenuRow title={entry.pathway === 'employment' ? 'Interview for a Local Job' : 'Review Admission & Funding'}
          icon={entry.pathway === 'employment' ? 'work' : 'university'} opensDialog onClick={() => setEvidence(entry.id)} />}
        {open && entry.pathway === 'employment' && !!evidenceIssue && <RecognitionChoices life={life} application={entry.id} />}
        {open && <MenuRow title="Review Move" detail={evidenceIssue ?? undefined} icon="world" opensDialog onClick={() => setSelected(entry.id)} />}
        {(entry.status === 'pending' || open) && <MenuRow title="Withdraw Application" icon="decline" disabled={busy}
          onClick={() => void dispatch({ type: 'immigration-withdraw', id: entry.id })} />}
      </div>
    </section>; })}
    {application && hasMoveDecision(application) && !life.pending && !life.notices.length &&
      <ConfirmMove life={life} application={application} close={() => setSelected(undefined)} />}
    {editing && hasMoveDecision(editing) && !life.pending && !life.notices.length &&
      <EvidenceDialog life={life} entry={editing} close={() => setEvidence(undefined)} />}
  </>;
}

function ResidencyDialog({ life, close, openReturn }: { life: Life; close: () => void; openReturn: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const current = currentResidency(life);
  const residentOptions = (['renew', 'permanent'] as const).map((service) => ({ service, ...residenceServiceQuote(life, service) }));
  const dependents = allContacts(life).filter((person) => life.social.parents[person.id]?.includes('self'))
    .map((person) => ({ person, ...dependentResidenceQuote(life, person) })).filter(({ eligible }) => eligible);
  const recognitions = regulatedProfessions.flatMap((profession) => life.academic.qualifications.flatMap(({ programId }) => {
    const quote = recognitionQuote(life, profession, programId);
    return quote.relevant ? [{ ...quote, profession, programId }] : [];
  }));
  const showTempServices = current.residence?.type === 'temporary' && current.type !== 'Citizen';
  return <DetailDialog
    title="Residency"
    description={`Review your current status in ${countries[current.country].name} and any residency options available to you.`} mode="details"
    eventCategory="Immigration"
    titleIcon={<Icon name="home" />}
    variant="activity"
    dismissDisabled={busy} onDismiss={() => { if (!busy) close(); }}
  >
    <div className="activity-form field-grid">
      <Rows items={[
        { label: 'Country', value: countries[current.country].name },
        { label: 'Status', value: current.type },
        { label: 'Continuous residence', value: `${current.years} ${current.years === 1 ? 'year' : 'years'}` },
        { label: 'Arrival year', value: current.residence?.arrived ?? life.character.birthYear },
        ...(current.residence?.expires ? [{ label: 'Permit expires', value: current.residence.expires }] : []),
      ]} />
      {current.type === 'Expired Residency' && (
        <p className="healthcare-hint">Renew to restore public resident coverage and eligibility for a new job or university program.</p>
      )}
      {(showTempServices || current.type === 'Expired Residency' || dependents.length > 0 || recognitions.length > 0) && (
        <div className="event-options">
          {showTempServices && residentOptions.map(({ service, fee, issue }) => (
            <Button key={service} icon="passport" kind="primary" disabled={busy || !!issue}
              onClick={() => void dispatch({ type: 'residency-service', service }).then((ok) => { if (ok) close(); })}>
              {`${service === 'renew' ? 'Renew or Regularize Permit' : 'Apply for Permanent Residency'} · ${money(fee)}`}
            </Button>
          ))}
          {current.type === 'Expired Residency' && (
            <Button icon="world" kind="primary" disabled={busy} onClick={openReturn}>Plan a Voluntary Return</Button>
          )}
          {dependents.map(({ person, fee, issue }) => (
            <Button key={person.id} icon="passport" kind="primary" disabled={busy || !!issue}
              onClick={() => void dispatch({ type: 'residency-service', service: 'renew', member: person.id }).then((ok) => { if (ok) close(); })}>
              {`Renew ${person.name}’s Permit · ${money(fee)}`}
            </Button>
          ))}
          {recognitions.map(({ profession, programId, credential, fee, issue, recognized }) => (
            <Button key={`${profession}-${programId}`} icon="university" kind="primary" disabled={busy || !!issue}
              onClick={() => void dispatch({ type: 'recognize-qualification', profession, credential: programId }).then((ok) => { if (ok) close(); })}>
              {recognized
                ? `${professions[profession].title} · Recognized`
                : `${professions[profession].title} · ${credential?.title} · ${money(fee)}`}
            </Button>
          ))}
        </div>
      )}
      <Feedback error={problem} />
    </div>
  </DetailDialog>;
}

function CitizenshipPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem } = useGame();
  const [open, show] = useState(false);
  const [release, setRelease] = useState(false);
  const quote = naturalizationQuote(life);
  const primary = life.character.nationality ?? countryOf(life.character.birthCity);
  return <>
    <section className="play-group"><h2>Citizenship Records</h2><div className="play-group-content">
      <Rows items={citizenships(life).map(({ country, method, year, releasedYear }, index) => ({ key: String(index), label: countries[country].name,
        value: `${titleCase(method)} · ${year}${releasedYear === undefined ? country === primary ? ' · Primary' : ' · Active' : ` · Released ${releasedYear}`}` }))} />
      <MenuRow title="Apply for Citizenship" icon="world" opensDialog detail={quote.issue ?? `Fee ${money(quote.fee)}`} disabled={busy || !!quote.issue}
        onClick={() => { setRelease(false); show(true); }} />
      <MenuRow title="Manage Passports" detail={passportStatus(life) === 'Valid' ? undefined : `Selected passport · ${passportStatus(life)}`}
        icon="passport" chevron onClick={() => go('passport', 'citizenship')} />
    </div></section>
    {open && !life.notices.length && <DetailDialog title={`Citizenship in ${countries[quote.country].name}`}
      description={`Review the application fee and eligibility for citizenship in ${countries[quote.country].name}.`} mode="confirmation" eventCategory="Immigration" titleIcon={<Icon name="world" />} variant="activity" onDismiss={() => show(false)}>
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
        ...move.members.flatMap(({ id, name, school }) => school ? [{ key: `school-${id}`, label: name,
          value: `School at relocation · ${schoolCampusById.get(school)?.name ?? school}` }] : []),
        ...(move.vehicles.length ? [{ label: 'Vehicles imported', value: move.vehicles.map((id) => {
          const vehicle = life.property.owned.find(({ ownershipId }) => ownershipId === id);
          return (vehicle && assetById.get(vehicle.id)?.name) ?? id;
        }).join(', ') }] : []),
        ...(move.petCosts ? [{ label: 'Pets relocated', value: move.petCosts.items.map(({ id }) => petForId(life, id)?.name ?? id).join(', ') },
          { label: 'Pet transport and documents', value: money(move.petCosts.items.reduce((sum, item) => sum + item.transport + item.documents, 0)) }] : []),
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

type EmigratePopup = 'move-abroad' | 'voluntary-return' | 'residency';

function EmigrateMenu({ life, go, initialPopup, onClosePopup }: {
  life: Life; go: Navigate; initialPopup?: EmigratePopup; onClosePopup?: () => void;
}) {
  const [popup, setPopup] = useState<EmigratePopup | undefined>(initialPopup);
  const closePopup = () => {
    setPopup(undefined);
    onClosePopup?.();
  };
  return <>
    <FlatDirectory label="Emigrate menu">
      <MenuRow title="Move Abroad" detail="Choose a country, city, and immigration pathway" icon="world" opensDialog onClick={() => setPopup('move-abroad')} />
      <MenuRow title="Immigration Applications" detail="Review decisions and complete an approved move" icon="files" chevron onClick={() => go('immigration-applications')} />
      <MenuRow title="Residency" detail={currentResidency(life).type} icon="home" opensDialog onClick={() => setPopup('residency')} />
      <MenuRow title="Citizenship" detail="Review nationality records and naturalization" icon="passport" chevron onClick={() => go('citizenship')} />
      <MenuRow title="Migration History" detail="Review moves between countries" icon="history" chevron onClick={() => go('migration-history')} />
    </FlatDirectory>
    {(popup === 'move-abroad' || popup === 'voluntary-return') && !life.notices.length && !life.pending && (
      <MoveAbroadDialog life={life} returning={popup === 'voluntary-return'} close={closePopup} />
    )}
    {popup === 'residency' && !life.notices.length && !life.pending && (
      <ResidencyDialog life={life} close={closePopup} openReturn={() => setPopup('voluntary-return')} />
    )}
  </>;
}

export function MigrationPage({ life, page, detail, go }: { life: Life; page: MigrationPageId; detail?: string; go: Navigate }) {
  switch (page) {
    case 'move-abroad':
      return <EmigrateMenu life={life} go={go}
        initialPopup={detail === 'residency' ? 'voluntary-return' : 'move-abroad'}
        onClosePopup={() => go('emigrate', undefined, true)} />;
    case 'residency':
      return <EmigrateMenu life={life} go={go} initialPopup="residency" onClosePopup={() => go('emigrate', undefined, true)} />;
    case 'immigration-applications': return <Applications life={life} />;
    case 'citizenship': return <CitizenshipPage life={life} go={go} />;
    case 'migration-history': return <MigrationHistory life={life} />;
    case 'emigrate': return <EmigrateMenu life={life} go={go} />;
  }
}
