import { useState } from 'react';
import { freelanceGigs } from '../src/data/freelanceGigs';
import { basketballTeam } from '../src/data/basketballWorld';
import { footballClub } from '../src/data/footballWorld';
import type { FreelanceGig } from '../src/data/freelanceGigs';
import { policyForCity } from '../src/data/nationalPolicies';
import { schoolCampuses } from '../src/data/academics';
import { careerCard } from '../src/careerView';
import { educationTab, institutionCard } from '../src/educationView';
import { institutionName } from '../src/engine/academics';
import type { AcademicLevel } from '../src/engine/academicTypes';
import { careerActionIssue } from '../src/engine/career';
import { freelanceHourLimit, freelanceHours, freelanceIssue, freelanceRates } from '../src/engine/freelance';
import { characterName } from '../src/engine/personNames';
import { currentSportsContract, sportsWorkHours } from '../src/engine/sportsTypes';
import { activeCompany, ceoWeeklyHours } from '../src/engine/business';
import { businessById, businessStageLabels } from '../src/data/businesses';
import { activeFameTrack, fameWeeklyHours, formatFollowers } from '../src/engine/fame';
import { fameTierLabel, fameTrackCatalog } from '../src/data/fame';
import { activeCombatCareer, combatOverall, combatRecordText, combatWeeklyHours } from '../src/engine/combat';
import { disciplineSpecs, promotionSpecs } from '../src/data/combat';
import { activePoliticalOffice, politicsWeeklyHours } from '../src/engine/politics';
import { officeSpecs } from '../src/data/politics';
import { activeSyndicate, syndicateWeeklyHours } from '../src/engine/syndicate';
import { syndicateRankSpecs } from '../src/data/syndicate';
import { activeService, serviceHeadline } from '../src/engine/service';
import { activeAstronaut, astronautHeadline } from '../src/engine/space';
import { activeMogulStudio } from '../src/engine/mogul';
import { mogulStudioSpecs } from '../src/data/mogul';
import { activeRoyalty, royalDisplayTitle } from '../src/engine/royalty';
import { isSchoolStage } from '../src/engine/school';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Portrait } from './portraits';
import { Button, Feedback, Icon, Rows } from './ui';

const studyHours: Record<AcademicLevel, number> = {
  primary: 28, secondary: 34, high: 38, equivalency: 12, vocational: 30, undergraduate: 36, postgraduate: 38,
};

function ScheduleDialog({ life, close }: { life: Life; close: () => void }) {
  const { character } = life;
  const enrollment = life.academic.enrollment;
  const job = life.career.current;
  const company = activeCompany(life);
  const fameTrack = activeFameTrack(life);
  const combat = activeCombatCareer(life);
  const politicalOffice = activePoliticalOffice(life);
  const syndicate = activeSyndicate(life);
  const study = enrollment ? studyHours[enrollment.level] : 0;
  const work = job?.hours ?? sportsWorkHours(life);
  const ceoHours = company ? ceoWeeklyHours(company) : 0;
  const fameHours = fameWeeklyHours(life);
  const combatHours = combatWeeklyHours(life);
  const politicsHours = politicsWeeklyHours(life);
  const syndicateHours = syndicateWeeklyHours(life);
  const hoursWorked = freelanceHours(life);
  const career = careerCard(life);
  return <DetailDialog title="Schedule"
    description={enrollment && (job || company || fameTrack || combat || politicalOffice || syndicate) ? 'See how your work and studies divide your time each week.' : enrollment ? 'See your estimated study time and how your current enrollment affects stress.' : 'Review your weekly work commitments and current stress.'} mode="details" eventCategory="Career" titleIcon={<Icon name="calendar" />} onDismiss={close}>
    <div className="detail-identity">
      <Portrait appearance={character.appearance} age={character.age} gender={character.gender} focusFace />
      <strong>{characterName(character)}</strong>
    </div>
    <Rows items={[
      { label: 'Weekly hours', value: `${study + work + ceoHours + fameHours + combatHours + politicsHours + syndicateHours} hr` },
      ...(enrollment ? [{ label: educationTab(life), value: `${study} hr · estimated study time` }] : []),
      ...(work ? [{ label: career.title, value: `${work} hr · contracted work` }] : []),
      ...(company ? [{ label: `CEO · ${company.name}`, value: `${ceoHours} hr · executive management` }] : []),
      ...(fameTrack && life.fame ? [{ label: `${fameTrackCatalog[fameTrack].name} · ${life.fame.stageName}`, value: `${fameHours} hr · entertainment` }] : []),
      ...(combat ? [{ label: `${disciplineSpecs[combat.discipline].shortName} Fighter · ${promotionSpecs[combat.promotion].name}`, value: `${combatHours} hr · pro fight career` }] : []),
      ...(politicalOffice ? [{ label: politicalOffice.title, value: `${politicsHours} hr · public office` }] : []),
      ...(syndicate ? [{ label: `${syndicateRankSpecs[syndicate.rank].title} · ${syndicate.familyName}`, value: `${syndicateHours} hr · underworld` }] : []),
      ...(hoursWorked ? [{ label: 'Freelance hours this year', value: `${hoursWorked} hr` }] : []),
    ]} />
    <section className="detail-bond occupation-stress" aria-label="Stress breakdown">
      <PageMeter label="Stress" value={character.attributes.stress} />
      {enrollment && <PageMeter label="Study stress" value={enrollment.stress} />}
      {job && <PageMeter label="Work stress" value={job.stress} />}
    </section>
  </DetailDialog>;
}

