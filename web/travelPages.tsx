import { useState } from 'react';
import { cityInfo, countries, countryCities, countryIds, countryOf, isCountryId } from '../src/data/geography';
import type { City, CountryId } from '../src/data/geography';
import { venueFor } from '../src/data/localVenues';
import { vacationRoute } from '../src/data/travelRoutes';
import { characterName } from '../src/engine/personNames';
import { destinationEconomy } from '../src/engine/travelEconomy';
import { accommodationTiers, companionGroups, companionLimit, flightClasses, vacationDurations } from '../src/engine/travelTypes';
import type { VacationPlan } from '../src/engine/travelTypes';
import { passportQuote, passportStatus, vacationBookingId, vacationCompanions, vacationQuote, vacationRequiresGuardian } from '../src/engine/vacations';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

type VacationPageId = 'vacation' | 'passport' | 'domestic-vacation' | 'international-vacation' | 'vacation-destination' | 'travel-history';
const transportLabels = { road: 'Road Trip', train: 'Train', flight: 'Flight' };
const capitalize = (value: string) => `${value.charAt(0).toUpperCase()}${value.slice(1)}`;

function PassportPage({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const passport = life.travel?.passport;
  const status = passportStatus(life);
  const change = !passport ? 'apply' : status === 'Name update required' ? 'update' : 'renew';
  const quote = passportQuote(life, change);
  const title = { apply: 'Apply for Passport', renew: 'Renew Passport', update: 'Update Passport Name' }[change];
  return <section className="play-group" aria-label="Passport details">
    <div className="play-group-content"><Rows items={[
      { label: 'Full name', value: passport?.fullName ?? characterName(life.character) },
      ...(status === 'Name update required' ? [{ label: 'Current legal name', value: characterName(life.character) }] : []),
      { label: 'Nationality', value: countries[quote.nationality].name },
      { label: 'Place of birth', value: `${life.character.birthCity}, ${countries[countryOf(life.character.birthCity)].name}` },
      { label: 'Issued', value: passport?.issued ?? '—' }, { label: 'Expires', value: passport?.expires ?? '—' },
      { label: 'Status', value: status }, { label: 'Validity', value: `${quote.years} years` },
      { label: 'Administrative fee', value: money(quote.fee) },
      ...(quote.guardian ? [{ label: 'Guardian approval', value: quote.guardian.name }] : []),
    ]} />
    <MenuRow title={title} icon="passport" detail={quote.issue ?? undefined} disabled={busy || !!quote.issue}
      onClick={() => void dispatch({ type: 'passport', change })} />
    </div>
  </section>;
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
  const quote = vacationQuote(life, plan);
  const selectionIssue = plan.group !== 'solo' && !plan.companions.length ?
    candidates.length ? 'Select who you want to invite.' : 'No eligible companions are available in your city.' : null;
  const issue = selectionIssue ?? quote.issue;
  const alone = plan.group === 'solo';
  return <DetailDialog title={`Vacation in ${city}`} titleIcon={<Icon name="vacation" />} variant="activity" onDismiss={() => { if (!busy) close(); }}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue) void dispatch({ type: 'book-vacation', booking, plan }).then((ok) => { if (ok) close(); });
    }}>
      <p>{life.character.city} → {city}, {countries[countryOf(city)].name}</p>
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
      <label>Travel companions<select value={plan.group} onChange={(event) =>
        setPlan({ ...plan, group: event.target.value as VacationPlan['group'], companions: [] })}>
        {companionGroups.map((group) => <option key={group} value={group}>{capitalize(group)}</option>)}</select></label>
      {!alone && candidates.length > 0 && <fieldset className="vacation-companions">
        <legend>Invite {plan.group === 'partner' ? 'one partner' : `up to ${companionLimit} people`}</legend>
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
        const market = destinationEconomy(life.seed, destination, life.year);
        const description = cityInfo(destination).description;
        const cafe = venueFor(destination, 'cafe').name;
        return <MenuRow key={destination} icon="location" title={destination} opensDialog disabled={busy || !!life.character.causeOfDeath}
          detail={`${description} Stop by ${cafe}. Cost of living ${Math.round(market.cost / 100)} · Quality of life ${market.qualityOfLife}/100`}
          onClick={() => { clearMessage(); selectCity(destination); }} />;
      })}
    </FlatDirectory>
    {city && !life.pending && !life.notices.length && <BookingDialog life={life} city={city} close={() => selectCity(undefined)} />}
  </>;
}

