import { useState } from 'react';
import { localFootballClub, professionalSports, sportsDirectory, sportsOrganization } from '../src/data/professionalSports';
import { skills } from '../src/data/skills';
import { sportsEntryIssues, sportsParticipation, sportsReadiness, sportsTrainingIssue, sportsTrialIssue } from '../src/engine/sportsCareer';
import { currentSportsContract, sportsTrainingLimit } from '../src/engine/sportsTypes';
import type { SportsSeason } from '../src/engine/sportsTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

const football = professionalSports.football;
const availabilityLabels = { available: 'Played', medical: 'Medical leave', unavailable: 'Unavailable' } as const;
const contractEnd = { expired: 'Contract expired', left: 'Left the club', retired: 'Retired', died: 'Death' } as const;

export function SpecialCareersPage({ go }: { go: Navigate }) {
  return <FlatDirectory label="Special careers">
    <MenuRow icon="trophy" title="Professional Sports" detail="Explore a career as an athlete."
      chevron onClick={() => go('professional-sports')} />
  </FlatDirectory>;
}

export function ProfessionalSportsPage({ go }: { go: Navigate }) {
  return <FlatDirectory label="Professional sports">
    {sportsDirectory.map((sport) => sport.id === 'football'
      ? <MenuRow key={sport.id} icon={football.icon} title={sport.name} detail="Prepare for a trial or manage your career."
          chevron onClick={() => go('football-career')} />
      : <MenuRow key={sport.id} icon={skills[sport.skill].icon} title={sport.name} detail="Coming Soon" />)}
  </FlatDirectory>;
}

function PhysicalReadiness({ life }: { life: Life }) {
  const { attributes } = life.character;
  const form = sportsReadiness(life, football.id);
  return <FlatDirectory label="Football readiness">
    <MenuRow icon={football.icon} title="Football Skill"><PageMeter label="Proficiency" value={form.skill} /></MenuRow>
    <MenuRow icon="fitness" title="Physical Condition">
      <PageMeter label="Athleticism" value={attributes.athleticism} />
      <PageMeter label="Health" value={attributes.health} />
    </MenuRow>
    <MenuRow icon="study" title="Discipline"><PageMeter label="Discipline" value={attributes.discipline} /></MenuRow>
  </FlatDirectory>;
}

