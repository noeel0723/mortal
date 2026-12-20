import { useState } from 'react';
import { basketballPlayoffStageLabels } from '../src/data/basketballCompetitions';
import {
  basketballLeague, basketballPositionIds, basketballPositionLabel, basketballTeam,
  cityBasketballTeams, countryBasketballLeagues, draftLeagueForCountry,
} from '../src/data/basketballWorld';
import type { BasketballPosition, BasketballTeam } from '../src/data/basketballWorld';
import { countryOf } from '../src/data/geography';
import { professionalSports } from '../src/data/professionalSports';
import {
  basketballAttributeLabels, basketballContractPosition, basketballPlayerProfile, basketballPositionIssue, basketballReadiness,
  basketballRecruitment, basketballRoleLabels, basketballSalaryRange, basketballTrainingIssue,
  basketballTrainingLabels, basketballTrainingSessions,
} from '../src/engine/basketballCareer';
import {
  basketballContractDurations, basketballDraftIssue, basketballMarketOfferIssue, basketballMarketStanding,
  basketballOfferRevision, basketballTradeRequestIssue, foreignBasketballMove,
} from '../src/engine/basketballContracts';
import {
  basketballDevelopmentSummary, basketballEvaluationLabels, basketballInterest, basketballInterestLabels,
  basketballYouthEndLabels, basketballYouthSessions, basketballYouthTrainingIssue, basketballYouthTryoutIssue,
} from '../src/engine/basketballDevelopment';
import { activeBasketballInjury } from '../src/engine/basketballInjury';
import { relocationQuote } from '../src/engine/relocation';
import { isSchoolStage } from '../src/engine/school';
import { sportsEntryIssues, sportsParticipation, sportsTrialIssue } from '../src/engine/sportsCareer';
import {
  basketballAttributes, basketballTrainingFocuses, currentSportContract, isSportRetired, sportsTrainingLimit,
} from '../src/engine/sportsTypes';
import type { BasketballMarketOffer, BasketballSeasonStats, BasketballTrainingFocus, SportsSeason } from '../src/engine/sportsTypes';
import type { Action, Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow, PageMeter, PrimaryCatalog } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

const basketball = professionalSports.basketball;
const availabilityLabels = { available: 'Played', medical: 'Medical leave', unavailable: 'Unavailable' } as const;
const contractEnd = { expired: 'Contract expired', left: 'Left the team', retired: 'Retired', died: 'Death', transferred: 'Transferred' } as const;
const roleDescriptions = {
  reserve: 'You provide depth off the bench with limited minutes.',
  rotation: 'You see regular bench minutes and compete for a starting spot.',
  starter: 'You are expected to start most games when available.',
  'key-player': 'The offense and lineup lean heavily on your nightly production.',
} as const;

const perGame = (total: number, games: number) => games > 0 ? (total / games).toFixed(1) : '0.0';
const pct = (made: number, att: number) => att > 0 ? `${((made / att) * 100).toFixed(1)}%` : '—';
const formatRating = (rating?: number) => rating === undefined ? '—' : (rating / 10).toFixed(1);

