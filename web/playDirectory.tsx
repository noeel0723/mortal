import { useId } from 'react';
import type { ReactNode } from 'react';
import type { Emoji } from '../src/theme/tokens';
import { Icon } from './ui';

export function FlatDirectory({ label, children }: { label: string; children: ReactNode }) {
  return <nav className="flat-directory" aria-label={label}>{children}</nav>;
}

export function PageMeter({ label, value }: { label: string; value: number }) {
  return <span className="play-meter">
    <span>{label}</span>
    <progress aria-label={label} max={100} value={value} />
    <span>{value}%</span>
  </span>;
}

export function MenuRow({ title, detail, icon, avatar, value, children, onClick, disabled, opensDialog, pressed, chevron }: {
  title: string; detail?: string; icon?: Emoji; avatar?: ReactNode; value?: string;
  children?: ReactNode; onClick?: () => void; disabled?: boolean; opensDialog?: boolean; pressed?: boolean; chevron?: boolean;
}) {
  const id = useId();
  const titleId = `${id}-title`;
  const detailId = `${id}-detail`;
  const extraId = `${id}-extra`;
  const description = [detail && detailId, children && extraId].filter(Boolean).join(' ');
  const content = <>
    {avatar ? <span className="play-row-avatar" aria-hidden="true">{avatar}</span> :
      icon ? <span className="play-row-icon"><Icon name={icon} /></span> : null}
    <span className="play-row-main">
      <strong id={titleId}>{title}</strong>
      {detail && <span id={detailId} className="play-row-detail">{detail}</span>}
      {children && <span id={extraId}>{children}</span>}
    </span>
    {value && <span className="play-row-value">{value}</span>}
    {opensDialog && <span className="play-row-info" aria-hidden="true">i</span>}
    {chevron && <span className="play-row-chevron" aria-hidden="true">›</span>}
  </>;
  const className = `play-row${!icon && !avatar ? ' play-row--unadorned' : ''}`;
  return onClick
    ? <button type="button" className={className} disabled={disabled} onClick={onClick} aria-labelledby={titleId}
        aria-describedby={description || undefined} aria-haspopup={opensDialog ? 'dialog' : undefined} aria-pressed={pressed}>{content}</button>
    : <div className={className}>{content}</div>;
}
