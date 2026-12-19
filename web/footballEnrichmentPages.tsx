import { useState } from 'react';
import { competitionName, footballInjuries, nationalFootballTeam, stageLabels } from '../src/data/footballCompetitions';
import { footballClub, footballLeague, footballPositionLabel } from '../src/data/footballWorld';
import { footballAchievementLabel } from '../src/engine/footballCompetitions';
import type { CompetitionRecord } from '../src/engine/footballEnrichmentTypes';
import { activeFootballInjury, footballInjuryTrainingIssue } from '../src/engine/footballInjury';
import { eligibleNationalTeams, nationalFootballCountry, nationalFootballIssue } from '../src/engine/footballNational';
import { footballTeamContacts, footballTeamIssue, footballTeamLabels } from '../src/engine/footballTeam';
import { currentSportContract, isSportRetired } from '../src/engine/sportsTypes';
import type { Life } from '../src/engine/types';
import { footballCareerHonors, footballLegacy } from '../src/footballLegacyView';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Portrait } from './portraits';
import { Button, Feedback, Icon, Rows } from './ui';

const category = 'Professional Sports';
const selectionLabels = { 'not-selected': 'Not Selected', 'called-up': 'Called Up', rotation: 'Rotation International', regular: 'Regular International' };
const dialog = {
  eventCategory: category, titleIcon: <Icon name="football" />,
};

export function FootballCompetitionDetails({ entry }: { entry: CompetitionRecord }) {
  return <Rows items={[
    ...(entry.stage ? [{ label: 'Result', value: stageLabels[entry.stage] }] : []),
    { label: 'Appearances', value: `${entry.appearances} of ${entry.fixtures}` },
    { label: 'Starts', value: entry.starts }, { label: 'Minutes', value: entry.minutes },
    { label: 'Average match rating', value: entry.rating === undefined ? '—' : (entry.rating / 10).toFixed(1) },
    ...(entry.saves !== undefined ? [{ label: 'Saves', value: entry.saves }, { label: 'Goals conceded', value: entry.conceded }] :
      [{ label: 'Goals', value: entry.goals }, { label: 'Assists', value: entry.assists }]),
    { label: 'Clean sheets', value: entry.cleanSheets },
  ]} />;
}

