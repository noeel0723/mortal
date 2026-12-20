import { useState } from 'react';
import { cityInfo, countries, countryCities, countryIds, countryOf, isCountryId } from '../src/data/geography';
import type { City, CountryId } from '../src/data/geography';
import { venueFor } from '../src/data/localVenues';
import { vacationRoute } from '../src/data/travelRoutes';
import { activeFwbList } from '../src/engine/adultLife';
import { characterName } from '../src/engine/personNames';
import { travelMarket } from '../src/engine/travelEconomy';
import { activeCitizenships, citizenships, isCitizen } from '../src/engine/residency';
import { accommodationTiers, companionGroups, companionLimit, flightClasses, vacationDurations, vacationEventLimit } from '../src/engine/travelTypes';
import type { VacationPlan } from '../src/engine/travelTypes';
import { passportFor, passportQuote, passportStatus, vacationBookingId, vacationCompanions, vacationQuote, vacationRequiresGuardian } from '../src/engine/vacations';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { CountryFlag } from './countryFlag';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, FlatDirectory, MenuRow } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

type VacationPageId = 'vacation' | 'passport' | 'domestic-vacation' | 'international-vacation' | 'vacation-destination' | 'travel-history';
const transportLabels = { road: 'Road Trip', train: 'Train', flight: 'Flight' };
const companionGroupLabels: Record<VacationPlan['group'], string> = {
  solo: 'Solo',
  partner: 'Partner',
  fwb: 'FWB',
  friends: 'Friends',
  family: 'Family',
};
const capitalize = (value: string) => `${value.charAt(0).toUpperCase()}${value.slice(1)}`;