function BasketballPositionDialog({ life, close }: { life: Life; close: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const current = life.sports?.basketball?.position;
  const [position, choose] = useState<BasketballPosition | ''>(current ?? '');
  const issue = basketballPositionIssue(life);
  return <DetailDialog title="Choose Position"
    description="Select your preferred basketball position for future tryouts. Teams evaluate positional fit alongside readiness."
    eventCategory="Professional Sports" titleIcon={<Icon name={basketball.icon} />} mode="selection" dismissDisabled={busy} onDismiss={close}>
    <label className="gift-picker">Preferred position
      <select value={position} disabled={busy} onChange={(event) => {
        const next = basketballPositionIds.find((id) => id === event.target.value);
        if (next) choose(next);
      }}>
        <option value="" disabled>Choose a position</option>
        {basketballPositionIds.map((id) => <option key={id} value={id}>{basketballPositionLabel(id)}</option>)}
      </select>
    </label>
    <Feedback error={problem ?? issue} />
    <Button kind="primary" disabled={busy || !!issue || !position || position === current} onClick={() => {
      if (position) void dispatch({ type: 'basketball-position', position }).then((saved) => { if (saved) close(); });
    }}>Save Position</Button>
  </DetailDialog>;
}

function BasketballTrainingDialog({ life, close }: { life: Life; close: () => void }) {
  const { dispatch, busy, problem } = useGame();
  const participation = sportsParticipation(life, 'basketball');
  const [focus, choose] = useState<BasketballTrainingFocus | ''>('');
  const issue = basketballTrainingIssue(life, participation.issue);
  return <DetailDialog title="Team Training" mode="selection" eventCategory="Professional Sports" titleIcon={<Icon name="fitness" />}
    description="Choose a focus for this session. Training uses your shared annual Basketball practice budget."
    dismissDisabled={busy} onDismiss={close}>
    <label className="gift-picker">Training focus
      <select value={focus} disabled={busy} onChange={(event) => {
        choose(basketballTrainingFocuses.find((id) => id === event.target.value) ?? '');
      }}>
        <option value="">General Training</option>
        {basketballTrainingFocuses.map((id) => <option key={id} value={id}>{basketballTrainingLabels[id]}</option>)}
      </select>
    </label>
    <Feedback error={problem ?? issue} />
    <Button kind="primary" disabled={busy || !!issue} onClick={() => {
      void dispatch({ type: 'basketball-train', ...(focus && { focus }) }).then((saved) => { if (saved) close(); });
    }}>Train</Button>
  </DetailDialog>;
}

export function BasketballTeamDialog({ life, team, close, tryout = false }: {
  life: Life; team: BasketballTeam; close: () => void; tryout?: boolean;
}) {
  const { busy, dispatch, problem } = useGame();
  const league = basketballLeague(team.league)!;
  const evaluation = basketballRecruitment(life, team);
  const issue = sportsTrialIssue(life, 'basketball', team.id);
  const interest = basketballInterest(life, team.id);
  const local = life.character.city === team.city;
  const salary = local ? basketballSalaryRange(life, team) : team.salary;
  return <DetailDialog title={tryout ? `Tryout with ${team.name}` : team.name}
    description={tryout
      ? 'You can attend one professional basketball tryout per year. A strong workout may earn a full-time contract offer.'
      : `${team.name} competes in ${league.name} and is based in ${team.city}, ${team.countryName}.`}
    eventCategory="Professional Sports" titleIcon={<Icon name={basketball.icon} />} mode={tryout ? 'confirmation' : 'details'}
    dismissDisabled={busy} onDismiss={close}>
    <Rows items={[
      { label: 'League', value: `${league.name} · ${league.division}` },
      ...(tryout ? [{ label: 'Tryout position', value: basketballPositionLabel(evaluation.position) }] : [
        { label: 'Team reputation', value: `${team.reputation}/100` },
        { label: 'Team strength', value: `${team.strength}/100` },
        { label: 'Youth program quality', value: `${team.youth}/100` },
        { label: 'League reputation', value: `${league.reputation}/100` },
        { label: 'Regular season', value: `${league.teamsCount} teams · ${league.games} games` },
      ]),
      { label: local ? 'Estimated annual salary' : 'Base annual salary', value: `${money(salary.min)}–${money(salary.max)}` },
      { label: 'Recruitment target', value: `${evaluation.threshold}/100 · Seeking ${evaluation.need}` },
      { label: 'Your readiness', value: `${evaluation.rating}/100` },
      ...(interest ? [{ label: 'Scouting', value: basketballInterestLabels[interest] }] : []),
      ...(!tryout ? [{ label: 'Eligibility', value: issue ?? 'Eligible for tryout' }] : []),
    ]} />
    {tryout && <>
      <Feedback error={problem ?? issue} />
      <Button kind="primary" disabled={busy || !!issue} onClick={() => {
        void dispatch({ type: 'sports-trial', sport: 'basketball', club: team.id }).then((saved) => { if (saved) close(); });
      }}>Attend Tryout</Button>
    </>}
  </DetailDialog>;
}

export function BasketballTeamsPage({ life, mode }: { life: Life; mode: 'browse' | 'tryouts' | 'scouting' }) {
  const { clearMessage } = useGame();
  const [selected, choose] = useState<BasketballTeam>();
  const { city } = life.character;
  const local = cityBasketballTeams(city);
  const report = life.sports?.basketball?.scouting;
  const available = canOpenCatalogDetails(life);
  const visible = mode === 'scouting' ? local.filter((team) => basketballInterest(life, team.id)) : local;
  const row = (team: BasketballTeam) => {
    const league = basketballLeague(team.league)!;
    const issue = mode === 'tryouts' ? sportsTrialIssue(life, 'basketball', team.id) : null;
    const interest = basketballInterest(life, team.id);
    return <MenuRow key={team.id} title={team.name} icon={basketball.icon} opensDialog
      detail={`${league.name} · ${team.city} · ${issue ?? (interest ? basketballInterestLabels[interest] : `Reputation ${team.reputation}/100`)}`}
      disabled={!available} onClick={() => { clearMessage(); choose(team); }} />;
  };
  return <>
    {mode === 'scouting' && !!report?.position && <p className="play-empty">
      Evaluated for {basketballPositionLabel(report.position)} in {report.year}.
    </p>}
    <FlatDirectory label={mode === 'scouting' ? 'Basketball scouting interest' : `Basketball teams in ${city}`}>
      {visible.map(row)}
      {!visible.length && <p className="play-empty">No basketball teams have shown scouting interest this year.</p>}
    </FlatDirectory>
    {mode === 'browse' && countryBasketballLeagues(countryOf(city)).map((league) => {
      const elsewhere = league.teams.map((id) => basketballTeam(id)!).filter((team) => team.city !== city);
      return elsewhere.length > 0 && <section key={league.id} aria-label={league.name}>
        <h2 className="school-section-title">{league.name} · {league.division}</h2>
        <FlatDirectory label={league.name}>{elsewhere.map(row)}</FlatDirectory>
      </section>;
    })}
    {selected && available && <BasketballTeamDialog life={life} team={selected} close={() => choose(undefined)}
      tryout={mode === 'tryouts' || (mode === 'scouting' && basketballInterest(life, selected.id) === 'invited')} />}
  </>;
}

export function BasketballYouthPage({ life, go, overview = false, fromOccupation = false }: {
  life: Life; go: Navigate; overview?: boolean; fromOccupation?: boolean;
}) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'profile' | 'progress' | 'position' | 'leave' | BasketballTeam>();
  const state = life.sports?.basketball;
  const preferred = state?.position;
  const active = state?.youth;
  const team = active && basketballTeam(active.team)!;
  const available = canOpenCatalogDetails(life);
  const positionIssue = basketballPositionIssue(life);
  const training = basketballYouthTrainingIssue(life);
  const sessions = basketballYouthSessions(life);
  const form = basketballReadiness(life);
  const status = active?.evaluation ? basketballEvaluationLabels[active.evaluation.result] : 'New member';
  const open = (value: typeof dialog) => { clearMessage(); show(value); };
  const close = () => show(undefined);
  const tryoutTeam = typeof dialog === 'object' ? dialog : undefined;
  const tryoutIssue = tryoutTeam && basketballYouthTryoutIssue(life, tryoutTeam);
  const historyOrigin = overview ? 'youth-overview' : fromOccupation ? 'basketball-youth~career' : 'basketball-youth';

  return <>
    {active && team ? <>
      <PrimaryCatalog label="Youth basketball program" icon={basketball.icon} title={`${team.name} Youth Program`}
        detail={status} opensDialog disabled={!available} onClick={() => open('profile')}>
        <PageMeter label="Development" value={active.rating} />
      </PrimaryCatalog>
      <FlatDirectory label="Youth basketball actions">
        <MenuRow title="Youth Training" icon="fitness" detail={training ?? `${sessions} of ${basketball.youth.trainingLimit} sessions this year`}
          disabled={busy || !!training} onClick={() => void dispatch({ type: 'basketball-youth-train' })} />
        <MenuRow title="Development Progress" icon="stats" opensDialog disabled={!available} onClick={() => open('progress')} />
        <MenuRow title="Choose Position" icon="person" opensDialog disabled={!!positionIssue}
          detail={positionIssue ?? (preferred ? basketballPositionLabel(preferred) : 'Choose your preferred position')}
          onClick={() => open('position')} />
        {overview && <>
          <MenuRow title="Develop Basketball Skill" icon="study" chevron onClick={() => go('skill', 'basketball~basketball-career')} />
          <MenuRow title="Professional Teams" icon="world" chevron onClick={() => go('basketball-teams')} />
          {life.character.age >= basketball.scouting.minAge &&
            <MenuRow title="Scouting & Recruitment" icon="search" chevron onClick={() => go('basketball-teams', 'scouting')} />}
        </>}
        <MenuRow title="Leave Program" icon="exit" opensDialog disabled={!available || busy} onClick={() => open('leave')} />
      </FlatDirectory>
    </> : <FlatDirectory label="Local youth basketball programs">
      {cityBasketballTeams(life.character.city).map((candidate) => <MenuRow key={candidate.id} icon={basketball.icon}
        title={`${candidate.name} Youth Program`} detail={basketballYouthTryoutIssue(life, candidate) ?? `Program quality ${candidate.youth}/100 · Tryout available`}
        opensDialog disabled={!available} onClick={() => open(candidate)} />)}
    </FlatDirectory>}
    {!!state?.youthHistory?.length && <FlatDirectory label="Youth basketball records">
      <MenuRow title="Youth Program History" icon="history" chevron onClick={() => go('basketball-history', historyOrigin)} />
    </FlatDirectory>}
    {available && tryoutTeam && <DetailDialog title={`${tryoutTeam.name} Youth Tryout`}
      description={`Attend a youth tryout in ${tryoutTeam.city}. Youth development runs alongside school. One youth tryout per year.`}
      eventCategory="Professional Sports" titleIcon={<Icon name={basketball.icon} />} mode="confirmation" dismissDisabled={busy} onDismiss={close}>
      <Rows items={[
        { label: 'Program quality', value: `${tryoutTeam.youth}/100` },
        { label: 'Eligible ages', value: `${basketball.youth.minAge}–${basketball.youth.maxAge}` },
        { label: 'Minimum Basketball skill', value: `${basketball.youth.minimumSkill}%` },
      ]} />
      <Feedback error={problem ?? tryoutIssue} />
      <Button kind="primary" disabled={busy || !!tryoutIssue} onClick={() => {
        void dispatch({ type: 'basketball-youth-tryout', team: tryoutTeam.id }).then((saved) => { if (saved) close(); });
      }}>Attend Youth Tryout</Button>
    </DetailDialog>}
    {available && active && team && (dialog === 'profile' || dialog === 'progress') && <DetailDialog
      title={dialog === 'profile' ? `${team.name} Youth Program` : 'Development Progress'}
      description={dialog === 'profile' ? `Youth basketball development in ${team.city} alongside your school studies.` :
        'Evaluations reflect your basketball fundamentals, training participation, discipline, health, and competition experience.'}
      mode="details" eventCategory="Professional Sports" titleIcon={<Icon name={basketball.icon} />} onDismiss={close}>
      {dialog === 'profile' ? <Rows items={[
        { label: 'Organization', value: team.name },
        { label: 'Joined', value: active.joined },
        { label: 'Years of participation', value: Math.max(1, life.year - active.joined + 1) },
        { label: 'Program quality', value: `${team.youth}/100` },
        { label: 'Coach evaluation', value: status },
      ]} /> : <>
        <PageMeter label="Development" value={active.rating} />
        <PageMeter label="Basketball skill" value={form.skill} />
        <Rows items={[
          { label: 'Years of participation', value: Math.max(1, life.year - active.joined + 1) },
          { label: 'Sessions this year', value: `${sessions} of ${basketball.youth.trainingLimit}` },
          { label: 'Coach evaluation', value: status },
        ]} />
        {active.evaluation?.warnings === 1 && <Feedback notice="Continued low participation or stalled progress may result in release." />}
      </>}
    </DetailDialog>}
    {available && dialog === 'position' && <BasketballPositionDialog life={life} close={close} />}
    {available && team && dialog === 'leave' && <DetailDialog title="Leave Youth Program"
      description={`Leave the ${team.name} youth basketball program. Your school enrollment and Basketball skill progress remain intact.`}
      eventCategory="Professional Sports" titleIcon={<Icon name="exit" />} mode="confirmation" dismissDisabled={busy} onDismiss={close}>
      <Feedback error={problem} />
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'basketball-youth-leave' }).then((saved) => { if (saved) close(); });
      }}>Leave Program</Button>
    </DetailDialog>}
  </>;
}

