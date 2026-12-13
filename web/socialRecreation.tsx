import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { entertainmentTitles } from '../src/data/entertainment';
import { money } from '../src/i18n/en';
import { recreationSequence } from '../src/engine/lifestyleProgress';
import { isFamily } from '../src/engine/npcs';
import { activeFor } from '../src/engine/relationships';
import { isCurrentCoworker, isWorkContact } from '../src/engine/workplace';
import { personalProjects } from '../src/engine/personalHobbies';
import { contactRole } from '../src/contactView';
import type { InteractionRow } from '../src/contactView';
import type { PersonalProject } from '../src/engine/personalHobbyTypes';
import { findContact } from '../src/engine/school';
import { invitationIssue, invitationPaymentPreview, projectSharingIssue, recreationContactIssue, recreationContacts, sharedCategories,
  sharedChoices, sharedPaymentPreview, sharedPlanIssue } from '../src/engine/socialRecreation';
import type { RecreationInvitation, SharedContent, SharedPlan } from '../src/engine/socialRecreationTypes';
import type { Contact, Life } from '../src/engine/types';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import { Portrait } from './portraits';
import { Button, Feedback, Icon, Rows } from './ui';

type GroupChoice = 'single' | 'family' | 'group';
const invitationStatus = { pending: 'Waiting for your response', accepted: 'Accepted', declined: 'Declined', expired: 'Expired' } as const;
export const sharedContentFor = (value?: string) => sharedCategories.find((item) => item === value);

const selectionLabels: Record<SharedContent, string> = {
  cinema: 'Choose a film',
  movie: 'Choose a movie',
  series: 'Choose a series',
  documentary: 'Choose a documentary',
  sports: 'Choose a match',
  games: 'Choose a game',
  music: 'Choose music',
  concert: 'Choose a concert',
  museum: 'Choose an exhibition',
  'local-event': 'Choose an event',
  books: 'Choose a book',
};

const groupLabels: Record<GroupChoice, string> = {
  single: 'Invite Someone',
  family: 'Family Outing',
  group: 'Group Activity',
};

