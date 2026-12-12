import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { assetById } from '../src/data/shops';
import { eventPopup, resultChange } from '../src/eventView';
import { buildJourneyTimeline } from '../src/journeyView';
import { PetPortrait } from './petPortrait';
import { VehicleArtwork } from './vehicleArtwork';
import { activeCase, stageTitles } from '../src/engine/justice';
import { activeCivilCase } from '../src/engine/civilJustice';
import { activePrison } from '../src/engine/prisonState';
import { educationStatus } from '../src/engine/academics';
import { careerCard } from '../src/careerView';
import { hasVisionPrescription, visionCorrected } from '../src/engine/appearance';
import { isHospitalized } from '../src/engine/medicalFunction';
import { hasMetPlayer } from '../src/engine/introductions';
import { caseVisibleToPlayer } from '../src/engine/health';
import { playerPatient } from '../src/engine/healthTypes';
import { characterName } from '../src/engine/personNames';
import { findContact, isSchoolStage } from '../src/engine/school';
import type { Character, Life } from '../src/engine/types';
import { educationTab } from '../src/educationView';
import { en, money, statLabels } from '../src/i18n/en';
import type { Emoji } from '../src/theme/tokens';
import { useGame } from './browserStore';
import { doctorRoute, medicalResultRows } from './doctorCare';
import { PlayPage, PlayPageHeader, backgroundPage } from './playPages';
import { PageMeter } from './playDirectory';
import type { GamePage, Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';
import { DetailDialog, ResultDialogBars } from './detailDialog';
import { Portrait } from './portraits';
import { RecreationInvitationDialog } from './socialRecreation';

const primaryStats = ['happiness', 'health', 'smarts', 'looks'] as const;

function Profile({ life, open }: { life: Life; open: () => void }) {
  const { character } = life;
  const name = characterName(character);
  const education = educationStatus(life);
  const incarcerated = !!activePrison(life);
  const hospitalized = !incarcerated && isHospitalized(life);
  const status = incarcerated ? 'In custody' : hospitalized ? 'Hospitalized' : life.career.current && !life.academic.enrollment ? careerCard(life).title :
    isSchoolStage(life.academic.enrollment?.level) ? `${education} student` : education;
  return (
    <section className="character" aria-label="Life overview">
      <div className="profile-identity">
        <button type="button" className="profile-portrait-button" aria-label="Open my profile" onClick={open}>
          <Portrait appearance={character.appearance} age={character.age} gender={character.gender} focusFace
            context={incarcerated ? 'incarcerated' : undefined} />
        </button>
        <div><h2>{name}</h2><p>{status}</p></div>
      </div>
      <div className="profile-balance">
        <strong>{money(character.bank)}</strong>
        <span>Balance</span>
      </div>
    </section>
  );
}

function LifeStats({ character, go }: { character: Character; go: Navigate }) {
  return (
    <section className="life-stats" aria-label="Life statistics">
      <div className="stats-heading">
        <h2>Life Stats</h2>
        <Button icon="stats" kind="quiet" onClick={() => go('statistics')}>Details</Button>
      </div>
      <div className="profile-stats">{primaryStats.map((stat) => (
        <div className={`stat stat--${stat}`} key={stat}>
          <span>{statLabels[stat]}</span>
          <progress aria-label={statLabels[stat]} max={100} value={character.attributes[stat]} />
          <strong>{character.attributes[stat]}%</strong>
        </div>
      ))}</div>
    </section>
  );
}

const Journal = memo(function Journal({ life, go }: { life: Life; go: Navigate }) {
  const groups = useMemo(
    () => buildJourneyTimeline(life),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- journal, character, and pending capture all Journey mutations while skipping popup-dismissal renders
    [life.journal, life.character, life.pending],
  );
  return (
    <section className="journal" aria-labelledby="journal-heading">
      <h1 id="journal-heading" className="journal-accessible-title">{en.lifeJournal}</h1>
      <div className="timeline">
        {groups.map(({ age, entries }) => (
          <section key={age} className={entries.length ? 'timeline-group' : 'timeline-group timeline-group--quiet'}>
            <h2>{en.age(age)}</h2>
            {entries.map((entry) => (
              <article className={`timeline-event timeline-event--${entry.significance}`} key={entry.index}>
                <p>
                  <span className="timeline-text">{entry.text}</span>
                  {entry.changes.length > 0 && (
                    <span className="event-changes">
                      {' · '}
                      {entry.changes.map((change, index) => (
                        <span key={change.key} className={`event-change event-change--${change.tone}`}>
                          {index > 0 ? ' · ' : ''}{change.text}
                        </span>
                      ))}
                    </span>
                  )}
                </p>
              </article>
            ))}
          </section>
        ))}
      </div>
      {life.character.causeOfDeath && <div className="journal-footer">
        <Button icon="history" onClick={() => go('summary')}>Life Summary</Button>
      </div>}
    </section>
  );
});

const navigation = [
  { page: 'career', icon: 'career', label: 'Occupation' },
  { page: 'assets', icon: 'assets', label: 'Assets' },
  { page: 'age', icon: 'age', label: 'Age Up' },
  { page: 'relationships', icon: 'relationships', label: 'Family' },
  { page: 'activities', icon: 'activities', label: 'Activities' },
] as const satisfies readonly { page: GamePage | 'age'; icon: Emoji; label: string }[];

export function Play({ life, page, personId, go, home, newLife }: {
  life: Life; page: GamePage; personId?: string; go: Navigate; home: () => void; newLife: () => void;
}) {
  const { busy, problem, notice, haptics, dispatch, clearMessage } = useGame();
  const [reviewingInvitationId, setReviewingInvitationId] = useState<string>();
  const viewport = useRef<HTMLDivElement>(null);
  const initializedJournalScroll = useRef(false);
  const savedJournalScrollTop = useRef<number | null>(null);
  const journalNearBottom = useRef(true);
  const lastVisiblePage = useRef<GamePage>(backgroundPage(page));
  const lastJournalAge = useRef<number>(life.character.age);
  const lastJournalLength = useRef<number>(life.journal.length);
  const visiblePage = backgroundPage(page);
  const currentAge = life.character.age;
  const currentJournalLength = life.journal.length;
  useLayoutEffect(() => {
    const region = viewport.current;
    if (!region) return;
    if (visiblePage !== 'journal') {
      region.scrollTop = 0;
      lastVisiblePage.current = visiblePage;
      return;
    }
    const returningToJournal = lastVisiblePage.current !== 'journal';
    const agedUp = currentAge > lastJournalAge.current;
    const addedEntries = currentJournalLength > lastJournalLength.current;

    if (!initializedJournalScroll.current) {
      region.scrollTop = region.scrollHeight;
      initializedJournalScroll.current = true;
      journalNearBottom.current = true;
      savedJournalScrollTop.current = region.scrollTop;
    } else if (agedUp) {
      region.scrollTop = region.scrollHeight;
      const latest = region.querySelector('.timeline-group:last-child h2');
      if (latest && latest.getBoundingClientRect().top < region.getBoundingClientRect().top) {
        latest.scrollIntoView({ block: 'start' });
      }
      savedJournalScrollTop.current = region.scrollTop;
      journalNearBottom.current = region.scrollHeight - region.scrollTop - region.clientHeight <= 48;
    } else if (addedEntries) {
      if (returningToJournal || journalNearBottom.current) {
        region.scrollTop = region.scrollHeight;
        savedJournalScrollTop.current = region.scrollTop;
        journalNearBottom.current = true;
      }
    } else if (returningToJournal) {
      region.scrollTop = savedJournalScrollTop.current ?? region.scrollHeight;
    }

    lastVisiblePage.current = 'journal';
    lastJournalAge.current = currentAge;
    lastJournalLength.current = currentJournalLength;
  }, [visiblePage, personId, currentJournalLength, currentAge]);

  async function age() {
    if (await dispatch({ type: 'age', expectedYear: life.year })) {
      if (haptics) navigator.vibrate?.(26);
    }
  }
  const isJournal = page === 'journal';
  const caseToResolve = activeCase(life);
  const civilToResolve = activeCivilCase(life);
  const incarcerated = !!activePrison(life);
  const schoolTitle = life.academic.enrollment ? educationTab(life) : undefined;
  const contactId = page === 'doctor' ? doctorRoute(personId).patient : personId?.split('~')[0];
  const person = contactId && hasMetPlayer(life, contactId) ? findContact(life, contactId) : undefined;
  const popup = eventPopup(life);
  const eventIdentities = popup?.portrait ? [popup.portrait, ...(popup.otherPortraits ?? [])].map((person, index) => (
    <div className="event-identity" key={`${person.name}-${index}`}>
      <Portrait appearance={person.appearance} age={person.age} gender={person.gender}
        focusFace={!popup.special || popup.special === 'friendship' || popup.special === 'match'} label={`Portrait of ${person.name}`} />
      <div><strong>{person.name}</strong><span>{person.role}</span></div>
    </div>
  )) : undefined;
  const dismiss = popup?.dismiss;
  const medicalResult = dismiss?.type === 'acknowledge-event' && life.notices[0]?.details?.kind !== 'medical-care' ? medicalResultRows(life, dismiss.entry) : [];
  const managePrescription = dismiss && popup?.title === 'Eye Care Visit' &&
    hasVisionPrescription(life) && !visionCorrected(life) && !incarcerated;
  const prenatalCare = dismiss && popup?.title === 'Pregnancy' && visiblePage !== 'reproductive-care' &&
    !incarcerated && life.social.pregnancies?.some(({ mother }) => mother === playerPatient);
  const canOpenDoctors = dismiss?.type === 'acknowledge-event' && !medicalResult.length && !life.character.causeOfDeath && visiblePage !== 'doctor' &&
    life.journal[dismiss.entry]?.category === 'health' &&
    life.illnesses.some((item) => (item.patient === playerPatient || hasMetPlayer(life, item.patient)) &&
      caseVisibleToPlayer(life, item, findContact(life, item.patient)));
  const hasPendingRecreationInvite = dismiss?.type === 'acknowledge-event' &&
    life.socialRecreation?.invitation?.status === 'pending' &&
    life.socialRecreation.invitation.entry === dismiss.entry;
  const isPrisonAdmission = Boolean(dismiss && incarcerated && popup?.title === 'Prison Admission');
  const isJusticeNotice = Boolean(dismiss && (popup?.title === 'Victim Incident' || popup?.title === 'Civil Dispute'));
  const isSimpleResult = Boolean(
    popup?.simpleResult && dismiss &&
    !canOpenDoctors && !hasPendingRecreationInvite &&
    !isPrisonAdmission && !isJusticeNotice && !prenatalCare
  );
  const openPrescription = () => {
    if (dismiss) void dispatch(dismiss).then((saved) => {
      if (saved) go('accessories', visiblePage === 'doctor' && personId ? `doctor~${personId}` : 'doctor');
    });
  };
  const careOrigin = incarcerated ? 'prison' : visiblePage === 'school-nurse' || visiblePage === 'player-profile' ||
    visiblePage === 'plastic-surgery' || visiblePage === 'style-care' ? [visiblePage, personId].filter(Boolean).join('~') : 'journal';
  return (
    <main className="game" id="main">
      <Profile life={life} open={() => go('player-profile')} />
      {visiblePage !== 'journal' && <PlayPageHeader life={life} page={visiblePage} person={person} schoolTitle={schoolTitle} detail={personId} go={go} />}
      <div className={`game-content${isJournal ? '' : ' game-content--page'}`} data-play-page={visiblePage} ref={viewport} tabIndex={0} role="region"
        aria-label={isJournal ? 'Journal entries' : undefined} aria-labelledby={isJournal ? undefined : 'play-page-title'}
        onScroll={() => {
          const region = viewport.current;
          if (!region || visiblePage !== 'journal') return;
          savedJournalScrollTop.current = region.scrollTop;
          journalNearBottom.current = region.scrollHeight - region.scrollTop - region.clientHeight <= 48;
        }}>
        {isJournal ? <Journal life={life} go={go} /> :
          <PlayPage life={life} page={page} person={person} detail={personId} go={go} home={home} newLife={newLife} />}
        {page !== 'settings' && !popup && <Feedback error={problem} notice={notice} />}
      </div>
      {isJournal && (caseToResolve || civilToResolve) && <div className="active-legal-case">
        {caseToResolve && <Button icon="court" onClick={() => go('legal-case', `${caseToResolve.id}~journal`)}>
          {stageTitles[caseToResolve.stage]} · Resolve before aging up
        </Button>}
        {civilToResolve && <Button icon="files" onClick={() => go('civil-case', `${civilToResolve.id}~journal`)}>
          Active Civil Case
        </Button>}
      </div>}
      {isJournal && !life.character.causeOfDeath && <nav className="bottom-nav" aria-label="Life actions">
        {navigation.map((item) => {
          if (item.page === 'age') return <Button key={item.page} icon={item.icon} kind="primary" className="age-button"
            disabled={busy || !!popup} onClick={() => {
              if (caseToResolve) go('legal-case', `${caseToResolve.id}~journal`);
              else void age();
            }}>{item.label}</Button>;
          const page = incarcerated && item.page === 'career' ? 'prison' :
            incarcerated && item.page === 'relationships' ? 'prison-visitation' : item.page;
          return <Button key={item.page} icon={page === 'prison' ? 'court' : item.icon} kind="quiet" onClick={() => go(page)}>
            {page === 'prison' ? 'Prison' : page === 'prison-visitation' ? 'Visitation' : item.label}</Button>;
        })}
      </nav>}
      {isJournal && <LifeStats character={life.character} go={go} />}
      {popup && isSimpleResult && dismiss && <DetailDialog key={popup.key} eventKey={popup.key} title={popup.title} variant="result"
        onDismiss={() => { if (!busy) void dispatch(dismiss); }}>
        <p className="result-dialog-story">{popup.text}</p>
        {popup.resultContext?.kind === 'money' && <div className={`result-dialog-money result-dialog-money--${popup.resultContext.tone}`}>
          <strong className="result-dialog-money-amount">{popup.resultContext.amount}</strong>
          <span className="result-dialog-money-label">{popup.resultContext.label}</span>
        </div>}
        {popup.resultContext?.kind === 'note' && <p className="result-dialog-context-note">{popup.resultContext.text}</p>}
        {!!medicalResult.length && <Rows items={medicalResult} />}
        <ResultDialogBars bars={popup.resultBars} />
        {managePrescription && <Button icon="glasses" disabled={busy} onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => { event.stopPropagation(); openPrescription(); }}>Manage Prescription Frames</Button>}
        <Feedback error={problem} />
      </DetailDialog>}
      {popup && !isSimpleResult && <DetailDialog key={popup.key} eventKey={popup.key} eventCategory={popup.category.label} title={popup.title} special={popup.special}
        titleIcon={<Icon name={popup.titleIcon ?? popup.category.icon} />}
        onDismiss={dismiss ? () => { if (!busy) void dispatch(dismiss); } : undefined}>
        {eventIdentities}
        {popup.petIdentity && <div className="event-identity">
          <PetPortrait species={popup.petIdentity.species} breedId={popup.petIdentity.breedId}
            sex={popup.petIdentity.sex} variant={popup.petIdentity.variant}
            size="compact" label={`Portrait of ${popup.petIdentity.name}`} />
          <div><strong>{popup.petIdentity.name}</strong><span>{popup.petIdentity.role}</span></div>
        </div>}
        <p className="event-story">{popup.text}</p>
        {popup.vehicleGift && (() => {
          const listing = assetById.get(popup.vehicleGift.listingId);
          return <div className="event-vehicle-gift">
            {listing && <VehicleArtwork listing={listing} large />}
            <Rows items={[
              { label: 'Vehicle', value: popup.vehicleGift.name },
              { label: 'Estimated value', value: popup.vehicleGift.value },
              { label: 'Condition', value: `${popup.vehicleGift.condition}% · Excellent` },
              { label: 'From', value: popup.vehicleGift.giver },
            ]} />
          </div>;
        })()}
        {popup.cause && <p className="event-death-cause"><span>Cause of death</span><strong>{popup.cause}</strong></p>}
        {popup.match?.netWorth && <div className="event-match-stat">
          <Rows items={[{ label: 'Net Worth', value: popup.match.netWorth }]} />
        </div>}
        {popup.profileRows && <div className="event-match-stat"><Rows items={popup.profileRows} /></div>}
        {popup.match?.looks !== undefined && <div className="event-result-meter">
          <PageMeter label="Looks" value={popup.match.looks} />
        </div>}
        {popup.profileMeters && <div className="detail-bond meeting-stats">{popup.profileMeters.map((row) => <PageMeter key={row.label} {...row} />)}</div>}
        {popup.enjoyment && <div className="event-enjoyment">
          {popup.enjoyment.map(({ key, label, value }) => <PageMeter key={key} label={label} value={value} />)}
        </div>}
        {popup.relationships?.map(({ id, name, before, after }) => {
          const result = <><PageMeter label="Relationship" value={after} />
            {before !== after && <p className="event-result-change">{before}% → {after}% ({resultChange(after - before)})</p>}</>;
          return popup.relationships!.length === 1 ? <div key={id} className="event-result-meter">{result}</div> :
            <details key={id} className="event-result-meter"><summary>{name} · {resultChange(after - before)}</summary>{result}</details>;
        })}
        {popup.petResult && <div className="event-result-meter">
          <PageMeter label="Relationship" value={popup.petResult.relationship.after} />
          <p className="event-result-change">
            {popup.petResult.relationship.after !== popup.petResult.relationship.before
              ? `${popup.petResult.relationship.before}% → ${popup.petResult.relationship.after}% (${resultChange(popup.petResult.relationship.after - popup.petResult.relationship.before)})`
              : `No change (${popup.petResult.relationship.after}%)`}
          </p>
          {popup.petResult.rows.length > 0 && <Rows items={popup.petResult.rows} />}
        </div>}
        {!!popup.playerChanges?.length && <div className="event-result-meter"><Rows items={popup.playerChanges} /></div>}
        {!!medicalResult.length && <div className="event-result-meter"><Rows items={medicalResult} /></div>}
        {popup.meter && <div className="event-result-meter">
          <PageMeter label={popup.meter.label} value={popup.meter.value} />
          <p className="event-result-change">{resultChange(popup.meter.change)}</p>
        </div>}
        {!dismiss && popup.actions.length > 1 && <p className="event-question">What will you do?</p>}
        <div className="event-options">{popup.actions.map(({ label, icon, action, tone, destination, disabled }) =>
          <Button key={label} icon={icon} kind={tone ?? 'primary'} disabled={busy || disabled}
            onClick={() => void dispatch(action).then((saved) => { if (saved && destination) go(destination); })}>{label}</Button>)}
          {canOpenDoctors && <Button icon="medical" disabled={busy}
            onClick={() => void dispatch(dismiss).then((saved) => { if (saved) go('doctor', careOrigin); })}>Open Doctors</Button>}
          {dismiss?.type === 'acknowledge-event' && life.socialRecreation?.invitation?.status === 'pending' &&
            life.socialRecreation.invitation.entry === dismiss.entry && <Button disabled={busy}
            onClick={() => {
              const inviteId = life.socialRecreation?.invitation?.id;
              void dispatch(dismiss).then((saved) => {
                if (saved && inviteId) {
                  clearMessage();
                  setReviewingInvitationId(inviteId);
                }
              });
            }}>Review Invitation</Button>}
          {dismiss && incarcerated && popup.title === 'Prison Admission' && <Button icon="court" disabled={busy}
            onClick={() => void dispatch(dismiss).then((saved) => { if (saved) go('prison'); })}>Open Prison</Button>}
          {dismiss && (popup.title === 'Victim Incident' || popup.title === 'Civil Dispute') && <Button icon="court" disabled={busy}
            onClick={() => void dispatch(dismiss).then((saved) => {
              if (saved) go(popup.title === 'Civil Dispute' ? 'civil-disputes' : 'victim-history');
            })}>Open Justice Records</Button>}
          {managePrescription && <Button icon="glasses" disabled={busy} onClick={openPrescription}>Manage Prescription Frames</Button>}
          {prenatalCare && <Button icon="medical" disabled={busy}
            onClick={() => void dispatch(dismiss).then((saved) => { if (saved) go('reproductive-care', 'journal'); })}>Open Prenatal Care</Button>}
        </div>
        <Feedback error={problem} />
      </DetailDialog>}
      {reviewingInvitationId && life.socialRecreation?.invitation?.id === reviewingInvitationId &&
        life.socialRecreation.invitation.status === 'pending' &&
        <RecreationInvitationDialog life={life} onDismiss={() => setReviewingInvitationId(undefined)} />}
    </main>
  );
}
