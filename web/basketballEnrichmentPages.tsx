import { useState } from 'react';
import {
  basketballCompetitionName, basketballInjuries, basketballMedalLabels, basketballPlayoffStageLabels,
  nationalBasketballTeam,
} from '../src/data/basketballCompetitions';
import { basketballLeague, basketballPositionLabel, basketballTeam } from '../src/data/basketballWorld';
import { countries } from '../src/data/geography';
import type { CountryId } from '../src/data/geography';
import { professionalSports } from '../src/data/professionalSports';
import { basketballAchievementLabel } from '../src/engine/basketballCompetitions';
import { activeBasketballInjury, basketballInjuryTrainingIssue } from '../src/engine/basketballInjury';
import {
  eligibleBasketballNationalTeams, nationalBasketballCountry, nationalBasketballIssue,
} from '../src/engine/basketballNational';
import { basketballMissingTeamCount, basketballTeamContacts, basketballTeamIssue } from '../src/engine/basketballTeam';
import { currentSportContract } from '../src/engine/sportsTypes';
import type { Life } from '../src/engine/types';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, FlatDirectory, MenuRow, PageMeter, PrimaryCatalog } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

const basketball = professionalSports.basketball;
const perGame = (total: number, games: number) => games > 0 ? (total / games).toFixed(1) : '0.0';
const formatRating = (rating?: number) => rating === undefined ? '—' : (rating / 10).toFixed(1);
const statusLabels = {
  'not-selected': 'Not currently selected',
  'called-up': 'Called up for senior duty',
  rotation: 'National squad rotation',
  regular: 'National team regular',
} as const;

export function BasketballCompetitionsPage({ life }: { life: Life }) {
  const seasons = (life.sports?.seasons ?? []).filter((s) => s.basketball);
  const contracts = (life.sports?.contracts ?? []).filter((c) => c.sport === 'basketball');
  const latest = seasons.at(-1);
  const latestContract = latest && contracts.find((c) => c.start === latest.contractStart);
  const latestTeam = latestContract && basketballTeam(latestContract.organization);
  const latestLeague = latestTeam && basketballLeague(latestTeam.league);
  const latestStats = latest?.basketball;
  const latestPlayoffs = latest?.basketballCompetitions?.playoffs;

  const championships = seasons.flatMap((season) => {
    const contract = contracts.find((c) => c.start === season.contractStart);
    const team = contract && basketballTeam(contract.organization);
    const league = team && basketballLeague(team.league);
    return (season.basketballCompetitions?.achievements ?? [])
      .filter((a) => a.category === 'team')
      .map((a) => ({ year: season.year, team: team?.name ?? a.organization, league: league?.name ?? 'League', title: a.title }));
  });

  if (!latest || !latestStats || !latestTeam || !latestLeague) {
    return <p className="play-empty">Complete a professional basketball season to view competition results.</p>;
  }

  return <>
    <PrimaryCatalog label="Latest regular season" icon={basketball.icon}
      title={`${latest.year} · ${latestLeague.name}`}
      detail={latestStats.teamWins !== undefined && latestStats.teamLosses !== undefined && latestStats.finish !== undefined && latestStats.leagueTeams !== undefined
        ? `${latestTeam.name} · ${latestStats.teamWins}–${latestStats.teamLosses} · Finish ${latestStats.finish} of ${latestStats.leagueTeams}`
        : `${latestTeam.name} · ${latestStats.played} GP`}
      opensDialog={false} disabled>
      <PageMeter label="Season Performance" value={latest.performance} />
    </PrimaryCatalog>
    <FlatDirectory label="Latest postseason">
      {latestPlayoffs ? <>
        <MenuRow icon="trophy" title="Playoff Result"
          detail={latestPlayoffs.qualified
            ? `${basketballPlayoffStageLabels[latestPlayoffs.stage]} · ${latestPlayoffs.played} of ${latestPlayoffs.games} games`
            : 'Failed to Qualify'}
          value={latestPlayoffs.played > 0 ? `${formatRating(latestPlayoffs.rating)} avg` : undefined} />
        {latestPlayoffs.played > 0 && <MenuRow icon="stats" title="Playoff Averages"
          detail={`${perGame(latestPlayoffs.points, latestPlayoffs.played)} PPG · ${perGame(latestPlayoffs.rebounds, latestPlayoffs.played)} RPG · ${perGame(latestPlayoffs.assists, latestPlayoffs.played)} APG`}
          value={`${perGame(latestPlayoffs.steals, latestPlayoffs.played)} STL · ${perGame(latestPlayoffs.blocks, latestPlayoffs.played)} BLK`} />}
      </> : <p className="play-empty">No playoff record for this season.</p>}
    </FlatDirectory>
    <FlatDirectory label="Championship history">
      {championships.length > 0 ? [...championships].reverse().map((item) =>
        <MenuRow key={`${item.year}:${item.title}`} icon="trophy"
          title={item.title === 'champion' ? `${item.league} Champion` : `${item.league} Finals Runner-up`}
          detail={`${item.year} · ${item.team}`} />)
        : <p className="play-empty">No championship finals appearances yet.</p>}
    </FlatDirectory>
  </>;
}