export function FootballNationalPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selected, show] = useState<'representation' | 'retire' | 'records' | 'tournaments'>();
  const national = life.sports?.national;
  const country = nationalFootballCountry(life);
  if (!country) return <p className="play-empty">You need eligible citizenship for senior representation.</p>;
  const team = nationalFootballTeam(country);
  const call = national?.call;
  const seasons = national?.seasons ?? [];
  const records = seasons.flatMap((season) => season.records);
  const caps = records.reduce((sum, entry) => sum + entry.appearances, 0);
  const unavailable = nationalFootballIssue(life, country);
  const status = national?.retired !== undefined ? 'Internationally retired' : call ? 'Called Up' : selectionLabels[national?.status ?? 'not-selected'];
  const available = canOpenCatalogDetails(life);
  const open = (value: typeof selected) => { clearMessage(); show(value); };
  const close = () => show(undefined);
  return <>
    <CatalogProfile life={life} label="National team" title={team.name} icon="world"
      detail={`${status}${call ? ` · ${call.position}` : ''}`} value={`${caps} caps`}
      category={category} description="Senior representation follows citizenship. Friendly fixtures earn caps without locking your country; your first competitive tournament appearance commits you permanently."
      details={<Rows items={[
        { label: 'Region', value: team.region }, { label: 'Reputation', value: `${team.reputation}/100` },
        { label: 'Team strength', value: `${team.strength}/100` }, { label: 'Selection difficulty', value: `${team.difficulty}/100` },
        { label: 'Representation', value: national?.represented ? 'Committed' : seasons.length ? 'Friendly caps only (uncommitted)' : 'Uncapped' },
        { label: 'Selection status', value: unavailable ?? status },
        ...(seasons[0] ? [{ label: 'Senior debut', value: `${seasons[0].year} · Age ${seasons[0].year - life.character.birthYear}` }] : []),
        { label: 'Senior caps', value: caps },
        ...(records.some((entry) => entry.saves !== undefined)
          ? [{ label: 'Saves', value: records.reduce((sum, entry) => sum + (entry.saves ?? 0), 0) }]
          : [{ label: 'Goals', value: records.reduce((sum, entry) => sum + (entry.goals ?? 0), 0) },
             { label: 'Assists', value: records.reduce((sum, entry) => sum + (entry.assists ?? 0), 0) }]),
        { label: 'Clean sheets', value: records.reduce((sum, entry) => sum + entry.cleanSheets, 0) },
      ]} />} />
    <FlatDirectory label="National team actions">
      {!national?.represented && national?.retired === undefined && !isSportRetired(life, 'football') && eligibleNationalTeams(life).length > 1 &&
        <MenuRow title="Choose Representation" icon="world" detail={call ? 'Resolve your current call-up first.' : undefined}
          opensDialog disabled={!available || !!call} onClick={() => open('representation')} />}
      <MenuRow title="International Records" icon="history" detail={`${caps} senior appearances`}
        opensDialog disabled={!available || !seasons.length} onClick={() => open('records')} />
      {(!!call?.calendar.length || seasons.some((entry) => entry.calendar.length)) && <MenuRow title="Tournament Records" icon="trophy"
        opensDialog disabled={!available} onClick={() => open('tournaments')} />}
      {seasons.some((entry) => entry.achievements.length > 0) && <MenuRow title="International Achievements" icon="trophy" chevron
        onClick={() => go('football-achievements', 'national')} />}
      {national?.retired === undefined && !isSportRetired(life, 'football') && (national?.represented || seasons.length > 0 || national?.lastDecision) &&
        <MenuRow title="Retire from International Football" icon="retire" opensDialog disabled={!available} onClick={() => open('retire')} />}
    </FlatDirectory>
    {available && selected === 'representation' && <DetailDialog {...dialog} mode="selection" title="National Representation"
      description="Choose a country where you hold citizenship. Representation becomes permanent after your first competitive tournament appearance." dismissDisabled={busy} onDismiss={close}>
      {eligibleNationalTeams(life).map((id) => <MenuRow key={id} icon="world" title={nationalFootballTeam(id).name}
        disabled={busy || id === national?.preferred} onClick={() => void dispatch({ type: 'football-national-choice', country: id }).then((saved) => { if (saved) close(); })} />)}
      <Feedback error={problem} />
    </DetailDialog>}
    {available && selected === 'retire' && <DetailDialog {...dialog} mode="confirmation" title="Retire from International Football"
      description="End your senior international career. Your club contract and completed records remain available." dismissDisabled={busy} onDismiss={close}>
      <Button kind="danger" disabled={busy} onClick={() => void dispatch({ type: 'football-international-retire' }).then((saved) => { if (saved) close(); })}>Retire</Button>
      <Feedback error={problem} />
    </DetailDialog>}
    {available && (selected === 'records' || selected === 'tournaments') && <DetailDialog {...dialog} mode="details"
      title={selected === 'records' ? 'International Records' : 'Tournament Records'} description="Review completed international seasons." onDismiss={close}>
      {selected === 'tournaments' && call?.calendar.map(({ kind, qualified }) => <Rows key={kind} items={[
        { label: `${competitionName(kind, call.country)} · ${call.year}`, value: qualified ? 'Qualified' : 'Did not qualify' },
      ]} />)}
      {[...seasons].reverse().filter((item) => selected === 'records' || item.calendar.length > 0).map((item) =>
        <details className="catalog-history" key={item.year}>
          <summary>{item.year} · {nationalFootballTeam(item.country).name} · {footballPositionLabel(item.position)}</summary>
          {selected === 'tournaments' && item.calendar.filter((row) => !row.qualified).map(({ kind }) =>
            <Rows key={kind} items={[{ label: competitionName(kind, item.country), value: 'Did not qualify' }]} />)}
          {item.records.filter(({ kind }) => selected === 'records' || kind !== 'fixtures').map((entry) => <section key={entry.kind} className="detail-bond">
            <h3>{competitionName(entry.kind, item.country)}</h3><FootballCompetitionDetails entry={entry} />
          </section>)}
        </details>)}
    </DetailDialog>}
  </>;
}

