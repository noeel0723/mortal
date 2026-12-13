import { useState } from 'react';
import { prisonActivities, prisonJobs, prisonPrograms } from '../src/data/prisonPolicies';
import { eligiblePrisonContacts, paroleIssue, prisonActivityIssue, prisonVisitIssue } from '../src/engine/prison';
import { activePrison, custodyTerms, isCurrentInmate, supervisionUntil, yearsServed } from '../src/engine/prisonState';
import { inmateInteractions, visitMethods } from '../src/engine/prisonTypes';
import type { InmateInteraction, PrisonAction, PrisonRecord, VisitMethod } from '../src/engine/prisonTypes';
import { ownedPets } from '../src/engine/petOwnership';
import { findContact } from '../src/engine/school';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Portrait } from './portraits';
import { Button, Feedback, Icon, Rows } from './ui';

export const prisonPages = {
  prison: 'Prison', 'prison-activities': 'Prison Activities', 'prison-inmates': 'Inmates', 'prison-inmate': 'Inmate Profile',
  'prison-job': 'Prison Job', 'prison-visitation': 'Visitation', 'prison-rehabilitation': 'Rehabilitation',
  'prison-parole': 'Parole', 'prison-sentence': 'Sentence Details', 'prison-history': 'Incarceration History',
  'prison-pet-care': 'Temporary Pet Care',
} as const;
type PrisonPage = keyof typeof prisonPages;
export const isPrisonPage = (page: string): page is PrisonPage => Object.hasOwn(prisonPages, page);
const releaseTitles = { completed: 'Sentence completed', parole: 'Released on parole', death: 'Died in custody' } as const;
const interactionTitles: Record<InmateInteraction, string> = {
  conversation: 'Conversation', 'spend-time': 'Spend Time', befriend: 'Befriend', 'exercise-together': 'Exercise Together',
  'study-together': 'Study Together', resolve: 'Resolve Disagreement', distance: 'Maintain Distance',
};
const visitTitles: Record<VisitMethod, string> = { visit: 'Request a Visit', call: 'Phone Call', letter: 'Write a Letter' };

export function prisonSentenceRows(life: Life, entry: PrisonRecord) {
  const terms = custodyTerms(life, entry)!;
  const supervision = supervisionUntil(life, entry);
  const terminal = life.livingLaw?.parole.find(({ sentence }) => sentence === entry.sentence)?.completed;
  return [
    { label: 'Facility', value: entry.facility.name },
    { label: 'Status', value: entry.exit ? releaseTitles[entry.exit.reason] : 'In custody' },
    { label: 'Original sentence', value: `${terms.years} years` },
    { label: 'Admitted', value: entry.admitted },
    { label: 'Time served', value: `${yearsServed(entry)} of ${terms.years} years` },
    ...(!entry.exit ? [
      { label: 'Time remaining', value: `${terms.years - yearsServed(entry)} years` },
      { label: 'Expected release', value: entry.admitted + terms.years },
    ] : [{ label: entry.exit.reason === 'death' ? 'Ended' : 'Released', value: entry.exit.year }]),
    ...(supervision !== undefined ? [{ label: 'Parole supervision',
      value: terminal?.reason === 'death' ? 'Ended at death' : life.year < supervision && !life.character.causeOfDeath ? `Active until ${supervision}` :
        life.year >= supervision ? `Completed in ${supervision}` : 'Ended at death' }] : []),
  ];
}

