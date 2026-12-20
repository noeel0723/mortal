import { useMemo, useState } from 'react';
import { crimes, custodialRange, legalInstitution, offenseFor, offenseSeverity } from '../src/data/crimes';
import type { CrimeId } from '../src/data/crimes';
import { countries } from '../src/data/geography';
import { counselTiers } from '../src/engine/crimeTypes';
import type { Incident, JusticeAction, LegalCase, LegalObligation } from '../src/engine/crimeTypes';
import { activeCase, counselTitles, incidentFor, incidentStory, legalCaregivers, legalCaseId, legalObligations, legalSupportIssue,
  nextAttempt, offenseIssue, obligationRemaining, sentenceTitles, stageTitles, verdictTitles } from '../src/engine/justice';
import { findContact } from '../src/engine/school';
import { makeNpc } from '../src/engine/npcs';
import { activePrison, prisonForCase } from '../src/engine/prisonState';
import { civilRemaining } from '../src/engine/legalStatus';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { statResultBars } from '../src/eventView';
import type { ActivityResultBar } from '../src/eventView';
import { formatOutcomeDescription, formatOutcomeTitle } from '../src/outcomePresentation';
import type { Emoji } from '../src/theme/tokens';
import { useGame } from './browserStore';
import { DetailDialog, ResultDialogBars } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow } from './playDirectory';
import { Portrait } from './portraits';
import { prisonSentenceRows } from './prisonPages';
import { LivingLawDirectory } from './livingLawPages';
import type { Navigate } from './playPages';
import { Button, Icon, Rows } from './ui';

export const justicePages = {
  crime: 'Crime', justice: 'Justice', 'legal-case': 'Legal Case', 'legal-fines': 'Outstanding Obligations',
  'criminal-record': 'Criminal Record', 'legal-history': 'Legal History', 'juvenile-history': 'Juvenile History',
  'incident-history': 'Incident History',
} as const;

type JusticePage = keyof typeof justicePages;
export const isJusticePage = (page: string): page is JusticePage => Object.hasOwn(justicePages, page);
const penaltyTitle = { fine: 'Fine', restitution: 'Restitution' } as const;
const location = (incident: Incident) => `${incident.city}, ${countries[incident.country].name}`;
const caseOutcome = (legalCase: LegalCase) => legalCase.result ?
  verdictTitles[legalCase.result.verdict] : stageTitles[legalCase.stage];
const lifeActionsBlocked = (life: Life) => !!(life.character.causeOfDeath || life.pending);
const crimeIcons: Record<CrimeId, Emoji> = {
  shoplifting: 'cart',
  pickpocketing: 'purse',
  vandalism: 'paintbrush',
  'petty-theft': 'package',
  'disorderly-conduct': 'megaphone',
  assault: 'fist',
  robbery: 'assets',
  burglary: 'exit',
  fraud: 'receipt',
  'serious-property-damage': 'hammer',
  homicide: 'remembrance',
};