function PassportPage({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const [country, setCountry] = useState<CountryId>();
  const selected = life.travel?.selectedPassport ?? life.character.nationality ?? countryOf(life.character.birthCity);
  const displayed = country ?? selected;
  const passport = passportFor(life, displayed);
  const status = passportStatus(life, displayed);
  const selectedStatus = passportStatus(life, selected);
  const options = [...new Set(citizenships(life).map((entry) => entry.country))];
  const change = !passport ? 'apply' : status === 'Name update required' ? 'update' : 'renew';
  const quote = passportQuote(life, change, displayed);
  const title = { apply: 'Apply for Passport', renew: 'Renew Passport', update: 'Update Passport Name' }[change];
  return <>
    <CatalogProfile key={displayed} life={life} label="Passport profile" title={`${countries[displayed].name} Passport`} icon="passport"
      detail={`${status}${displayed === selected ? ' · Selected for travel' : ''}`} category="Travel"
      description="Review your passport details, validity, and administrative requirements."
      details={<Rows items={[
        { label: 'Full name', value: passport?.fullName ?? characterName(life.character) },
        ...(status === 'Name update required' ? [{ label: 'Current legal name', value: characterName(life.character) }] : []),
        { label: 'Issuing country', value: countries[quote.nationality].name },
        { label: 'Place of birth', value: `${life.character.birthCity}, ${countries[countryOf(life.character.birthCity)].name}` },
        { label: 'Issued', value: passport?.issued ?? '—' }, { label: 'Expires', value: passport?.expires ?? '—' },
        { label: 'Status', value: status }, { label: 'Validity', value: `${quote.years} years` },
        ...(isCitizen(life, displayed) ? [{ label: 'Administrative fee', value: money(quote.fee) }] : []),
        { label: 'Selected for travel', value: `${countries[selected].name} · ${selectedStatus}` },
        ...(quote.guardian ? [{ label: 'Guardian approval', value: quote.guardian.name }] : []),
      ]} />} />
    {options.length > 1 && <div className="migration-form field-grid"><label>Issuing country
      <select value={displayed} onChange={(event) => { if (isCountryId(event.target.value)) setCountry(event.target.value); }}>
        {options.map((id) => <option key={id} value={id}>{countries[id].name}{isCitizen(life, id) ? '' : ' (former citizenship)'}</option>)}
      </select></label></div>}
    {selectedStatus !== 'Valid' && options.length > 1 && <p className="play-empty" role="status">
      Choose an active citizenship above, then select a valid passport for travel.
    </p>}
    {isCitizen(life, displayed) && <MenuRow title={title} icon="passport" detail={quote.issue ?? money(quote.fee)} disabled={busy || !!quote.issue}
      onClick={() => void dispatch({ type: 'passport', change, country: displayed })} />}
    {activeCitizenships(life).some(({ country: id }) => id === displayed) && displayed !== selected && status === 'Valid' &&
      <MenuRow title="Use This Passport" icon="vacation" disabled={busy} onClick={() => void dispatch({ type: 'select-passport', country: displayed })} />}
    {!!life.travel?.passportHistory?.length && <details className="catalog-history"><summary>Previous Documents</summary>
      <Rows items={life.travel.passportHistory.map((entry, index) => ({ key: String(index), label: countries[entry.nationality].name,
        value: `${entry.fullName} · ${entry.issued}–${entry.expires}` }))} />
    </details>}
  </>;
}

function BookingDialog({ life, city, close }: { life: Life; city: City; close: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const route = vacationRoute(life.character.city, city);
  const [booking] = useState(() => vacationBookingId(life));
  const [plan, setPlan] = useState<VacationPlan>(() => {
    const transport = route.options[0]!;
    const minor = vacationRequiresGuardian(life, city);
    return { destination: city, transport, flightClass: transport === 'flight' ? 'economy' : undefined,
      accommodation: 'budget', days: 3, group: minor ? 'family' : 'solo', companions: [], payment: minor ? 'sponsor' : 'split' };
  });
  const candidates = vacationCompanions(life, plan.group);
  const availableGroups = companionGroups.filter((group) => group !== 'fwb' || life.character.age >= 21 || activeFwbList(life).length > 0);
  const quote = vacationQuote(life, plan);
  const selectionIssue = plan.group !== 'solo' && !plan.companions.length ?
    candidates.length ? 'Select who you want to invite.' : 'No eligible companions are available in your city.' : null;
  const issue = selectionIssue ?? quote.issue;
  const alone = plan.group === 'solo';
  return <DetailDialog title={`Vacation in ${city}`}
    description={`Plan your trip from ${life.character.city} to ${city}, ${countries[countryOf(city)].name}. Review the fare and who can come before booking.`} eventCategory="Travel" titleIcon={<CountryFlag countryId={countryOf(city)} label={countries[countryOf(city)].name} />} variant="activity" dismissDisabled={busy} onDismiss={() => { if (!busy) close(); }}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue) void dispatch({ type: 'book-vacation', booking, plan }).then((ok) => { if (ok) close(); });
    }}>
      <label>Transportation<select value={plan.transport} onChange={(event) => {
        const transport = event.target.value as VacationPlan['transport'];
        setPlan({ ...plan, transport, flightClass: transport === 'flight' ? 'economy' : undefined });
      }}>{route.options.map((mode) => <option key={mode} value={mode}>{transportLabels[mode]}</option>)}</select></label>
      {plan.transport === 'flight' && <label>Flight class<select value={plan.flightClass} onChange={(event) =>
        setPlan({ ...plan, flightClass: event.target.value as VacationPlan['flightClass'] })}>
        {flightClasses.map((tier) => <option key={tier} value={tier}>{capitalize(tier)} Class</option>)}</select></label>}
      <label>Accommodation<select value={plan.accommodation} onChange={(event) =>
        setPlan({ ...plan, accommodation: event.target.value as VacationPlan['accommodation'] })}>
        {accommodationTiers.map((tier) => <option key={tier} value={tier}>{capitalize(tier)}</option>)}</select></label>
      <label>Duration<select value={plan.days} onChange={(event) =>
        setPlan({ ...plan, days: Number(event.target.value) as VacationPlan['days'] })}>
        {vacationDurations.map((days) => <option key={days} value={days}>{days} days</option>)}</select></label>
      <p>Up to {vacationEventLimit[plan.days]} {plan.days === 3 ? 'experience' : 'experiences'} during this trip.</p>
      <label>Travel companions<select value={plan.group} onChange={(event) =>
        setPlan({ ...plan, group: event.target.value as VacationPlan['group'], companions: [] })}>
        {availableGroups.map((group) => <option key={group} value={group}>{companionGroupLabels[group]}</option>)}</select></label>
      {!alone && candidates.length > 0 && <fieldset className="vacation-companions">
        <legend>Invite {plan.group === 'partner' ? 'one partner' : plan.group === 'fwb' ? `up to ${companionLimit} FWB partners` : `up to ${companionLimit} people`}</legend>
        {candidates.map(({ id, name }) => {
          const checked = plan.companions.includes(id);
          const response = quote.companions?.find(({ person }) => person.id === id);
          return <label key={id}><input type={plan.group === 'partner' ? 'radio' : 'checkbox'} name="vacation-companion" checked={checked}
            disabled={!checked && plan.companions.length >= companionLimit} onChange={(event) => {
              const companions = plan.group === 'partner' ? [id] : event.target.checked ? [...plan.companions, id] : plan.companions.filter((item) => item !== id);
              setPlan({ ...plan, companions });
            }} /><span>{name}{response && <small>{response.reason}</small>}</span></label>;
        })}
      </fieldset>}
      {!alone && <label>Payment<select value={plan.payment} onChange={(event) =>
        setPlan({ ...plan, payment: event.target.value as VacationPlan['payment'] })}>
        <option value="split">Split the cost</option><option value="sponsor">Pay for everyone</option>
      </select></label>}
      {quote.cost && <Rows items={[
        { label: 'Round-trip transportation', value: money(quote.cost.transport) }, { label: 'Accommodation', value: money(quote.cost.lodging) },
        { label: 'Estimated daily expenses (trip total)', value: money(quote.cost.daily) }, { label: 'Additional fees', value: money(quote.cost.fees) },
        { label: 'Total for the group', value: money(quote.cost.total) }, { label: 'You pay', value: money(quote.playerPaid) },
      ]} />}
      {issue && <p className="healthcare-hint" role="status">{issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!issue}>Book Vacation</Button>
    </form>
  </DetailDialog>;
}