export function FootballCareerPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'trial' | 'contract' | 'leave' | 'retire'>();
  const career = life.sports;
  const contract = currentSportsContract(life);
  const club = contract ? sportsOrganization(contract.organization)! : localFootballClub(life.character.city);
  const form = sportsReadiness(life, football.id);
  const participation = contract && sportsParticipation(life, contract.sport);
  const trialIssue = sportsTrialIssue(life, football.id);
  const entryIssues = sportsEntryIssues(life, football.id);
  const trainingIssue = sportsTrainingIssue(life);
  const sessions = career?.training?.year === life.year ? career.training.sessions : 0;
  const hasHistory = !!career?.contracts.length;
  const stage = career?.retired ? 'Retired athlete' : hasHistory ? 'Free agent' :
    form.schoolYears || form.competitions || life.academic.enrollment?.extracurricular === football.schoolClub ? 'Amateur athlete' :
      form.skill >= football.minimum.skill ? 'Developing athlete' : 'Recreational';
  const actionOpen = !life.character.causeOfDeath && !life.pending && !life.notices.length && !career?.offer;
  const showDialog = (value: typeof dialog) => { clearMessage(); show(value); };
  return <>
    <FlatDirectory label="Football career">
      <MenuRow icon={football.icon} title={contract ? club.name : stage}
        detail={contract ? `Professional athlete · ${club.city}` : `Local club · ${club.name}`} />
      {contract ? <>
        <MenuRow icon="trophy" title="Season Performance" detail={participation?.issue ?? 'Available to play'}>
          <PageMeter label="Performance" value={contract.performance} />
        </MenuRow>
        <MenuRow icon="files" title="View Contract" detail={`${money(contract.salary)}/year · ${contract.end - life.year} years remaining`}
          opensDialog onClick={() => showDialog('contract')} />
        <MenuRow icon="fitness" title="Club Training" detail={trainingIssue ?? `${sessions} of ${sportsTrainingLimit} sessions this year`}
          disabled={busy || !actionOpen || !!trainingIssue} onClick={() => void dispatch({ type: 'sports-train' })} />
      </> : <>
        <MenuRow icon="clipboard" title="Professional Eligibility" detail={trialIssue ?? 'Eligible for a local trial'} />
        <MenuRow icon="football" title="Attend a Trial" detail={`One opportunity per year with ${club.name}.`}
          opensDialog disabled={busy || !actionOpen || !!trialIssue} onClick={() => showDialog('trial')} />
      </>}
      <MenuRow icon="study" title={contract ? 'Football Skill Training' : 'Develop Football Skill'}
        detail={`Existing skill training opens at age ${football.participationAge}.`} chevron onClick={() => go('skill', 'football~football-career')} />
      {hasHistory && <MenuRow icon="history" title="Sports Career History" detail={`${career!.seasons.length} seasons on record`}
        chevron onClick={() => go('sports-history')} />}
      {contract && <>
        <MenuRow icon="exit" title="Leave Professional Football" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('leave')} />
        <MenuRow icon="retire" title="Retire from Football" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('retire')} />
      </>}
    </FlatDirectory>
    <PhysicalReadiness life={life} />
    {!contract && (entryIssues.length > 0 || form.schoolYears > 0 || form.schoolAwards > 0 || form.competitions > 0) &&
      <FlatDirectory label="Requirements and experience">
        {entryIssues.filter((issue) => issue !== trialIssue).map((issue) => <MenuRow key={issue} title={issue} />)}
        {form.schoolYears > 0 && <MenuRow title="School football" value={`${form.schoolYears} years`} />}
        {form.schoolAwards > 0 && <MenuRow title="School football achievements" value={String(form.schoolAwards)} />}
        {form.competitions > 0 && <MenuRow title="Amateur competition records" value={String(form.competitions)} />}
      </FlatDirectory>}
    {dialog === 'trial' && actionOpen && <DetailDialog title="Attend a Professional Trial" mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name={football.icon} />} dismissDisabled={busy}
      description={`Show your football skills to ${club.name} in ${club.city}. The club may offer you a professional contract based on your trial.`}
      onDismiss={() => show(undefined)}>
      <Rows items={[{ label: 'Attempts', value: 'One per year' }]} />
      <Feedback error={problem ?? trialIssue} />
      <Button kind="primary" disabled={busy || !!trialIssue} onClick={() => {
        void dispatch({ type: 'sports-trial', sport: football.id }).then((saved) => { if (saved) show(undefined); });
      }}>Attend Trial</Button>
    </DetailDialog>}
    {dialog === 'contract' && contract && !life.pending && !life.notices.length &&
      <DetailDialog title="Professional Contract" mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="files" />}
        description={`${club.name} pays your contract salary when the season closes on Age Up. Medical leave reduces pay, and legal unavailability suspends it.`}
        onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Sport', value: football.name }, { label: 'Club', value: club.name },
          { label: 'Annual salary', value: money(contract.salary) },
          { label: 'Contract term', value: `${contract.start}–${contract.end}` },
          { label: 'Remaining seasons', value: contract.end - life.year },
          { label: 'Career earnings', value: money(career!.seasons.reduce((sum, season) => sum + season.earnings, 0)) },
        ]} />
      </DetailDialog>}
    {(dialog === 'leave' || dialog === 'retire') && contract && actionOpen && <DetailDialog
      title={dialog === 'retire' ? 'Retire from Football' : 'Leave Professional Football'} mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name={dialog === 'retire' ? 'retire' : 'exit'} />} dismissDisabled={busy}
      description={`End your contract with ${club.name} now. You give up pay for the uncompleted season and keep your past records.` +
        (dialog === 'retire' ? ' Retirement closes your Football career.' : ' You can try out again in a future year.')}
      onDismiss={() => show(undefined)}>
      <Feedback error={problem} />
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'sports-leave', retire: dialog === 'retire' }).then((saved) => { if (saved) show(undefined); });
      }}>{dialog === 'retire' ? 'Retire' : 'Leave Club'}</Button>
    </DetailDialog>}
  </>;
}

export function SportsHistoryPage({ life }: { life: Life }) {
  const [selection, show] = useState<SportsSeason>();
  const career = life.sports;
  const debut = career?.contracts[0];
  if (!career || !debut) return <p className="play-empty">No professional sports records yet.</p>;
  const selectedContract = selection && career.contracts.find(({ start }) => start === selection.contractStart);
  const selectedClub = selectedContract && sportsOrganization(selectedContract.organization);
  return <>
    <Rows items={[
      { label: 'Professional debut', value: `${debut.start} · Age ${debut.start - life.character.birthYear}` },
      { label: 'Seasons on record', value: career.seasons.length },
      { label: 'Gross earnings received', value: money(career.seasons.reduce((sum, season) => sum + season.earnings, 0)) },
    ]} />
    <FlatDirectory label="Contract history">
      {[...career.contracts].reverse().map((contract) =>
        <MenuRow key={contract.start} icon="files" title={sportsOrganization(contract.organization)!.name}
          detail={`${contract.start}–${contract.ended?.year ?? contract.end} · ${contract.ended ? contractEnd[contract.ended.reason] : 'Active'}`}
          value={`${money(contract.salary)}/yr`} />)}
    </FlatDirectory>
    {!!career.seasons.length && <FlatDirectory label="Season records">
      {[...career.seasons].reverse().map((season) =>
        <MenuRow key={season.year} icon="calendar" title={`${season.year} Season`} detail={availabilityLabels[season.availability]}
          value={money(season.earnings)} opensDialog onClick={() => show(season)} />)}
    </FlatDirectory>}
    {selection && selectedClub && !life.notices.length && !life.pending && !career.offer &&
      <DetailDialog title={`${selection.year} Season`} mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="calendar" />}
        description={`Review your season with ${selectedClub.name} in ${selectedClub.city}.`} onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Participation', value: availabilityLabels[selection.availability] },
          { label: 'Club training sessions', value: selection.sessions },
          { label: 'Gross earnings received', value: money(selection.earnings) },
        ]} />
        <PageMeter label="Performance" value={selection.performance} />
      </DetailDialog>}
  </>;
}