function PrisonDetail({ life, entry, page, detail, go }: {
  life: Life; entry: PrisonRecord; page: PrisonPage; detail?: string; go: Navigate;
}) {
  const { dispatch, busy, problem } = useGame();
  const [dialog, setDialog] = useState<string>();
  const [feedback, setFeedback] = useState<string>();
  const [socialTarget, setSocialTarget] = useState('');
  const active = !entry.exit;
  const blocked = busy || !!life.pending || !!life.character.causeOfDeath || !active;
  const roster = entry.inmates.filter((inmate) => isCurrentInmate(inmate, life.year));
  const contacts = eligiblePrisonContacts(life);
  const selectedContact = contacts.find(({ id }) => id === dialog);
  const dismiss = () => { if (!busy) setDialog(undefined); };
  async function send(action: PrisonAction) {
    if (!await dispatch(action)) return;
    const updated = useGame.getState().slot?.life;
    setFeedback(updated?.journal.at(life.journal.length)?.text);
    setDialog(undefined);
    if (action.type === 'prison-parole' && updated && !activePrison(updated)) go('prison-sentence', entry.sentence);
  }
  const sentence = entry.sentence;
  const feedbackLine = <Feedback error={problem} notice={feedback} />;
  const sentenceProfile = <CatalogProfile life={life} label="Sentence profile" title={entry.facility.name} icon="court"
    detail={entry.exit ? releaseTitles[entry.exit.reason] : 'In custody'} category="Prison"
    description="Review your sentence, time served, and release status."
    details={<Rows items={prisonSentenceRows(life, entry)} />} />;
  if (page === 'prison-sentence') return <>
    {sentenceProfile}
    <FlatDirectory label="Sentence records">
      <MenuRow title="Legal Case" icon="court" chevron onClick={() => go('legal-case', `${entry.caseId}~prison-sentence~${sentence}`)} />
      <MenuRow title="Inmate Records" detail="People from this facility" icon="classroom" chevron
        onClick={() => go('prison-inmates', `${sentence}~history`)} />
      <MenuRow title="Incarceration History" icon="history" chevron onClick={() => go('prison-history')} />
      {!active && !life.character.causeOfDeath && <>
        <MenuRow title="Return to Work" icon="career" chevron onClick={() => go('career')} />
        <MenuRow title="Continue Education" icon="study" chevron onClick={() => go('education')} />
      </>}
    </FlatDirectory>
  </>;
  if (page === 'prison-inmates') {
    const history = !active || detail?.split('~')[1] === 'history';
    const visible = history ? entry.inmates : roster;
    return <FlatDirectory label="Inmate roster">
    {!visible.length && <p className="play-empty">No inmates are available in this view.</p>}
    {visible.map((inmate) => {
      const { person } = inmate;
      const current = active && isCurrentInmate(inmate, life.year);
      const status = inmate.deceased ? 'Deceased' : inmate.release <= entry.processed ? 'Released' : current ? 'Current inmate' : 'Facility acquaintance';
      return <MenuRow key={person.id} title={person.name} detail={`Age ${person.age} · ${person.friend ? 'Friend' : status}`} chevron
        avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} context={current ? 'incarcerated' : undefined} />}
        onClick={() => go('prison-inmate', `${sentence}~${person.id}${history ? '~history' : ''}`)} />;
    })}
    </FlatDirectory>;
  }
  if (page === 'prison-inmate') {
    const inmate = entry.inmates.find(({ person }) => person.id === detail?.split('~')[1]);
    if (!inmate) return <p className="play-empty">This inmate record is unavailable.</p>;
    const { person } = inmate;
    const current = active && isCurrentInmate(inmate, life.year);
    const met = entry.activities.some((item) => item.person === person.id);
    const disposition = inmate.disposition[0]!.toUpperCase() + inmate.disposition.slice(1);
    return <div className="prison-detail">
      <div className="detail-identity"><Portrait appearance={person.appearance} age={person.age} gender={person.gender}
        context={current ? 'incarcerated' : undefined} label={person.name} /><strong>{person.name}</strong></div>
      <Rows items={[{ label: 'Age', value: person.age }, { label: 'Relationship', value: person.friend ? 'Friend' : met ? 'Acquaintance' : 'Not introduced' },
        ...(met ? [{ label: 'Personality', value: disposition }] : []),
        ...(inmate.deceased ? [{ label: 'Died in', value: inmate.deceased }] :
          inmate.release <= entry.processed ? [{ label: 'Released', value: inmate.release }] : [])]} />
      {met && <div className="prison-meters">
        <PageMeter label="Familiarity" value={person.bond.familiarity} /><PageMeter label="Trust" value={person.bond.trust} />
        <PageMeter label="Respect" value={person.bond.respect} />
      </div>}
      {current && <FlatDirectory label="Inmate interactions">{inmateInteractions.map((interaction) => {
        if (interaction === 'resolve' && !inmate.conflict || interaction === 'befriend' && person.friend) return null;
        const issue = prisonActivityIssue(life, entry, interaction) ?? (interaction === 'befriend' &&
          (person.bond.trust < 47 || person.bond.familiarity < 31) ? 'Spend more time together first.' : undefined);
        return <MenuRow key={interaction} title={interactionTitles[interaction]} detail={issue} disabled={blocked || !!issue}
          onClick={() => void send({ type: 'prison-inmate', sentence, person: person.id, interaction })} />;
      })}</FlatDirectory>}
      {feedbackLine}
    </div>;
  }
  if (!active) return <p className="play-empty">This sentence is no longer active.</p>;
  if (page === 'prison-activities') return <>
    <FlatDirectory label="Prison activities">
      {(Object.keys(prisonActivities) as (keyof typeof prisonActivities)[]).map((activity) => {
        const { title, detail } = prisonActivities[activity];
        const issue = prisonActivityIssue(life, entry, activity);
        return <MenuRow key={activity} title={title} detail={issue ?? detail} opensDialog={activity === 'socialize'} disabled={blocked || !!issue}
          onClick={() => {
            if (activity === 'socialize') { setSocialTarget(roster[0]?.person.id ?? ''); setDialog('socialize'); }
            else void send({ type: 'prison-activity', sentence, activity });
          }} />;
      })}
    </FlatDirectory>
    {dialog === 'socialize' && <DetailDialog title="Socialize"
      description={roster.length ? 'Choose someone available in your facility to spend time with.' : 'There is no one available to socialize with in your facility right now.'} eventCategory="Prison" titleIcon={<Icon name="talk" />} onDismiss={dismiss} variant="activity">
      {roster.length ? <div className="event-options"><label>Spend time with
        <select value={socialTarget} onChange={(event) => setSocialTarget(event.target.value)}>
          {roster.map(({ person }) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select></label>
        <Button kind="primary" disabled={blocked || !socialTarget}
          onClick={() => void send({ type: 'prison-activity', sentence, activity: 'socialize', person: socialTarget })}>Spend Time</Button>
      </div> : <p>No inmates are available right now.</p>}
      <Feedback error={problem} />
    </DetailDialog>}
    {feedbackLine}
  </>;
  if (page === 'prison-job') return <>
    {entry.job ? <div className="prison-detail">
      <Rows items={[{ label: 'Assignment', value: prisonJobs[entry.job.id].title },
        { label: 'Weekly hours', value: prisonJobs[entry.job.id].hours }, { label: 'Annual pay', value: money(entry.job.pay) }]} />
      <Button disabled={blocked} onClick={() => void send({ type: 'prison-job', sentence, job: 'leave' })}>Leave Assignment</Button>
    </div> : <FlatDirectory label="Available work assignments">
      {entry.facility.jobs.map((job) => {
        const item = prisonJobs[job];
        const issue = entry.lastAssignment === life.year ? 'Choose a new assignment next year.' :
          entry.conduct < 38 || life.character.attributes.health < item.health ? 'Current health or conduct is below the requirement.' : undefined;
        return <MenuRow key={job} title={item.title} icon="work" detail={issue ??
          `${item.detail} · ${item.hours} hours per week`} disabled={blocked || !!issue}
          onClick={() => void send({ type: 'prison-job', sentence, job })} />;
      })}
    </FlatDirectory>}
    {feedbackLine}
  </>;
  if (page === 'prison-visitation') return <>
    <FlatDirectory label="Available outside contacts">
      {!contacts.length && <p className="play-empty">You have no contacts available for visitation or calls.</p>}
      {contacts.map((person) => <MenuRow key={person.id} title={person.name} detail={person.city} opensDialog disabled={blocked}
        avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />}
        onClick={() => setDialog(person.id)} />)}
    </FlatDirectory>
    {entry.visits.length > 0 && <div className="prison-detail"><Rows items={entry.visits.slice(-4).reverse().map((visit, index) => ({
      key: String(index), label: `${visit.year} · ${findContact(life, visit.person)?.name ?? 'Outside contact'}`, value: visit.outcome,
    }))} /></div>}
    {selectedContact && <DetailDialog title={selectedContact.name}
      description={`Review the ways you can contact ${selectedContact.name} from this facility.`} eventCategory="Prison" titleIcon={<Icon name="court" />} variant="activity" onDismiss={dismiss}>
      <FlatDirectory label="Contact options">{visitMethods.map((method) => {
        const issue = prisonVisitIssue(life, entry, selectedContact, method);
        return <MenuRow key={method} title={visitTitles[method]} detail={issue} disabled={blocked || !!issue}
          onClick={() => void send({ type: 'prison-contact', sentence, person: selectedContact.id, method })} />;
      })}</FlatDirectory>
      <Feedback error={problem} />
    </DetailDialog>}
    {feedbackLine}
  </>;
  if (page === 'prison-rehabilitation') return <>
    <div className="prison-detail prison-meters">
      <PageMeter label="Conduct" value={entry.conduct} /><PageMeter label="Rehabilitation" value={entry.rehabilitation} />
      <PageMeter label="Adjustment" value={entry.adjustment} />
    </div>
    <FlatDirectory label="Prison education programs">
      {entry.facility.programs.map((program) => {
        const data = prisonPrograms[program];
        const enrolled = entry.course?.id === program ? entry.course : undefined;
        const completed = entry.courses.find(({ id }) => id === program);
        const issue = enrolled && prisonActivityIssue(life, entry, 'study');
        return <MenuRow key={program} icon="study" title={data.title}
          detail={completed ? `Completed in ${completed.completed}` : enrolled ?
            `${enrolled.units} of ${data.units} sessions complete${issue ? ` · ${issue}` : ''}` : `${data.units} sessions`}
          disabled={blocked || !!issue || (!!entry.course && !enrolled)} onClick={completed ? undefined : () => void send(enrolled ?
            { type: 'prison-activity', sentence, activity: 'study' } : { type: 'prison-course', sentence, program })} />;
      })}
    </FlatDirectory>
    {feedbackLine}
  </>;
  if (page === 'prison-parole') {
    const issue = paroleIssue(life, entry);
    return <>
      {sentenceProfile}
      <FlatDirectory label="Parole actions">
        <MenuRow icon="court" title="Request Parole Review" detail={issue ?? undefined} opensDialog
          disabled={blocked || !!issue} onClick={() => setDialog('parole')} />
      </FlatDirectory>
      <FlatDirectory label="Parole reviews">
        {entry.reviews.slice().reverse().map(({ year, outcome, reason }) => <MenuRow key={year} title={`${year} · ${outcome}`} detail={reason} />)}
        {!entry.reviews.length && <p className="play-empty">No parole reviews have taken place.</p>}
      </FlatDirectory>
      {dialog === 'parole' && canOpenCatalogDetails(life) && <DetailDialog title="Parole Review"
        description="The panel will review your time served, conduct, and progress toward release." mode="confirmation" eventCategory="Prison" titleIcon={<Icon name="court" />} variant="activity" onDismiss={dismiss}>
        <Button kind="primary" disabled={blocked || !!issue}
          onClick={() => void send({ type: 'prison-parole', sentence })}>Submit Request</Button>
        <Feedback error={problem} />
      </DetailDialog>}
      {feedbackLine}
    </>;
  }
  if (page === 'prison-pet-care') return <FlatDirectory label="Temporary pet care">
    {ownedPets(life).map((pet) => <MenuRow key={pet.id} title={pet.name}
      detail={findContact(life, entry.petCare[pet.id])?.name ?? 'Temporary boarding'} icon="pet" chevron
      onClick={() => go('veterinarian', `${pet.id}~prison-pet-care`)} />)}
    {!ownedPets(life).length && <p className="play-empty">You have no pets in temporary care.</p>}
  </FlatDirectory>;
  return <>
    {sentenceProfile}
    <FlatDirectory label="Prison directory">
      <MenuRow title="Inmates" icon="classroom" chevron onClick={() => go('prison-inmates', sentence)} />
      <MenuRow title="Prison Activities" icon="activities" chevron onClick={() => go('prison-activities')} />
      <MenuRow title="Prison Job" icon="work" detail={entry.job && prisonJobs[entry.job.id].title} chevron onClick={() => go('prison-job')} />
      <MenuRow title="Visitation" icon="phone" chevron onClick={() => go('prison-visitation')} />
      <MenuRow title="Healthcare" icon="medical" chevron onClick={() => go('doctor', 'prison')} />
      <MenuRow title="Rehabilitation" icon="study" chevron onClick={() => go('prison-rehabilitation')} />
      <MenuRow title="Parole" icon="files" chevron onClick={() => go('prison-parole')} />
      <MenuRow title="Sentence Details" icon="court" chevron onClick={() => go('prison-sentence', `${sentence}~prison`)} />
      {Object.keys(entry.petCare).length > 0 && <MenuRow title="Temporary Pet Care" icon="pet" chevron onClick={() => go('prison-pet-care')} />}
    </FlatDirectory>
  </>;
}

export function PrisonPageView({ life, page, detail, go }: { life: Life; page: PrisonPage; detail?: string; go: Navigate }) {
  const open = activePrison(life);
  if (page === 'prison-history') return <FlatDirectory label="Incarceration history">
    {life.prison?.records.slice().reverse().map((entry) => <MenuRow key={entry.sentence} title={entry.facility.name}
      detail={`${entry.admitted} · ${entry.exit ? releaseTitles[entry.exit.reason] : 'In custody'}`} icon="history" chevron
      onClick={() => go('prison-sentence', entry.sentence)} />)}
    {!life.prison?.records.length && <p className="play-empty">You have no incarceration history.</p>}
  </FlatDirectory>;
  const id = detail?.split('~')[0];
  const entry = id ? life.prison?.records.find(({ sentence }) => sentence === id) : open;
  if (!entry) return <div className="prison-detail">
    <p>You are not currently incarcerated.</p><Button onClick={() => go('prison-history')}>Incarceration History</Button>
  </div>;
  return <PrisonDetail key={`${entry.sentence}:${page}:${detail ?? ''}`} life={life} entry={entry} page={page} detail={detail} go={go} />;
}