function TravelHistory({ life }: { life: Life }) {
  const trips = life.travel?.history ?? [];
  return <>
    <section className="play-group" aria-label="Travel totals"><div className="play-group-content"><Rows items={[
      { label: 'Completed trips', value: trips.length },
      { label: 'Countries visited', value: new Set(trips.map(({ destination }) => destination.countryId)).size },
      { label: 'Cities visited', value: new Set(trips.map(({ destination }) => destination.cityId)).size },
    ]} /></div></section>
    {!trips.length && <p className="play-empty">You haven’t completed a vacation yet.</p>}
    {[...trips].reverse().map((trip) => <section className="play-group" key={trip.id}>
      <h2>{trip.destination.city}, {countries[trip.destination.countryId].name}</h2>
      <div className="play-group-content"><Rows items={[
        { label: 'Year and age', value: `${trip.year} · Age ${trip.age}` }, { label: 'Duration', value: `${trip.plan.days} days` },
        { label: 'Departure city', value: trip.origin.city }, { label: 'Transportation', value: transportLabels[trip.plan.transport] +
          (trip.plan.flightClass ? ` · ${capitalize(trip.plan.flightClass)} Class` : '') },
        { label: 'Accommodation', value: capitalize(trip.plan.accommodation) },
        { label: 'Companions', value: trip.companions.map(({ name }) => name).join(', ') || 'Solo' },
        { label: 'Total expenses', value: money(trip.cost.total + trip.extras) },
        { label: 'You paid', value: money(trip.playerPaid + trip.extras) },
        { label: 'Memorable experience', value: trip.experience },
      ]} /></div>
    </section>)}
  </>;
}

export function VacationPage({ life, page, detail, go }: { life: Life; page: VacationPageId; detail?: string; go: Navigate }) {
  const home = countryOf(life.character.city);
  const destination = detail?.split('~')[0];
  const origin = detail === 'world' ? 'world' : undefined;
  switch (page) {
    case 'passport': return <PassportPage life={life} />;
    case 'travel-history': return <TravelHistory life={life} />;
    case 'domestic-vacation': return <Destinations life={life} country={home} />;
    case 'vacation-destination': return isCountryId(destination) && destination !== home ? <Destinations life={life} country={destination} /> :
      <p className="play-empty">Choose a country from International Vacation.</p>;
    case 'international-vacation': return <FlatDirectory label="International destinations">
      {countryIds.filter((country) => country !== home).map((country) => <MenuRow key={country} icon="world" title={countries[country].name}
        detail={`${countryCities(country).length} destinations`} chevron onClick={() => go('vacation-destination', origin ? `${country}~${origin}` : country)} />)}
    </FlatDirectory>;
    case 'vacation': return <FlatDirectory label="Vacation menu">
      <MenuRow icon="passport" title="Passport" detail={passportStatus(life)} chevron onClick={() => go('passport', origin)} />
      <MenuRow icon="train" title="Domestic Vacation" detail={`Visit another city in ${countries[home].name}`} chevron onClick={() => go('domestic-vacation', origin)} />
      <MenuRow icon="vacation" title="International Vacation" detail="Visit another country" chevron onClick={() => go('international-vacation', origin)} />
      <MenuRow icon="history" title="Travel History" detail="Review your completed trips" chevron onClick={() => go('travel-history', origin)} />
    </FlatDirectory>;
  }
}