export function FootballCompetitionsPage({ life, go }: { life: Life; go: Navigate }) {
  const [selection, select] = useState<CompetitionRecord>();
  const season = life.sports?.seasons.findLast((item) => !item.basketball);
  const contract = season && life.sports?.contracts.find((item) => item.sport === 'football' && item.start === season.contractStart);
  const club = contract && footballClub(contract.organization);
  const results = season?.competitions;
  const available = canOpenCatalogDetails(life);
  if (!season || !club) return <p className="play-empty">Competition results appear after your first completed season.</p>;
  return <>
    <FlatDirectory label="Latest club competition results">
      <MenuRow icon="football" title={footballLeague(club.league)!.name}
        detail={season.football ? `${season.year} · Finished ${season.football.finish} of ${season.football.leagueTeams}` : 'Legacy season · Detailed statistics unavailable'}
        chevron onClick={() => go('sports-history', 'seasons')} />
      {results?.entries.map((entry) => <MenuRow key={entry.kind} icon="trophy" title={competitionName(entry.kind, club.country)}
        detail={`${season.year} · ${entry.stage ? stageLabels[entry.stage] : 'Completed'} · ${entry.appearances} apps`}
        opensDialog disabled={!available} onClick={() => select(entry)} />)}
      {results && !results.qualification.tier && <MenuRow icon="world" title="Continental qualification" detail="Not qualified this season." />}
      {results?.qualification.basis === 'seeded' && <p className="play-empty">The first continental berth used a seeded estimate of the previous table because a club result was unavailable.</p>}
      {!results && <p className="play-empty">Cup and continental results were unavailable for this season.</p>}
    </FlatDirectory>
    {selection && available && <DetailDialog {...dialog} mode="details" title={competitionName(selection.kind, club.country)}
      description={`${club.name} · ${season.year}`} onDismiss={() => select(undefined)}>
      <FootballCompetitionDetails entry={selection} />
    </DetailDialog>}
  </>;
}

export function FootballInjuriesPage({ life, go }: { life: Life; go: Navigate }) {
  const current = activeFootballInjury(life);
  const last = life.sports?.injury;
  if (!last) return <p className="play-empty">No football injuries have been recorded.</p>;
  const definition = footballInjuries[last.kind];
  return <>
    <CatalogProfile life={life} label="Football injury" title={definition.name} icon="bandage"
      detail={footballInjuryTrainingIssue(life) ?? (current ? 'Recovering' : 'Recovered')} category={category}
      description="Your doctor manages this injury through your existing medical record."
      details={<Rows items={[
        { label: 'Severity', value: definition.severity }, { label: 'Onset', value: `${last.year} · ${last.origin}` },
        { label: 'Typical recovery', value: `${definition.weeks} weeks` },
        { label: 'Care', value: !current ? 'No active restriction' : current.condition.clinical?.plan ? 'Treatment plan active' :
          current.condition.diagnosis === 'diagnosed' ? 'Diagnosis recorded' : 'Awaiting assessment' },
        ...(last.permanent ? [{ label: 'Lasting effect', value: 'Reduced pace and speed' }] : []),
      ]} />} />
    <FlatDirectory label="Injury care">
      {current && <MenuRow icon="medical" title="Visit Doctor" detail="Assessment, treatment, and physical rehabilitation" chevron onClick={() => go('doctor', 'football-injuries')} />}
      {current && <MenuRow icon="rest" title="Rest & Recovery" chevron onClick={() => go('mind-body', 'football-injuries')} />}
      <MenuRow icon="history" title="Medical Records" chevron onClick={() => go('medical-records', 'football-injuries')} />
    </FlatDirectory>
  </>;
}

