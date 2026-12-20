import { useState } from 'react';
import { offenseFor } from '../src/data/crimes';
import { countries } from '../src/data/geography';
import { activeCivilCase, civilClaimAmount, civilClaimIssue, civilCounselFee, victimTitles } from '../src/engine/civilJustice';
import { activeSupervision, civilRemaining, knownNpcCase, npcLegalSummary } from '../src/engine/legalStatus';
import { recordReliefIssue } from '../src/engine/livingLaw';
import type { CivilCase, LivingLawAction, VictimIncident } from '../src/engine/livingLawTypes';
import { npcLegalContactIssue } from '../src/engine/npcJustice';
import { supervisionUntil } from '../src/engine/prisonState';
import { visitMethods } from '../src/engine/prisonTypes';
import { findContact } from '../src/engine/school';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';

export const livingLawPages = { 'victim-history': 'Victim Incident History', 'crime-report': 'Crime Report',
  'civil-disputes': 'Civil Disputes', 'civil-case': 'Civil Case', 'parole-supervision': 'Parole Supervision', 'record-relief': 'Record Relief' } as const;
export type LivingLawPage = keyof typeof livingLawPages;
export const isLivingLawPage = (page: string): page is LivingLawPage => Object.hasOwn(livingLawPages, page);

const reportTitles = { pending: 'Inquiry open', closed: 'Inquiry closed', declined: 'Report declined',
  identified: 'Responsible party identified', terminated: 'Inquiry ended' } as const;
const civilTitles = { settlement: 'Settlement proposed', hearing: 'Awaiting hearing', closed: 'Resolved' } as const;
const civilStatus = (entry: CivilCase) => entry.terminal ? entry.result?.outcome === 'terminated' ?
  'Closed without ruling' : 'Collection ended' : civilTitles[entry.stage];
const visitTitles = { visit: 'Request a Visit', call: 'Phone Call', letter: 'Write a Letter' } as const;
const blocked = (life: Life) => !!life.pending || !!life.character.causeOfDeath;

export function LivingLawDirectory({ life, go, records = false }: { life: Life; go: Navigate; records?: boolean }) {
  const pending = life.livingLaw?.victims.filter((entry) => !entry.report).length ?? 0;
  const civil = activeCivilCase(life);
  const hasParole = activeSupervision(life).length > 0;
  if (records) return <>
    {!!life.livingLaw?.victims.length && <MenuRow title="Victim Incident History" icon="history" chevron onClick={() => go('victim-history')} />}
    {!!life.livingLaw?.civil.length && <MenuRow title="Civil Dispute History" icon="court" chevron onClick={() => go('civil-disputes')} />}
    {!hasParole && !!life.prison?.records.some(({ exit }) => exit?.reason === 'parole') &&
      <MenuRow title="Parole History" icon="history" chevron onClick={() => go('parole-supervision')} />}
    {!!life.justice?.cases.some(({ result }) => result?.verdict === 'convicted') &&
      <MenuRow title="Record Relief" icon="files" chevron onClick={() => go('record-relief')} />}
  </>;
  return <>
    {pending > 0 && <MenuRow title="Report a Crime" detail={`${pending} incident${pending === 1 ? '' : 's'} awaiting a decision`} icon="files"
      chevron onClick={() => go('victim-history', 'unreported')} />}
    {civil && <MenuRow title="Active Civil Case" icon="court" detail={civilStatus(civil)} chevron onClick={() => go('civil-case', `${civil.id}~justice`)} />}
    {hasParole && <MenuRow title="Parole Supervision" icon="files" detail="Supervision active" chevron onClick={() => go('parole-supervision')} />}
  </>;
}

