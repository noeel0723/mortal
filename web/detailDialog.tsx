import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { ActivityResultBar } from '../src/eventView';
import { resolvePopupCategory, resolvePopupTheme } from './popupTheme';
import type { PopupSpecial, PopupVariant } from './popupTheme';
import { Button } from './ui';

let openDetailDialogCount = 0;
const dialogListeners = new Set<() => void>();
const notifyDialogListeners = () => {
  for (const listener of dialogListeners) listener();
};
const subscribeOpenDialogs = (listener: () => void) => {
  dialogListeners.add(listener);
  return () => { dialogListeners.delete(listener); };
};
export function useHasOpenDetailDialog() {
  return useSyncExternalStore(subscribeOpenDialogs, () => openDetailDialogCount > 0, () => false);
}

export function ResultDialogBars({ bars }: { bars?: readonly ActivityResultBar[] }) {
  if (!bars?.length) return null;
  const hasDelta = bars.some((bar) => bar.delta !== undefined);
  return <div className={`result-dialog-bars${hasDelta ? ' result-dialog-bars--with-delta' : ''}`}>
    {bars.map((bar) => {
      const value = Math.max(0, Math.min(100, Math.round(bar.value)));
      return (
        <div className="result-dialog-bar-row" key={bar.key}>
          <span className="result-dialog-bar-label">{bar.label}</span>
          <span className="result-dialog-bar-track" role="progressbar" aria-label={bar.label}
            aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
            <span className={`result-dialog-bar-fill result-dialog-bar-fill--${bar.tone}`} style={{ width: `${value}%` }} />
          </span>
          {hasDelta && <span className={`result-dialog-bar-delta${bar.deltaTone ? ` result-dialog-bar-delta--${bar.deltaTone}` : ''}`}>
            {bar.delta !== undefined ? `${bar.delta > 0 ? '+' : '−'}${Math.abs(bar.delta)}` : ''}
          </span>}
        </div>
      );
    })}
  </div>;
}

type DialogContent = {
  title: string;
  description: string;
  dismissDisabled?: boolean;
  children?: ReactNode;
  eventKey?: string;
  eventCategory: string;
  special?: PopupSpecial;
  variant?: PopupVariant;
  countAsModal?: boolean;
};

type OutcomeDialog = {
  mode: 'outcome';
  onDismiss: () => void;
};

type DecisionDialog = {
  mode?: 'decision' | 'confirmation' | 'selection' | 'details';
  showCategory?: boolean;
  onDismiss?: () => void;
  question?: string;
  identity?: ReactNode;
  titleIcon?: ReactNode;
  heroIcon?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
};

export function DetailDialog(props: DialogContent & (OutcomeDialog | DecisionDialog)) {
  const { title, description, children, eventKey, eventCategory, special, variant, onDismiss, dismissDisabled, countAsModal = true } = props;
  const mode = props.mode ?? 'selection';
  const decision = props.mode === 'outcome' ? undefined : props;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const descriptionId = `${id}-description`;
  const dismissalId = `${id}-dismissal`;
  const dismiss = dismissDisabled ? undefined : onDismiss;

  useLayoutEffect(() => {
    if (!countAsModal) return;
    openDetailDialogCount += 1;
    notifyDialogListeners();
    return () => {
      openDetailDialogCount = Math.max(0, openDetailDialogCount - 1);
      notifyDialogListeners();
    };
  }, [countAsModal]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const trigger = document.activeElement;
    element.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => {
      element.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const categoryLabel = resolvePopupCategory(eventCategory, variant, special);
  const theme = resolvePopupTheme(categoryLabel, variant, special, mode);
  const showFloatingClose = Boolean(decision && onDismiss && special !== 'death');
  const cancel = mode === 'confirmation' && onDismiss &&
    <Button kind="plain" disabled={dismissDisabled} onClick={dismiss}>Cancel</Button>;
  const style = {
    '--popup-accent': theme.accent,
    '--popup-accent-dark': theme.dark,
    '--popup-accent-tint': theme.tint,
    '--popup-accent-soft': theme.soft,
  } as CSSProperties;

  return <dialog
    ref={dialog}
    style={style}
    className={`detail-dialog popup-dialog${eventKey ? ' event-dialog' : ''}${decision && special ? ` event-dialog--${special}` : ''}${decision && variant ? ` detail-dialog--${variant}` : ''}`}
    data-life-event={eventKey}
    data-event-kind={decision ? special : undefined}
    data-popup-mode={mode}
    aria-labelledby={id}
    aria-describedby={decision ? descriptionId : `${descriptionId} ${dismissalId}`}
    onCancel={(event) => { event.preventDefault(); dismiss?.(); }}
    onClick={(event) => {
      if (!decision) {
        dismiss?.();
        return;
      }
      if (event.target !== event.currentTarget) return;
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dismiss?.();
    }}>
    {showFloatingClose && <button
      type="button"
      className="popup-floating-close"
      aria-label={`Close ${title}`}
      disabled={dismissDisabled}
      onClick={dismiss}>×</button>}
    <div className="popup-shell">
      {decision && categoryLabel && (mode !== 'details' || decision.showCategory !== false) && <div className="popup-banner-wrap">
        <p className="popup-category-banner">{categoryLabel}</p>
      </div>}
      <div className="popup-main">
        <header className="detail-dialog-header popup-header">
          {decision?.heroIcon && <span className="popup-hero-icon" aria-hidden="true">{decision.heroIcon}</span>}
          <h2 id={id} ref={heading} tabIndex={-1} className="popup-title">
            {decision?.titleIcon && <span className="popup-title-icon" aria-hidden="true">{decision.titleIcon}</span>}
            <span>{title}</span>
          </h2>
          <p id={descriptionId} className="popup-description">{description}</p>
          {!decision && <span id={dismissalId} hidden>Press Escape or click to dismiss.</span>}
          {decision?.question && !decision.actions && <p className="popup-question">{decision.question}</p>}
        </header>
        {decision?.identity}
        <div className="detail-dialog-body popup-body">
          {children}
          {decision && (decision.actions || (cancel && !decision.footer)) && <div className="popup-actions">
            {decision.question && decision.actions && <p className="popup-question">{decision.question}</p>}
            {decision.actions}
            {!decision.footer && cancel}
          </div>}
        </div>
      </div>
      {decision?.footer}
      {decision?.footer && cancel && <div className="popup-footer-actions">{cancel}</div>}
    </div>
  </dialog>;
}
