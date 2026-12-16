import { useState } from 'react';
import {
  basketballLeague, basketballPositionIds, basketballPositionLabel, basketballTeam,
  cityBasketballTeams, countryBasketballLeagues,
} from '../src/data/basketballWorld';
import type { BasketballPosition, BasketballTeam } from '../src/data/basketballWorld';
import { countryOf } from '../src/data/geography';
import { professionalSports } from '../src/data/professionalSports';
import {
  basketballAttributeLabels, basketballPlayerProfile, basketballPositionIssue, basketballReadiness,
  basketballRecruitment, basketballRoleLabels, basketballSalaryRange, basketballTrainingIssue,
  basketballTrainingLabels, basketballTrainingSessions,
} from '../src/engine/basketballCareer';
import { sportsEntryIssues, sportsParticipation, sportsTrialIssue } from '../src/engine/sportsCareer';
import {
  basketballAttributes, basketballTrainingFocuses, currentSportContract, isSportRetired, sportsTrainingLimit,
} from '../src/engine/sportsTypes';
import type { BasketballSeasonStats, BasketballTrainingFocus, SportsSeason } from '../src/engine/sportsTypes';
import type { Life } from '../src/engine/types';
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
        { label: 'League reputation', value: `${league.reputation}/100` },
        { label: 'Regular season', value: `${league.teamsCount} teams · ${league.games} games` },
      ]),
      { label: local ? 'Estimated annual salary' : 'Base annual salary', value: `${money(salary.min)}–${money(salary.max)}` },
      { label: 'Recruitment target', value: `${evaluation.threshold}/100 · Seeking ${evaluation.need}` },
      { label: 'Your readiness', value: `${evaluation.rating}/100` },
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

export function BasketballTeamsPage({ life, mode }: { life: Life; mode: 'browse' | 'tryouts' }) {
  const { clearMessage } = useGame();
  const [selected, choose] = useState<BasketballTeam>();
  const { city } = life.character;
  const local = cityBasketballTeams(city);
  const available = canOpenCatalogDetails(life);
  const row = (team: BasketballTeam) => {
    const league = basketballLeague(team.league)!;
    const issue = mode === 'tryouts' ? sportsTrialIssue(life, 'basketball', team.id) : null;
    return <MenuRow key={team.id} title={team.name} icon={basketball.icon} opensDialog
      detail={`${league.name} · ${team.city} · ${issue ?? `Reputation ${team.reputation}/100`}`}
      disabled={!available} onClick={() => { clearMessage(); choose(team); }} />;
  };
  return <>
    <FlatDirectory label={`Basketball teams in ${city}`}>
      {local.map(row)}
    </FlatDirectory>
    {mode === 'browse' && countryBasketballLeagues(countryOf(city)).map((league) => {
      const elsewhere = league.teams.map((id) => basketballTeam(id)!).filter((team) => team.city !== city);
      return elsewhere.length > 0 && <section key={league.id} aria-label={league.name}>
        <h2 className="school-section-title">{league.name} · {league.division}</h2>
        <FlatDirectory label={league.name}>{elsewhere.map(row)}</FlatDirectory>
      </section>;
    })}
    {selected && available && <BasketballTeamDialog life={life} team={selected} close={() => choose(undefined)} tryout={mode === 'tryouts'} />}
  </>;
}