function BasketballSeasonDetails({ stats, leagueName }: { stats: BasketballSeasonStats; leagueName: string }) {
  const hasTeamResult = stats.teamWins !== undefined && stats.teamLosses !== undefined &&
    stats.finish !== undefined && stats.leagueTeams !== undefined;
  const winPct = hasTeamResult && stats.games > 0 ? (stats.teamWins! / stats.games).toFixed(3).replace(/^0/, '') : undefined;
  return <>
    <Rows items={[
      { label: 'League', value: leagueName },
      ...(hasTeamResult ? [{ label: 'Team record', value: `${stats.teamWins}–${stats.teamLosses} (${winPct}) · ${stats.finish} of ${stats.leagueTeams}` }] : []),
      { label: 'Position', value: basketballPositionLabel(stats.position) },
      { label: 'Team role', value: basketballRoleLabels[stats.role] },
      ...(stats.nextRole !== stats.role ? [{ label: 'Coach’s next assessment', value: basketballRoleLabels[stats.nextRole] }] : []),
      { label: 'Games played / started', value: `${stats.played} of ${stats.games} (${stats.started} starts)` },
      { label: 'Minutes', value: `${stats.minutes} (${perGame(stats.minutes, stats.played)}/g)` },
      { label: 'Points', value: `${stats.points} (${perGame(stats.points, stats.played)} PPG)` },
      { label: 'Rebounds', value: `${stats.rebounds} (${perGame(stats.rebounds, stats.played)} RPG)` },
      { label: 'Assists', value: `${stats.assists} (${perGame(stats.assists, stats.played)} APG)` },
      { label: 'Steals / Blocks', value: `${stats.steals} (${perGame(stats.steals, stats.played)}) / ${stats.blocks} (${perGame(stats.blocks, stats.played)})` },
      { label: 'Turnovers', value: `${stats.turnovers} (${perGame(stats.turnovers, stats.played)}/g)` },
      { label: 'Field goals', value: `${stats.fgm}/${stats.fga} (${pct(stats.fgm, stats.fga)})` },
      { label: 'Three-pointers', value: `${stats.tpm}/${stats.tpa} (${pct(stats.tpm, stats.tpa)})` },
      { label: 'Free throws', value: `${stats.ftm}/${stats.fta} (${pct(stats.ftm, stats.fta)})` },
      { label: 'Average rating', value: formatRating(stats.rating) },
    ]} />
    <PageMeter label="Season Overall" value={stats.overall} />
    <PageMeter label="Coach Trust" value={stats.trust} />
    <PageMeter label="Basketball Reputation" value={stats.reputation} />
  </>;
}