export function BasketballNationalPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'choice' | 'retire'>();
  const [choice, setChoice] = useState<CountryId | ''>('');
  const national = life.sports?.basketball?.national;
  const eligible = eligibleBasketballNationalTeams(life);
  const country = nationalBasketballCountry(life);
  const team = country ? nationalBasketballTeam(country) : undefined;
  const call = national?.call?.year === life.year ? national.call : undefined;
  const seasons = national?.seasons ?? [];
  const totalCaps = seasons.reduce((sum, s) => sum + s.records.reduce((n, r) => n + r.played, 0), 0);
  const totalPoints = seasons.reduce((sum, s) => sum + s.records.reduce((n, r) => n + r.points, 0), 0);
  const latest = seasons.at(-1);
  const available = canOpenCatalogDetails(life);
  const canSwitch = !national?.represented && !call && eligible.length > 1 && national?.retired === undefined;
  const canRetire = national?.retired === undefined && !!(national?.represented || seasons.length || call || national?.lastDecision);
  const callIssue = call ? nationalBasketballIssue(life, call.country) : null;

  return <>
    <PrimaryCatalog label="National basketball status" icon="world"
      title={team ? team.name : 'National Basketball Team'}
      detail={national?.retired !== undefined ? `Retired from international play (${national.retired})` :
        statusLabels[national?.status ?? 'not-selected']}
      value={totalCaps > 0 ? `${totalCaps} games` : undefined}
      opensDialog={false} disabled>
      <Rows items={[
        { label: 'Represented country', value: national?.represented ? countries[national.represented].name : country ? `${countries[country].name} (uncommitted)` : 'None' },
        { label: 'International appearances', value: totalCaps },
        ...(totalCaps > 0 ? [{ label: 'International scoring', value: `${totalPoints} pts (${perGame(totalPoints, totalCaps)} PPG)` }] : []),
      ]} />
    </PrimaryCatalog>
    <FlatDirectory label="National team actions">
      {call && !call.accepted && <>
        <MenuRow icon="accept" title="Accept Senior Call-Up"
          detail={callIssue ?? `${nationalBasketballTeam(call.country).name} · ${basketballPositionLabel(call.position)}`}
          disabled={busy || !!callIssue}
          onClick={() => void dispatch({ type: 'basketball-call-up', country: call.country, year: call.year, accept: true })} />
        <MenuRow icon="decline" title="Decline Senior Call-Up" detail="Turn down this year’s national squad invitation."
          disabled={busy}
          onClick={() => void dispatch({ type: 'basketball-call-up', country: call.country, year: call.year, accept: false })} />
      </>}
      {canSwitch && <MenuRow icon="world" title="Preferred National Team"
        detail={country ? countries[country].name : 'Choose an eligible citizenship'}
        opensDialog disabled={!available || busy}
        onClick={() => { clearMessage(); setChoice(country ?? ''); show('choice'); }} />}
      <MenuRow icon="trophy" title="International Achievements" detail="Medals and tournament honors"
        chevron onClick={() => go('basketball-achievements', 'national')} />
      {canRetire && <MenuRow icon="retire" title="Retire from International Basketball"
        detail="Step away from national duty while keeping your club career."
        opensDialog disabled={!available || busy} onClick={() => { clearMessage(); show('retire'); }} />}
    </FlatDirectory>
    {latest && <FlatDirectory label={`Latest international season (${latest.year})`}>
      {latest.records.map((rec) => <MenuRow key={rec.kind} icon={rec.medal ? 'trophy' : 'basketball'}
        title={basketballCompetitionName(rec.kind, latest.country)}
        detail={`${rec.played} GP · ${perGame(rec.points, rec.played)} PPG · ${perGame(rec.rebounds, rec.played)} RPG · ${perGame(rec.assists, rec.played)} APG`}
        value={rec.medal ? basketballMedalLabels[rec.medal] : rec.stage ? basketballPlayoffStageLabels[rec.stage] : `${formatRating(rec.rating)} avg`} />)}
    </FlatDirectory>}
    {dialog === 'choice' && available && <DetailDialog title="Preferred National Team" mode="selection"
      eventCategory="Professional Sports" titleIcon={<Icon name="world" />} dismissDisabled={busy}
      description="Choose which eligible country you prefer to represent before committing in a competitive tournament."
      onDismiss={() => show(undefined)}>
      <label className="gift-picker">Eligible country
        <select value={choice} disabled={busy} onChange={(e) => setChoice(e.target.value as CountryId)}>
          {eligible.map((id) => <option key={id} value={id}>{countries[id].name}</option>)}
        </select>
      </label>
      <Feedback error={problem} />
      <Button kind="primary" disabled={busy || !choice || choice === national?.preferred} onClick={() => {
        if (choice) void dispatch({ type: 'basketball-national-choice', country: choice }).then((saved) => { if (saved) show(undefined); });
      }}>Save Preference</Button>
    </DetailDialog>}
    {dialog === 'retire' && available && <DetailDialog title="Retire from International Basketball" mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name="retire" />} dismissDisabled={busy}
      description="Retire permanently from national basketball duty. Your professional club career can continue."
      onDismiss={() => show(undefined)}>
      <Feedback error={problem} />
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'basketball-international-retire' }).then((saved) => { if (saved) show(undefined); });
      }}>Retire from National Team</Button>
    </DetailDialog>}
  </>;
}

