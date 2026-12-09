import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ActivityResultBar } from '../src/eventView';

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

export function DetailDialog({ title, onDismiss, children, eventKey, eventCategory, special, identity, variant, titleIcon, heroIcon, footer }: {
  title: string; onDismiss?: () => void; children: ReactNode; eventKey?: string; special?: 'enjoyment' | 'death' | 'match' | 'family' | 'friendship'; identity?: ReactNode;
  eventCategory?: string;
  variant?: 'finances' | 'healthcare' | 'identity' | 'accessories' | 'activity' | 'recreation' | 'crime' | 'school' | 'result'; titleIcon?: ReactNode; heroIcon?: ReactNode; footer?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const isOptionDialog = variant === 'recreation' || variant === 'crime' || variant === 'school';
  const isResult = variant === 'result';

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

  if (isResult) {
    return <dialog ref={dialog} className="detail-dialog detail-dialog--result"
      data-life-event={eventKey} aria-labelledby={id}
      onCancel={(event) => { event.preventDefault(); onDismiss?.(); }}
      onClick={(event) => { event.stopPropagation(); onDismiss?.(); }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          onDismiss?.();
        }
      }}>
      <div className="result-dialog-content">
        <h2 id={id} ref={heading} tabIndex={-1} className="result-dialog-title">{title}</h2>
        {children}
        {onDismiss && <button type="button" className="journal-accessible-title"
          onClick={(event) => { event.stopPropagation(); onDismiss(); }}>Continue</button>}
      </div>
    </dialog>;
  }

  return <dialog ref={dialog} className={`detail-dialog${eventKey ? ' event-dialog' : ''}${special ? ` event-dialog--${special}` : ''}${isOptionDialog ? ' detail-dialog--recreation' : ''}${variant && variant !== 'recreation' ? ` detail-dialog--${variant}` : ''}`}
    data-life-event={eventKey} data-event-kind={special} aria-labelledby={id}
    onCancel={(event) => { event.preventDefault(); onDismiss?.(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onDismiss?.();
    }}>
    {identity}
    {isOptionDialog ? <>
      <div className="recreation-dialog-top">
        {onDismiss && <button type="button" className="recreation-dialog-close" aria-label={`Close ${title}`} onClick={onDismiss}>×</button>}
        {eventCategory && <p className="recreation-category-ribbon">{eventCategory}</p>}
      </div>
      <header className="detail-dialog-header">
        {heroIcon && <span className="recreation-hero-icon" aria-hidden="true">{heroIcon}</span>}
        <h2 id={id} ref={heading} tabIndex={-1}>{titleIcon}{title}</h2>
      </header>
    </> : <>
      {eventCategory && <p className="event-category-band">{eventCategory}</p>}
      <header className="detail-dialog-header">
        <h2 id={id} ref={heading} tabIndex={-1}>{titleIcon}{title}</h2>
        {onDismiss && !special && <button type="button" aria-label={`Close ${title}`} onClick={onDismiss}>×</button>}
      </header>
    </>}
    <div className="detail-dialog-body">{children}</div>
    {footer}
  </dialog>;
}