function VictimPage({ life, entry, go }: { life: Life; entry: VictimIncident; go: Navigate }) {
  const { clearMessage, dispatch, busy, problem } = useGame();
  const [confirm, setConfirm] = useState(false);
  const report = entry.report;
  const offender = report?.status === 'identified' ? findContact(life, report.offender) : undefined;
  const claim = life.livingLaw?.civil.find(({ origin }) => origin === entry.id);
  const issue = civilClaimIssue(life, entry);
  const repair = entry.repairReceipt === undefined ? undefined : life.transactions[entry.repairReceipt];
  const received = claim?.payments.reduce((total, payment) => total + payment.amount, 0) ?? 0;
  const remainingLoss = civilClaimAmount(entry) - received;
  return <section aria-label="Incident">
    <CatalogProfile key={entry.id} life={life} label="Incident profile" title={victimTitles[entry.kind]} icon="files"
      detail={report ? reportTitles[report.status] : 'Awaiting your decision'} category="Justice"
      description="Review the incident, financial losses, and the report or recovery record."
      details={<Rows items={[{ label: 'Incident', value: victimTitles[entry.kind] }, { label: 'Year', value: entry.year },
      { label: 'Location', value: `${entry.city}, ${countries[entry.country].name}` },
      { label: 'Financial loss', value: money(entry.loss) },
      ...(entry.damage ? [{ label: 'Property condition', value: `−${entry.damage} points` }] : []),
      ...(entry.damageEstimate ? [{ label: 'Estimated repair loss', value: money(entry.damageEstimate) }] : []),
      ...(repair ? [{ label: 'Recorded repair payment', value: money(-repair.amount) }] : []),
      { label: 'Report status', value: report ? reportTitles[report.status] : 'Awaiting your decision' },
      ...(report?.recovered ? [{ label: 'Recovered', value: money(report.recovered) }] : []),
      ...(received ? [{ label: 'Civil payments received', value: money(received) }] : []),
      ...(entry.loss || entry.damageEstimate ? [{ label: 'Uncompensated loss', value: money(remainingLoss) }] : []),
      ...(offender ? [{ label: 'Identified party', value: offender.name }] : [])]} />} />
    {!report && <FlatDirectory label="Report decision">
      <MenuRow title="Report to Police" detail="Open an inquiry into this incident." icon="files" disabled={busy || blocked(life)}
        onClick={() => void dispatch({ type: 'victim-report', id: entry.id, choice: 'report' })} />
      <MenuRow title="Decline to Report" disabled={busy || blocked(life)}
        onClick={() => void dispatch({ type: 'victim-report', id: entry.id, choice: 'decline' })} />
    </FlatDirectory>}
    {claim ? <Button onClick={() => go('civil-case', `${claim.id}~${entry.id}`)}>Open Civil Case</Button> :
      offender && civilClaimAmount(entry) > 0 && <Button kind="primary" disabled={busy || blocked(life) || !!issue}
        onClick={() => { clearMessage(); setConfirm(true); }}>File a Civil Claim</Button>}
    {offender && !claim && issue && <Feedback notice={issue} />}
    {confirm && canOpenCatalogDetails(life) && <DetailDialog title="File a Civil Claim"
      description="You can ask the civil court to review the documented loss from this incident." mode="confirmation" titleIcon={<Icon name="court" />}
      eventCategory="Justice" variant="crime" dismissDisabled={busy} onDismiss={() => { if (!busy) setConfirm(false); }}>
      <div className="crime-confirm">
        <div className="recreation-cost-box">
          <p className="recreation-cost-main">
            <span className="recreation-cost-label">Claim amount: </span>
            <strong className="recreation-cost-value">{money(civilClaimAmount(entry))}</strong>
          </p>
        </div>
        {(problem || issue) && <p className={`recreation-notice${problem ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>
          {problem ?? issue}
        </p>}
        <div className="ent-confirm-actions">
          <Button kind="primary" disabled={busy || blocked(life) || !!issue} onClick={() =>
            void dispatch({ type: 'civil-file', origin: entry.id, confirmed: true }).then((saved) => {
              if (saved) go('civil-case', `civil-${entry.id}~${entry.id}`);
            })}>Confirm Claim</Button>
        </div>
      </div>
    </DetailDialog>}
  </section>;
}

function CivilPage({ life, entry }: { life: Life; entry: CivilCase }) {
  const { busy, clearMessage, problem, dispatch } = useGame();
  const remaining = civilRemaining(entry);
  const counselFee = civilCounselFee(entry);
  const person = findContact(life, entry.person);
  const [dialog, setDialog] = useState<'settlement' | 'counsel' | 'payment'>();
  const [draft, setDraft] = useState('');
  const [expected, setExpected] = useState(0);
  const amount = /^\d+(?:\.\d{1,2})?$/.test(draft) ? Math.round(Number(draft) * 100) : 0;
  const disabled = blocked(life) || busy || !!entry.terminal || !person?.alive;
  const close = () => { if (!busy) setDialog(undefined); };
  const send = (action: LivingLawAction) => void dispatch(action).then((saved) => { if (saved) setDialog(undefined); });
  return <section aria-label="Civil case">
    <CatalogProfile key={entry.id} life={life} label="Civil case profile" title={person?.name ?? 'Civil Case'} icon="court"
      detail={civilStatus(entry)} category="Justice" description="Review the parties, claim, and latest case outcome."
      details={<Rows items={[{ label: 'Case', value: entry.id }, { label: 'Your role', value: entry.direction === 'claimant' ? 'Claimant' : 'Respondent' },
      { label: 'Other party', value: person?.name ?? 'Recorded party' },
      { label: 'Jurisdiction', value: `${entry.city}, ${countries[entry.country].name}` },
      { label: 'Status', value: civilStatus(entry) }, { label: 'Claimed loss', value: money(entry.amount) },
      ...(entry.terminal ? [{ label: 'Closed', value: entry.terminal.year }, { label: 'Reason',
        value: entry.terminal.reason === 'participant-unavailable' ? 'Other party unavailable' : 'Death of a party' }] : []),
      ...(entry.counsel ? [{ label: 'Representation fee', value: money(entry.counsel.fee) }] : []),
      ...(entry.result ? [{ label: 'Outcome', value: entry.result.outcome }, { label: 'Award', value: money(entry.result.award) },
        { label: 'Paid', value: money(entry.result.award - remaining) },
        ...(remaining > 0 ? [{ label: entry.terminal ? 'Uncollected' : 'Outstanding', value: money(remaining) }] : [])] : [])]} />} />
    {entry.stage === 'settlement' && <FlatDirectory label="Settlement options">
      <MenuRow title="Accept Settlement" detail={money(entry.proposal)} opensDialog disabled={disabled} onClick={() => { clearMessage(); setDialog('settlement'); }} />
      <MenuRow title="Decline Settlement" detail="Continue to a civil hearing." disabled={disabled}
        onClick={() => send({ type: 'civil-settlement', id: entry.id, choice: 'decline', confirmed: true })} />
    </FlatDirectory>}
    {entry.stage === 'hearing' && <FlatDirectory label="Hearing options">
      {!entry.counsel && <MenuRow title="Hire Civil Representative" detail={money(counselFee)} opensDialog
        disabled={disabled || life.character.bank < counselFee} onClick={() => { clearMessage(); setDialog('counsel'); }} />}
      <MenuRow title="Attend Hearing" detail={entry.counsel ? 'Appear with your representative.' : 'Represent yourself.'}
        disabled={disabled} onClick={() => send({ type: 'civil-hearing', id: entry.id })} />
    </FlatDirectory>}
    {entry.direction === 'respondent' && !entry.terminal && remaining > 0 && <Button icon="bank" disabled={disabled || life.character.bank < 1} onClick={() => {
      clearMessage();
      setDraft(String(Math.round(Math.min(remaining, life.character.bank) / 100)));
      setExpected(entry.payments.length);
      setDialog('payment');
    }}>Pay Civil Award</Button>}
    {entry.payments.length > 0 && <details className="catalog-history"><summary>Payment History</summary>
      <Rows items={entry.payments.map(({ year, amount }, index) => ({
        key: String(index), label: `Payment · ${year}`, value: money(amount),
      }))} />
    </details>}
    {dialog && canOpenCatalogDetails(life) && <DetailDialog title={dialog === 'payment' ? 'Pay Civil Award' : dialog === 'counsel' ? 'Confirm Representation' : 'Confirm Settlement'}
      description={dialog === 'payment' ? 'Choose how much to pay toward the outstanding civil award.' : dialog === 'counsel' ? 'Review the fee for having a representative handle this civil case.' : 'Review the proposed amount before settling this civil dispute.'} mode="confirmation"
      titleIcon={<Icon name={dialog === 'payment' ? 'bank' : dialog === 'counsel' ? 'support' : 'court'} />}
      eventCategory="Justice" variant="crime" onDismiss={close}>
      <div className="crime-confirm">
        {dialog === 'payment' ? <>
          <div className="recreation-cost-box">
            <p className="recreation-cost-main">
              <span className="recreation-cost-label">Outstanding: </span>
              <strong className="recreation-cost-value">{money(remaining)}</strong>
            </p>
            <p className="recreation-cost-meta">Available balance: {money(life.character.bank)}</p>
          </div>
          <div className="recreation-field">
            <div className="recreation-field-head">
              <label htmlFor="civil-payment">Payment amount</label>
            </div>
            <input id="civil-payment" value={draft} inputMode="decimal" onChange={(event) => setDraft(event.target.value)} />
          </div>
          {problem && <p className="recreation-notice recreation-notice--error" role="alert">{problem}</p>}
          <div className="ent-confirm-actions">
            <Button kind="primary" disabled={disabled || amount < 1 || amount > Math.min(remaining, life.character.bank)}
              onClick={() => send({ type: 'civil-payment', id: entry.id, amount, expected })}>Confirm Payment</Button>
          </div>
        </> : <>
          <p className="crime-description">
            {dialog === 'counsel' ? 'Hire a civil representative to appear with you at the hearing.' : 'Accept the proposed civil settlement to resolve this dispute.'}
          </p>
          <div className="recreation-cost-box">
            <p className="recreation-cost-main">
              <span className="recreation-cost-label">{dialog === 'counsel' ? 'Representation fee: ' : 'Settlement award: '}</span>
              <strong className="recreation-cost-value">{money(dialog === 'counsel' ? counselFee : entry.proposal)}</strong>
            </p>
            {dialog === 'counsel' && <p className="recreation-cost-meta">Available balance: {money(life.character.bank)}</p>}
          </div>
          {problem && <p className="recreation-notice recreation-notice--error" role="alert">{problem}</p>}
          <div className="ent-confirm-actions">
            <Button kind="primary" disabled={disabled} onClick={() => send(dialog === 'counsel' ?
              { type: 'civil-counsel', id: entry.id, confirmed: true } :
              { type: 'civil-settlement', id: entry.id, choice: 'accept', confirmed: true })}>Confirm</Button>
          </div>
        </>}
      </div>
    </DetailDialog>}
  </section>;
}

export function NpcLegalPanel({ life, person, controls = true }: { life: Life; person: string; controls?: boolean }) {
  const { dispatch, busy } = useGame();
  const entry = knownNpcCase(life, person);
  if (!entry) return null;
  const custody = entry.custody;
  return <FlatDirectory label="Known legal information">
    <MenuRow icon="court" title={npcLegalSummary(entry)} detail={custody ? `${custody.facility} · ${custody.exit ?
      `Ended ${custody.exit.year}` : `Expected release ${custody.admitted + custody.duration}`}` : undefined} />
    {entry.fine && <MenuRow title="Fine" detail={entry.fine.paid === entry.fine.due ? 'Paid in full' :
      `${money(entry.fine.due - entry.fine.paid)} outstanding`} />}
    {controls && custody && !custody.exit && visitMethods.map((method) => {
      const issue = npcLegalContactIssue(life, entry, method);
      return <MenuRow key={method} title={visitTitles[method]} detail={issue} icon={method === 'call' ? 'phone' : 'talk'}
        disabled={busy || blocked(life) || !!issue} onClick={() => void dispatch({ type: 'npc-legal-contact', id: entry.id, method })} />;
    })}
  </FlatDirectory>;
}

export function LivingLawPageView({ life, page, detail, go }: { life: Life; page: LivingLawPage; detail?: string; go: Navigate }) {
  const { busy, dispatch } = useGame();
  const law = life.livingLaw;
  if (page === 'crime-report') {
    const entry = law?.victims.find(({ id }) => id === detail?.split('~')[0]);
    return entry ? <VictimPage key={entry.id} life={life} entry={entry} go={go} /> : <p className="play-empty">This incident is unavailable.</p>;
  }
  if (page === 'victim-history') {
    const entries = (law?.victims ?? []).filter((entry) => detail !== 'unreported' || !entry.report);
    return <FlatDirectory label="Victim incidents">
      {!entries.length && <p className="play-empty">There are no incidents in this view.</p>}
      {entries.reverse().map((entry) => <MenuRow key={entry.id} title={victimTitles[entry.kind]}
        detail={`${entry.year} · ${entry.city} · ${entry.report ? reportTitles[entry.report.status] : 'Awaiting your decision'}`}
        icon="files" chevron onClick={() => go('crime-report', detail === 'unreported' ? `${entry.id}~unreported` : entry.id)} />)}
    </FlatDirectory>;
  }
  if (page === 'civil-case') {
    const entry = law?.civil.find(({ id }) => id === detail?.split('~')[0]);
    return entry ? <CivilPage key={entry.id} life={life} entry={entry} /> : <p className="play-empty">This civil case is unavailable.</p>;
  }
  if (page === 'civil-disputes') return <FlatDirectory label="Civil disputes">
    {!law?.civil.length && <p className="play-empty">You have no civil disputes.</p>}
    {law?.civil.slice().reverse().map((entry) => <MenuRow key={entry.id} title={`Dispute with ${findContact(life, entry.person)?.name ?? 'recorded party'}`}
      detail={`${entry.year} · ${civilStatus(entry)}${civilRemaining(entry) > 0 ? ` · ${money(civilRemaining(entry))} ${entry.terminal ? 'uncollected' : 'outstanding'}` : ''}`}
      icon="court" chevron onClick={() => go('civil-case', entry.id)} />)}
  </FlatDirectory>;
  if (page === 'parole-supervision') return <div className="prison-detail">
    {(life.prison?.records ?? []).filter(({ exit }) => exit?.reason === 'parole').map((entry) => {
      const end = supervisionUntil(life, entry)!;
      const record = law?.parole.find(({ sentence }) => sentence === entry.sentence);
      return <Rows key={entry.sentence} items={[{ label: 'Released on parole', value: entry.exit!.year },
        { label: 'Original supervision end', value: end },
        { label: 'Status', value: record?.completed?.reason === 'death' ? 'Ended at death' : life.year >= end ? 'Completed' : 'Active' },
        ...(record?.reviews ?? []).map(({ caseId, year, privilegeUntil }) => ({ key: caseId, label: `Review · ${year}`,
          value: privilegeUntil === undefined ? 'Warning issued' : `Nightlife restriction ended or expires in ${privilegeUntil}` }))]} />;
    })}
    {!life.character.causeOfDeath && <FlatDirectory label="Reintegration">
      <MenuRow title="Occupation" icon="career" chevron onClick={() => go('career')} />
      <MenuRow title="Education" icon="study" chevron onClick={() => go('education')} />
      <MenuRow title="Medical and Mental Health Support" icon="medical" chevron onClick={() => go('doctor', 'parole-supervision')} />
    </FlatDirectory>}
  </div>;
  return <FlatDirectory label="Record relief">{life.justice?.cases.filter(({ result }) => result?.verdict === 'convicted').map((entry) => {
    const incident = life.justice?.incidents.find(({ id }) => id === entry.incident);
    const decision = law?.relief.find(({ caseId }) => caseId === entry.id);
    const issue = recordReliefIssue(life, entry);
    return <MenuRow key={entry.id} title={offenseFor(incident?.offense)?.title ?? 'Conviction'}
      detail={decision ? `${decision.granted ? 'Relief granted' : 'Relief declined'} · ${decision.year}` :
        issue ?? 'Apply for limited disclosure relief'} disabled={busy || blocked(life) || !!issue} icon="files"
      onClick={() => void dispatch({ type: 'record-relief', id: entry.id })} />;
  })}</FlatDirectory>;
}