export function BasketballAchievementsPage({ life, internationalOnly = false }: { life: Life; internationalOnly?: boolean }) {
  const seasons = (life.sports?.seasons ?? []).filter((s) => s.basketball);
  const contracts = (life.sports?.contracts ?? []).filter((c) => c.sport === 'basketball');
  const intlSeasons = life.sports?.basketball?.national?.seasons ?? [];

  const clubHonors = internationalOnly ? [] : seasons.flatMap((season) => {
    const contract = contracts.find((c) => c.start === season.contractStart);
    const team = contract && basketballTeam(contract.organization);
    const league = team && basketballLeague(team.league);
    return (season.basketballCompetitions?.achievements ?? []).map((entry) => ({
      entry,
      label: basketballAchievementLabel(entry, team?.country ?? 'us'),
      context: `${entry.year} · ${team?.name ?? entry.organization}${league ? ` · ${league.name}` : ''}`,
    }));
  });

  const intlHonors = intlSeasons.flatMap((season) =>
    season.achievements.map((entry) => ({
      entry,
      label: basketballAchievementLabel(entry, season.country),
      context: `${entry.year} · ${nationalBasketballTeam(season.country).name}`,
    })));

  const teamHonors = clubHonors.filter((item) => item.entry.category === 'team');
  const individualHonors = clubHonors.filter((item) => item.entry.category === 'award' || item.entry.category === 'selection');

  if (!teamHonors.length && !individualHonors.length && !intlHonors.length) {
    return <p className="play-empty">No basketball achievements recorded yet.</p>;
  }

  return <>
    {!internationalOnly && !!teamHonors.length && <FlatDirectory label="League championships & finals">
      {[...teamHonors].reverse().map((item) =>
        <MenuRow key={item.entry.id} icon="trophy" title={item.label} detail={item.context} />)}
    </FlatDirectory>}
    {!internationalOnly && !!individualHonors.length && <FlatDirectory label="Individual awards & selections">
      {[...individualHonors].reverse().map((item) =>
        <MenuRow key={item.entry.id} icon="star" title={item.label} detail={item.context} />)}
    </FlatDirectory>}
    {!!intlHonors.length && <FlatDirectory label="International medals & honors">
      {[...intlHonors].reverse().map((item) =>
        <MenuRow key={item.entry.id} icon="world" title={item.label} detail={item.context} />)}
    </FlatDirectory>}
  </>;
}

export function BasketballInjuriesPage({ life, go }: { life: Life; go: Navigate }) {
  const current = activeBasketballInjury(life);
  const trainingRestriction = basketballInjuryTrainingIssue(life);
  const history = life.sports?.basketball?.injuryHistory ?? [];
  const progress = current?.condition.clinical?.progress ?? 0;

  return <>
    {current ? <PrimaryCatalog label="Current basketball injury" icon="medical"
      title={current.definition.name}
      detail={`${current.definition.severity.charAt(0).toUpperCase()}${current.definition.severity.slice(1)} injury · ${current.injury.origin === 'training' ? 'Training' : 'Season'} (${current.injury.year})`}
      opensDialog={false} disabled>
      <PageMeter label="Recovery Progress" value={progress} />
      <Rows items={[
        { label: 'Treatment status', value: current.condition.clinical?.plan ? 'Under medical plan' : 'No active treatment plan' },
        { label: 'Restrictions', value: trainingRestriction ?? 'Cleared for controlled basketball activity' },
        ...(current.injury.permanent ? [{ label: 'Long-term impact', value: 'Lasting athletic decline recorded' }] : []),
      ]} />
    </PrimaryCatalog> : <PrimaryCatalog label="Injury status" icon="medical"
      title="No Active Basketball Injury"
      detail="You are cleared for basketball training and competition."
      opensDialog={false} disabled />}
    <FlatDirectory label="Medical care">
      <MenuRow icon="medical" title="Visit Healthcare" detail="Seek diagnosis, treatment, or rehabilitation."
        chevron onClick={() => go('healthcare')} />
    </FlatDirectory>
    <FlatDirectory label="Basketball injury history">
      {history.length > 0 ? [...history].reverse().map((item, idx) =>
        <MenuRow key={`${item.caseId}:${idx}`} icon="medical"
          title={basketballInjuries[item.kind].name}
          detail={`${item.year} · ${item.origin === 'training' ? 'Training' : `Season (${item.missed} games missed)`}${item.permanent ? ' · Lasting impact' : ''}`} />)
        : <p className="play-empty">No basketball injuries on record.</p>}
    </FlatDirectory>
  </>;
}