export function FootballTeamPage({ life, go }: { life: Life; go: Navigate }) {
  const { dispatch, busy, problem, clearMessage } = useGame();
  const [review, show] = useState(false);
  const contract = currentSportContract(life, 'football');
  const club = contract && footballClub(contract.organization);
  if (!club) return <p className="play-empty">Team contacts become available when you join a club.</p>;
  const contacts = footballTeamContacts(life);
  const coach = contacts.find(({ role }) => role === 'head-coach')?.person;
  const issue = footballTeamIssue(life);
  const post = (approach: 'listen' | 'push-back') => void dispatch({ type: 'football-coach-review', approach }).then((saved) => { if (saved) show(false); });
  return <>
    <FlatDirectory label={`${club.name} team`}>
      {contacts.map(({ role, person }) => <MenuRow key={person.id} title={person.name}
        detail={`${footballTeamLabels[role]} · ${'friend' in person && person.friend ? 'Friend' : 'Acquaintance'}`} chevron
        avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
        onClick={() => go('person', `${person.id}~football-team`)}>
        <PageMeter label="Relationship" value={person.bond.affection} />
      </MenuRow>)}
      {contacts.length < 5 && <MenuRow icon="classroom" title="Meet Squad Members" detail={issue ?? undefined}
        disabled={busy || !!issue} onClick={() => void dispatch({ type: 'football-team-meet' })} />}
      {coach && <MenuRow icon="talk" title="Discuss Performance" opensDialog
        detail={life.sports?.team?.discussionYear === life.year ? 'Already discussed this year.' : issue ?? undefined}
        disabled={busy || !!issue || life.sports?.team?.discussionYear === life.year} onClick={() => { clearMessage(); show(true); }} />}
    </FlatDirectory>
    {review && coach && canOpenCatalogDetails(life) && <DetailDialog {...dialog} mode="decision" title="Coach Feedback"
      description={`${coach.name} wants to discuss your selection, readiness, and recent performances.`} dismissDisabled={busy} onDismiss={() => show(false)}>
      <Button disabled={busy} onClick={() => post('listen')}>Listen to Feedback</Button>
      <Button disabled={busy} kind="plain" onClick={() => post('push-back')}>Push Back</Button>
      <Feedback error={problem} />
    </DetailDialog>}
  </>;
}

export function FootballAchievementsPage({ life, internationalOnly }: { life: Life; internationalOnly?: boolean }) {
  const [selection, select] = useState<ReturnType<typeof footballCareerHonors>[number]>();
  const honors = footballCareerHonors(life);
  const legacy = footballLegacy(life);
  const available = canOpenCatalogDetails(life);
  const groups = [
    { label: 'Club Trophies', includes: (item: typeof honors[number]) => item.entry.category === 'trophy' && !item.entry.organization.startsWith('national:') },
    { label: 'International Trophies', includes: (item: typeof honors[number]) => item.entry.category === 'trophy' && item.entry.organization.startsWith('national:') },
    { label: 'Individual Awards', includes: (item: typeof honors[number]) => item.entry.category === 'award' && (!internationalOnly || item.entry.organization.startsWith('national:')) },
  ];
  return <>
    {legacy && !internationalOnly && <CatalogProfile life={life} label="Football career legacy" title={legacy.rank} icon="trophy"
      category={category} description="Career milestones and totals from the records available for this life." details={<Rows items={legacy.rows} />} />}
    {groups.filter(({ label }) => !internationalOnly || label !== 'Club Trophies').map(({ label, includes }) => {
      const entries = honors.filter(includes);
      return entries.length > 0 && <section key={label}><h2 className="school-section-title">{label}</h2>
        <FlatDirectory label={label}>{entries.map((item) => <MenuRow key={item.entry.id} icon="trophy"
          title={footballAchievementLabel(item.entry, item.country)} detail={`${item.entry.year} · ${item.name}`}
          opensDialog disabled={!available} onClick={() => select(item)} />)}</FlatDirectory></section>;
    })}
    {!honors.length && <p className="play-empty">No football trophies or individual awards have been recorded.</p>}
    {selection && available && <DetailDialog {...dialog} title={footballAchievementLabel(selection.entry, selection.country)} mode="details"
      description={`${selection.name} · ${selection.entry.year}`} onDismiss={() => select(undefined)}>
      <Rows items={[{ label: 'Competition', value: selection.entry.title === 'world-player' ? 'Season-wide evaluation' :
        competitionName(selection.entry.competition, selection.country) },
        { label: 'Player appearances', value: selection.entry.appearances }]} />
    </DetailDialog>}
  </>;
}