function Destinations({ life, country }: { life: Life; country: CountryId }) {
  const { busy, clearMessage } = useGame();
  const [city, selectCity] = useState<City>();
  const origin = life.character.city;
  const destinations = countryCities(country).filter((destination) => vacationRoute(origin, destination).options.length);
  return <>
    <FlatDirectory label={`Destinations in ${countries[country].name}`}>
      {destinations.map((destination) => {
        const market = travelMarket(life, destination);
        const description = cityInfo(destination).description;
        const cafe = venueFor(destination, 'cafe').name;
        return <MenuRow key={destination} avatar={<CountryFlag countryId={country} label={countries[country].name} />} title={destination} opensDialog disabled={busy || !!life.character.causeOfDeath}
          detail={`${description} Stop by ${cafe}. Cost of living ${Math.round(market.cost / 100)} · Quality of life ${market.qualityOfLife}/100`}
          onClick={() => { clearMessage(); selectCity(destination); }} />;
      })}
    </FlatDirectory>
    {city && !life.pending && !life.notices.length && <BookingDialog life={life} city={city} close={() => selectCity(undefined)} />}
  </>;
}

function TravelHistoryDialog({ life, close }: { life: Life; close: () => void }) {
  const trips = life.travel?.history ?? [];
  return <DetailDialog
    title="Travel History"
    description={trips.length ? 'Review your completed trips and travel milestones.' : 'You haven’t completed a vacation yet.'}
    eventCategory="Travel"
    titleIcon={<Icon name="history" />}
    mode="details"
    showCategory
    variant="activity"
    onDismiss={close}>
    <div className="travel-history-dialog">
      <Rows items={[
        { label: 'Completed trips', value: trips.length },
        { label: 'Countries visited', value: new Set(trips.map(({ destination }) => destination.countryId)).size },
        { label: 'Cities visited', value: new Set(trips.map(({ destination }) => destination.cityId)).size },
      ]} />
      {!!trips.length && <div className="travel-history-list">
        {[...trips].reverse().map((trip) => <section className="travel-history-entry" key={trip.id}>
          <h3 className="travel-history-entry-title">
            <CountryFlag countryId={trip.destination.countryId} label={countries[trip.destination.countryId].name} />
            <span>{trip.destination.city}, {countries[trip.destination.countryId].name}</span>
          </h3>
          <Rows items={[
            { label: 'Year and age', value: `${trip.year} · Age ${trip.age}` },
            { label: 'Duration', value: `${trip.plan.days} days` },
            { label: 'Departure city', value: trip.origin.city },
            { label: 'Transportation', value: transportLabels[trip.plan.transport] +
              (trip.plan.flightClass ? ` · ${capitalize(trip.plan.flightClass)} Class` : '') },
            { label: 'Accommodation', value: capitalize(trip.plan.accommodation) },
            { label: 'Companions', value: trip.companions.map(({ name }) => name).join(', ') || 'Solo' },
            { label: 'Total expenses', value: money(trip.cost.total + trip.extras) },
            { label: 'You paid', value: money(trip.playerPaid + trip.extras) },
            ...((trip.experiences?.map(({ story }) => story) ?? [trip.experience]).map((story, index) =>
              ({ label: `Experience ${index + 1}`, value: story }))),
          ]} />
        </section>)}
      </div>}
    </div>
  </DetailDialog>;
}

