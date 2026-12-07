import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  canShowProfessionalDevelopment, canShowRetirement, canShowSpecialization, careerCard, careerControl, careerRows, careerTimeline,
  defaultJobFilters, employmentLabels, jobIcon, jobListings, jobPrimaryRatings, jobPrimaryRows, jobRatings, jobWarnings,
  lifetimeEarnings, listingSummaryDetail, vacancyActions, vacancyRows,
} from '../../src/careerView';
import type { CareerControl } from '../../src/careerView';
import { DetailMeter, DetailModal } from '../../src/components/detailModal';
import { Portrait } from '../../src/components/portrait';
import { ActionButton, DataRow, Heading, Page, Section, shared } from '../../src/components/ui';
import { countryCities, countryOf } from '../../src/data/geography';
import { jobById } from '../../src/data/jobs';
import { policyForCity } from '../../src/data/nationalPolicies';
import { professionForJob, professions, specialties } from '../../src/data/professions';
import { professionalScenarios } from '../../src/data/professionalEvents';
import { skills } from '../../src/data/skills';
import { educationOverview } from '../../src/educationView';
import { availableWorkHours, promotionPositions } from '../../src/engine/career';
import { industries } from '../../src/engine/careerTypes';
import { activeSpecialty, professionalYears, trainingPrice } from '../../src/engine/professionalDevelopment';
import type { Life } from '../../src/engine/types';
import { activeCoworkers, supervisorFor } from '../../src/engine/workplace';
import { money } from '../../src/i18n/en';
import { useGame } from '../../src/stores/game';
import { colors, radius, space } from '../../src/theme/tokens';

function open(screen: string, detail?: string) {
  router.push({ pathname: '/game/career', params: { screen, ...(detail ? { detail } : {}) } });
}

function Controls({ items }: { items: CareerControl[] }) {
  const { dispatch, busy } = useGame();
  return items.map((item) => <ActionButton key={item.label} label={item.label} icon={item.icon} detail={item.issue ?? item.detail}
    disabled={busy || !!item.issue} onPress={() => void dispatch(item.action).then((success) => {
      if (success && (item.action.type === 'accept-job' || item.action.type === 'resign' || item.action.type === 'retire')) {
        router.dismissTo('/game/career');
      }
    })} />);
}