export function OccupationPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch } = useGame();
  const [scheduleOpen, showSchedule] = useState(false);
  const enrollment = life.academic.enrollment;
  const job = life.career.current;
  const athlete = currentSportsContract(life);
  const company = activeCompany(life);
  const fameTrack = activeFameTrack(life);
  const combat = activeCombatCareer(life);
  const politicalOffice = activePoliticalOffice(life);
  const syndicate = activeSyndicate(life);
  const service = activeService(life);
  const astronaut = activeAstronaut(life);
  const mogul = activeMogulStudio(life);
  const royalty = activeRoyalty(life);
  const royalTitle = royalDisplayTitle(life);
  const academy = life.sports?.football?.academy;
  const academyClub = academy && footballClub(academy.club);
  const basketYouth = life.sports?.basketball?.youth;
  const basketYouthTeam = basketYouth && basketballTeam(basketYouth.team);
  const hasSchedule = !!(enrollment || job || athlete || company || fameTrack || combat || politicalOffice || syndicate || service || royalty);
  const career = careerCard(life);
  const institution = enrollment && institutionCard(life, enrollment);
  const school = enrollment && isSchoolStage(enrollment.level);
  const alternateSchool = enrollment && isSchoolStage(enrollment.level) &&
    enrollment.institutionId !== schoolCampuses(life.character.city, enrollment.level)[0].id;
  const { partTimeAge, fullTimeAge } = policyForCity(life.character.city).employment;
  const seekIssue = careerActionIssue(life, { type: 'seek-work' });
  const browse = async (page: 'jobs' | 'part-time-jobs') => {
    if (job || life.career.seeking || await dispatch({ type: 'seek-work' })) go(page);
  };
  const jobIssue = (age: number) => athlete ? 'End your sports contract before pursuing another job.' :
    combat ? 'Retire from Combat Sports before pursuing a regular job.' :
    politicalOffice ? 'Resign from public office before taking a regular job.' :
    syndicate ? 'Leave your syndicate before taking a regular job.' :
    service ? 'Retire from government service before taking a regular job.' :
    life.character.age < age ? `Available from age ${age}.` :
    !job && !life.career.seeking ? seekIssue : life.career.retiredYear !== null ? 'You have retired.' : null;
  const fullTimeIssue = jobIssue(fullTimeAge);
  const partTimeIssue = jobIssue(partTimeAge);

  return <>
    <section className="occupation-group">
      <h2>Current commitments</h2>
      <FlatDirectory label="Current occupation and schedule">
        {enrollment && institution && <MenuRow icon={institution.icon}
          title={alternateSchool ? institutionName(enrollment.institutionId) : institution.name}
          detail={school ? educationTab(life) : institution.detail} chevron onClick={() => go('education', 'career')}>
          {enrollment.performanceRecorded && <PageMeter label="Grades" value={enrollment.performance} />}
        </MenuRow>}
        {job && <MenuRow icon={career.icon} title={career.title} detail={career.detail} chevron onClick={() => go('current-job')}>
          <PageMeter label="Performance" value={job.performance} />
        </MenuRow>}
        {athlete && <MenuRow icon={career.icon} title={career.title} detail={career.detail} chevron
          onClick={() => go(athlete.sport === 'basketball' ? 'basketball-career' : 'football-career', 'career')}>
          <PageMeter label="Performance" value={athlete.performance} />
        </MenuRow>}
        {company && <MenuRow icon={businessById.get(company.type)?.icon ?? 'leadership'}
          title={company.inheritedFrom ? `CEO · ${company.name}` : `CEO & Founder · ${company.name}`}
          detail={`${businessStageLabels[company.stage]} · ${company.employees} staff · Val ${money(company.valuation)}`}
          chevron onClick={() => go('business', 'career')}>
          <PageMeter label="Brand" value={company.reputation} />
        </MenuRow>}
        {fameTrack && life.fame && <MenuRow icon={fameTrackCatalog[fameTrack].icon}
          title={`${fameTierLabel(life.fame.fame)} · ${life.fame.stageName}`}
          detail={`${fameTrackCatalog[fameTrack].name} · ${formatFollowers(life.fame.followers)} followers`}
          chevron onClick={() => go('fame', 'career')}>
          <PageMeter label="Fame" value={life.fame.fame} tone="metric" />
        </MenuRow>}
        {combat && <MenuRow icon={disciplineSpecs[combat.discipline].icon}
          title={`${combat.beltHeld ? 'Champion · ' : ''}${disciplineSpecs[combat.discipline].shortName} Fighter`}
          detail={`${promotionSpecs[combat.promotion].name} · ${combatRecordText(combat)}`}
          chevron onClick={() => go('combat-career', 'career')}>
          <PageMeter label="Fight Rating" value={combatOverall(life)} tone="metric" />
        </MenuRow>}
        {politicalOffice && <MenuRow icon={officeSpecs[politicalOffice.tier].icon}
          title={politicalOffice.title}
          detail={`Year ${politicalOffice.yearsServed + 1} of ${politicalOffice.termLength} · ${money(politicalOffice.salary)}/yr`}
          chevron onClick={() => go('politics', 'career')}>
          <PageMeter label="Approval" value={politicalOffice.approval} tone="metric" />
        </MenuRow>}
        {syndicate && <MenuRow icon={syndicateRankSpecs[syndicate.rank].icon}
          title={`${syndicateRankSpecs[syndicate.rank].title} · ${syndicate.familyName}`}
          detail={`${syndicate.missionsDone} ops · ${syndicateRankSpecs[syndicate.rank].cutPercent}% cut`}
          chevron onClick={() => go('syndicate', 'career')}>
          <PageMeter label="Standing" value={syndicate.standing} tone="metric" />
        </MenuRow>}
        {royalty && royalTitle && <MenuRow icon="crown"
          title={`${royalTitle} · ${royalty.houseName}`}
          detail={life.character.age >= 18 ? `${money(royalty.stipendAnnual)}/yr stipend` : 'Royal Birthright'}
          chevron onClick={() => go('royalty', 'career')}>
          <PageMeter label="Respect" value={royalty.respect} tone="metric" />
        </MenuRow>}
        {service && <MenuRow icon={service.kind === 'agency' ? 'spy' : 'medal'}
          title={serviceHeadline(service)}
          detail={service.kind === 'agency'
            ? `Codename "${service.codename}" · ${money(service.salary)}/yr`
            : `${service.deployments} deployments · ${money(service.salary)}/yr`}
          chevron onClick={() => go('service', 'career')}>
          <PageMeter
            label={service.kind === 'agency' ? 'Standing' : 'Performance'}
            value={service.kind === 'agency' ? service.standing : service.performance}
            tone="metric"
          />
        </MenuRow>}
        {astronaut && <MenuRow icon="rocket"
          title={astronautHeadline(astronaut)}
          detail={`${astronaut.missionsCompleted} missions · ${money(astronaut.salary)}/yr`}
          chevron onClick={() => go('space', 'career')}>
          <PageMeter label="Readiness" value={astronaut.readiness} tone="metric" />
        </MenuRow>}
        {mogul && <MenuRow icon={mogulStudioSpecs[mogul.kind].icon}
          title={`Mogul · ${mogul.name}`}
          detail={`${mogulStudioSpecs[mogul.kind].title} · Val ${money(mogul.valuation)}`}
          chevron onClick={() => go('mogul', 'career')}>
          <PageMeter label="Reputation" value={mogul.reputation} tone="metric" />
        </MenuRow>}
        {academy && academyClub && <MenuRow icon="football" title={`${academyClub.name} Youth Academy`}
          chevron onClick={() => go('football-academy', 'career')}>
          <PageMeter label="Development" value={academy.rating} />
        </MenuRow>}
        {basketYouth && basketYouthTeam && <MenuRow icon="basketball" title={`${basketYouthTeam.name} Youth Program`}
          chevron onClick={() => go('basketball-youth', 'career')}>
          <PageMeter label="Development" value={basketYouth.rating} />
        </MenuRow>}
        {!hasSchedule && <MenuRow icon={career.icon} title={career.title} opensDialog onClick={() => go('career-info')} />}
        {hasSchedule && <MenuRow icon="calendar" title="Schedule" opensDialog onClick={() => showSchedule(true)}>
          <span className="occupation-stress"><PageMeter label="Stress" value={life.character.attributes.stress} /></span>
        </MenuRow>}
        {job && <MenuRow icon="career" title="Career Details" opensDialog onClick={() => go('career-info')} />}
      </FlatDirectory>
    </section>
    <section className="occupation-group">
      <h2>Work and education</h2>
      <FlatDirectory label="Work and education options">
        <MenuRow icon="trophy" title="Special Careers" detail="Business, fame, sports, politics, syndicate & service." chevron onClick={() => go('special-careers')} />
        <MenuRow icon="hat" title="Freelance Gigs" detail="Find short jobs that pay by the hour." chevron onClick={() => go('freelance-gigs')} />
        <MenuRow icon="search" title="Jobs" detail={fullTimeIssue ?? 'Browse full-time positions.'} chevron
          disabled={busy || !!fullTimeIssue} onClick={() => void browse('jobs')} />
        <MenuRow icon="hours" title="Part-Time Jobs" detail={partTimeIssue ?? 'Browse jobs with shorter hours.'} chevron
          disabled={busy || !!partTimeIssue} onClick={() => void browse('part-time-jobs')} />
        {!enrollment && <MenuRow icon="school" title="Education" detail="Explore programs and review your qualifications."
          chevron onClick={() => go('education', 'career')} />}
      </FlatDirectory>
    </section>
    {hasSchedule && scheduleOpen && <ScheduleDialog life={life} close={() => showSchedule(false)} />}
  </>;
}