function BasketballMarketOfferDialog({ life, offer, close, go }: {
  life: Life; offer: BasketballMarketOffer; close: () => void; go: Navigate;
}) {
  const { dispatch, busy, problem } = useGame();
  const [choosingTerms, showTerms] = useState(false);
  const [members, setMembers] = useState<string[]>([]);
  const team = basketballTeam(offer.organization)!;
  const league = basketballLeague(team.league)!;
  const participation = sportsParticipation(life, 'basketball');
  const issue = basketballMarketOfferIssue(life, offer, participation.issue, members);
  const moving = life.character.city !== team.city;
  const foreign = countryOf(life.character.city) !== team.country;
  const move = foreign ? foreignBasketballMove(life, team, offer.release ? offer.sourceStart : undefined, members) : undefined;
  const duration = offer.end - offer.start;
  const outlook = basketballPlayerProfile(life, offer).role;
  const submit = (action: Action, accepted = false) => void dispatch(action).then((saved) => {
    if (!saved) return;
    close();
    if (accepted) go('basketball-career');
  });
  const respond = (accept: boolean) => submit({
    type: 'basketball-market-offer', offer: offer.id, revision: basketballOfferRevision(offer), accept, ...(foreign && { members }),
  }, accept);
  return <DetailDialog
    title={choosingTerms ? `Negotiate with ${team.name}` : offer.kind === 'trade' ? `${team.name} Trade Proposal` :
      offer.kind === 'international' ? `${team.name} Overseas Offer` : `${team.name} Contract Offer`}
    description={choosingTerms
      ? 'You can make one request. The team may revise its terms, hold firm, or withdraw the offer.'
      : foreign
        ? `This overseas offer requires an approved move to ${team.city}, ${team.countryName}. Vehicles remain in your current country.`
        : moving
          ? `Accepting moves you to rented housing in ${team.city} before your new contract begins.`
          : `This offer begins in ${offer.start} under your current domestic residency.`}
    mode="decision" eventCategory="Professional Sports" titleIcon={<Icon name={basketball.icon} />}
    dismissDisabled={busy} onDismiss={close}>
    <Rows items={[
      { label: 'League', value: `${league.name} · ${league.division}` },
      { label: 'Location', value: `${team.city}, ${team.countryName}` },
      { label: 'Position', value: basketballPositionLabel(basketballContractPosition(life, offer)) },
      { label: 'Annual salary', value: money(offer.salary) },
      { label: 'Term', value: `${duration} ${duration === 1 ? 'year' : 'years'}` },
      ...(offer.kind !== 'renewal' ? [{ label: 'Estimated team role', value: basketballRoleLabels[outlook] }] : []),
      ...(moving && !foreign ? [{ label: 'Relocation cost', value: money(relocationQuote(life, team.city)) }] : []),
      ...(move?.quote ? [
        { label: 'Relocation cost', value: money(move.quote.total) },
        { label: 'Residency approval', value: move.application?.pathway ?? (move.sponsored ? 'Club-sponsored work permit' : 'Approved') },
        { label: 'Housing', value: move.quote.housing ? 'Move into your existing home' : 'Rent a home in the destination' },
        { label: 'Pets moving', value: move.quote.pets.selected.length },
      ] : []),
      ...(offer.release ? [{ label: 'Current contract', value: foreign ? 'Team-approved international release at the season boundary.' : 'Team-approved domestic trade at the season boundary.' }] : []),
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
      <Button disabled={busy || !!issue} onClick={() => submit({ type: 'basketball-negotiate', offer: offer.id, revision: 0, request: 'salary', ...(foreign && { members }) })}>
        Request Higher Salary
      </Button>
      {basketballContractDurations.filter((years) => years !== duration).map((years) =>
        <Button key={years} disabled={busy || !!issue} onClick={() => submit({ type: 'basketball-negotiate', offer: offer.id, revision: 0, request: 'duration', years, ...(foreign && { members }) })}>
          Request {years}-Year Term
        </Button>)}
      <Button kind="plain" disabled={busy} onClick={() => showTerms(false)}>Back to Offer</Button>
    </div> : <div className="popup-actions">
      <Button kind="primary" disabled={busy || !!issue} onClick={() => respond(true)}>
        {offer.kind === 'trade' ? 'Accept Trade' : 'Accept Offer'}
      </Button>
      {!offer.negotiated && <Button disabled={busy || !!issue} onClick={() => showTerms(true)}>Negotiate Terms</Button>}
      <Button kind="plain" disabled={busy} onClick={() => respond(false)}>
        {offer.kind === 'trade' ? 'Decline Trade' : 'Decline Offer'}
      </Button>
    </div>}
  </DetailDialog>;
}

export function BasketballMarketPage({ life, go }: { life: Life; go: Navigate }) {
  const { clearMessage } = useGame();
  const [selected, choose] = useState<string>();
  const market = life.sports?.basketball?.market;
  const offers = market?.year === life.year ? market.offers : [];
  const interest = market?.year === life.year ? market.interest : [];
  const selection = offers.find((offer) => offer.id === selected);
  const available = canOpenCatalogDetails(life);
  return <>
    <FlatDirectory label="Basketball contract offers">
      {offers.map((offer) => {
        const team = basketballTeam(offer.organization)!;
        const league = basketballLeague(team.league)!;
        const kindLabel = offer.kind === 'renewal' ? 'Renewal' : offer.kind === 'trade' ? 'Domestic trade' :
          offer.kind === 'international' ? (offer.release ? 'International transfer' : 'Overseas free agency') : 'Free agency';
        return <MenuRow key={offer.id} title={team.name} icon={offer.kind === 'renewal' ? 'files' : basketball.icon} opensDialog disabled={!available}
          detail={`${kindLabel} · ${team.city}, ${team.countryName} · ${league.name} · ${offer.end - offer.start} yr`}
          value={`${money(offer.salary)}/yr`} onClick={() => { clearMessage(); choose(offer.id); }} />;
      })}
      {!offers.length && <p className="play-empty">No basketball offers available this season.</p>}
    </FlatDirectory>
    {!!interest.length && <FlatDirectory label="Team interest">
      {interest.map(({ organization }) => {
        const team = basketballTeam(organization)!;
        return <MenuRow key={organization} icon="search" title={team.name} detail={`${team.city}, ${team.countryName} · Monitoring, no offer`} />;
      })}
    </FlatDirectory>}
    {selection && available && <BasketballMarketOfferDialog key={`${selection.id}:${basketballOfferRevision(selection)}`}
      life={life} offer={selection} close={() => choose(undefined)} go={go} />}
  </>;
}

export function BasketballCareerPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'profile' | 'team' | 'position' | 'contract' | 'training' | 'role' | 'draft' | 'trade-req' | 'leave' | 'retire'>();
  const career = life.sports;
  const contract = currentSportContract(life, 'basketball');
  if (career?.basketball?.youth) return <BasketballYouthPage life={life} go={go} overview />;
  const team = contract && basketballTeam(contract.organization)!;
  const league = team && basketballLeague(team.league)!;
  const summary = basketballDevelopmentSummary(life);
  const form = basketballReadiness(life);
  const participation = contract && sportsParticipation(life, 'basketball');
  const tryoutOpen = cityBasketballTeams(life.character.city).some((item) => !sportsTrialIssue(life, 'basketball', item.id));
  const entryIssues = sportsEntryIssues(life, 'basketball');
  const trainingIssue = basketballTrainingIssue(life, participation?.issue);
  const sessions = basketballTrainingSessions(life);
  const basketContracts = career?.contracts.filter((c) => c.sport === 'basketball') ?? [];
  const basketSeasons = career?.seasons.filter((s) => s.basketball) ?? [];
  const youthHistory = career?.basketball?.youthHistory ?? [];
  const retired = isSportRetired(life, 'basketball');
  const hasProHistory = basketContracts.length > 0;
  const hasHistory = hasProHistory || youthHistory.length > 0;
  const stage = retired ? 'Retired athlete' : hasProHistory ? 'Free agent' : summary.activeIsCampus ? 'University player' :
    summary.graduate ? 'Youth graduate' :
      summary.schoolYears || summary.competitions || summary.activeIsSchool ? 'Amateur athlete' :
        form.skill >= basketball.minimum.skill ? 'Developing athlete' : 'Recreational';
  const detailsAvailable = canOpenCatalogDetails(life);
  const actionOpen = !life.character.causeOfDeath && detailsAvailable;
  const { attributes, age } = life.character;
  const preferredPosition = career?.basketball?.position;
  const player = contract && basketballPlayerProfile(life, contract, participation?.status);
  const position = player?.position ?? preferredPosition;
  const positionIssue = basketballPositionIssue(life);
  const scoutingCount = career?.basketball?.scouting?.interests.length ?? 0;
  const marketOffers = career?.basketball?.market?.year === life.year ? career.basketball.market.offers.length : 0;
  const draftLeague = !contract && !hasProHistory ? draftLeagueForCountry(countryOf(life.character.city)) : undefined;
  const draftIssue = draftLeague ? basketballDraftIssue(life, entryIssues, draftLeague.id) : null;
  const tradeReqIssue = contract ? basketballTradeRequestIssue(life, participation?.issue) : null;
  const standing = hasProHistory ? basketballMarketStanding(life) : undefined;
  const canDevelop = !retired && life.career.retiredYear === null && !life.character.causeOfDeath;
  const showYouth = canDevelop && age >= basketball.youth.minAge && age <= basketball.youth.maxAge;
  const enrollment = life.academic.enrollment;
  const inSchool = !!enrollment && isSchoolStage(enrollment.level);
  const inHigherEd = !!enrollment && !isSchoolStage(enrollment.level);
  const showDialog = (value: typeof dialog) => { clearMessage(); show(value); };

  return <>
    <PrimaryCatalog label="Basketball profile" icon={basketball.icon} title={team?.name ?? basketball.name}
      detail={league ? `${league.name} · ${player!.position} · ${basketballRoleLabels[player!.role]}` : stage}
      value={player ? `OVR ${player.overall}` : undefined}
      opensDialog disabled={!detailsAvailable} onClick={() => showDialog('profile')}>
      {contract ? <PageMeter label="Performance" value={contract.performance} /> : <PageMeter label="Proficiency" value={form.skill} />}
    </PrimaryCatalog>
    <FlatDirectory label="Basketball career actions">
      {contract ? <>
        <MenuRow icon="fitness" title="Train" detail={trainingIssue ?? `${sessions} of ${sportsTrainingLimit} sessions this year`}
          opensDialog disabled={busy || !actionOpen || !!trainingIssue} onClick={() => showDialog('training')} />
        <MenuRow icon="classroom" title="Team Role" detail={player && basketballRoleLabels[player.role]}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('role')} />
        <MenuRow icon="basketball" title="Team Information" detail={participation?.issue ?? team?.city}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('team')} />
        <MenuRow icon="person" title="Coach & Teammates" detail="Interact with your head coach and teammates"
          chevron onClick={() => go('basketball-team')} />
        <MenuRow icon="files" title="View Contract" detail={`${money(contract.salary)}/year`}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('contract')} />
        <MenuRow icon="calendar" title="Season Statistics" detail={`${basketSeasons.length} seasons on record`}
          chevron onClick={() => go('basketball-history', 'seasons')} />
        <MenuRow icon="trophy" title="Competitions" detail="Standings, playoffs, and championships"
          chevron onClick={() => go('basketball-competitions')} />
        <MenuRow icon="files" title="Trades & Team Interest"
          detail={marketOffers ? `${marketOffers} ${marketOffers === 1 ? 'proposal' : 'proposals'} this season` : 'Review domestic and overseas interest'}
          chevron onClick={() => go('basketball-market')} />
        <MenuRow icon="world" title="Request Trade" detail={tradeReqIssue ?? 'Ask your team to explore a domestic trade.'}
          opensDialog disabled={busy || !actionOpen || !!tradeReqIssue} onClick={() => showDialog('trade-req')} />
      </> : null}
      <MenuRow icon="study" title={contract ? 'Basketball Skill Training' : 'Develop Basketball Skill'}
        detail={age < basketball.participationAge ? `Opens at age ${basketball.participationAge}.` : undefined}
        chevron onClick={() => go('skill', 'basketball~basketball-career')} />
      {!contract && inSchool && <MenuRow icon="school" title="School Basketball"
        detail={summary.activeIsSchool ? `Active · Performance ${summary.clubPerformance}%` : 'Join or manage basketball through your school activities.'}
        chevron onClick={() => go('education', 'basketball-career')} />}
      {!contract && inHigherEd && <MenuRow icon="university" title="University Basketball"
        detail={summary.activeIsCampus ? `Active · Performance ${summary.clubPerformance}%` : 'Explore campus basketball and athletic scholarships.'}
        chevron onClick={() => go('education', 'basketball-career')} />}
      {!contract && showYouth && <MenuRow icon="school" title="Youth Development"
        detail={`Local youth programs for ages ${basketball.youth.minAge}–${basketball.youth.maxAge}`}
        chevron onClick={() => go('basketball-youth')} />}
      {!contract && canDevelop && age >= basketball.participationAge && <MenuRow icon="person" title="Choose Position"
        detail={positionIssue ?? (preferredPosition ? basketballPositionLabel(preferredPosition) : 'Choose your preferred position')}
        opensDialog disabled={busy || !!positionIssue} onClick={() => showDialog('position')} />}
      {!contract && <>
        {canDevelop && age >= basketball.scouting.minAge && <MenuRow icon="search" title="Scouting & Recruitment"
          detail={scoutingCount ? `${scoutingCount} local ${scoutingCount === 1 ? 'team' : 'teams'} following your development` : 'No current interest'}
          chevron onClick={() => go('basketball-teams', 'scouting')} />}
        {canDevelop && draftLeague && age >= basketball.entryAge && <MenuRow icon="trophy" title="Draft Opportunities"
          detail={draftIssue ?? `Declare for the ${draftLeague.name} Draft.`}
          opensDialog disabled={busy || !actionOpen || !!draftIssue} onClick={() => showDialog('draft')} />}
        {canDevelop && hasProHistory && <MenuRow icon="files" title="Contracts & Free Agency"
          detail={marketOffers ? `${marketOffers} ${marketOffers === 1 ? 'offer' : 'offers'} this season` : 'Review free-agent interest'}
          chevron onClick={() => go('basketball-market')} />}
        <MenuRow icon="world" title="Professional Teams" detail="Browse local teams and national leagues." chevron onClick={() => go('basketball-teams')} />
        {canDevelop && age >= basketball.entryAge && <MenuRow icon="basketball" title="Professional Tryouts"
          detail={tryoutOpen ? 'Choose a local team for your annual tryout.' : entryIssues[0] ?? 'Review local tryout eligibility.'}
          chevron onClick={() => go('basketball-teams', 'tryouts')} />}
      </>}
      {hasProHistory && <>
        {!contract && <MenuRow icon="trophy" title="Competitions" detail="Standings, playoffs, and championships"
          chevron onClick={() => go('basketball-competitions')} />}
        <MenuRow icon="world" title="National Team" detail="International eligibility, call-ups, and tournaments"
          chevron onClick={() => go('basketball-national')} />
        <MenuRow icon="star" title="Achievements" detail="Championships, seasonal awards, and medals"
          chevron onClick={() => go('basketball-achievements')} />
        <MenuRow icon="medical" title="Injuries & Recovery"
          detail={activeBasketballInjury(life)?.definition.name ?? 'No active basketball injury'}
          chevron onClick={() => go('basketball-injuries')} />
      </>}
      {hasHistory && <MenuRow icon="history" title="Basketball Career History" chevron onClick={() => go('basketball-history')} />}
      {contract && <MenuRow icon="exit" title="Leave Professional Basketball" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('leave')} />}
      {hasProHistory && !retired && <MenuRow icon="retire" title="Retire from Basketball" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('retire')} />}
    </FlatDirectory>
    {dialog === 'profile' && detailsAvailable && <DetailDialog mode="details" showCategory={false}
      title={team ? `${team.name} · Player Profile` : 'Basketball Readiness'} eventCategory="Professional Sports"
      titleIcon={<Icon name={basketball.icon} />}
      description={contract ? 'Review your current playing condition, role, and technical attributes.' : 'Review your readiness for professional basketball tryouts.'}
      onDismiss={() => show(undefined)}>
      <PageMeter label="Basketball Skill" value={form.skill} />
      {contract && player ? <>
        <PageMeter label="Overall Rating" value={player.overall} />
        <PageMeter label="Coach Trust" value={player.trust} />
        <PageMeter label="Basketball Reputation" value={player.reputation} />
        <PageMeter label="Physical Readiness" value={player.fitness} />
        <Rows items={[
          { label: 'Age', value: age },
          { label: 'Position', value: basketballPositionLabel(player.position) },
          { label: 'Team role', value: basketballRoleLabels[player.role] },
          ...(standing ? [{ label: 'Market standing', value: `${standing.label} · ${standing.range}` }] : []),
          { label: 'Availability', value: participation?.issue ?? 'Available for selection' },
        ]} />
        <details className="catalog-history">
          <summary>Technical Attributes</summary>
          <section className="detail-bond" aria-label="Basketball technical attributes">
            {basketballAttributes.map((id) => <PageMeter key={id} label={basketballAttributeLabels[id]} value={player.attributes[id]} />)}
          </section>
        </details>
      </> : <>
        <PageMeter label="Athleticism" value={attributes.athleticism} />
        <PageMeter label="Health" value={attributes.health} />
        <PageMeter label="Discipline" value={attributes.discipline} />
        <Rows items={[
          { label: 'Tryout availability', value: tryoutOpen ? 'Eligible with a local team' : entryIssues[0] ?? 'See team requirements' },
          { label: 'Preferred position', value: position ? basketballPositionLabel(position) : 'Unassigned' },
          ...(summary.graduate ? [{ label: 'Youth development completed', value: basketballTeam(summary.graduate.team)!.name }] : []),
          ...(summary.schoolYears > 0 ? [{ label: 'School basketball', value: `${summary.schoolYears} years` }] : []),
          ...(summary.campusYears > 0 ? [{ label: 'University basketball', value: `${summary.campusYears} years` }] : []),
          ...(summary.schoolAwards + summary.campusAwards > 0 ? [{ label: 'Basketball achievements', value: summary.schoolAwards + summary.campusAwards }] : []),
          ...(summary.competitions > 0 ? [{ label: 'Amateur competition records', value: summary.competitions }] : []),
        ]} />
        {entryIssues.length > 1 && <section className="detail-bond">
          <h3>Other Requirements</h3>
          <ul>{entryIssues.slice(1).map((issue) => <li key={issue}>{issue}</li>)}</ul>
        </section>}
      </>}
    </DetailDialog>}
    {dialog === 'training' && contract && actionOpen && <BasketballTrainingDialog life={life} close={() => show(undefined)} />}
    {dialog === 'role' && contract && player && detailsAvailable && <DetailDialog title={basketballRoleLabels[player.role]} mode="details"
      eventCategory="Professional Sports" titleIcon={<Icon name="classroom" />} onDismiss={() => show(undefined)}
      description="Playing time depends on your role, readiness, recent performance, and competition on the roster.">
      <p>{roleDescriptions[player.role]}</p>
      <PageMeter label="Coach Trust" value={player.trust} />
      <PageMeter label="Physical Readiness" value={player.fitness} />
      <Rows items={[{ label: 'Availability', value: participation?.issue ?? 'Available for selection' }]} />
    </DetailDialog>}
    {dialog === 'position' && actionOpen && <BasketballPositionDialog life={life} close={() => show(undefined)} />}
    {dialog === 'team' && team && detailsAvailable && <BasketballTeamDialog life={life} team={team} close={() => show(undefined)} />}
    {dialog === 'contract' && contract && team && league && player && detailsAvailable &&
      <DetailDialog title="Professional Contract" mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="files" />}
        description={`${team.name} pays your contract salary when the season closes on Age Up. Medical leave reduces pay, and legal unavailability suspends it.`}
        onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Sport', value: basketball.name },
          { label: 'Team', value: team.name },
          { label: 'League', value: `${league.name} · ${league.division}` },
          { label: 'Position', value: basketballPositionLabel(player.position) },
          { label: 'Annual salary', value: money(contract.salary) },
          { label: 'Contract term', value: `${contract.start}–${contract.end}` },
          { label: 'Remaining seasons', value: contract.end - life.year },
          { label: 'Career earnings', value: money(basketSeasons.reduce((sum, season) => sum + season.earnings, 0)) },
        ]} />
      </DetailDialog>}
    {dialog === 'draft' && draftLeague && actionOpen && <DetailDialog title={`${draftLeague.name} Draft`} mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name="trophy" />} dismissDisabled={busy}
      description={`Declare as a first-time prospect for the ${draftLeague.name} Draft. Selected players receive a rookie contract; undrafted players can still attend local tryouts.`}
      onDismiss={() => show(undefined)}>
      <Rows items={[
        { label: 'League', value: draftLeague.name },
        { label: 'Attempts', value: 'One per year' },
        { label: 'Preferred position', value: position ? basketballPositionLabel(position) : 'Evaluated by team need' },
      ]} />
      <Feedback error={problem ?? draftIssue} />
      <Button kind="primary" disabled={busy || !!draftIssue} onClick={() => {
        void dispatch({ type: 'basketball-draft', league: draftLeague.id }).then((saved) => { if (saved) show(undefined); });
      }}>Declare for Draft</Button>
    </DetailDialog>}
    {dialog === 'trade-req' && contract && team && actionOpen && <DetailDialog title="Request a Trade" mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name="world" />} dismissDisabled={busy}
      description={`Ask ${team.name} to explore a domestic trade. The team may open trade discussions or reject your request, which can lower coach trust.`}
      onDismiss={() => show(undefined)}>
      <Feedback error={problem ?? tradeReqIssue} />
      <Button kind="primary" disabled={busy || !!tradeReqIssue} onClick={() => {
        void dispatch({ type: 'basketball-trade-request' }).then((saved) => { if (saved) show(undefined); });
      }}>Request Trade</Button>
    </DetailDialog>}
    {(dialog === 'retire' || (dialog === 'leave' && contract && team)) && actionOpen && <DetailDialog
      title={dialog === 'retire' ? 'Retire from Basketball' : 'Leave Professional Basketball'} mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name={dialog === 'retire' ? 'retire' : 'exit'} />} dismissDisabled={busy}
      description={dialog === 'retire'
        ? (team ? `Retire from professional basketball and end your contract with ${team.name}. Your completed seasons remain on record.`
          : 'Retire from professional basketball as a free agent. Your completed records remain on file.')
        : `End your contract with ${team?.name}. You give up pay for the uncompleted season and can try out again in a future year.`}
      onDismiss={() => show(undefined)}>
      <Feedback error={problem} />
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'sports-leave', retire: dialog === 'retire', sport: 'basketball' }).then((saved) => { if (saved) show(undefined); });
      }}>{dialog === 'retire' ? 'Retire' : 'Leave Team'}</Button>
    </DetailDialog>}
  </>;
}

