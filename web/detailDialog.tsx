import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { ActivityResultBar } from '../src/eventView';
import { resolvePopupCategory, resolvePopupTheme } from './popupTheme';
import type { PopupSpecial, PopupVariant } from './popupTheme';
import { Button } from './ui';

export function ResultDialogBars({ bars }: { bars?: readonly ActivityResultBar[] }) {
  if (!bars?.length) return null;
  const hasDelta = bars.some((bar) => bar.delta !== undefined);
  return <div className={`result-dialog-bars${hasDelta ? ' result-dialog-bars--with-delta' : ''}`}>
    {bars.map((bar) => (
      <div className="result-dialog-bar-row" key={bar.key}>
        <span className="result-dialog-bar-label">{bar.label}</span>
        <span className="result-dialog-bar-track" role="progressbar" aria-label={bar.label}
          aria-valuenow={bar.value} aria-valuemin={0} aria-valuemax={100}>
          <span className={`result-dialog-bar-fill result-dialog-bar-fill--${bar.tone}`} style={{ width: `${bar.value}%` }} />
        </span>
        {hasDelta && <span className={`result-dialog-bar-delta${bar.deltaTone ? ` result-dialog-bar-delta--${bar.deltaTone}` : ''}`}>
          {bar.delta !== undefined ? `${bar.delta > 0 ? '+' : '-'}${Math.abs(bar.delta)}` : ''}
        </span>}
      </div>
    ))}
  </div>;
}

export function DetailDialog({
  title,
  description,
  question,
  mode = 'selection',
  onDismiss,
  dismissDisabled = false,
  children,
  eventKey,
  eventCategory,
  special,
  identity,
  variant,
  titleIcon,
  heroIcon,
  actions,
  footer,
}: {
  title: string;
  description: string;
  question?: string;
  mode?: 'decision' | 'confirmation' | 'outcome' | 'selection' | 'details';
  onDismiss?: () => void;
  dismissDisabled?: boolean;
  children: ReactNode;
  eventKey?: string;
  special?: PopupSpecial;
  identity?: ReactNode;
  eventCategory: string;
  variant?: PopupVariant;
  titleIcon?: ReactNode;
  heroIcon?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const descriptionId = `${id}-description`;
  const dismiss = dismissDisabled ? undefined : onDismiss;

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
  const theme = resolvePopupTheme(categoryLabel, variant, special);
  const showFloatingClose = Boolean(onDismiss && special !== 'death');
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
    className={`detail-dialog popup-dialog${eventKey ? ' event-dialog' : ''}${special ? ` event-dialog--${special}` : ''}${variant ? ` detail-dialog--${variant}` : ''}`}
    data-life-event={eventKey}
    data-event-kind={special}
    data-popup-mode={mode}
    aria-labelledby={id}
    aria-describedby={descriptionId}
    onCancel={(event) => { event.preventDefault(); dismiss?.(); }}
    onClick={(event) => {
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
      {categoryLabel && <div className="popup-banner-wrap">
        <p className="popup-category-banner">{categoryLabel}</p>
      </div>}
      <div className="popup-main">
        <header className="detail-dialog-header popup-header">
          {heroIcon && <span className="popup-hero-icon" aria-hidden="true">{heroIcon}</span>}
          <h2 id={id} ref={heading} tabIndex={-1} className="popup-title">
            {titleIcon && <span className="popup-title-icon" aria-hidden="true">{titleIcon}</span>}
            <span>{title}</span>
          </h2>
          <p id={descriptionId} className="popup-description">{description}</p>
          {question && !actions && <p className="popup-question">{question}</p>}
        </header>
        {identity}
        <div className="detail-dialog-body popup-body">
          {children}
          {(actions || (mode === 'outcome' && onDismiss) || (cancel && !footer)) && <div className="popup-actions">
            {question && actions && <p className="popup-question">{question}</p>}
            {actions ?? (mode === 'outcome' && onDismiss &&
              <Button kind="primary" disabled={dismissDisabled} onClick={dismiss}>Continue</Button>)}
            {!footer && cancel}
          </div>}
        </div>
      </div>
      {footer}
      {footer && cancel && <div className="popup-footer-actions">{cancel}</div>}
    </div>
  </dialog>;
}