export function BasketballTeamPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'feedback' | 'playing-time'>();
  const contract = currentSportContract(life, 'basketball');
  if (!contract) return <p className="play-empty">Sign a professional basketball contract to interact with your coach and teammates.</p>;
  const teamOrg = basketballTeam(contract.organization)!;
  const contacts = basketballTeamContacts(life);
  const coach = contacts.find((entry) => entry.role === 'head-coach');
  const teammates = contacts.filter((entry) => entry.role !== 'head-coach');
  const missingCount = basketballMissingTeamCount(life);
  const teamState = life.sports?.basketball?.team;
  const issue = basketballTeamIssue(life);
  const available = canOpenCatalogDetails(life);
  const feedbackDone = teamState?.feedbackYear === life.year;
  const playingTimeDone = teamState?.playingTimeYear === life.year;

  return <>
    <FlatDirectory label={`${teamOrg.name} coaching staff`}>
      {coach && <MenuRow icon="person" title={coach.person.name}
        detail="Head Coach · View profile for conversation, compliment, or argument"
        chevron onClick={() => go('person', coach.person.id)} />}
      {missingCount > 0 && <MenuRow icon="person" title="Meet the Team"
        detail={coach ? `Introduce yourself to ${missingCount} new or missing team ${missingCount === 1 ? 'member' : 'members'}.` : 'Introduce yourself to your head coach and teammates.'}
        disabled={busy || !!issue} onClick={() => void dispatch({ type: 'basketball-team-meet' })} />}
      {coach && <>
        <MenuRow icon="classroom" title="Ask for Feedback"
          detail={feedbackDone ? 'Already requested feedback this year.' : 'Review your performance with your head coach.'}
          opensDialog disabled={busy || !available || !!issue || feedbackDone}
          onClick={() => { clearMessage(); show('feedback'); }} />
        <MenuRow icon="basketball" title="Discuss Playing Time"
          detail={playingTimeDone ? 'Already discussed playing time this year.' : 'Talk about your minutes and rotation role.'}
          opensDialog disabled={busy || !available || !!issue || playingTimeDone}
          onClick={() => { clearMessage(); show('playing-time'); }} />
      </>}
    </FlatDirectory>
    <FlatDirectory label="Teammates">
      {teammates.map(({ person }) =>
        <MenuRow key={person.id} icon="person" title={person.name}
          detail="Teammate · Conversation, spend time, compliment, or argue"
          chevron onClick={() => go('person', person.id)} />)}
      {!teammates.length && <p className="play-empty">Meet your team to connect with teammates.</p>}
    </FlatDirectory>
    {dialog === 'feedback' && coach && available && <DetailDialog title="Ask for Feedback" mode="decision"
      eventCategory="Professional Sports" titleIcon={<Icon name="classroom" />} dismissDisabled={busy}
      description={`Speak with ${coach.person.name} about your game and how to earn more trust in the rotation.`}
      onDismiss={() => show(undefined)}>
      <Feedback error={problem ?? issue} />
      <div className="popup-actions">
        <Button kind="primary" disabled={busy || !!issue} onClick={() => {
          void dispatch({ type: 'basketball-coach-feedback', approach: 'listen' }).then((saved) => { if (saved) show(undefined); });
        }}>Listen & Apply Feedback</Button>
        <Button disabled={busy || !!issue} onClick={() => {
          void dispatch({ type: 'basketball-coach-feedback', approach: 'push-back' }).then((saved) => { if (saved) show(undefined); });
        }}>Push Back on Critique</Button>
      </div>
    </DetailDialog>}
    {dialog === 'playing-time' && coach && available && <DetailDialog title="Discuss Playing Time" mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name="basketball" />} dismissDisabled={busy}
      description={`Meet with ${coach.person.name} to discuss your current rotation minutes and role on ${teamOrg.name}.`}
      onDismiss={() => show(undefined)}>
      <Feedback error={problem ?? issue} />
      <Button kind="primary" disabled={busy || !!issue} onClick={() => {
        void dispatch({ type: 'basketball-coach-playing-time' }).then((saved) => { if (saved) show(undefined); });
      }}>Discuss Playing Time</Button>
    </DetailDialog>}
  </>;
}