function FreelanceDialog({ life, gig, close }: { life: Life; gig: FreelanceGig; close: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const [rateIndex, setRateIndex] = useState(0);
  const rates = freelanceRates(life, gig);
  const rate = rates[rateIndex] ?? rates[0]!;
  const issue = freelanceIssue(life, gig);
  return <DetailDialog title={gig.title}
    description={gig.detail} eventCategory="Career" titleIcon={<Icon name={gig.icon} />} variant="activity" onDismiss={close}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue) void dispatch({ type: 'post-freelance-ad', gig: gig.id, rate }).then((saved) => { if (saved) close(); });
    }}>
      <label>Hourly rate
        <select value={rateIndex} onChange={(event) => setRateIndex(Number(event.target.value))}>
          {rates.map((amount, index) => <option key={amount} value={index}>{money(amount)} / hour</option>)}
        </select>
      </label>
      <Rows items={[{ label: 'Gig length', value: `${gig.hours} hr` }, { label: 'Pay if booked', value: money(rate * gig.hours) }]} />
      <p className="occupation-hint">Higher rates can make it harder to find a client.</p>
      {issue && <p role="status">{issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!issue}>Post an Ad</Button>
    </form>
  </DetailDialog>;
}

export function FreelanceGigsPage({ life }: { life: Life }) {
  const [selected, select] = useState<FreelanceGig>();
  return <>
    <p className="play-empty">Freelance hours this year · {freelanceHours(life)} / {freelanceHourLimit(life)}</p>
    <FlatDirectory label="Freelance gig catalog">
      {freelanceGigs.map((gig) => {
        const issue = freelanceIssue(life, gig);
        const rate = freelanceRates(life, gig)[0]!;
        return <MenuRow key={gig.id} icon={gig.icon} title={gig.title}
          detail={issue ? `From ${money(rate)} / hour · ${issue}` : `From ${money(rate)} / hour · ${gig.hours} hr`}
          opensDialog onClick={() => select(gig)} />;
      })}
    </FlatDirectory>
    {selected && !life.pending && !life.notices.length && <FreelanceDialog life={life} gig={selected} close={() => select(undefined)} />}
  </>;
}