export function BasketballHistoryPage({ life, scope = 'all' }: { life: Life; scope?: 'all' | 'seasons' | 'youth' }) {
  const [selection, show] = useState<SportsSeason>();
  const career = life.sports;
  const contracts = career?.contracts.filter((c) => c.sport === 'basketball') ?? [];
  const seasons = career?.seasons.filter((s) => s.basketball) ?? [];
  const youthHistory = career?.basketball?.youthHistory ?? [];
  const debut = contracts[0];
  if (!career || (!debut && !youthHistory.length)) return <p className="play-empty">No professional basketball records yet.</p>;
  const stats = seasons.map((s) => s.basketball!);
  const totalGames = stats.reduce((sum, s) => sum + s.played, 0);
  const totalPoints = stats.reduce((sum, s) => sum + s.points, 0);
  const totalReb = stats.reduce((sum, s) => sum + s.rebounds, 0);
  const totalAst = stats.reduce((sum, s) => sum + s.assists, 0);
  const totalFgm = stats.reduce((sum, s) => sum + s.fgm, 0);
  const totalFga = stats.reduce((sum, s) => sum + s.fga, 0);
  const totalTpm = stats.reduce((sum, s) => sum + s.tpm, 0);
  const totalTpa = stats.reduce((sum, s) => sum + s.tpa, 0);
  const totalFtm = stats.reduce((sum, s) => sum + s.ftm, 0);
  const totalFta = stats.reduce((sum, s) => sum + s.fta, 0);
  const playoffStats = seasons.flatMap((s) => s.basketballCompetitions?.playoffs.played ? [s.basketballCompetitions.playoffs] : []);
  const playoffGames = playoffStats.reduce((sum, p) => sum + p.played, 0);
  const playoffPoints = playoffStats.reduce((sum, p) => sum + p.points, 0);
  const championships = seasons.reduce((sum, s) => sum + (s.basketballCompetitions?.achievements.filter((a) => a.title === 'champion').length ?? 0), 0);
  const awardsCount = seasons.reduce((sum, s) => sum + (s.basketballCompetitions?.achievements.filter((a) => a.category === 'award' || a.category === 'selection').length ?? 0), 0);
  const intlSeasons = career.basketball?.national?.seasons ?? [];
  const intlGames = intlSeasons.reduce((sum, s) => sum + s.records.reduce((n, r) => n + r.played, 0), 0);
  const intlMedals = intlSeasons.reduce((sum, s) => sum + s.achievements.filter((a) => a.category === 'medal').length, 0);
  const draft = career.basketball?.lastDraft;
  const draftSummary = draft
    ? draft.round === 'undrafted'
      ? `Undrafted (${draft.year})`
      : `${draft.round === 'first' ? 'First Round' : 'Second Round'} · ${draft.team ? basketballTeam(draft.team)?.name ?? draft.team : ''} (${draft.year})`
    : undefined;
  const teamNames = [...new Set(contracts.map(({ organization }) => basketballTeam(organization)!.name))];
  const selectedContract = selection && contracts.find(({ start }) => start === selection.contractStart);
  const selectedTeam = selectedContract && basketballTeam(selectedContract.organization);

  return <>
    {debut && scope === 'all' && <CatalogProfile life={life} label="Basketball career totals" title="Basketball Records" icon={basketball.icon}
      detail={`${seasons.length} seasons · ${totalGames} games${championships ? ` · ${championships}× Champion` : ''}`} category="Professional Sports"
      description="Review your professional basketball teams, earnings, and career totals."
      details={<Rows items={[
        { label: 'Professional debut', value: `${debut.start} · Age ${debut.start - life.character.birthYear}` },
        ...(draftSummary ? [{ label: 'Draft record', value: draftSummary }] : []),
        { label: 'Seasons on record', value: seasons.length },
        { label: 'Teams represented', value: teamNames.join(', ') },
        { label: 'Gross earnings received', value: money(seasons.reduce((sum, s) => sum + s.earnings, 0)) },
        ...(stats.length ? [
          { label: 'Regular season games', value: totalGames },
          { label: 'Points', value: `${totalPoints} (${perGame(totalPoints, totalGames)} PPG)` },
          { label: 'Rebounds', value: `${totalReb} (${perGame(totalReb, totalGames)} RPG)` },
          { label: 'Assists', value: `${totalAst} (${perGame(totalAst, totalGames)} APG)` },
          { label: 'Shooting splits', value: `${pct(totalFgm, totalFga)} FG · ${pct(totalTpm, totalTpa)} 3P · ${pct(totalFtm, totalFta)} FT` },
        ] : []),
        ...(playoffGames > 0 ? [{ label: 'Playoff career', value: `${playoffGames} GP · ${perGame(playoffPoints, playoffGames)} PPG` }] : []),
        ...(championships > 0 || awardsCount > 0 ? [{ label: 'Club honors', value: `${championships} championships · ${awardsCount} awards & selections` }] : []),
        ...(intlGames > 0 ? [{ label: 'International career', value: `${intlGames} games · ${intlMedals} ${intlMedals === 1 ? 'medal' : 'medals'}` }] : []),
      ]} />} />}
    {scope === 'all' && !!contracts.length && <FlatDirectory label="Contract history">
      {[...contracts].reverse().map((contract) => {
        const team = basketballTeam(contract.organization)!;
        const league = basketballLeague(team.league)!;
        const period = `${contract.start}–${contract.ended?.year ?? contract.end}`;
        const status = contract.ended ? contractEnd[contract.ended.reason] : 'Active';
        return <MenuRow key={contract.start} icon="files" title={team.name}
          detail={[period, status, league.name, contract.position].filter(Boolean).join(' · ')}
          value={`${money(contract.salary)}/yr`} />;
      })}
    </FlatDirectory>}
    {scope !== 'youth' && (scope === 'seasons' || !!seasons.length) && <FlatDirectory label="Season statistics">
      {!seasons.length && <p className="play-empty">No professional basketball seasons completed yet.</p>}
      {[...seasons].reverse().map((season) => {
        const contract = contracts.find(({ start }) => start === season.contractStart)!;
        const team = basketballTeam(contract.organization)!;
        const s = season.basketball!;
        return <MenuRow key={season.year} icon="calendar" title={`${season.year} · ${team.name}`}
          detail={s.played > 0 ? `${s.played} GP · ${perGame(s.points, s.played)} PPG · ${perGame(s.rebounds, s.played)} RPG · ${perGame(s.assists, s.played)} APG` : 'No games played'}
          value={s.rating === undefined ? undefined : `${formatRating(s.rating)} avg`}
          opensDialog disabled={!canOpenCatalogDetails(life)} onClick={() => show(season)} />;
      })}
    </FlatDirectory>}
    {scope !== 'seasons' && !!youthHistory.length && <FlatDirectory label="Youth basketball history">
      {[...youthHistory].reverse().map((entry) => <MenuRow key={entry.joined} icon="school"
        title={`${basketballTeam(entry.team)!.name} Youth Program`}
        detail={`${entry.joined}–${entry.ended} · ${basketballYouthEndLabels[entry.reason]}`} value={`${entry.rating}/100`} />)}
    </FlatDirectory>}
    {selection && selectedTeam && selection.basketball && canOpenCatalogDetails(life) &&
      <DetailDialog title={`${selection.year} Season`} mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="calendar" />}
        description={`Review your regular season with ${selectedTeam.name} in ${selectedTeam.city}.`} onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Participation', value: availabilityLabels[selection.availability] },
          { label: 'Team training sessions', value: selection.sessions },
          { label: 'Gross earnings received', value: money(selection.earnings) },
          ...(selection.basketballCompetitions ? [{
            label: 'Playoffs',
            value: selection.basketballCompetitions.playoffs.qualified
              ? `${basketballPlayoffStageLabels[selection.basketballCompetitions.playoffs.stage]} (${selection.basketballCompetitions.playoffs.played} GP)`
              : 'Failed to Qualify',
          }] : []),
        ]} />
        <PageMeter label="Performance" value={selection.performance} />
        <BasketballSeasonDetails stats={selection.basketball} leagueName={basketballLeague(selectedTeam.league)!.name} />
      </DetailDialog>}
  </>;
}
