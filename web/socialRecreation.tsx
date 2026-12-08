import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { entertainmentTitles } from '../src/data/entertainment';
import { money } from '../src/i18n/en';
import { entertainmentCity } from '../src/engine/entertainment';
import { recreationSequence } from '../src/engine/lifestyleProgress';
import { personalProjects } from '../src/engine/personalHobbies';
import { contactRole } from '../src/contactView';
import type { InteractionRow } from '../src/contactView';
import type { PersonalProject } from '../src/engine/personalHobbyTypes';
import { invitationIssue, invitationPaymentPreview, projectSharingIssue, recreationContactIssue, recreationContacts, sharedCategories,
  sharedChoices, sharedPaymentPreview, sharedPlanIssue } from '../src/engine/socialRecreation';
import type { SharedContent, SharedPlan } from '../src/engine/socialRecreationTypes';
import type { Contact, Life } from '../src/engine/types';
import type { Emoji } from '../src/theme/tokens';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

type GroupChoice = 'single' | 'family' | 'group';
const invitationStatus = { pending: 'Waiting for your response', accepted: 'Accepted', declined: 'Declined', expired: 'Expired' } as const;
export const sharedContentFor = (value?: string) => sharedCategories.find((item) => item === value);

const activityIcon: Record<SharedContent, Emoji> = {
  cinema: 'cinema', movie: 'cinema', series: 'camera', documentary: 'study', sports: 'football',
  games: 'chess', music: 'music', concert: 'singing', museum: 'art', 'local-event': 'party', books: 'library',
};

const selectionLabels: Record<SharedContent, string> = {
  cinema: 'Film', movie: 'Movie', series: 'Series', documentary: 'Documentary', sports: 'Broadcast',
  games: 'Game', music: 'Music', concert: 'Concert', museum: 'Exhibition', 'local-event': 'Event', books: 'Book',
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

  const changeGroup = (value: GroupChoice) => {
    setGroup(value);
    const nextContacts = recreationContacts(life, value === 'family' ? 'family' : 'social');
    const kept = selected.filter((id) => nextContacts.some((guest) => guest.id === id));
    setSelected(value === 'single' ? kept.slice(0, 1) : kept);
  };

  const pickRandomActivity = () => {
    const picked = pickDifferent(categories, activeActivity);
    if (picked) { setActivity(picked); setRef(''); }
  };

  const pickRandomChoice = () => {
    const picked = pickDifferent(eligibleChoices.length ? eligibleChoices : choices, option);
    if (picked) setRef(picked.ref);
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

  const formContent = <form className="activity-form field-grid shared-outing-form" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && !issue && quote !== undefined) {
      void dispatch({ type: 'share-entertainment', plan, quote, sequence: recreationSequence(life) }).then((saved) => { if (saved) onSaved?.(); });
    }
  }}>
    {!person && <div className="shared-outing-field">
      <div className="shared-outing-head">
        <label htmlFor={`${fieldId}-plan`}>Plans</label>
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

    <div className="shared-outing-field">
      <div className="shared-outing-head">
        <label htmlFor={`${fieldId}-activity`}>Activity</label>
        {categories.length > 1 && <button type="button" className="shared-outing-link" disabled={busy} onClick={pickRandomActivity}>Random</button>}
      </div>
      <select id={`${fieldId}-activity`} value={activeActivity} onChange={(event) => {
        const next = sharedContentFor(event.target.value);
        if (next) { setActivity(next); setRef(''); }
      }}>
        {categories.map((id) => <option value={id} key={id}>{entertainmentTitles[id]}</option>)}
      </select>
    </div>

    <div className="shared-outing-field">
      <div className="shared-outing-head">
        <label htmlFor={`${fieldId}-selection`}>{selectionLabels[activeActivity]}</label>
        {choices.length > 1 && <button type="button" className="shared-outing-link" disabled={busy} onClick={pickRandomChoice}>Random</button>}
      </div>
      <select id={`${fieldId}-selection`} value={option?.ref ?? ''} onChange={(event) => setRef(event.target.value)}>
        {!choices.length && <option value="">No listings</option>}
        {choices.map((item) => <option key={item.ref} value={item.ref}>{item.title}{item.price ? ` · ${money(item.price)}/person` : ' · Free'}</option>)}
      </select>
    </div>

    <div className="shared-outing-field">
      {person ? <>
        <div className="shared-outing-head"><span className="shared-outing-label">Guest</span></div>
        <p className="shared-outing-guest-static">{person.name} ({contactRole(person, life)})</p>
      </> : maximum === 1 ? <>
        <div className="shared-outing-head">
          <label htmlFor={`${fieldId}-guest`}>Guest</label>
          {eligibleContacts.length > 0 && <button type="button" className="shared-outing-link" disabled={busy} onClick={pickRandomGuests}>Random</button>}
        </div>
        <select id={`${fieldId}-guest`} value={validSelected[0] ?? ''} onChange={(event) => setSelected(event.target.value ? [event.target.value] : [])}>
          <option value="">{contacts.length ? 'Choose a guest…' : 'No eligible contacts'}</option>
          {contacts.map((guest) => (
            <option key={guest.id} value={guest.id}>{guest.name} ({contactRole(guest, life)}){option && guest.age < option.age ? ` · Age ${option.age}+` : ''}</option>
          ))}
        </select>
      </> : <>
        <div className="shared-outing-head">
          <span className="shared-outing-label">Guests ({validSelected.length}/{maximum})</span>
          {eligibleContacts.length > 0 && <span className="shared-outing-actions">
            <button type="button" className="shared-outing-link" disabled={busy} onClick={pickRandomGuests}>Random</button>
            {validSelected.length > 0 && <button type="button" className="shared-outing-link" disabled={busy} onClick={() => setSelected([])}>Clear</button>}
          </span>}
        </div>
        <div className="shared-outing-guest-list" role="group" aria-label="Guests">
          {!contacts.length && <p className="shared-outing-hint">No eligible contacts available.</p>}
          {contacts.map((guest) => <label key={guest.id} className="shared-outing-guest-item">
            <input type="checkbox" checked={validSelected.includes(guest.id)}
              disabled={!validSelected.includes(guest.id) && validSelected.length >= maximum}
              onChange={() => setSelected(validSelected.includes(guest.id) ?
                validSelected.filter((id) => id !== guest.id) : [...validSelected, guest.id])} />
            <span>{guest.name} ({contactRole(guest, life)})</span>
            {option && guest.age < option.age && <small>Age {option.age}+</small>}
          </label>)}
        </div>
      </>}
    </div>

    {option && <div className="shared-outing-summary">
      <Rows items={[
        ...(option.venue ? [{ label: 'Venue', value: option.venue }] : []),
        { label: 'Your cost', value: quote ? money(quote) : 'Free' },
        ...(option.price > 0 && payment ? [{ label: 'Payment', value: payment.summary }] : []),
      ]} />
    </div>}
    <Feedback error={problem} notice={issue} />
    <Button kind="primary" type="submit" className="shared-outing-submit" disabled={busy || !!issue}>Send Invitation</Button>
  </form>;

  if (person) return formContent;

  return <section className="shared-outing-card" aria-labelledby={`${fieldId}-heading`}>
    <header className="shared-outing-intro">
      <h2 id={`${fieldId}-heading`}><Icon name={activityIcon[activeActivity]} /><span>Plan an Outing</span></h2>
      <p>Choose an activity and invite someone in {entertainmentCity(life)}.</p>
    </header>
    {formContent}
  </section>;
}