function JobListings({ life }: { life: Life }) {
  const [filters, setFilters] = useState(defaultJobFilters);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const listings = jobListings(life, filters);
  const advancedCount = Number(!!filters.industry) + Number(!!filters.type) + Number(!!filters.city) + Number(filters.minimumSalary > 0);
  return <>
    <Section title={`Open positions · ${life.year}`}>
      <TextInput style={styles.search} placeholder="Search by title or employer" placeholderTextColor={colors.muted}
        accessibilityLabel="Search by title or employer" value={filters.query} onChangeText={(query) => setFilters({ ...filters, query })} />
      <ActionButton icon="accept" label="Eligible jobs only" selected={filters.eligible}
        detail={filters.eligible ? 'Showing jobs you currently qualify for' : 'Tap to filter by eligibility'}
        onPress={() => setFilters({ ...filters, eligible: !filters.eligible })} />
      <ActionButton icon="options" label={showAdvanced ? 'Hide Advanced Filters' : `Advanced Filters${advancedCount ? ` (${advancedCount})` : ''}`}
        detail="Industry, location, schedule, and minimum salary"
        onPress={() => setShowAdvanced((value) => !value)} />
      {showAdvanced && <>
        <Text style={shared.small}>Industry</Text>
        <ScrollView horizontal contentContainerStyle={styles.options}>
          <ActionButton icon="options" label="All industries" selected={!filters.industry} onPress={() => setFilters({ ...filters, industry: '' })} />
          {industries.map((industry) => <ActionButton key={industry} icon="options" label={industry} selected={filters.industry === industry}
            onPress={() => setFilters({ ...filters, industry })} />)}
        </ScrollView>
        <Text style={shared.small}>Location</Text>
        <ScrollView horizontal contentContainerStyle={styles.options}>
          <ActionButton icon="location" label="All cities" selected={!filters.city} onPress={() => setFilters({ ...filters, city: '' })} />
          {countryCities(countryOf(life.character.city)).map((city) => <ActionButton key={city} icon="location" label={city} selected={filters.city === city}
            onPress={() => setFilters({ ...filters, city })} />)}
        </ScrollView>
        <Text style={shared.small}>Schedule</Text>
        <ScrollView horizontal contentContainerStyle={styles.options}>
          {(['', 'full-time', 'part-time'] as const).map((type) => <ActionButton key={type} icon="hours" label={type ? employmentLabels[type] : 'All schedules'}
            selected={filters.type === type} onPress={() => setFilters({ ...filters, type })} />)}
        </ScrollView>
        <Text style={shared.small}>Minimum annual salary</Text>
        <ScrollView horizontal contentContainerStyle={styles.options}>
          {[0, 25000, 40000, 60000, 90000, 120000, 160000].map((amount) => <ActionButton key={amount} icon="bank"
            label={amount ? `${money(amount)}+` : 'Any salary'} selected={filters.minimumSalary === amount}
            onPress={() => setFilters({ ...filters, minimumSalary: amount })} />)}
        </ScrollView>
        {advancedCount > 0 && <ActionButton icon="close" label="Clear Advanced Filters"
          onPress={() => setFilters({ ...filters, industry: '', type: '', city: '', minimumSalary: 0 })} />}
      </>}
    </Section>
    <Section title={`${listings.length} vacancies`}>
      {listings.length ? listings.map((listing) => <ActionButton key={listing.id} icon={jobIcon(listing.job)}
        label={`${listing.job.title} · ${money(listing.salary)}`}
        detail={listingSummaryDetail(listing, true)}
        onPress={() => open('job', listing.id)} />) : <Text style={shared.body}>No jobs match these filters.</Text>}
    </Section>
  </>;
}

