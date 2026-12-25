import { useState } from 'react';
import { cityFootballClubs, footballClub, footballLeague, footballPositionLabel } from '../src/data/footballWorld';
import { professionalSports, sportsDirectory } from '../src/data/professionalSports';
import { skills } from '../src/data/skills';
import { footballTransferRequestIssue, sportsEntryIssues, sportsParticipation, sportsReadiness, sportsTrainingIssue, sportsTrialIssue } from '../src/engine/sportsCareer';
import { academyEndLabels, footballPositionIssue } from '../src/engine/footballDevelopment';
import { footballPlayerProfile, squadRoleLabels } from '../src/engine/footballPerformance';
import { footballInjuryTrainingIssue } from '../src/engine/footballInjury';
import { competitionName } from '../src/data/footballCompetitions';
import { currentSportContract, isSportRetired, sportsTrainingLimit } from '../src/engine/sportsTypes';
import type { SportsSeason } from '../src/engine/sportsTypes';
import { activeCompany } from '../src/engine/business';
import { businessStageLabels } from '../src/data/businesses';
import { activeFameTrack } from '../src/engine/fame';
import { fameTierLabel, fameTrackCatalog } from '../src/data/fame';
import { activeCombatCareer, combatRecordText } from '../src/engine/combat';
import { activePoliticalOffice } from '../src/engine/politics';
import { activeSyndicate } from '../src/engine/syndicate';
import { syndicateRankSpecs } from '../src/data/syndicate';
import { activeService, serviceHeadline } from '../src/engine/service';
import { activeAstronaut, astronautHeadline } from '../src/engine/space';
import { activeMogulStudio } from '../src/engine/mogul';
import { mogulStudioSpecs } from '../src/data/mogul';
import { disciplineSpecs } from '../src/data/combat';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FootballAcademyPage, FootballClubDialog, FootballPositionDialog } from './footballDevelopmentPages';
import { footballMatchRating, footballSeasonHeadline, FootballPlayerDetails, FootballSeasonDetails, FootballTrainingDialog } from './footballProfessionalPages';
import { FootballCompetitionDetails } from './footballEnrichmentPages';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow, PageMeter, PrimaryCatalog } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

const football = professionalSports.football;
const availabilityLabels = { available: 'Played', medical: 'Medical leave', unavailable: 'Unavailable' } as const;
const contractEnd = { expired: 'Contract expired', left: 'Left the club', retired: 'Retired', died: 'Death', transferred: 'Transferred' } as const;