export function RecreationInvitationView({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const invitation = life.socialRecreation?.invitation;
  if (!invitation) return <p className="play-empty">You haven’t received a recreation invitation yet.</p>;
  const { initiator, city, quote, status } = invitation;
  const issue = status === 'pending' ? invitationIssue(life, invitation) : null;
  const payment = invitationPaymentPreview(life, invitation);
  return <div className="hobby-details">
    <Rows items={[{ label: 'From', value: initiator.name }, { label: 'Activity', value: invitation.title },
      { label: 'Location', value: city }, { label: 'Your cost', value: quote ? money(quote) : 'Free' },
      ...(payment && (payment.unitPrice > 0 || quote > 0) ? [{ label: 'Payment', value: payment.summary }] : []),
      { label: 'Status', value: invitationStatus[status] }]} />
    {status === 'pending' && <>
      <Feedback notice={issue} />
      <Button kind="primary" disabled={busy || !!issue} onClick={() => void dispatch({
        type: 'recreation-invitation', id: invitation.id, accept: true, quote, sequence: recreationSequence(life),
      })}>Accept Invitation</Button>
      <Button disabled={busy} onClick={() => void dispatch({ type: 'recreation-invitation', id: invitation.id, accept: false })}>Decline</Button>
    </>}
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
  return <DetailDialog title="Share a Creative Project" variant="activity" onDismiss={onDismiss}>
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
    {(dialog === 'time' || dialog === 'outing') && <DetailDialog title="Spend Time Together" variant="activity" onDismiss={() => setDialog(undefined)}>
      {dialog === 'outing' && outing ? <SharedOutingForm life={life} person={person} initialActivity={outing} onSaved={() => setDialog(undefined)} /> :
        <FlatDirectory label="Ways to spend time together">
          {timeOptions.map(({ label, icon, detail, action }) => <MenuRow key={label} title={label} icon={icon} detail={detail} disabled={busy}
            onClick={() => void dispatch(action).then((saved) => { if (saved) setDialog(undefined); })} />)}
          {outing && <MenuRow title="Choose an Outing" icon="cinema" chevron onClick={() => setDialog('outing')} />}
        </FlatDirectory>}
    </DetailDialog>}
    {dialog === 'project' && <ProjectShareDialog life={life} person={person} onDismiss={() => setDialog(undefined)} />}
  </>;
}