export default function Career() {
  const { screen, detail } = useLocalSearchParams<{ screen?: string; detail?: string }>();
  const { slot, busy, dispatch } = useGame();
  const [detailsOpen, setDetailsOpen] = useState(false);
  if (!slot) return null;
  const life = slot.life;
  const job = life.career.current;
  const minWorkAge = policyForCity(life.character.city).employment.partTimeAge;
  const canFindJob = life.character.age >= minWorkAge && !life.character.causeOfDeath && life.career.retiredYear === null;
  const back = () => screen && router.canGoBack() ? router.back() : router.dismissTo('/game');

  if (screen === 'jobs') return <Page inGame><Heading title="Job Listings" back={back} />
    {canFindJob ? <JobListings life={life} /> : <Text style={shared.body}>Job listings are unavailable.</Text>}
  </Page>;
  if (screen === 'job') {
    const listing = canFindJob && jobListings(life).find(({ id }) => id === detail);
    return <Page inGame><Heading title={listing ? listing.job.title : 'Job Details'} back={back} />
      {listing ? <>
        <Section title="Vacancy">{vacancyRows(listing, life).map((row) => <DataRow key={row.label} {...row} />)}</Section>
        <Controls items={vacancyActions(life, listing)} />
      </> : <Text style={shared.body}>This vacancy is no longer available.</Text>}
    </Page>;
  }
  if (screen === 'hours') return <Page inGame><Heading title="Working Hours" back={back} />
    {job ? <Controls items={availableWorkHours(life, jobById.get(job.jobId)!).map((hours) =>
      careerControl(life, { type: 'work-hours', hours }, `${hours} Hours`, 'hours', 'Workload affects performance and stress.'))} /> :
      <Text style={shared.body}>You are not currently employed.</Text>}
  </Page>;
  if (screen === 'specialization' || screen === 'development') {
    const profession = job && professionForJob(job.jobId);
    const training = screen === 'development';
    return <Page inGame><Heading title={training ? 'Professional Development' : 'Specialization'} back={back} />
      {profession ? <>
        <Section title={professions[profession].title}>
          <DataRow label="Years in this profession" value={professionalYears(life, profession)} />
        </Section>
        <Section title={training ? 'Continuing education' : 'Specialty assignments'}>
          <Controls items={professions[profession].specialties.map((id) => {
            const entry = specialties[id]!;
            const course = life.career.professionalTraining?.find((record) => record.id === id);
            const progress = course && (course.completedYear === undefined ? `Due in ${course.startedYear + 1}.` : `Certified in ${course.completedYear}.`);
            const info = training ? `${money(trainingPrice(life, entry))} · 1 year · ${skills[entry.skill].name}` :
              `+${entry.premium}% annual allowance`;
            return careerControl(life, { type: training ? 'professional-training' : 'professional-specialization', specialty: id },
              entry.title, training ? 'study' : 'work', [info, progress].filter(Boolean).join(' · '));
          })} />
        </Section>
      </> : <Text style={shared.body}>Your current job has no professional program.</Text>}
    </Page>;
  }
  if (screen === 'coworkers') return <Page inGame><Heading title="Co-workers" back={back} />
    {job ? activeCoworkers(life).map((person) => <ActionButton key={person.id} icon="person" label={person.name}
      leading={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} size={36} />} detail={person.role}
      onPress={() => router.push({ pathname: '/game/person', params: { id: person.id, source: 'work' } })} />) :
      <Text style={shared.body}>You are not currently employed.</Text>}
  </Page>;
  if (screen === 'history') {
    const timeline = careerTimeline(life);
    return <Page inGame><Heading title="Career History" back={back} />
      <Section title="Career totals"><DataRow label="Lifetime gross earnings" value={money(lifetimeEarnings(life))} />
        <DataRow label="Professional experience" value={`${life.career.experience} years`} /></Section>
      {timeline.length ? timeline.map((entry, index) => <Section title={entry.title} key={index}>
        {entry.rows.map((row, index) => <DataRow key={index} {...row} />)}
      </Section>) : <Text style={shared.body}>No employment records yet.</Text>}
    </Page>;
  }
  if (screen === 'exit') {
    const retiring = detail === 'retire';
    const available = retiring ? canShowRetirement(life) : !!job;
    return <Page inGame><Heading title={retiring ? 'Retire' : 'Resign'} back={back} />
      {available ? <>
        <Text style={shared.body}>{retiring ? 'Retirement ends your current job and closes access to job listings.' :
          'Resigning ends your current contract before the next Age Up.'}</Text>
        <Controls items={[careerControl(life, { type: retiring ? 'retire' : 'resign' }, retiring ? 'Confirm Retirement' : 'Confirm Resignation', retiring ? 'retire' : 'exit')]} />
      </> : <Text style={shared.body}>This action is unavailable.</Text>}
    </Page>;
  }
  const career = careerCard(life);
  const canRetire = canShowRetirement(life);
  const supervisor = job ? supervisorFor(life) : undefined;
  const nextPosition = job ? promotionPositions(job)[0] : undefined;
  const profession = job ? professionForJob(job.jobId) : undefined;
  const specialty = job ? activeSpecialty(job) : undefined;
  const warnings = jobWarnings(life);
  const showSpecialization = canShowSpecialization(life);
  const showDevelopment = canShowProfessionalDevelopment(life);
  return <Page inGame>
    <Heading title="Occupation" back={back} />
    <Section title={job ? 'Current job' : 'Employment'}>
      <ActionButton icon={career.icon} label={career.title}
        detail={job ? career.detail : 'View career details'}
        onPress={() => setDetailsOpen(true)} />
      {job && <>
        {jobPrimaryRows(life).map((row) => <DataRow key={row.label} {...row} />)}
        {jobPrimaryRatings(life).map((row) => <DetailMeter key={row.label} {...row} />)}
      </>}
    </Section>
    {warnings.length > 0 && <Section title="Workplace notices">
      <View style={styles.warnings}>
        {warnings.map((item) => <Text key={item.label} style={styles.warningText}>{item.label}: {item.detail}</Text>)}
      </View>
    </Section>}
    <DetailModal title="Career Details" open={detailsOpen} onDismiss={() => setDetailsOpen(false)}>
      <Text style={shared.strong}>{career.title}</Text>
      {career.detail && <Text style={shared.small}>{career.detail}</Text>}
      {careerRows(life).map((row) => <DataRow key={row.label} {...row} />)}
      {job && <Section title="Work performance">{jobRatings(life).map((row) => <DetailMeter key={row.label} {...row} />)}</Section>}
      <Section title="Education">{educationOverview(life).map((row) => <DataRow key={row.label} {...row} />)}</Section>
    </DetailModal>
    {(!!job || canRetire) && <Section title="Job Actions">
      {job && <>
        <Controls items={[
          careerControl(life, { type: 'work-harder' }, 'Work Harder', 'harder', 'Put in extra effort this year.'),
          careerControl(life, { type: 'request-raise' }, 'Request a Raise', 'bank', 'Ask for a salary review.'),
          ...(nextPosition ? [careerControl(life, { type: 'request-promotion' }, 'Request a Promotion', 'harder', `Ask to be considered for ${nextPosition.title}.`)] : []),
        ]} />
        <ActionButton icon="hours" label="Working Hours" detail={`${job.hours} hours per week`} onPress={() => open('hours')} />
        <ActionButton icon="guidance" label={supervisor?.role ?? 'Supervisor'}
          leading={supervisor && <Portrait appearance={supervisor.appearance} age={supervisor.age} gender={supervisor.gender} size={36} />}
          detail={supervisor ? `${supervisor.name} · ${supervisor.occupation}` : 'No direct supervisor is available.'}
          disabled={!supervisor} onPress={() => { if (supervisor) router.push({ pathname: '/game/person', params: { id: supervisor.id, source: 'work' } }); }} />
        <ActionButton icon="relationships" label="Co-workers" detail="See your workplace contacts." onPress={() => open('coworkers')} />
        {showSpecialization && <ActionButton icon="guidance" label="Specialization" detail={specialty?.title ?? 'Choose an assignment in your field.'}
          onPress={() => open('specialization')} />}
        {profession && <Controls items={[careerControl(life, { type: 'professional-activity' }, 'Professional Activities', 'work',
          professionalScenarios[professions[profession].activity]!.title)]} />}
        {showDevelopment && <ActionButton icon="study" label="Professional Development" detail="Take continuing education courses."
          onPress={() => open('development')} />}
        <ActionButton icon="career" label="Career Details" detail="View reputation, stress, and full job stats." onPress={() => setDetailsOpen(true)} />
        <ActionButton icon="exit" label="Resign" detail="End your current contract." onPress={() => open('exit', 'resign')} />
      </>}
      {canRetire && <ActionButton icon="retire" label="Retirement" detail="Leave the workforce." onPress={() => open('exit', 'retire')} />}
    </Section>}
    <Section title="Career Navigation">
      {canFindJob && <ActionButton icon="search" label="Find a Job" disabled={busy} onPress={() => {
        if (!job && !life.career.seeking && !life.pending) void dispatch({ type: 'seek-work' }).then((success) => { if (success) open('jobs'); });
        else open('jobs');
      }} />}
      <ActionButton icon="history" label="Career History" onPress={() => open('history')} />
      <ActionButton icon="school" label="View Education" onPress={() => router.push('/game/education')} />
    </Section>
  </Page>;
}

const styles = StyleSheet.create({
  options: { gap: space.sm },
  search: { minHeight: 46, borderColor: colors.line, borderWidth: 1, borderRadius: radius.sm, padding: space.md, color: colors.ink },
  warnings: { gap: space.xs, padding: space.sm, borderRadius: radius.sm, backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#f2c9a0' },
  warningText: { color: '#7c2d12', fontSize: 13 },
});