export function SpecialCareersPage({ life, go }: { life: Life; go: Navigate }) {
  const company = activeCompany(life);
  const fameTrack = activeFameTrack(life);
  const footballContract = currentSportContract(life, 'football');
  const basketballContract = currentSportContract(life, 'basketball');
  const combatCareer = activeCombatCareer(life);
  const politicalOffice = activePoliticalOffice(life);
  const syndicate = activeSyndicate(life);
  const service = activeService(life);
  const astronaut = activeAstronaut(life);
  const mogul = activeMogulStudio(life);
  const activeSport = footballContract ?? basketballContract;
  const activeHeadline = politicalOffice
    ? `${politicalOffice.title} (Approval ${politicalOffice.approval}%)`
    : syndicate
      ? `${syndicateRankSpecs[syndicate.rank].title} · ${syndicate.familyName}`
      : service
        ? serviceHeadline(service)
        : company
      ? `CEO · ${company.name}`
      : fameTrack && life.fame
        ? `${fameTierLabel(life.fame.fame)} · ${fameTrackCatalog[fameTrack].name}`
        : activeSport
          ? (activeSport.sport === 'football' ? 'Professional Footballer' : 'Professional Basketball Player')
          : combatCareer
            ? `${combatCareer.beltHeld ? 'World Champion · ' : ''}${disciplineSpecs[combatCareer.discipline].shortName} Fighter`
            : 'No active special career';

  return <>
    <CatalogProfile
      life={life}
      label="Special careers overview"
      title="Special Careers"
      icon="trophy"
      detail={activeHeadline}
      category="Career"
      description="Pursue specialized high-ambition tracks beyond conventional employment — lead a company, rise to fame in entertainment, or compete in professional sports."
      details={<Rows items={[
        { label: 'Active track', value: activeHeadline },
        { label: 'Politics status', value: politicalOffice ? `${politicalOffice.title} (Approval ${politicalOffice.approval}%)` : 'Not currently in public office' },
        { label: 'Business status', value: company ? `${company.name} (${businessStageLabels[company.stage]})` : 'Not currently running a company' },
        { label: 'Entertainment status', value: fameTrack && life.fame ? `${life.fame.stageName} (Fame ${life.fame.fame}%)` : 'No active entertainment track' },
        { label: 'Sports status', value: activeSport
          ? `${activeSport.sport === 'football' ? 'Football' : 'Basketball'} contract active`
          : combatCareer
            ? `${disciplineSpecs[combatCareer.discipline].shortName} Fighter (${combatRecordText(combatCareer)})`
            : 'No active pro sports contract' },
      ]} />}
    />
    <FlatDirectory label="Special careers">
      <MenuRow
        icon="leadership"
        title="Business & CEO"
        detail={company ? `${company.name} · ${businessStageLabels[company.stage]} · ${money(company.valuation)}` : 'Found, grow, and IPO your own company across 10 industries.'}
        chevron
        onClick={() => go('business')}
      />
      <MenuRow
        icon="star"
        title="Fame & Entertainment"
        detail={fameTrack && life.fame
          ? `${life.fame.stageName} · ${fameTierLabel(life.fame.fame)} (Fame ${life.fame.fame}%)`
          : 'Become a Music Artist, Film & TV Actor, or Content Creator.'}
        chevron
        onClick={() => go('fame')}
      />
      <MenuRow
        icon="trophy"
        title="Professional Sports"
        detail={activeSport
          ? `${activeSport.sport === 'football' ? 'Football' : 'Basketball'} · Manage contract & competitions.`
          : combatCareer
            ? `${disciplineSpecs[combatCareer.discipline].shortName} · ${combatRecordText(combatCareer)} · Fight Camp & Bouts.`
            : 'Explore pro careers in Football, Basketball & Combat Sports.'}
        chevron
        onClick={() => go('professional-sports')}
      />
      <MenuRow
        icon="court"
        title="Politics & Public Office"
        detail={politicalOffice
          ? `${politicalOffice.title} · Approval ${politicalOffice.approval}% · ${money(politicalOffice.salary)}/yr`
          : 'Run for Councilor, Mayor, Governor, or President.'}
        chevron
        onClick={() => go('politics')}
      />
      <MenuRow
        icon="fist"
        title="Organized Crime / Syndicate"
        detail={syndicate
          ? `${syndicateRankSpecs[syndicate.rank].title} · ${syndicate.familyName} (Standing ${syndicate.standing}%)`
          : 'Join a local syndicate and climb from Associate to Godfather.'}
        chevron
        onClick={() => go('syndicate')}
      />
      <MenuRow
        icon={service?.kind === 'agency' ? 'spy' : 'medal'}
        title="Military & Secret Agency"
        detail={service
          ? `${serviceHeadline(service)} · ${money(service.salary)}/yr`
          : 'Enlist in the Armed Forces or join your nation’s Secret Agency.'}
        chevron
        onClick={() => go('service')}
      />
      <MenuRow
        icon="rocket"
        title="Space Agency & Tourism"
        detail={astronaut
          ? `${astronautHeadline(astronaut)} · ${astronaut.missionsCompleted} missions`
          : 'Join NASA/ESA/JAXA/BRIN Space or book Billionaire Space Tourism.'}
        chevron
        onClick={() => go('space')}
      />
      <MenuRow
        icon="cinema"
        title="Media Mogul"
        detail={mogul
          ? `${mogul.name} (${mogulStudioSpecs[mogul.kind].title}) · Val ${money(mogul.valuation)}`
          : 'Own a Film Studio, Record Label, or Talent Agency.'}
        chevron
        onClick={() => go('mogul')}
      />
    </FlatDirectory>
  </>;
}

export function ProfessionalSportsPage({ go }: { go: Navigate }) {
  return <FlatDirectory label="Professional sports">
    {sportsDirectory.map((sport) => sport.id === 'football'
      ? <MenuRow key={sport.id} icon={football.icon} title={sport.name} detail="Prepare for a trial or manage your career."
          chevron onClick={() => go('football-career')} />
      : sport.id === 'basketball'
        ? <MenuRow key={sport.id} icon={professionalSports.basketball.icon} title={sport.name} detail="Prepare for a tryout or manage your career."
            chevron onClick={() => go('basketball-career')} />
        : <MenuRow key={sport.id} icon={skills[sport.skill].icon} title={sport.name} detail="Pro MMA & Boxing career."
            chevron onClick={() => go('combat-career')} />)}
  </FlatDirectory>;
}

