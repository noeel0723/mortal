import { useState } from 'react';
import type { ReactNode } from 'react';
import { entertainmentTitles } from '../src/data/entertainment';
import { money } from '../src/i18n/en';
import { recreationSequence } from '../src/engine/lifestyleProgress';
import { personalProjects } from '../src/engine/personalHobbies';
import type { InteractionRow } from '../src/contactView';
import type { PersonalProject } from '../src/engine/personalHobbyTypes';
import { invitationIssue, invitationPaymentPreview, projectSharingIssue, recreationContactIssue, recreationContacts, sharedCategories,
  sharedChoices, sharedPaymentPreview, sharedPlanIssue } from '../src/engine/socialRecreation';
import type { SharedContent, SharedPlan } from '../src/engine/socialRecreationTypes';
import type { Contact, Life } from '../src/engine/types';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import { Button, Feedback, Rows } from './ui';

type GroupChoice = 'single' | 'family' | 'group';
const invitationStatus = { pending: 'Waiting for your response', accepted: 'Accepted', declined: 'Declined', expired: 'Expired' } as const;
export const sharedContentFor = (value?: string) => sharedCategories.find((item) => item === value);

function canPlanContactOuting(life: Life, person: Contact, activity: SharedContent) {
  return sharedChoices(life, activity).some(({ ref }) =>
    !sharedPlanIssue(life, { activity, ref, guests: [person.id], mode: 'social' }));
}

export function SharedOutingForm({ life, onSaved, person, initialActivity, initialRef }: {
  life: Life; onSaved?: () => void; person?: Contact; initialActivity?: SharedContent; initialRef?: string;
}) {
  const { busy, dispatch, problem } = useGame();
  const [activity, setActivity] = useState<SharedContent>(initialActivity ?? 'movie');
  const [ref, setRef] = useState(initialRef ?? '');
  const [group, setGroup] = useState<GroupChoice>('single');
  const [selected, setSelected] = useState<string[]>(person ? [person.id] : []);
  const mode = group === 'family' ? 'family' : 'social';
  const maximum = group === 'single' ? 1 : 3;
  const categories = person ? sharedCategories.filter((category) => canPlanContactOuting(life, person, category)) : sharedCategories;
  const choices = sharedChoices(life, activity, ref).filter((item) => !person ||
    !sharedPlanIssue(life, { activity, ref: item.ref, guests: [person.id], mode: 'social' }));
  const option = choices.find((item) => item.ref === ref) ?? choices.find((item) => !item.issue && life.character.age >= item.age) ?? choices[0];
  const contacts = recreationContacts(life, mode);
  const plan: SharedPlan = { activity, ref: option?.ref ?? '', guests: selected, mode };
  const issue = option ? sharedPlanIssue(life, plan) : 'No current listings are available.';
  const payment = option ? sharedPaymentPreview(life, plan) : undefined;
  const quote = payment?.playerCost;
  const changeGroup = (value: GroupChoice) => {
    setGroup(value);
    setSelected(value === 'family' ? [] : value === 'single' ? selected.slice(0, 1) : selected);
  };
  return <form className="activity-form field-grid shared-outing-form" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && !issue && quote !== undefined) {
      void dispatch({ type: 'share-entertainment', plan, quote, sequence: recreationSequence(life) }).then((saved) => { if (saved) onSaved?.(); });
    }
  }}>
    {!person && <label>Plans<select value={group} onChange={(event) => {
      const value = event.target.value;
      if (value === 'single' || value === 'family' || value === 'group') changeGroup(value);
    }}>
      <option value="single">Invite Someone</option><option value="family">Family Outing</option><option value="group">Group Activity</option>
    </select></label>}
    <label>Activity<select value={activity} onChange={(event) => {
      const next = sharedContentFor(event.target.value);
      if (next) { setActivity(next); setRef(''); }
    }}>{categories.map((id) => <option value={id} key={id}>{entertainmentTitles[id]}</option>)}</select></label>
    <label>Selection<select value={option?.ref ?? ''} onChange={(event) => setRef(event.target.value)}>
      {!choices.length && <option value="">No listings</option>}
      {choices.map((item) => <option key={item.ref} value={item.ref}>{item.title}{item.price ? ` · ${money(item.price)}/person` : ''}</option>)}
    </select></label>
    {person ? <Rows items={[{ label: 'Guest', value: person.name }]} /> : <fieldset className="shared-outing-guests">
      <legend>{maximum === 1 ? 'Guest' : 'Guests (up to 3)'}</legend>
      {!contacts.length && <p>No eligible contacts are available here.</p>}
      {contacts.map((guest) => <label key={guest.id}>
        <input type={maximum === 1 ? 'radio' : 'checkbox'} name="guest" checked={selected.includes(guest.id)}
          disabled={!selected.includes(guest.id) && (maximum > 1 && selected.length >= maximum)}
          onChange={() => setSelected(maximum === 1 ? [guest.id] : selected.includes(guest.id) ?
            selected.filter((id) => id !== guest.id) : [...selected, guest.id])} />{guest.name}
        {option && guest.age < option.age && <small>Requires age {option.age}</small>}
      </label>)}
    </fieldset>}
    {option && <Rows items={[
      ...(option.venue ? [{ label: 'Venue', value: option.venue }] : []),
      { label: 'Your cost', value: quote ? money(quote) : 'Free' },
      ...(option.price > 0 && payment ? [{ label: 'Payment', value: payment.summary }] : []),
    ]} />}
    <Feedback error={problem} notice={issue} />
    <Button kind="primary" type="submit" disabled={busy || !!issue}>Send Invitation</Button>
  </form>;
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
