import { useState } from 'react';
import { footballClub, footballLeague, footballPositionLabel } from '../src/data/footballWorld';
import { professionalSports } from '../src/data/professionalSports';
import { countryOf } from '../src/data/geography';
import { footballContractDurations, footballOfferRevision, foreignFootballMove } from '../src/engine/footballContracts';
import {
  footballContractPosition, footballMarketValue, footballPlayerProfile, positionAttributes, squadRoleLabels, technicalLabels, tracksCleanSheets,
} from '../src/engine/footballPerformance';
import { relocationQuote } from '../src/engine/relocation';
import { footballMarketOfferIssue, sportsParticipation, sportsTrainingIssue } from '../src/engine/sportsCareer';
import type { FootballAttribute, FootballMarketOffer, FootballSeasonStats, SportsContract } from '../src/engine/sportsTypes';
import type { Action, Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

const football = professionalSports.football;
const positionTraining: Partial<Record<FootballAttribute, string>> = { defending: 'Defensive Training', reflexes: 'Reflex Training' };
const squadRoleDescription = {
  reserve: 'You usually provide cover and play limited minutes.',
  rotation: 'You share minutes with other players and can earn more starts.',
  'first-team': 'You are expected to start regularly when available.',
  'key-player': 'The club relies on you for regular starts and a large share of minutes.',
} as const;

export function FootballTrainingDialog({ life, contract, close }: { life: Life; contract: SportsContract; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const { position, attributes } = footballPlayerProfile(life, contract);
  const [focus, choose] = useState<FootballAttribute | ''>('');
  const issue = sportsTrainingIssue(life);
  return <DetailDialog title="Club Training" mode="selection" eventCategory="Professional Sports" titleIcon={<Icon name="fitness" />}
    description="Choose a focus for this session. Club training uses your shared annual Football practice budget."
    dismissDisabled={busy} onDismiss={close}>
    <label className="gift-picker">Training focus
      <select value={focus} disabled={busy} onChange={(event) => {
        choose(positionAttributes(position).find((id) => id === event.target.value) ?? '');
      }}>
        <option value="">General Training</option>
        {positionAttributes(position).map((id) => <option key={id} value={id}>
          {positionTraining[id] ?? `${technicalLabels[id]} Training`}
        </option>)}
      </select>
    </label>
    {focus && <PageMeter label={technicalLabels[focus]} value={attributes[focus]} />}
    <Feedback error={problem ?? issue} />
    <Button kind="primary" disabled={busy || !!issue} onClick={() => {
      void dispatch({ type: 'sports-train', ...(focus && { focus }) }).then((saved) => { if (saved) close(); });
    }}>Train</Button>
  </DetailDialog>;
}

export function FootballPlayerDetails({ life, contract, squadOnly = false }: { life: Life; contract: SportsContract; squadOnly?: boolean }) {
  const participation = sportsParticipation(life, contract.sport);
  const profile = footballPlayerProfile(life, contract, participation.status);
  return <>
    {squadOnly ? <p>{squadRoleDescription[profile.role]}</p> : <PageMeter label="Overall Rating" value={profile.overall} />}
    <PageMeter label="Manager Trust" value={profile.trust} />
    {squadOnly ? <>
      <PageMeter label="Physical Readiness" value={profile.fitness} />
      <Rows items={[{ label: 'Availability', value: participation.issue ?? 'Available for selection' }]} />
    </> : <>
      <PageMeter label="Football Reputation" value={profile.reputation} />
      <PageMeter label="Physical Readiness" value={profile.fitness} />
      <Rows items={[
        { label: 'Age', value: life.character.age },
        { label: 'Position', value: footballPositionLabel(profile.position) },
        { label: 'Squad role', value: squadRoleLabels[profile.role] },
        { label: 'Availability', value: participation.issue ?? 'Available for selection' },
        { label: 'Estimated club valuation', value: money(footballMarketValue(life, contract)) },
      ]} />
      <details className="catalog-history">
        <summary>Technical Attributes</summary>
        <section className="detail-bond" aria-label="Position-specific technical attributes">
          {positionAttributes(profile.position).map((id) => <PageMeter key={id} label={technicalLabels[id]} value={profile.attributes[id]} />)}
        </section>
      </details>
    </>}
  </>;
}

export const footballMatchRating = (rating?: number) => rating === undefined ? '—' : (rating / 10).toFixed(1);

export function footballSeasonHeadline(stats?: FootballSeasonStats) {
  if (!stats) return 'Detailed statistics unavailable';
  return stats.position === 'GK' ? `${stats.appearances} apps · ${stats.cleanSheets} clean sheets` :
    `${stats.appearances} apps · ${stats.goals} goals · ${stats.assists} assists`;
}

export function FootballSeasonDetails({ stats, leagueName }: { stats: FootballSeasonStats; leagueName: string }) {
  return <>
    <Rows items={[
      { label: 'Position', value: footballPositionLabel(stats.position) },
      { label: 'Squad role', value: squadRoleLabels[stats.role] },
      ...(stats.nextRole !== stats.role ? [{ label: 'Manager’s next assessment', value: squadRoleLabels[stats.nextRole] }] : []),
      { label: 'Appearances', value: `${stats.appearances} of ${stats.fixtures}` },
      { label: 'Starts', value: stats.starts },
      { label: 'Minutes played', value: stats.minutes },
      { label: 'Average match rating', value: footballMatchRating(stats.rating) },
      ...(stats.position === 'GK' ? [{ label: 'Saves', value: stats.saves }, { label: 'Goals conceded', value: stats.conceded }] :
        [{ label: 'Goals', value: stats.goals }, { label: 'Assists', value: stats.assists }]),
      ...(tracksCleanSheets(stats.position) ? [{ label: 'Clean sheets', value: stats.cleanSheets }] : []),
      { label: 'Yellow cards', value: stats.yellows },
      { label: 'Red cards', value: stats.reds },
      { label: leagueName, value: stats.finish === 1 ? `Champions · 1 of ${stats.leagueTeams}` : `${stats.finish} of ${stats.leagueTeams}` },
    ]} />
    <PageMeter label="Team Performance" value={stats.teamPerformance} />
    <PageMeter label="Season Overall" value={stats.overall} />
    <PageMeter label="Manager Trust" value={stats.trust} />
    <PageMeter label="Football Reputation" value={stats.reputation} />
  </>;
}

function ContractOfferDialog({ life, offer, close, go }: { life: Life; offer: FootballMarketOffer; close: () => void; go: Navigate }) {
  const { dispatch, busy, problem } = useGame();
  const [choosingTerms, showTerms] = useState(false);
  const [members, setMembers] = useState<string[]>([]);
  const club = footballClub(offer.organization)!;
  const league = footballLeague(club.league)!;
  const issue = footballMarketOfferIssue(life, offer, members);
  const moving = life.character.city !== club.city;
  const foreign = countryOf(life.character.city) !== club.country;
  const move = foreign ? foreignFootballMove(life, club, offer.release ? offer.sourceStart : undefined, members) : undefined;
  const duration = offer.end - offer.start;
  const outlook = footballPlayerProfile(life, offer).role;
  const submit = (action: Action, accepted = false) => void dispatch(action).then((saved) => {
    if (!saved) return;
    close();
    if (accepted) go('football-career');
  });
  const respond = (accept: boolean) => submit({
    type: 'football-market-offer', offer: offer.id, revision: footballOfferRevision(offer), accept, ...(foreign && { members }),
  }, accept);
  return <DetailDialog title={choosingTerms ? `Negotiate with ${club.name}` : `${club.name} Contract Offer`}
    description={choosingTerms ? 'You can make one request. The club may revise its terms, keep the offer, or withdraw it.' :
      foreign ? `This offer requires a valid move to ${club.city}, ${club.countryName}. Vehicles stay in your current country.` :
        moving ? `Accepting means moving to rented housing in ${club.city} before your new contract begins.` :
        `This offer starts in ${offer.start}, after the previous season’s settlement.`}
    mode="decision" eventCategory="Professional Sports" titleIcon={<Icon name={football.icon} />}
    dismissDisabled={busy} onDismiss={close}>
    <Rows items={[
      { label: 'League', value: `${league.name} · ${league.division}` },
      { label: 'Location', value: `${club.city}, ${club.countryName}` },
      { label: 'Position', value: footballPositionLabel(footballContractPosition(life, offer)) },
      { label: 'Annual salary', value: money(offer.salary) },
      { label: 'Term', value: `${duration} ${duration === 1 ? 'year' : 'years'}` },
      ...(offer.kind === 'transfer' ? [{ label: 'Estimated squad role', value: squadRoleLabels[outlook] }] : []),
      ...(moving && !foreign ? [{ label: 'Relocation cost', value: money(relocationQuote(life, club.city)) }] : []),
      ...(move?.quote ? [
        { label: 'Relocation cost', value: money(move.quote.total) },
        { label: 'Residency approval', value: move.application?.pathway ?? (move.sponsored ? 'Club-sponsored work permit' : 'Approved') },
        { label: 'Housing', value: move.quote.housing ? 'Move into your existing home' : 'Rent a home in the destination' },
        { label: 'Pets moving', value: move.quote.pets.selected.length },
      ] : []),
      ...(offer.release ? [{ label: 'Current contract', value: 'The clubs agreed to a release at the season boundary.' }] : []),
    ]} />
    {!!move?.quote?.family.length && <fieldset className="field-grid">
      <legend>Family members moving with you</legend>
      {move.quote.family.map(({ person, reason }) => <label key={person.id}>
        <input type="checkbox" checked={members.includes(person.id)} disabled={busy || !!reason} onChange={(event) => {
          const checked = event.target.checked;
          setMembers((current) => checked ? [...current, person.id] : current.filter((id) => id !== person.id));
        }} />
        {person.name}{reason ? ` · ${reason}` : ''}
      </label>)}
    </fieldset>}
    <Feedback error={problem ?? issue} />
    {choosingTerms ? <div className="popup-actions">
      <Button disabled={busy || !!issue} onClick={() => submit({ type: 'sports-negotiate', offer: offer.id, revision: 0, request: 'salary', members })}>Request Higher Salary</Button>
      {footballContractDurations.filter((years) => years !== duration).map((years) =>
        <Button key={years} disabled={busy || !!issue} onClick={() => submit({ type: 'sports-negotiate', offer: offer.id, revision: 0, request: 'duration', years, members })}>
          Request {years}-Year Term
        </Button>)}
      <Button kind="plain" disabled={busy} onClick={() => showTerms(false)}>Back to Offer</Button>
    </div> : <div className="popup-actions">
      <Button kind="primary" disabled={busy || !!issue} onClick={() => respond(true)}>Accept Offer</Button>
      {!offer.negotiated && <Button disabled={busy || !!issue} onClick={() => showTerms(true)}>Negotiate Terms</Button>}
      <Button kind="plain" disabled={busy} onClick={() => respond(false)}>Decline Offer</Button>
    </div>}
  </DetailDialog>;
}

export function FootballTransfersPage({ life, go }: { life: Life; go: Navigate }) {
  const { clearMessage } = useGame();
  const [selected, choose] = useState<string>();
  const market = life.sports?.market;
  const offers = market?.year === life.year ? market.offers : [];
  const interest = market?.year === life.year ? market.interest : [];
  const selection = offers.find((offer) => offer.id === selected);
  const available = canOpenCatalogDetails(life);
  return <>
    <FlatDirectory label="Football contract offers">
      {offers.map((offer) => {
        const club = footballClub(offer.organization)!;
        const league = footballLeague(club.league)!;
        return <MenuRow key={offer.id} title={club.name} icon={offer.kind === 'renewal' ? 'files' : football.icon} opensDialog disabled={!available}
          detail={`${offer.kind === 'renewal' ? 'Renewal' : countryOf(life.character.city) === club.country ? 'Domestic transfer' : 'International transfer'} · ${club.city} · ${league.name} · ${offer.end - offer.start} yr`}
          value={`${money(offer.salary)}/yr`} onClick={() => { clearMessage(); choose(offer.id); }} />;
      })}
      {!offers.length && <p className="play-empty">No contract offers this season.</p>}
    </FlatDirectory>
    {!!interest.length && <FlatDirectory label="Club interest">
      {interest.map(({ organization }) => {
        const club = footballClub(organization)!;
        return <MenuRow key={organization} icon="search" title={club.name} detail={`${club.city} · Monitoring, no offer`} />;
      })}
    </FlatDirectory>}
    {selection && available && <ContractOfferDialog key={`${selection.id}:${footballOfferRevision(selection)}`}
      life={life} offer={selection} close={() => choose(undefined)} go={go} />}
  </>;
}