export function VacationPage({ life, page, detail, go }: { life: Life; page: VacationPageId; detail?: string; go: Navigate }) {
  const [historyOpen, setHistoryOpen] = useState(page === 'travel-history');
  const home = countryOf(life.character.city);
  const destination = detail?.split('~')[0];
  const origin = detail === 'world' ? 'world' : undefined;
  const tripCount = life.travel?.history.length ?? 0;
  switch (page) {
    case 'passport': return <PassportPage life={life} />;
    case 'domestic-vacation': return <Destinations life={life} country={home} />;
    case 'vacation-destination': return isCountryId(destination) && destination !== home ? <Destinations life={life} country={destination} /> :
      <p className="play-empty">Choose a country from International Vacation.</p>;
    case 'international-vacation': return <FlatDirectory label="International destinations">
      {countryIds.filter((country) => country !== home).map((country) => <MenuRow key={country} avatar={<CountryFlag countryId={country} label={countries[country].name} />} title={countries[country].name}
        detail={`${countryCities(country).length} destinations`} chevron onClick={() => go('vacation-destination', origin ? `${country}~${origin}` : country)} />)}
    </FlatDirectory>;
    case 'travel-history':
    case 'vacation': return <>
      <FlatDirectory label="Vacation menu">
        <MenuRow icon="passport" title="Passport" detail={passportStatus(life)} chevron onClick={() => go('passport', origin)} />
        <MenuRow avatar={<CountryFlag countryId={home} label={countries[home].name} />} title="Domestic Vacation" detail={`Visit another city in ${countries[home].name}`} chevron onClick={() => go('domestic-vacation', origin)} />
        <MenuRow icon="vacation" title="International Vacation" detail="Visit another country" chevron onClick={() => go('international-vacation', origin)} />
        <MenuRow icon="history" title="Travel History" detail={tripCount ? `${tripCount} completed ${tripCount === 1 ? 'trip' : 'trips'}` : 'Review your completed trips'}
          opensDialog onClick={() => setHistoryOpen(true)} />
      </FlatDirectory>
      {(historyOpen || page === 'travel-history') && !life.pending && !life.notices.length && <TravelHistoryDialog
        life={life}
        close={() => {
          setHistoryOpen(false);
          if (page === 'travel-history') go('vacation', origin, true);
        }} />}
    </>;
  }
}
