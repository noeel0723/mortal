import { useState } from 'react';
import { cityFootballClubs, countryFootballLeagues, footballClub, footballLeague, footballPositionIds, footballPositionLabel } from '../src/data/footballWorld';
import type { FootballClub, FootballPosition } from '../src/data/footballWorld';
import { countryOf } from '../src/data/geography';
import { professionalSports } from '../src/data/professionalSports';
import {
  academyEvaluationLabels, academySessions, academyTrainingIssue, academyTrialIssue, footballInterest,
  footballInterestLabels, footballPositionIssue, footballRecruitment, sportsReadiness,
} from '../src/engine/footballDevelopment';
import { footballSalaryRange, sportsTrialIssue } from '../src/engine/sportsCareer';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import type { Navigate } from './playPages';
import { canOpenCatalogDetails, FlatDirectory, MenuRow, PageMeter, PrimaryCatalog } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

const football = professionalSports.football;

export function FootballPositionDialog({ life, close }: { life: Life; close: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const current = life.sports?.football?.position;
  const [position, choose] = useState<FootballPosition | ''>(current ?? '');
  const issue = footballPositionIssue(life);
  return <DetailDialog title="Player Position" description="Select your preferred position for future trials. Clubs consider position fit alongside your overall readiness."
    eventCategory="Professional Sports" titleIcon={<Icon name={football.icon} />} mode="selection" dismissDisabled={busy} onDismiss={close}>
    <label className="gift-picker">Preferred position
      <select value={position} disabled={busy} onChange={(event) => {
        const next = footballPositionIds.find((id) => id === event.target.value);
        if (next) choose(next);
      }}>
        <option value="" disabled>Choose a position</option>
        {footballPositionIds.map((id) => <option key={id} value={id}>{footballPositionLabel(id)}</option>)}
      </select>
    </label>
    <Feedback error={problem ?? issue} />
    <Button kind="primary" disabled={busy || !!issue || !position || position === current} onClick={() => {
      if (position) void dispatch({ type: 'football-position', position }).then((saved) => { if (saved) close(); });
    }}>Save Position</Button>
  </DetailDialog>;
}

export function FootballClubDialog({ life, club, close, trial = false }: {
  life: Life; club: FootballClub; close: () => void; trial?: boolean;
}) {
  const { busy, dispatch, problem } = useGame();
  const league = footballLeague(club.league)!;
  const evaluation = footballRecruitment(life, club);
  const issue = sportsTrialIssue(life, football.id, club.id);
  const interest = footballInterest(life, club.id);
  const local = life.character.city === club.city;
  const salary = local ? footballSalaryRange(life, club) : club.salary;
  return <DetailDialog title={trial ? `Trial with ${club.name}` : club.name}
    description={trial ? 'You can attend one professional trial per year. A strong trial may lead to a full-time contract.'
      : `${club.name} plays in ${league.name} and is based in ${club.city}, ${club.countryName}.`}
    eventCategory="Professional Sports" titleIcon={<Icon name={football.icon} />} mode={trial ? 'confirmation' : 'details'}
    dismissDisabled={busy} onDismiss={close}>
    <Rows items={[
      { label: 'League', value: `${league.name} · ${league.division}` },
      ...(trial ? [{ label: 'Trial position', value: footballPositionLabel(evaluation.position) }] : [
        { label: 'Club reputation', value: `${club.reputation}/100` },
        { label: 'League reputation', value: `${league.reputation}/100` },
        { label: 'League difficulty', value: `${league.difficulty}/100` },
        { label: 'Domestic schedule', value: `${league.teams} teams · ${league.fixtures} fixtures per season` },
        { label: 'Club strength', value: `${club.strength}/100` },
        { label: 'Academy quality', value: `${club.academy}/100` },
      ]),
      { label: local ? 'Typical annual salary' : 'Base annual salary', value: `${money(salary.min)}–${money(salary.max)}` },
      { label: 'Recruitment target', value: `${evaluation.threshold}/100 · Looking for a ${evaluation.need}` },
      { label: 'Your readiness', value: `${evaluation.rating}/100` },
      ...(interest ? [{ label: 'Scouting', value: footballInterestLabels[interest] }] : []),
      ...(!trial ? [{ label: 'Trial availability', value: issue ?? 'Open to applications' }] : []),
    ]} />
    {trial && <>
      <Feedback error={problem ?? issue} />
      <Button kind="primary" disabled={busy || !!issue} onClick={() => {
        void dispatch({ type: 'sports-trial', sport: football.id, club: club.id }).then((saved) => { if (saved) close(); });
      }}>Attend Trial</Button>
    </>}
  </DetailDialog>;
}

export function FootballClubsPage({ life, mode }: { life: Life; mode: 'browse' | 'trials' | 'scouting' }) {
  const { clearMessage } = useGame();
  const [selected, choose] = useState<FootballClub>();
  const { city } = life.character;
  const local = cityFootballClubs(city);
  const report = life.sports?.football?.scouting;
  const available = canOpenCatalogDetails(life);
  const clubs = mode === 'scouting' ? local.filter((club) => footballInterest(life, club.id)) : local;
  const row = (club: FootballClub) => {
    const league = footballLeague(club.league)!;
    const issue = mode === 'trials' ? sportsTrialIssue(life, football.id, club.id) : null;
    const interest = footballInterest(life, club.id);
    return <MenuRow key={club.id} title={club.name} icon={football.icon} opensDialog
      detail={`${league.name} · ${club.city} · ${issue ?? (interest ? footballInterestLabels[interest] : `Reputation ${club.reputation}/100`)}`}
      disabled={!available}
      onClick={() => { clearMessage(); choose(club); }} />;
  };
  return <>
    {mode === 'scouting' && !!report?.position && <p className="play-empty">
      Evaluated for {footballPositionLabel(report.position)} in {report.year}.
    </p>}
    <FlatDirectory label={mode === 'scouting' ? 'Scouting interest' : `Clubs in ${city}`}>
      {clubs.map(row)}
      {!clubs.length && <p className="play-empty">No clubs have shown interest this year.</p>}
    </FlatDirectory>
    {mode === 'browse' && countryFootballLeagues(countryOf(city)).map((league) => {
      const elsewhere = league.clubs.map((id) => footballClub(id)!).filter((club) => club.city !== city);
      return elsewhere.length > 0 && <section key={league.divisionId} aria-label={league.name}>
        <h2 className="school-section-title">{league.name} · {league.division}</h2>
        <FlatDirectory label={league.name}>{elsewhere.map(row)}</FlatDirectory>
      </section>;
    })}
    {selected && available && <FootballClubDialog club={selected} life={life} close={() => choose(undefined)}
      trial={mode === 'trials' || (mode === 'scouting' && footballInterest(life, selected.id) === 'invited')} />}
  </>;
}

export function FootballAcademyPage({ life, go, overview = false, fromOccupation = false }: {
  life: Life; go: Navigate; overview?: boolean; fromOccupation?: boolean;
}) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'profile' | 'progress' | 'position' | 'leave' | FootballClub>();
  const state = life.sports?.football;
  const preferred = state?.position;
  const active = state?.academy;
  const club = active && footballClub(active.club)!;
  const available = canOpenCatalogDetails(life);
  const positionIssue = footballPositionIssue(life);
  const training = academyTrainingIssue(life);
  const sessions = academySessions(life);
  const form = sportsReadiness(life, football.id);
  const status = active?.evaluation ? academyEvaluationLabels[active.evaluation.result] : 'New member';
  const open = (value: typeof dialog) => { clearMessage(); show(value); };
  const close = () => show(undefined);
  const trialClub = typeof dialog === 'object' ? dialog : undefined;
  const trialIssue = trialClub && academyTrialIssue(life, trialClub);
  const historyOrigin = overview ? 'academy-overview' : fromOccupation ? 'football-academy~career' : 'football-academy';
  return <>
    {active && club ? <>
      <PrimaryCatalog label="Academy membership" icon={football.icon} title={`${club.name} Youth Academy`}
        detail={status} opensDialog disabled={!available} onClick={() => open('profile')}>
        <PageMeter label="Development" value={active.rating} />
      </PrimaryCatalog>
      <FlatDirectory label="Academy actions">
        <MenuRow title="Academy Training" icon="fitness" detail={training ?? `${sessions} of ${football.academy.trainingLimit} sessions this year`}
          disabled={busy || !!training} onClick={() => void dispatch({ type: 'football-academy-train' })} />
        <MenuRow title="Development Progress" icon="stats" opensDialog disabled={!available} onClick={() => open('progress')} />
        <MenuRow title="Player Position" icon="person" opensDialog disabled={!!positionIssue}
          detail={positionIssue ?? (preferred ? footballPositionLabel(preferred) : 'Choose your preferred position')}
          onClick={() => open('position')} />
        {overview && <>
          <MenuRow title="Develop Football Skill" icon="study" chevron onClick={() => go('skill', 'football~football-career')} />
          <MenuRow title="Browse Clubs" icon="world" chevron onClick={() => go('football-clubs')} />
          {life.character.age >= football.scouting.minAge &&
            <MenuRow title="Scouting Interest" icon="search" chevron onClick={() => go('football-clubs', 'scouting')} />}
        </>}
        <MenuRow title="Leave Academy" icon="exit" opensDialog disabled={!available || busy} onClick={() => open('leave')} />
      </FlatDirectory>
    </> : <FlatDirectory label="Local youth academies">
      {cityFootballClubs(life.character.city).map((candidate) => <MenuRow key={candidate.id} icon={football.icon}
        title={`${candidate.name} Youth Academy`} detail={academyTrialIssue(life, candidate) ?? `Academy quality ${candidate.academy}/100 · Trial available`}
        opensDialog disabled={!available} onClick={() => open(candidate)} />)}
    </FlatDirectory>}
    {!!state?.academyHistory?.length && <FlatDirectory label="Academy records">
      <MenuRow title="Academy History" icon="history" chevron onClick={() => go('sports-history', historyOrigin)} />
    </FlatDirectory>}
    {available && trialClub && <DetailDialog title={`${trialClub.name} Academy Trial`}
      description={`Attend a trial in ${trialClub.city}. An academy place lets you train alongside school. You can attend one academy trial per year.`}
      eventCategory="Professional Sports" titleIcon={<Icon name={football.icon} />} mode="confirmation" dismissDisabled={busy} onDismiss={close}>
      <Rows items={[
        { label: 'Academy quality', value: `${trialClub.academy}/100` },
        { label: 'Ages', value: `${football.academy.minAge}–${football.academy.maxAge}` },
        { label: 'Minimum Football skill', value: `${football.academy.minimumSkill}%` },
      ]} />
      <Feedback error={problem ?? trialIssue} />
      <Button kind="primary" disabled={busy || !!trialIssue} onClick={() => {
        void dispatch({ type: 'football-academy-trial', club: trialClub.id }).then((saved) => { if (saved) close(); });
      }}>Attend Academy Trial</Button>
    </DetailDialog>}
    {available && active && club && (dialog === 'profile' || dialog === 'progress') && <DetailDialog
      title={dialog === 'profile' ? `${club.name} Youth Academy` : 'Development Progress'}
      description={dialog === 'profile' ? `Your academy in ${club.city} supports your development alongside school.` :
        'Your evaluation reflects football ability, training participation, discipline, health, and competition experience.'}
      mode="details" eventCategory="Professional Sports" titleIcon={<Icon name={football.icon} />} onDismiss={close}>
      {dialog === 'profile' ? <Rows items={[
        { label: 'Joined', value: active.joined },
        { label: 'Academy quality', value: `${club.academy}/100` },
        { label: 'Status', value: status },
      ]} /> : <>
        <PageMeter label="Development" value={active.rating} />
        <PageMeter label="Football skill" value={form.skill} />
        <Rows items={[
          { label: 'Development years', value: life.year - active.joined },
          { label: 'Sessions this year', value: `${sessions} of ${football.academy.trainingLimit}` },
          { label: 'Coach evaluation', value: status },
        ]} />
        {active.evaluation?.warnings === 1 && <Feedback notice="Continued poor participation or development could cost you your academy place." />}
      </>}
    </DetailDialog>}
    {available && dialog === 'position' && <FootballPositionDialog life={life} close={close} />}
    {available && club && dialog === 'leave' && <DetailDialog title="Leave the Academy"
      description={`End your membership with ${club.name}. Your school enrollment and football skill progress are kept.`}
      eventCategory="Professional Sports" titleIcon={<Icon name="exit" />} mode="confirmation" dismissDisabled={busy} onDismiss={close}>
      <Feedback error={problem} />
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'football-academy-leave' }).then((saved) => { if (saved) close(); });
      }}>Leave Academy</Button>
    </DetailDialog>}
  </>;
}