function pickDifferent<T>(items: readonly T[], current?: T) {
  if (!items.length) return undefined;
  const pool = items.length > 1 && current !== undefined ? items.filter((item) => item !== current) : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

function canPlanContactOuting(life: Life, person: Contact, activity: SharedContent) {
  return sharedChoices(life, activity).some(({ ref }) =>
    !sharedPlanIssue(life, { activity, ref, guests: [person.id], mode: 'social' }));
}

export function SharedOutingForm({ life, onSaved, person, initialActivity, initialRef }: {
  life: Life; onSaved?: () => void; person?: Contact; initialActivity?: SharedContent; initialRef?: string;
}) {
  const { busy, dispatch, problem } = useGame();
  const fieldId = useId();
  const [activity, setActivity] = useState<SharedContent>(initialActivity ?? (life.character.age >= 8 ? 'cinema' : 'movie'));
  const [ref, setRef] = useState(initialRef ?? '');
  const [group, setGroup] = useState<GroupChoice>('single');
  const [selected, setSelected] = useState<string[]>(person ? [person.id] : []);
  const mode = group === 'family' ? 'family' : 'social';
  const maximum = group === 'single' ? 1 : 3;
  const categories = person ? sharedCategories.filter((category) => canPlanContactOuting(life, person, category)) : sharedCategories;
  const activeActivity = categories.includes(activity) ? activity : categories[0] ?? 'cinema';
  const choices = sharedChoices(life, activeActivity, ref).filter((item) => !person ||
    !sharedPlanIssue(life, { activity: activeActivity, ref: item.ref, guests: [person.id], mode: 'social' }));
  const option = choices.find((item) => item.ref === ref) ?? choices.find((item) => !item.issue && life.character.age >= item.age) ?? choices[0];
  const contacts = recreationContacts(life, mode);
  const validSelected = person ? [person.id] : selected.filter((id) => contacts.some((guest) => guest.id === id));
  const plan: SharedPlan = { activity: activeActivity, ref: option?.ref ?? '', guests: validSelected, mode };
  const issue = option ? sharedPlanIssue(life, plan) : 'No current listings are available.';
  const payment = option ? sharedPaymentPreview(life, plan) : undefined;
  const quote = payment?.playerCost;
  const eligibleChoices = choices.filter((item) => !item.issue && life.character.age >= item.age);
  const eligibleContacts = contacts.filter((guest) => !option || guest.age >= option.age);

  const pruneGuestsForChoice = (nextActivity: SharedContent, nextRef: string) => {
    if (person) return;
    const nextChoices = sharedChoices(life, nextActivity, nextRef);
    const nextOption = nextChoices.find((item) => item.ref === nextRef) ??
      nextChoices.find((item) => !item.issue && life.character.age >= item.age) ?? nextChoices[0];
    if (!nextOption) return;
    setSelected((current) => current.filter((id) => {
      const guest = contacts.find((item) => item.id === id);
      return !!guest && guest.age >= nextOption.age;
    }));
  };

  const changeGroup = (value: GroupChoice) => {
    setGroup(value);
    const nextContacts = recreationContacts(life, value === 'family' ? 'family' : 'social');
    const kept = selected.filter((id) => nextContacts.some((guest) => guest.id === id && (!option || guest.age >= option.age)));
    setSelected(value === 'single' ? kept.slice(0, 1) : kept);
  };

  const changeActivity = (next: SharedContent) => {
    setActivity(next);
    setRef('');
    pruneGuestsForChoice(next, '');
  };

  const changeChoice = (nextRef: string) => {
    setRef(nextRef);
    pruneGuestsForChoice(activeActivity, nextRef);
  };

  const pickRandomActivity = () => {
    const picked = pickDifferent(categories, activeActivity);
    if (picked) changeActivity(picked);
  };

  const pickRandomChoice = () => {
    const picked = pickDifferent(eligibleChoices.length ? eligibleChoices : choices, option);
    if (picked) changeChoice(picked.ref);
  };

  const pickRandomGuests = () => {
    if (!eligibleContacts.length) return;
    if (maximum === 1) {
      const current = eligibleContacts.find((guest) => guest.id === validSelected[0]);
      const picked = pickDifferent(eligibleContacts, current);
      if (picked) setSelected([picked.id]);
      return;
    }
    const shuffled = [...eligibleContacts].sort(() => Math.random() - .5);
    const target = Math.min(maximum, shuffled.length);
    const count = target <= 1 ? target : Math.max(2, Math.floor(Math.random() * target) + 1);
    setSelected(shuffled.slice(0, count).map((guest) => guest.id));
  };

  const noGuestsSelected = !person && validSelected.length === 0;
  const costDisplay = !option ? '—'
    : option.price === 0 ? 'Free'
    : noGuestsSelected ? `${money(option.price)}/person`
    : quote === 0 ? '$0 (Covered)'
    : money(quote ?? option.price);

  const paymentNote = !option ? undefined
    : option.price === 0 ? undefined
    : noGuestsSelected ? 'Final cost updates after choosing guests.'
    : payment?.summary;

  const restriction = problem ?? issue;

  return <form className="recreation-form field-grid" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && !issue && quote !== undefined) {
      void dispatch({ type: 'share-entertainment', plan, quote, sequence: recreationSequence(life) }).then((saved) => { if (saved) onSaved?.(); });
    }
  }}>
    <p className="recreation-subtitle">
      {person
        ? `Plan an activity with ${person.name} (${contactRole(person, life)}).`
        : 'Plan an activity and enjoy some quality time together.'}
    </p>

    {option && <div className="recreation-cost-box" aria-live="polite">
      <p className="recreation-cost-main">
        <span className="recreation-cost-label">Your cost: </span>
        <strong className={`recreation-cost-value${option.price === 0 || (!noGuestsSelected && quote === 0) ? ' recreation-cost-value--free' : ''}`}>
          {costDisplay}
        </strong>
      </p>
      {(paymentNote || option.venue) && <p className="recreation-cost-meta">
        {[paymentNote, option.venue].filter(Boolean).join(' · ')}
      </p>}
    </div>}

    <div className="recreation-fields">
      {!person && <div className="recreation-field">
        <div className="recreation-field-head">
          <label htmlFor={`${fieldId}-plan`}>Choose your plan</label>
        </div>
        <select id={`${fieldId}-plan`} value={group} onChange={(event) => {
          const value = event.target.value;
          if (value === 'single' || value === 'family' || value === 'group') changeGroup(value);
        }}>
          {(['single', 'family', 'group'] as const).map((key) => (
            <option key={key} value={key}>{groupLabels[key]}</option>
          ))}
        </select>
      </div>}

      <div className="recreation-field">
        <div className="recreation-field-head">
          <label htmlFor={`${fieldId}-activity`}>Choose an activity</label>
          {categories.length > 1 && <button type="button" className="recreation-link" disabled={busy} onClick={pickRandomActivity}>Random</button>}
        </div>
        <select id={`${fieldId}-activity`} value={activeActivity} onChange={(event) => {
          const next = sharedContentFor(event.target.value);
          if (next) changeActivity(next);
        }}>
          {categories.map((id) => <option value={id} key={id}>{entertainmentTitles[id]}</option>)}
        </select>
      </div>

      <div className="recreation-field">
        <div className="recreation-field-head">
          <label htmlFor={`${fieldId}-selection`}>{selectionLabels[activeActivity]}</label>
          {choices.length > 1 && <button type="button" className="recreation-link" disabled={busy} onClick={pickRandomChoice}>Random</button>}
        </div>
        <select id={`${fieldId}-selection`} value={option?.ref ?? ''} onChange={(event) => changeChoice(event.target.value)}>
          {!choices.length && <option value="">No listings available</option>}
          {choices.map((item) => <option key={item.ref} value={item.ref}>{item.title}{item.price ? ` · ${money(item.price)}/person` : ' · Free'}</option>)}
        </select>
      </div>

      {!person && <div className="recreation-field">
        {maximum === 1 ? <>
          <div className="recreation-field-head">
            <label htmlFor={`${fieldId}-guest`}>Choose your guest</label>
            {eligibleContacts.length > 0 && <button type="button" className="recreation-link" disabled={busy} onClick={pickRandomGuests}>Random</button>}
          </div>
          <select id={`${fieldId}-guest`} value={validSelected[0] ?? ''} onChange={(event) => setSelected(event.target.value ? [event.target.value] : [])}>
            <option value="">{contacts.length ? 'Choose a guest…' : 'No eligible contacts'}</option>
            {contacts.map((guest) => (
              <option key={guest.id} value={guest.id}>{guest.name} ({contactRole(guest, life)}){option && guest.age < option.age ? ` · Age ${option.age}+` : ''}</option>
            ))}
          </select>
        </> : <>
          <div className="recreation-field-head">
            <span className="recreation-field-label">Choose your guests ({validSelected.length}/{maximum})</span>
            {eligibleContacts.length > 0 && <span className="recreation-field-actions">
              <button type="button" className="recreation-link" disabled={busy} onClick={pickRandomGuests}>Random</button>
              {validSelected.length > 0 && <button type="button" className="recreation-link" disabled={busy} onClick={() => setSelected([])}>Clear</button>}
            </span>}
          </div>
          <div className="recreation-guest-list" role="group" aria-label="Choose your guests">
            {!contacts.length && <p className="recreation-guest-empty">No eligible contacts available.</p>}
            {contacts.map((guest) => <label key={guest.id} className="recreation-guest-item">
              <input type="checkbox" checked={validSelected.includes(guest.id)}
                disabled={!validSelected.includes(guest.id) && validSelected.length >= maximum}
                onChange={() => setSelected(validSelected.includes(guest.id) ?
                  validSelected.filter((id) => id !== guest.id) : [...validSelected, guest.id])} />
              <span>{guest.name} ({contactRole(guest, life)})</span>
              {option && guest.age < option.age && <small>Age {option.age}+</small>}
            </label>)}
          </div>
        </>}
      </div>}
    </div>

    {restriction && <p className={`recreation-notice${problem ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>{restriction}</p>}

    <Button kind="primary" type="submit" className="recreation-submit" disabled={busy || !!issue}>Send Invitation</Button>
  </form>;
}

export function RecreationTogetherDialog({ life, onDismiss, person, initialActivity, initialRef }: {
  life: Life; onDismiss: () => void; person?: Contact; initialActivity?: SharedContent; initialRef?: string;
}) {
  const { busy } = useGame();
  if (life.pending || life.notices.length > 0) return null;
  return <DetailDialog
    title="Recreation Together"
    description={person ? `Plan something to do with ${person.name} and check the cost before sending an invitation.` : 'Pick something to do together, then choose whom to invite.'}
    eventCategory="Entertainment"
    variant="recreation"
    titleIcon={<Icon name="together" />}
    dismissDisabled={busy} onDismiss={() => { if (!busy) onDismiss(); }}>
    <SharedOutingForm
      life={life}
      person={person}
      initialActivity={initialActivity}
      initialRef={initialRef}
      onSaved={onDismiss}
    />
  </DetailDialog>;
}

function invitationNarrative(life: Life, invitation: RecreationInvitation) {
  const contact = findContact(life, invitation.initiator.id);
  const rawRole = (contact ? contactRole(contact, life) : invitation.initiator.role).replace(/\s*\([^)]*\)/g, '').trim();
  const role = rawRole && rawRole.toLowerCase() !== 'contact' ? rawRole.toLowerCase() : undefined;
  const sender = role ? `Your ${role}, ${invitation.initiator.name},` : invitation.initiator.name;
  const { activity } = invitation.plan;
  const title = invitation.title;
  switch (activity) {
    case 'cinema':
      return `${sender} has invited you to watch “${title}” together at the local cinema.`;
    case 'movie':
      return `${sender} has invited you to watch ${title.toLowerCase()} movies together.`;
    case 'series':
      return `${sender} has invited you to watch ${title === 'Reality TV' ? 'Reality TV' : title.toLowerCase()} together.`;
    case 'documentary':
      return `${sender} has invited you to watch ${title.toLowerCase()} documentaries together.`;
    case 'sports':
      return `${sender} has invited you to watch ${title.toLowerCase()} together.`;
    case 'games':
      return /puzzle/i.test(title)
        ? `${sender} has invited you to spend some time solving puzzles together.`
        : `${sender} has invited you to play ${title.toLowerCase()} games together.`;
    case 'music': {
      const label = title === 'R&B' ? 'R&B' : title.toLowerCase();
      return `${sender} has invited you to listen to ${/music$/i.test(title) ? label : `${label} music`} together.`;
    }
    case 'concert':
      return `${sender} has invited you to attend ${title} together.`;
    case 'museum':
      return `${sender} has invited you to visit the ${title} together.`;
    case 'local-event':
      return `${sender} has invited you to attend ${title} together.`;
    case 'books':
      return `${sender} has invited you to discuss “${title}” together.`;
  }
}

export function RecreationInvitationDialog({ life, onDismiss }: { life: Life; onDismiss: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const invitation = life.socialRecreation?.invitation;
  if (!invitation || invitation.status !== 'pending' || life.pending || life.notices.length > 0) return null;

  const { city, quote, plan } = invitation;
  const issue = invitationIssue(life, invitation);
  const payment = invitationPaymentPreview(life, invitation);
  const option = sharedChoices(life, plan.activity, plan.ref).find((item) => item.ref === plan.ref);
  const unitPrice = payment?.unitPrice ?? option?.price ?? 0;
  const playerCost = payment?.playerCost ?? quote;
  const trulyFree = unitPrice === 0 && playerCost === 0;
  const coveredByNpc = unitPrice > 0 && playerCost === 0;
  const costDisplay = trulyFree ? 'Free' : coveredByNpc ? '$0 (Covered)' : money(playerCost);
  const costMeta = trulyFree ? undefined : payment?.summary;
  const categoryTitle = entertainmentTitles[plan.activity];
  const activityDisplay = invitation.title.toLowerCase() === categoryTitle.toLowerCase()
    ? invitation.title
    : `${categoryTitle} · ${invitation.title}`;
  const details = [
    { label: 'Activity', value: activityDisplay },
    ...(option?.venue ? [{ label: 'Venue', value: option.venue }] : []),
    { label: 'Location', value: city },
  ];
  const restriction = problem ?? issue;

  return <DetailDialog
    title="Recreation Invitation"
    description={invitationNarrative(life, invitation)} mode="decision"
    eventCategory="Entertainment"
    variant="recreation"
    titleIcon={<Icon name="loveLetter" />}
    dismissDisabled={busy} onDismiss={() => { if (!busy) onDismiss(); }}>
    <div className="ent-confirm">
      <div className="recreation-cost-box" aria-live="polite">
        <p className="recreation-cost-main">
          <span className="recreation-cost-label">Cost: </span>
          <strong className={`recreation-cost-value${trulyFree || coveredByNpc ? ' recreation-cost-value--free' : ''}`}>
            {costDisplay}
          </strong>
        </p>
        {costMeta && <p className="recreation-cost-meta">{costMeta}</p>}
      </div>
      <dl className="ent-confirm-meta">
        {details.map((entry) => (
          <div className="ent-confirm-meta-row" key={entry.label}>
            <dt>{entry.label}</dt>
            <dd>{entry.value}</dd>
          </div>
        ))}
      </dl>
      {restriction && <p className={`recreation-notice${problem ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>
        {restriction}
      </p>}
      <div className="ent-confirm-actions">
        <Button kind="primary" className="recreation-submit" disabled={busy || !!issue} onClick={() => {
          void dispatch({
            type: 'recreation-invitation', id: invitation.id, accept: true, quote, sequence: recreationSequence(life),
          }).then((saved) => { if (saved) onDismiss(); });
        }}>Accept Invitation</Button>
        <Button className="ent-confirm-secondary" disabled={busy} onClick={() => {
          void dispatch({ type: 'recreation-invitation', id: invitation.id, accept: false })
            .then((saved) => { if (saved) onDismiss(); });
        }}>Decline</Button>
      </div>
    </div>
  </DetailDialog>;
}

export function RecreationInvitationView({ life }: { life: Life }) {
  const invitation = life.socialRecreation?.invitation;
  if (!invitation) return <p className="play-empty">You haven’t received a recreation invitation yet.</p>;
  const { initiator, city, quote, status } = invitation;
  const payment = invitationPaymentPreview(life, invitation);
  return <div className="hobby-details">
    <Rows items={[
      { label: 'From', value: initiator.name },
      { label: 'Activity', value: invitation.title },
      { label: 'Location', value: city },
      { label: 'Your cost', value: quote ? money(quote) : 'Free' },
      ...(payment && (payment.unitPrice > 0 || quote > 0) ? [{ label: 'Payment', value: payment.summary }] : []),
      { label: 'Status', value: invitationStatus[status] },
    ]} />
  </div>;
}

export function ProjectShareDialog({ life, onDismiss, project, person }: {
  life: Life; onDismiss: () => void; project?: PersonalProject; person?: Contact;
}) {
  const { busy, problem, dispatch } = useGame();
  const [selection, setSelection] = useState('');
  const projects = personalProjects(life).filter((item) => item.status === 'completed');
  const guests = person ? [person] : recreationContacts(life);
  const selectedProject = project ?? projects.find(({ id }) => id === selection) ??
    projects.find((item) => person && !projectSharingIssue(life, item, person)) ?? projects[0];
  const selectedGuest = person ?? guests.find(({ id }) => id === selection) ??
    guests.find((guest) => project && !projectSharingIssue(life, project, guest)) ?? guests[0];
  const issue = selectedProject && selectedGuest ? projectSharingIssue(life, selectedProject, selectedGuest) : 'Choose a completed project and a contact.';
  return <DetailDialog title="Share a Creative Project"
    description={person ? `Choose a finished project to show ${person.name}.` : project ? `Choose someone to show “${project.title}” to.` : 'Choose a finished project and someone you’d like to show it to.'} eventCategory="Relationships" titleIcon={<Icon name="art" />} variant="activity" onDismiss={onDismiss}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue && selectedGuest && selectedProject) void dispatch({
        type: 'share-project', project: selectedProject.id, person: selectedGuest.id,
      }).then((saved) => { if (saved) onDismiss(); });
    }}>
      {project ? <p>{project.title}</p> : <label>Project<select value={selectedProject?.id ?? ''} onChange={(event) => setSelection(event.target.value)}>
        {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>}
      {person ? <p>{person.name}</p> : <label>Share with<select value={selectedGuest?.id ?? ''} onChange={(event) => setSelection(event.target.value)}>
        {guests.map((guest) => <option key={guest.id} value={guest.id}>{guest.name}</option>)}
      </select></label>}
      <Feedback notice={issue} error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!issue}>Share Project</Button>
    </form>
  </DetailDialog>;
}