function CrimePage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, clearMessage, dispatch, problem } = useGame();
  const [selection, setSelection] = useState<{ offense: CrimeId; attempt: string }>();
  const [outcome, setOutcome] = useState<{ incident: Incident; bars: ActivityResultBar[] }>();
  const offense = offenseFor(selection?.offense);
  const issue = selection && offenseIssue(life, selection.offense);
  const acting = activeCase(life);
  async function confirm() {
    if (!selection) return;
    const { offense, attempt } = selection;
    if (!await dispatch({ type: 'commit-offense', offense, attempt, confirmed: true })) return;
    const updated = useGame.getState().slot?.life;
    const result = updated && incidentFor(updated, attempt);
    setSelection(undefined);
    if (result?.outcome === 'police') go('legal-case', `${legalCaseId(result.id)}~crime`);
    else if (result && updated) setOutcome({ incident: result, bars: statResultBars(updated, updated.journal.at(-1)?.changes, 2) });
  }
  return <>
    <FlatDirectory label="Offense catalog">
      {crimes.map((item) => {
        const restriction = offenseIssue(life, item.id);
        return <MenuRow key={item.id} icon={crimeIcons[item.id]}
          title={item.title} detail={restriction ?? (custodialRange(item) ?
            `${offenseSeverity[item.severity]} adult offense · Prison sentence possible` : item.description)} opensDialog
          disabled={busy || !!restriction} onClick={() => { clearMessage(); setSelection({ offense: item.id, attempt: nextAttempt(life) }); }} />;
      })}
      <MenuRow icon="court" title="Justice" detail={acting ? 'Review your active case and records' : 'Review legal obligations and records'}
        onClick={() => go('justice')} chevron />
    </FlatDirectory>
    {selection && offense && <DetailDialog title={offense.title}
      description={offense.description} mode="confirmation" titleIcon={<Icon name={crimeIcons[offense.id]} />}
      eventCategory="Crime" variant="crime" dismissDisabled={busy} onDismiss={() => { if (!busy) setSelection(undefined); }}>
      <div className="crime-confirm">
        <div className="crime-consequence-box">
          <p>Police involvement and legal costs are possible depending on your age and jurisdiction.</p>
          {custodialRange(offense) && <p className="crime-consequence-alert">An adult conviction can lead to a prison sentence.</p>}
        </div>
        {(problem || issue) && <p className={`recreation-notice${problem ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>
          {problem ?? issue}
        </p>}
        <div className="ent-confirm-actions">
          <Button kind="primary" disabled={busy || !!issue || selection.attempt !== nextAttempt(life)} onClick={() => void confirm()}>Confirm Attempt</Button>
        </div>
      </div>
    </DetailDialog>}
    {outcome && <DetailDialog
      title={formatOutcomeTitle(outcome.incident.outcome === 'failed' ? 'Attempt Unsuccessful' : 'Incident Recorded')}
      description={formatOutcomeDescription(incidentStory(outcome.incident))}
      mode="outcome" eventCategory="Crime" dismissDisabled={busy}
      onDismiss={() => setOutcome(undefined)}>
      <ResultDialogBars bars={outcome.bars} />
    </DetailDialog>}
  </>;
}

type CaseSelection = { kind: 'representation' } | { kind: 'hearing' } | { kind: 'payment'; obligation: string };

function LegalPayment({ life, legalCase, obligation, close }: {
  life: Life; legalCase: LegalCase; obligation: LegalObligation; close: () => void;
}) {
  const { busy, dispatch, problem } = useGame();
  const remaining = obligationRemaining(obligation);
  const maximum = Math.min(remaining, life.character.bank);
  const [entry, setEntry] = useState(() => maximum ? String(Math.round(maximum / 100)) : '');
  const [expectedPayments] = useState(obligation.payments.length);
  const [supportStory, setSupportStory] = useState<string>();
  const amount = /^\d+(?:\.\d{1,2})?$/.test(entry) ? Math.round(Number(entry) * 100) : 0;
  const canSettle = remaining > 0 && !lifeActionsBlocked(life);
  const canAsk = canSettle && !legalSupportIssue(life, legalCase, obligation);
  const history = obligation.payments.map((payment, index) => ({
    key: String(index), label: `${payment.year} · ${payment.caregiver ? findContact(life, payment.caregiver)?.name ?? 'Caregiver' : 'You'}`,
    value: money(payment.amount),
  }));
  async function ask(caregiver: string) {
    if (!await dispatch({ type: 'ask-legal-support', caseId: legalCase.id, obligation: obligation.id, caregiver })) return;
    const next = useGame.getState().slot?.life;
    const paid = next?.justice?.cases.find(({ id }) => id === legalCase.id)?.result?.obligations.find(({ id }) => id === obligation.id);
    if (paid && next) {
      const limit = Math.min(obligationRemaining(paid), next.character.bank);
      setEntry(limit ? String(Math.round(limit / 100)) : '');
    }
    setSupportStory(next?.journal.at(life.journal.length)?.text);
  }
  return <div className="crime-confirm">
    <div className="recreation-cost-box">
      <p className="recreation-cost-main">
        <span className="recreation-cost-label">Outstanding: </span>
        <strong className="recreation-cost-value">{money(remaining)}</strong>
      </p>
      <p className="recreation-cost-meta">
        Original: {money(obligation.amount)}{remaining && !life.character.causeOfDeath ? ` · Balance: ${money(life.character.bank)}` : ''}
      </p>
    </div>
    {history.length > 0 && <section className="crime-payment-history" aria-label="Payment history">
      <h3>Payment History</h3>
      <Rows items={history} />
    </section>}
    {canSettle && maximum > 0 && !supportStory && <form className="crime-payment-form" onSubmit={(event) => {
      event.preventDefault();
      if (busy || amount < 1 || amount > maximum) return;
      void dispatch({ type: 'pay-legal-obligation', caseId: legalCase.id, obligation: obligation.id, expectedPayments, amount })
        .then((saved) => { if (saved) close(); });
    }}>
      <div className="recreation-field">
        <div className="recreation-field-head">
          <label htmlFor="legal-payment">Payment amount</label>
        </div>
        <input id="legal-payment" type="text" inputMode="decimal" value={entry} onChange={(event) => setEntry(event.target.value)} />
      </div>
      <Button type="submit" kind="primary" disabled={busy || amount < 1 || amount > maximum}>Pay {amount > 0 && amount <= maximum ? money(amount) : ''}</Button>
    </form>}
    {canSettle && maximum === 0 && <p className="crime-description">Your available balance is too low to make a payment now.</p>}
    {canAsk && <div className="ent-confirm-actions">
      {legalCaregivers(life).map((parent) => <Button key={parent.id} disabled={busy}
        onClick={() => void ask(parent.id)}>Ask {parent.name} for Help</Button>)}
    </div>}
    {(problem || supportStory) && <p className={`recreation-notice${problem ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>
      {problem ?? supportStory}
    </p>}
    {(supportStory || !canSettle) && <Button kind="primary" disabled={busy} onClick={close}>Done</Button>}
  </div>;
}

function CasePage({ life, legalCase, incident, go }: { life: Life; legalCase: LegalCase; incident: Incident; go: Navigate }) {
  const { busy, clearMessage, dispatch, problem } = useGame();
  const [selection, setSelection] = useState<CaseSelection>();
  const { stage, result, counsel, plea, police } = legalCase;
  const obligations = result?.obligations ?? [];
  const offense = offenseFor(incident.offense)!;
  const blocked = busy || lifeActionsBlocked(life);
  const mustChooseCounsel = !counsel && (legalCase.track === 'juvenile' || police === 'representation');
  const send = (action: JusticeAction) => void dispatch(action).then((saved) => { if (saved) setSelection(undefined); });
  const dismiss = () => { if (!busy) setSelection(undefined); };
  const payment = selection?.kind === 'payment' && obligations.find(({ id }) => id === selection.obligation);
  const prison = prisonForCase(life, legalCase.id);
  const relief = life.livingLaw?.relief.find(({ caseId }) => caseId === legalCase.id);
  const duty = stage === 'encounter' ? 'police-duty' : stage === 'court' ? 'judicial-duty' : undefined;
  const official = useMemo(() => duty && makeNpc(life, `${legalCase.id}-${duty}`, 41, 'Acquaintance', undefined, { city: incident.city }),
    [duty, incident.city, legalCase.id, life]);
  return <section aria-label="Legal case">
    <CatalogProfile key={legalCase.id} life={life} label="Case profile" title={offense.title} icon="court"
      detail={`${caseOutcome(legalCase)} · ${incident.city}`} category="Justice"
      description="Review the incident, your current legal status, and any decision already recorded." details={<>
        {official && <div className="legal-official detail-identity">
          <Portrait appearance={official.appearance} age={official.age} gender={official.gender} context={duty} />
          <div><strong>{official.name}</strong><div>{duty === 'police-duty' ? 'Police Officer' : 'Presiding Judge'}</div></div>
        </div>}
        <Rows items={[
          { label: 'Case', value: legalCase.id },
          { label: 'Offense', value: offense.title },
          { label: 'Severity', value: offenseSeverity[offense.severity] },
          { label: 'Jurisdiction', value: location(incident) },
          { label: 'Incident', value: `${incident.year} · Age ${incident.age}` },
          { label: 'Legal process', value: legalCase.track === 'adult' ? 'Adult' : legalCase.track === 'juvenile' ? 'Juvenile' : 'Child and caregiver review' },
          { label: 'Status', value: stageTitles[stage] },
          ...((stage === 'charged' || stage === 'court' || plea) ? [{ label: 'Charge', value: offense.title }] : []),
          ...(result && !plea && result.verdict !== 'ended' ? [{ label: 'Charge', value: 'No formal charge' }] : []),
          ...(stage === 'encounter' ? [{ label: 'Police office', value: legalInstitution(incident.city, 'police') }] : []),
          ...((stage === 'charged' || stage === 'court' || plea) ? [{ label: 'Court', value: legalInstitution(incident.city, 'court') }] : []),
          ...(counsel ? [{ label: 'Representation', value: counselTitles[counsel.tier] }, { label: 'Legal fee', value: money(counsel.fee) }] : []),
          ...(plea ? [{ label: 'Response to charge', value: plea === 'accept' ? 'Accepted' : 'Contested' }] : []),
          ...(result ? [{ label: 'Verdict', value: verdictTitles[result.verdict] }, { label: 'Resolution year', value: result.year },
            { label: 'Disposition', value: sentenceTitles[result.sentence] }] : []),
          ...(relief ? [{ label: 'Disclosure relief', value: `${relief.granted ? 'Granted' : 'Declined'} in ${relief.year}` }] : []),
        ]} />
        {prison && <section className="detail-bond"><h3>Sentence</h3><Rows items={prisonSentenceRows(life, prison)} /></section>}
      </>} />
    {prison && <>
      <FlatDirectory label="Incarceration details">
        <MenuRow title={prison.exit ? 'Sentence Details' : 'Open Prison'} icon="court" chevron onClick={() =>
          prison.exit ? go('prison-sentence', `${prison.sentence}~case~${legalCase.id}`) : go('prison')} />
      </FlatDirectory>
    </>}
    {stage === 'encounter' && <FlatDirectory label="Respond to the police">
      <MenuRow title="Cooperate" detail="Answer questions about the incident." disabled={blocked}
        onClick={() => send({ type: 'respond-police', caseId: legalCase.id, response: 'cooperate' })} />
      {legalCase.track !== 'child' && <MenuRow title="Request Legal Representation" detail="Ask for counsel before answering any formal charge." disabled={blocked}
        onClick={() => send({ type: 'respond-police', caseId: legalCase.id, response: 'representation' })} />}
      <MenuRow title="Wait for the Formal Process" detail="Let the police complete their review." disabled={blocked}
        onClick={() => send({ type: 'respond-police', caseId: legalCase.id, response: 'formal' })} />
    </FlatDirectory>}
    {stage === 'charged' && <FlatDirectory label="Respond to the charge">
      {!counsel && <MenuRow title="Choose Legal Representation" detail={mustChooseCounsel ? 'Required before responding to the charge.' : 'Review your representation options.'}
        icon="support" opensDialog disabled={blocked} onClick={() => { clearMessage(); setSelection({ kind: 'representation' }); }} />}
      {!mustChooseCounsel && <MenuRow title="Accept the Charge" disabled={blocked}
        onClick={() => send({ type: 'respond-charge', caseId: legalCase.id, plea: 'accept' })} />}
      {!mustChooseCounsel && <MenuRow title="Contest the Charge" disabled={blocked}
        onClick={() => send({ type: 'respond-charge', caseId: legalCase.id, plea: 'contest' })} />}
    </FlatDirectory>}
    {stage === 'court' && <FlatDirectory label="Court hearing">
      <MenuRow title="Attend Court" detail={legalInstitution(incident.city, 'court')} icon="court" disabled={blocked}
        opensDialog onClick={() => { clearMessage(); setSelection({ kind: 'hearing' }); }} />
    </FlatDirectory>}
    {obligations.length > 0 && <FlatDirectory label="Financial obligations">
      {obligations.map((obligation) => {
        const remaining = obligationRemaining(obligation);
        const canPay = remaining > 0 && !life.character.causeOfDeath;
        const canReview = canPay || obligation.payments.length > 0;
        return <MenuRow key={obligation.id} title={penaltyTitle[obligation.kind]} icon="bank"
          detail={remaining ? `${money(remaining)} outstanding · ${money(obligation.amount - remaining)} paid` : `Paid in full · ${money(obligation.amount)}`}
          disabled={busy || !!life.pending} opensDialog={canReview}
          onClick={canReview ? () => { clearMessage(); setSelection({ kind: 'payment', obligation: obligation.id }); } : undefined} />;
      })}
    </FlatDirectory>}
    {canOpenCatalogDetails(life) && selection?.kind === 'representation' && <DetailDialog title="Legal Representation"
      description={`Review who can represent you through ${legalInstitution(incident.city, 'aid')}. Fees depend on the option you choose.`} titleIcon={<Icon name="support" />}
      eventCategory="Justice" variant="crime" onDismiss={dismiss}>
      <div className="crime-confirm">
        <div className="recreation-cost-box">
          <p className="recreation-cost-main">
            <span className="recreation-cost-label">Available balance: </span>
            <strong className="recreation-cost-value">{money(life.character.bank)}</strong>
          </p>
        </div>
        <div className="crime-option-list">
          <FlatDirectory label="Representation options">
            {counselTiers.map((tier) => {
              const fee = legalCase.terms.fees[tier];
              return fee === undefined ? null : <MenuRow key={tier} title={counselTitles[tier]}
                detail={fee > life.character.bank ? `${money(fee)} · Balance too low` : fee ? money(fee) : 'No legal fee'}
                disabled={blocked || fee > life.character.bank} onClick={() => send({
                  type: 'select-legal-representation', caseId: legalCase.id, tier, fee,
                })} />;
            })}
          </FlatDirectory>
        </div>
        {problem && <p className="recreation-notice recreation-notice--error" role="alert">{problem}</p>}
      </div>
    </DetailDialog>}
    {canOpenCatalogDetails(life) && selection?.kind === 'hearing' && <DetailDialog title="Court Hearing"
      description={`The court in ${incident.city} will review the ${offense.title.toLowerCase()} charge before deciding the case.`} mode="confirmation" eventCategory="Justice" variant="crime"
      titleIcon={<Icon name="court" />} onDismiss={dismiss}>
      <div className="crime-confirm">
        <div className="crime-consequence-box">
          <p>{legalInstitution(incident.city, 'court')}</p>
          <p className="crime-consequence-meta">Charge: {offense.title}</p>
        </div>
        {problem && <p className="recreation-notice recreation-notice--error" role="alert">{problem}</p>}
        <div className="ent-confirm-actions">
          <Button kind="primary" disabled={blocked} onClick={() => send({ type: 'attend-court', caseId: legalCase.id })}>Attend Hearing</Button>
        </div>
      </div>
    </DetailDialog>}
    {payment && canOpenCatalogDetails(life) && <DetailDialog title={`${obligationRemaining(payment) > 0 && !life.character.causeOfDeath ? 'Pay ' : ''}${penaltyTitle[payment.kind]}`}
      description={obligationRemaining(payment) > 0 ? `${money(obligationRemaining(payment))} remains on this legal obligation.` : 'This obligation has no remaining balance. You can review its payment record.'} mode="selection"
      titleIcon={<Icon name="bank" />} eventCategory="Justice" variant="crime" onDismiss={dismiss}>
      <LegalPayment life={life} legalCase={legalCase} obligation={payment} close={dismiss} />
    </DetailDialog>}
  </section>;
}

export function JusticePageView({ life, page, detail, go }: { life: Life; page: JusticePage; detail?: string; go: Navigate }) {
  if (page === 'crime') return activePrison(life) ? <FlatDirectory label="Activities in custody">
    <MenuRow title="Prison" icon="court" chevron onClick={() => go('prison')} />
    <MenuRow title="Justice" icon="files" chevron onClick={() => go('justice')} />
  </FlatDirectory> : <CrimePage life={life} go={go} />;
  const state = life.justice;
  const active = activeCase(life);
  const outstanding = legalObligations(life).filter(({ remaining }) => remaining > 0);
  const civilDue = (life.livingLaw?.civil ?? []).filter((entry) =>
    entry.direction === 'respondent' && !entry.terminal && civilRemaining(entry) > 0);
  if (page === 'justice') return <>
    <h2 className="school-section-title">Current Matters</h2>
    <FlatDirectory label="Current matters">
      {active && <MenuRow title="Active Criminal Case" icon="court" detail={stageTitles[active.stage]} chevron onClick={() => go('legal-case', active.id)} />}
      {activePrison(life) && <MenuRow title="Prison" icon="court" chevron onClick={() => go('prison')} />}
      <MenuRow title="Outstanding Obligations" icon="bank" detail={outstanding.length || civilDue.length ?
        money(outstanding.reduce((total, item) => total + item.remaining, 0) + civilDue.reduce((total, item) => total + civilRemaining(item), 0)) :
        'Review fines, restitution, and civil awards'} chevron onClick={() => go('legal-fines')} />
      <LivingLawDirectory life={life} go={go} />
    </FlatDirectory>
    <h2 className="school-section-title">Records</h2>
    <FlatDirectory label="Records">
      <MenuRow title="Criminal Record" icon="files" detail="Adult convictions" chevron onClick={() => go('criminal-record')} />
      <MenuRow title="Legal History" icon="history" detail="Completed legal cases" chevron onClick={() => go('legal-history')} />
      <MenuRow title="Incarceration History" icon="history" detail="Sentences, release and supervision" chevron onClick={() => go('prison-history')} />
      <MenuRow title="Juvenile History" icon="files" detail="Child and juvenile proceedings" chevron onClick={() => go('juvenile-history')} />
      <MenuRow title="Incident History" icon="work" detail="Recorded offense attempts and outcomes" chevron onClick={() => go('incident-history')} />
      <LivingLawDirectory life={life} go={go} records />
    </FlatDirectory>
  </>;
  if (page === 'legal-case') {
    const legalCase = state?.cases.find(({ id }) => id === detail?.split('~')[0]);
    const incident = legalCase && incidentFor(life, legalCase.incident);
    return legalCase && incident ? <CasePage key={legalCase.id} life={life} legalCase={legalCase} incident={incident} go={go} /> :
      <p className="play-empty">This legal case is unavailable.</p>;
  }
  if (page === 'legal-fines') return <FlatDirectory label={justicePages[page]}>
    {!outstanding.length && !civilDue.length && <p className="play-empty">You have no outstanding legal obligations.</p>}
    {outstanding.map(({ legalCase, obligation, remaining }) => {
      const incident = incidentFor(life, legalCase.incident)!;
      return <MenuRow key={obligation.id} icon="bank" title={`${penaltyTitle[obligation.kind]} · ${offenseFor(incident.offense)!.title}`}
        detail={`${money(remaining)} outstanding · ${legalCase.result!.year}`} chevron onClick={() => go('legal-case', `${legalCase.id}~${page}`)} />;
    })}
    {civilDue.map((entry) => <MenuRow key={entry.id} icon="court" title="Civil Award" detail={`${money(civilRemaining(entry))} outstanding`}
      chevron onClick={() => go('civil-case', `${entry.id}~obligations`)} />)}
  </FlatDirectory>;
  if (page === 'incident-history') return <FlatDirectory label={justicePages[page]}>
    {!state?.incidents.length && <p className="play-empty">You have no recorded incidents.</p>}
    {state?.incidents.slice().reverse().map((incident) => <MenuRow key={incident.id} title={offenseFor(incident.offense)!.title}
      detail={`${incident.year} · Age ${incident.age} · ${location(incident)}`}
      chevron={incident.outcome === 'police'} onClick={incident.outcome === 'police' ?
        () => go('legal-case', `${legalCaseId(incident.id)}~${page}`) : undefined}>
      <span className="play-row-detail">{incident.outcome === 'police' ? 'Police encounter' :
        incident.outcome === 'failed' ? 'Attempt unsuccessful' : 'No formal proceedings'}</span>
    </MenuRow>)}
  </FlatDirectory>;
  const cases = (state?.cases ?? []).filter((legalCase) => legalCase.result &&
    (page === 'criminal-record' ? legalCase.result.verdict === 'convicted' : page === 'juvenile-history' ? legalCase.track !== 'adult' : true));
  return <FlatDirectory label={justicePages[page]}>
    {!cases.length && <p className="play-empty">{page === 'criminal-record' ? 'You have no criminal convictions.' :
      page === 'juvenile-history' ? 'You have no completed juvenile cases.' : 'You have no completed legal cases.'}</p>}
    {cases.reverse().map((legalCase) => {
      const incident = incidentFor(life, legalCase.incident)!;
      const result = legalCase.result!;
      const remaining = result.obligations.reduce((total, obligation) => total + obligationRemaining(obligation), 0);
      return <MenuRow key={legalCase.id} title={offenseFor(incident.offense)!.title} icon="files"
        detail={`${incident.year} · Age ${incident.age} · ${location(incident)}`} chevron onClick={() => go('legal-case', `${legalCase.id}~${page}`)}>
        <span className="play-row-detail">{caseOutcome(legalCase)} · {sentenceTitles[result.sentence]}
          {remaining ? ` · ${money(remaining)} outstanding` : result.obligations.length ? ' · Paid in full' : ''}</span>
      </MenuRow>;
    })}
  </FlatDirectory>;
}