function BasketballSeasonDetails({ stats, leagueName }: { stats: BasketballSeasonStats; leagueName: string }) {
  return <>
    <Rows items={[
      { label: 'League', value: leagueName },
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

export function BasketballCareerPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'profile' | 'team' | 'position' | 'contract' | 'training' | 'role' | 'leave' | 'retire'>();
  const career = life.sports;
  const contract = currentSportContract(life, 'basketball');
  const team = contract && basketballTeam(contract.organization)!;
  const league = team && basketballLeague(team.league)!;
  const form = basketballReadiness(life);
  const participation = contract && sportsParticipation(life, 'basketball');
  const tryoutOpen = cityBasketballTeams(life.character.city).some((item) => !sportsTrialIssue(life, 'basketball', item.id));
  const entryIssues = sportsEntryIssues(life, 'basketball');
  const trainingIssue = basketballTrainingIssue(life, participation?.issue);
  const sessions = basketballTrainingSessions(life);
  const basketContracts = career?.contracts.filter((c) => c.sport === 'basketball') ?? [];
  const basketSeasons = career?.seasons.filter((s) => s.basketball) ?? [];
  const retired = isSportRetired(life, 'basketball');
  const hasHistory = basketContracts.length > 0;
  const stage = retired ? 'Retired athlete' : hasHistory ? 'Free agent' :
    form.schoolYears || form.competitions || life.academic.enrollment?.extracurricular === basketball.schoolClub ? 'Amateur athlete' :
      form.skill >= basketball.minimum.skill ? 'Developing athlete' : 'Recreational';
  const detailsAvailable = canOpenCatalogDetails(life);
  const actionOpen = !life.character.causeOfDeath && detailsAvailable;
  const { attributes, age } = life.character;
  const preferredPosition = career?.basketball?.position;
  const player = contract && basketballPlayerProfile(life, contract, participation?.status);
  const position = player?.position ?? preferredPosition;
  const positionIssue = basketballPositionIssue(life);
  const canDevelop = !retired && life.career.retiredYear === null && !life.character.causeOfDeath;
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
        <MenuRow icon="files" title="View Contract" detail={`${money(contract.salary)}/year`}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('contract')} />
        <MenuRow icon="calendar" title="Season Statistics" detail={`${basketSeasons.length} seasons on record`}
          chevron onClick={() => go('basketball-history', 'seasons')} />
      </> : null}
      <MenuRow icon="study" title={contract ? 'Basketball Skill Training' : 'Develop Basketball Skill'}
        detail={age < basketball.participationAge ? `Opens at age ${basketball.participationAge}.` : undefined}
        chevron onClick={() => go('skill', 'basketball~basketball-career')} />
      {!contract && canDevelop && age >= basketball.participationAge && <MenuRow icon="person" title="Choose Position"
        detail={positionIssue ?? (preferredPosition ? basketballPositionLabel(preferredPosition) : 'Choose your preferred position')}
        opensDialog disabled={busy || !!positionIssue} onClick={() => showDialog('position')} />}
      {!contract && <>
        <MenuRow icon="world" title="Professional Teams" detail="Browse local teams and national leagues." chevron onClick={() => go('basketball-teams')} />
        {canDevelop && age >= basketball.entryAge && <MenuRow icon="basketball" title="Professional Tryout"
          detail={tryoutOpen ? 'Choose a local team for your annual tryout.' : entryIssues[0] ?? 'Review local tryout eligibility.'}
          chevron onClick={() => go('basketball-teams', 'tryouts')} />}
      </>}
      {hasHistory && <MenuRow icon="history" title="Basketball Career History" chevron onClick={() => go('basketball-history')} />}
      {contract && <MenuRow icon="exit" title="Leave Professional Basketball" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('leave')} />}
      {hasHistory && !retired && <MenuRow icon="retire" title="Retire from Basketball" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('retire')} />}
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
          ...(form.schoolYears > 0 ? [{ label: 'School basketball', value: `${form.schoolYears} years` }] : []),
          ...(form.schoolAwards > 0 ? [{ label: 'School basketball achievements', value: form.schoolAwards }] : []),
          ...(form.competitions > 0 ? [{ label: 'Amateur competition records', value: form.competitions }] : []),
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

export function BasketballHistoryPage({ life, scope = 'all' }: { life: Life; scope?: 'all' | 'seasons' }) {
  const [selection, show] = useState<SportsSeason>();
  const career = life.sports;
  const contracts = career?.contracts.filter((c) => c.sport === 'basketball') ?? [];
  const seasons = career?.seasons.filter((s) => s.basketball) ?? [];
  const debut = contracts[0];
  if (!career || !debut) return <p className="play-empty">No professional basketball records yet.</p>;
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
  const teamNames = [...new Set(contracts.map(({ organization }) => basketballTeam(organization)!.name))];
  const selectedContract = selection && contracts.find(({ start }) => start === selection.contractStart);
  const selectedTeam = selectedContract && basketballTeam(selectedContract.organization);

  return <>
    {scope === 'all' && <CatalogProfile life={life} label="Basketball career totals" title="Basketball Records" icon={basketball.icon}
      detail={`${seasons.length} seasons · ${totalGames} games`} category="Professional Sports"
      description="Review your professional basketball teams, earnings, and career totals."
      details={<Rows items={[
        { label: 'Professional debut', value: `${debut.start} · Age ${debut.start - life.character.birthYear}` },
        { label: 'Seasons on record', value: seasons.length },
        { label: 'Teams represented', value: teamNames.join(', ') },
        { label: 'Gross earnings received', value: money(seasons.reduce((sum, s) => sum + s.earnings, 0)) },
        ...(stats.length ? [
          { label: 'Games played', value: totalGames },
          { label: 'Points', value: `${totalPoints} (${perGame(totalPoints, totalGames)} PPG)` },
          { label: 'Rebounds', value: `${totalReb} (${perGame(totalReb, totalGames)} RPG)` },
          { label: 'Assists', value: `${totalAst} (${perGame(totalAst, totalGames)} APG)` },
          { label: 'Shooting splits', value: `${pct(totalFgm, totalFga)} FG · ${pct(totalTpm, totalTpa)} 3P · ${pct(totalFtm, totalFta)} FT` },
        ] : []),
      ]} />} />}
    {scope === 'all' && <FlatDirectory label="Contract history">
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
    <FlatDirectory label="Season statistics">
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
    </FlatDirectory>
    {selection && selectedTeam && selection.basketball && canOpenCatalogDetails(life) &&
      <DetailDialog title={`${selection.year} Season`} mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="calendar" />}
        description={`Review your regular season with ${selectedTeam.name} in ${selectedTeam.city}.`} onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Participation', value: availabilityLabels[selection.availability] },
          { label: 'Team training sessions', value: selection.sessions },
          { label: 'Gross earnings received', value: money(selection.earnings) },
        ]} />
        <PageMeter label="Performance" value={selection.performance} />
        <BasketballSeasonDetails stats={selection.basketball} leagueName={basketballLeague(selectedTeam.league)!.name} />
      </DetailDialog>}
  </>;
}