export function ContactActivities({ life, person, timeOptions, children }: {
  life: Life; person: Contact; timeOptions: InteractionRow[]; children?: ReactNode;
}) {
  const { busy, clearMessage, dispatch } = useGame();
  const [dialog, setDialog] = useState<'time' | 'outing' | 'project'>();
  const issue = recreationContactIssue(life, person);
  const outing = !issue ? sharedCategories.find((activity) => canPlanContactOuting(life, person, activity)) : undefined;
  const projects = !issue && personalProjects(life).some((item) => item.status === 'completed');
  const category = activeFor(life, person.id) ? 'Love' : isFamily(life, person.id) ? 'Family' :
    isWorkContact(person) && isCurrentCoworker(life, person) ? 'Workplace' : 'Relationships';
  return <>
    {(!!outing || timeOptions.length > 0 || projects || !!children) && <section className="contact-activities">
      <h2>Activities</h2>
      <FlatDirectory label="Activities">
        {(!!outing || timeOptions.length > 0) && <MenuRow title="Spend Time Together" icon="together" opensDialog
          onClick={() => { clearMessage(); setDialog('time'); }} />}
        {children}
        {projects && <MenuRow title="Share a Creative Project" icon="art" opensDialog
          onClick={() => { clearMessage(); setDialog('project'); }} />}
      </FlatDirectory>
    </section>}
    {dialog === 'time' && !life.pending && !life.notices.length && <DetailDialog title="Spend Time Together"
      description={`Choose how you’d like to spend time with ${person.name}.`} eventCategory={category}
      titleIcon={<Icon name="together" />} variant="activity" onDismiss={() => setDialog(undefined)}
      identity={<div className="detail-identity gift-identity">
        <Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace label={`Portrait of ${person.name}`} />
        <div><strong>{person.name}</strong><p>{contactRole(person, life)}</p></div>
      </div>}>
      <div className="event-options">
        {timeOptions.map(({ label, icon, action }) => (
          <Button key={label} icon={icon} kind="primary" disabled={busy}
            onClick={() => void dispatch(action).then((saved) => { if (saved) setDialog(undefined); })}>{label}</Button>
        ))}
        {outing && <Button icon="together" kind="primary" disabled={busy} onClick={() => setDialog('outing')}>Choose an Outing</Button>}
      </div>
    </DetailDialog>}
    {dialog === 'outing' && outing && <RecreationTogetherDialog
      life={life}
      person={person}
      initialActivity={outing}
      onDismiss={() => setDialog(undefined)}
    />}
    {dialog === 'project' && <ProjectShareDialog life={life} person={person} onDismiss={() => setDialog(undefined)} />}
  </>;
}