export function FootballCareerPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [dialog, show] = useState<'profile' | 'club' | 'position' | 'contract' | 'training' | 'squad' | 'leave' | 'retire'>();
  const career = life.sports;
  const contract = currentSportContract(life, 'football');
  if (career?.football?.academy) return <FootballAcademyPage life={life} go={go} overview />;
  const club = contract && footballClub(contract.organization)!;
  const league = club && footballLeague(club.league)!;
  const form = sportsReadiness(life, football.id);
  const participation = contract && sportsParticipation(life, contract.sport);
  const trialOpen = cityFootballClubs(life.character.city).some((item) => !sportsTrialIssue(life, football.id, item.id));
  const entryIssues = sportsEntryIssues(life, football.id);
  const trainingIssue = sportsTrainingIssue(life);
  const transferRequestIssue = footballTransferRequestIssue(life, participation?.issue);
  const sessions = career?.training?.year === life.year ? career.training.sessions : 0;
  const academyHistory = career?.football?.academyHistory ?? [];
  const graduate = academyHistory.findLast(({ reason }) => reason === 'graduated');
  const footballContracts = career?.contracts.filter((c) => c.sport === 'football') ?? [];
  const footballSeasons = career?.seasons.filter((s) => !s.basketball) ?? [];
  const retired = isSportRetired(life, 'football');
  const hasHistory = footballContracts.length > 0 || academyHistory.length > 0;
  const stage = retired ? 'Retired athlete' : footballContracts.length ? 'Free agent' : graduate ? 'Academy graduate' :
    form.schoolYears || form.competitions || life.academic.enrollment?.extracurricular === football.schoolClub ? 'Amateur athlete' :
      form.skill >= football.minimum.skill ? 'Developing athlete' : 'Recreational';
  const detailsAvailable = canOpenCatalogDetails(life);
  const actionOpen = !life.character.causeOfDeath && detailsAvailable;
  const scoutingCount = career?.football?.scouting?.interests.length ?? 0;
  const { attributes, age } = life.character;
  const preferredPosition = career?.football?.position;
  const player = contract && footballPlayerProfile(life, contract, participation?.status);
  const position = player?.position ?? preferredPosition;
  const offerCount = career?.market?.offers.length ?? 0;
  const hasProfessionalHistory = footballContracts.length > 0;
  const positionIssue = footballPositionIssue(life);
  const canDevelop = !retired && life.career.retiredYear === null && !life.character.causeOfDeath;
  const showAcademy = canDevelop && age >= football.academy.minAge && age <= football.academy.maxAge;
  const showDialog = (value: typeof dialog) => { clearMessage(); show(value); };
  return <>
    <PrimaryCatalog label="Football profile" icon={football.icon} title={club?.name ?? football.name}
      detail={league ? `${league.name} · ${league.division} · ${player!.position} · ${squadRoleLabels[player!.role]}` : stage}
      value={player ? `OVR ${player.overall}` : undefined}
      opensDialog disabled={!detailsAvailable} onClick={() => show('profile')}>
      {contract ? <PageMeter label="Performance" value={contract.performance} /> : <PageMeter label="Proficiency" value={form.skill} />}
    </PrimaryCatalog>
    <FlatDirectory label="Football career actions">
      {contract ? <>
        <MenuRow icon="fitness" title="Club Training" detail={trainingIssue ?? `${sessions} of ${sportsTrainingLimit} sessions this year`}
          opensDialog disabled={busy || !actionOpen || !!trainingIssue} onClick={() => showDialog('training')} />
        <MenuRow icon="classroom" title="Squad Role" detail={player && squadRoleLabels[player.role]}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('squad')} />
        <MenuRow icon="classroom" title="Team" detail="Coaches and teammates" chevron onClick={() => go('football-team')} />
        <MenuRow icon="football" title="Club Information" detail={participation?.issue ?? club?.city}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('club')} />
        <MenuRow icon="files" title="View Contract" detail={`${money(contract.salary)}/year`}
          opensDialog disabled={!detailsAvailable} onClick={() => showDialog('contract')} />
        <MenuRow icon="world" title="Request Transfer" detail={transferRequestIssue ?? 'Ask your club to consider transfer bids'}
          disabled={busy || !actionOpen || !!transferRequestIssue} onClick={() => void dispatch({ type: 'football-transfer-request' })} />
        <MenuRow icon="calendar" title="Season Records" detail={`${footballSeasons.length} seasons on record`}
          chevron onClick={() => go('sports-history', 'seasons')} />
      </> : null}
      <MenuRow icon="study" title={contract ? 'Football Skill Training' : 'Develop Football Skill'}
        detail={age < football.participationAge ? `Opens at age ${football.participationAge}.` : undefined} chevron onClick={() => go('skill', 'football~football-career')} />
      {!contract && showAcademy && <MenuRow icon="school" title="Youth Academy"
        detail={`Local academy opportunities for ages ${football.academy.minAge}–${football.academy.maxAge}`}
        chevron onClick={() => go('football-academy')} />}
      {!contract && canDevelop && age >= football.participationAge && <MenuRow icon="person" title="Player Position"
        detail={positionIssue ?? (preferredPosition ? footballPositionLabel(preferredPosition) : 'Choose your preferred position')}
        opensDialog disabled={busy || !!positionIssue} onClick={() => showDialog('position')} />}
      {!contract && <>
        <MenuRow icon="world" title="Browse Clubs" detail="Explore local clubs and national leagues." chevron onClick={() => go('football-clubs')} />
        {canDevelop && age >= football.entryAge && <MenuRow icon="football" title="Professional Trials"
          detail={trialOpen ? 'Choose a local club for your annual trial.' : entryIssues[0] ?? 'Review local trial eligibility.'}
          chevron onClick={() => go('football-clubs', 'trials')} />}
        {canDevelop && age >= football.scouting.minAge && <MenuRow icon="search" title="Scouting Interest"
          detail={scoutingCount ? `${scoutingCount} local ${scoutingCount === 1 ? 'club' : 'clubs'} following your development` : 'No current interest'}
          chevron onClick={() => go('football-clubs', 'scouting')} />}
      </>}
      {canDevelop && hasProfessionalHistory && <MenuRow icon="files" title="Transfers & Renewals"
        detail={offerCount ? `${offerCount} ${offerCount === 1 ? 'offer' : 'offers'} this season` : 'Review club interest'}
        chevron onClick={() => go('football-transfers')} />}
      {hasProfessionalHistory && <>
        {(!retired || career?.national) && <MenuRow icon="world" title="National Team" chevron onClick={() => go('football-national')} />}
        {!!footballSeasons.length && <MenuRow icon="trophy" title="Competitions" chevron onClick={() => go('football-competitions')} />}
        {career?.injury && <MenuRow icon="bandage" title="Injuries & Recovery" detail={footballInjuryTrainingIssue(life) ?? undefined}
          chevron onClick={() => go('football-injuries')} />}
        <MenuRow icon="trophy" title="Achievements & Legacy" chevron onClick={() => go('football-achievements')} />
      </>}
      {hasHistory && <MenuRow icon="history" title="Sports Career History"
        chevron onClick={() => go('sports-history')} />}
      {contract && <>
        <MenuRow icon="exit" title="Leave Professional Football" opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('leave')} />
      </>}
      {hasProfessionalHistory && !retired && <MenuRow icon="retire" title="Retire from Football"
        opensDialog disabled={busy || !actionOpen} onClick={() => showDialog('retire')} />}
    </FlatDirectory>
    {dialog === 'profile' && detailsAvailable && <DetailDialog mode="details" showCategory={false}
      title={club ? `${club.name} · Player Profile` : 'Football Readiness'} eventCategory="Professional Sports"
      titleIcon={<Icon name={football.icon} />}
      description={contract ? 'Review your current playing condition and football experience.' : 'Review your preparation for academy and professional opportunities.'}
      onDismiss={() => show(undefined)}>
      <PageMeter label="Football Skill" value={form.skill} />
      {contract ? <>
        <PageMeter label="Performance" value={contract.performance} />
        <FootballPlayerDetails life={life} contract={contract} />
      </> : <>
        <PageMeter label="Athleticism" value={attributes.athleticism} />
        <PageMeter label="Health" value={attributes.health} />
        <PageMeter label="Discipline" value={attributes.discipline} />
        <Rows items={[
          { label: 'Trial availability', value: trialOpen ? 'Eligible with a local club' : entryIssues[0] ?? 'See club requirements' },
          { label: 'Preferred position', value: position ? footballPositionLabel(position) : 'Unassigned' },
          ...(graduate ? [{ label: 'Academy graduation', value: footballClub(graduate.club)!.name }] : []),
          ...(form.schoolYears > 0 ? [{ label: 'School football', value: `${form.schoolYears} years` }] : []),
          ...(form.schoolAwards > 0 ? [{ label: 'School football achievements', value: form.schoolAwards }] : []),
          ...(form.competitions > 0 ? [{ label: 'Amateur competition records', value: form.competitions }] : []),
        ]} />
      </>}
      {!contract && entryIssues.length > 1 && <section className="detail-bond">
        <h3>Other Requirements</h3>
        <ul>{entryIssues.slice(1).map((issue) => <li key={issue}>{issue}</li>)}</ul>
      </section>}
    </DetailDialog>}
    {dialog === 'training' && contract && actionOpen && <FootballTrainingDialog life={life} contract={contract} close={() => show(undefined)} />}
    {dialog === 'squad' && contract && player && detailsAvailable && <DetailDialog title={squadRoleLabels[player.role]} mode="details"
      eventCategory="Professional Sports" titleIcon={<Icon name="classroom" />} onDismiss={() => show(undefined)}
      description="Selection depends on your role, fitness, recent performance, and competition at the club.">
      <FootballPlayerDetails life={life} contract={contract} squadOnly />
    </DetailDialog>}
    {dialog === 'position' && actionOpen && <FootballPositionDialog life={life} close={() => show(undefined)} />}
    {dialog === 'club' && club && detailsAvailable && <FootballClubDialog life={life} club={club} close={() => show(undefined)} />}
    {dialog === 'contract' && contract && club && league && detailsAvailable &&
      <DetailDialog title="Professional Contract" mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="files" />}
        description={`${club.name} pays your contract salary when the season closes on Age Up. Medical leave reduces pay, and legal unavailability suspends it.`}
        onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Sport', value: football.name }, { label: 'Club', value: club.name },
          { label: 'League', value: `${league.name} · ${league.division}` },
          { label: 'Position', value: footballPositionLabel(player!.position) },
          { label: 'Annual salary', value: money(contract.salary) },
          { label: 'Contract term', value: `${contract.start}–${contract.end}` },
          { label: 'Remaining seasons', value: contract.end - life.year },
          { label: 'Career earnings', value: money(footballSeasons.reduce((sum, season) => sum + season.earnings, 0)) },
        ]} />
      </DetailDialog>}
    {(dialog === 'retire' || (dialog === 'leave' && contract && club)) && actionOpen && <DetailDialog
      title={dialog === 'retire' ? 'Retire from Football' : 'Leave Professional Football'} mode="confirmation"
      eventCategory="Professional Sports" titleIcon={<Icon name={dialog === 'retire' ? 'retire' : 'exit'} />} dismissDisabled={busy}
      description={dialog === 'retire' ?
        (club ? `Retire from football and end your contract with ${club.name}. You keep all completed seasons and can pursue other occupations.` :
          'Retire from professional football as a free agent. You keep all completed records and can pursue other occupations.') :
        `End your contract with ${club?.name}. You give up pay for the uncompleted season and can try out again in a future year.`}
      onDismiss={() => show(undefined)}>
      <Feedback error={problem} />
      <Button kind="danger" disabled={busy} onClick={() => {
        void dispatch({ type: 'sports-leave', retire: dialog === 'retire', sport: 'football' }).then((saved) => { if (saved) show(undefined); });
      }}>{dialog === 'retire' ? 'Retire' : 'Leave Club'}</Button>
    </DetailDialog>}
  </>;
}

export function SportsHistoryPage({ life, scope = 'all' }: { life: Life; scope?: 'all' | 'academy' | 'seasons' }) {
  const [selection, show] = useState<SportsSeason>();
  const career = life.sports;
  const academyHistory = career?.football?.academyHistory ?? [];
  const contracts = career?.contracts.filter((c) => c.sport === 'football') ?? [];
  const seasons = career?.seasons.filter((s) => !s.basketball) ?? [];
  const debut = contracts[0];
  if (!career || (!debut && !academyHistory.length)) return <p className="play-empty">No football career records yet.</p>;
  const selectedContract = selection && contracts.find(({ start }) => start === selection.contractStart);
  const selectedClub = selectedContract && footballClub(selectedContract.organization);
  const detailed = seasons.flatMap(({ football: stats }) => stats ? [stats] : []);
  const clubs = [...new Set(contracts.map(({ organization }) => footballClub(organization)!.name))];
  return <>
    {debut && scope === 'all' && <CatalogProfile life={life} label="Sports career totals" title="Football Records" icon={football.icon}
      detail={`${seasons.length} seasons on record`} category="Professional Sports"
      description="Review your clubs, earnings, and totals from completed seasons."
      details={<Rows items={[
        { label: 'Professional debut', value: `${debut.start} · Age ${debut.start - life.character.birthYear}` },
        { label: 'Seasons on record', value: seasons.length },
        { label: 'Clubs represented', value: clubs.join(', ') },
        { label: 'Gross earnings received', value: money(seasons.reduce((sum, season) => sum + season.earnings, 0)) },
        ...(detailed.length < seasons.length ? [{ label: 'Seasons with detailed statistics', value: `${detailed.length} of ${seasons.length}` }] : []),
        ...(detailed.length ? [
          { label: 'Recorded appearances', value: detailed.reduce((sum, stats) => sum + stats.appearances, 0) },
          { label: 'Recorded goals', value: detailed.reduce((sum, stats) => sum + (stats.goals ?? 0), 0) },
          { label: 'Recorded assists', value: detailed.reduce((sum, stats) => sum + (stats.assists ?? 0), 0) },
          { label: 'Recorded clean sheets', value: detailed.reduce((sum, stats) => sum + stats.cleanSheets, 0) },
          ...(detailed.some((stats) => stats.position === 'GK') ? [
            { label: 'Recorded saves', value: detailed.reduce((sum, stats) => sum + (stats.saves ?? 0), 0) },
          ] : []),
          { label: 'Domestic league titles', value: detailed.filter((stats) => stats.finish === 1 && stats.appearances > 0).length },
        ] : []),
      ]} />} />}
    {scope === 'all' && !!contracts.length && <FlatDirectory label="Contract history">
      {[...contracts].reverse().map((contract) => {
        const club = footballClub(contract.organization)!;
        const league = footballLeague(club.league)!;
        const period = `${contract.start}–${contract.ended?.year ?? contract.end}`;
        const status = contract.ended ? contractEnd[contract.ended.reason] : 'Active';
        return <MenuRow key={contract.start} icon="files" title={club.name}
          detail={[period, status, league.name, contract.position].filter(Boolean).join(' · ')}
          value={`${money(contract.salary)}/yr`} />;
      })}
    </FlatDirectory>}
    {scope !== 'academy' && (scope === 'seasons' || !!seasons.length) && <FlatDirectory label="Season records">
      {!seasons.length && <p className="play-empty">No professional seasons completed yet.</p>}
      {[...seasons].reverse().map((season) => {
        const contract = contracts.find(({ start }) => start === season.contractStart)!;
        const club = footballClub(contract.organization)!;
        return <MenuRow key={season.year} icon="calendar" title={`${season.year} · ${club.name}`}
          detail={footballSeasonHeadline(season.football)}
          value={season.football ? season.football.rating === undefined ? undefined : `${footballMatchRating(season.football.rating)} avg` : money(season.earnings)}
          opensDialog disabled={!canOpenCatalogDetails(life)} onClick={() => show(season)} />;
      })}
    </FlatDirectory>}
    {scope !== 'seasons' && !!academyHistory.length && <FlatDirectory label="Academy history">
      {[...academyHistory].reverse().map((entry) => <MenuRow key={entry.joined} icon="school"
        title={`${footballClub(entry.club)!.name} Youth Academy`}
        detail={`${entry.joined}–${entry.ended} · ${academyEndLabels[entry.reason]}`} value={`${entry.rating}/100`} />)}
    </FlatDirectory>}
    {selection && selectedClub && canOpenCatalogDetails(life) &&
      <DetailDialog title={`${selection.year} Season`} mode="details" eventCategory="Professional Sports" titleIcon={<Icon name="calendar" />}
        description={`Review your season with ${selectedClub.name} in ${selectedClub.city}.`} onDismiss={() => show(undefined)}>
        <Rows items={[
          { label: 'Participation', value: availabilityLabels[selection.availability] },
          { label: 'Club training sessions', value: selection.sessions },
          { label: 'Gross earnings received', value: money(selection.earnings) },
        ]} />
        <PageMeter label="Performance" value={selection.performance} />
        {selection.football ? <FootballSeasonDetails stats={selection.football} leagueName={footballLeague(selectedClub.league)!.name} /> :
          <p>Detailed statistics were unavailable for this season.</p>}
        {selection.competitions?.injury && <Rows items={[{ label: 'League fixtures missed through injury', value: selection.competitions.injury.missed }]} />}
        {selection.competitions?.entries.map((entry) => <details className="catalog-history" key={entry.kind}>
          <summary>{competitionName(entry.kind, selectedClub.country)}</summary>
          <FootballCompetitionDetails entry={entry} />
        </details>)}
      </DetailDialog>}
  </>;
}
