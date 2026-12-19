import { useId, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import type { Life } from '../src/engine/types';
import type { Emoji } from '../src/theme/tokens';
import { DetailDialog } from './detailDialog';
import { Icon } from './ui';

export function FlatDirectory({ label, children }: { label: string; children: ReactNode }) {
  return <nav className="flat-directory" aria-label={label}>{children}</nav>;
}

export function PageGroup({ title, children }: { title: string; children: ReactNode }) {
  return <section className="play-group"><h2>{title}</h2><div className="play-group-content">{children}</div></section>;
}

export function PageMeter({ label, value, tone = 'default' }: {
  label: string;
  value: number;
  tone?: 'default' | 'metric' | 'inverse';
}) {
  const level = tone === 'default'
    ? undefined
    : tone === 'inverse'
      ? (value <= 35 ? 'good' : value <= 67 ? 'warn' : 'danger')
      : (value >= 68 ? 'good' : value >= 40 ? 'warn' : 'danger');
  return <span className={`play-meter${level ? ` play-meter--${level}` : ''}`}>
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
  const valueId = `${id}-value`;
  const description = [detail && detailId, children && extraId, value && valueId].filter(Boolean).join(' ');
  const content = <>
    {avatar ? <span className="play-row-avatar" aria-hidden="true">{avatar}</span> :
      icon ? <span className="play-row-icon"><Icon name={icon} /></span> : null}
    <span className="play-row-main">
      <strong id={titleId}>{title}</strong>
      {detail && <span id={detailId} className="play-row-detail">{detail}</span>}
      {children && <span id={extraId}>{children}</span>}
    </span>
    {value && <span className="play-row-value" id={valueId}>{value}</span>}
    {opensDialog && <span className="play-row-info" aria-hidden="true">i</span>}
    {chevron && <span className="play-row-chevron" aria-hidden="true">›</span>}
  </>;
  const className = `play-row${!icon && !avatar ? ' play-row--unadorned' : ''}`;
  return onClick
    ? <button type="button" className={className} disabled={disabled} onClick={onClick} aria-labelledby={titleId}
        aria-describedby={description || undefined} aria-haspopup={opensDialog ? 'dialog' : undefined} aria-pressed={pressed}>{content}</button>
    : <div className={className}>{content}</div>;
}

export function PrimaryCatalog({ label, ...row }: ComponentProps<typeof MenuRow> & {
  label: string;
  onClick: () => void;
}) {
  return <FlatDirectory label={label}><MenuRow {...row} /></FlatDirectory>;
}

export function canOpenCatalogDetails(life: Pick<Life, 'pending' | 'notices' | 'sports'>) {
  const call = life.sports?.national?.call;
  return !life.pending && !life.notices.length && !life.sports?.offer &&
    !life.sports?.football?.academyOffer && !life.sports?.basketball?.youthOffer && (!call || call.accepted === true);
}

export function CatalogProfile({
  life, label, title, detail, value, icon, avatar, children, popupTitle = title, category, description, details,
}: {
  life: Life;
  label: string;
  title: string;
  detail?: string;
  value?: string;
  icon: Emoji;
  avatar?: ReactNode;
  children?: ReactNode;
  popupTitle?: string;
  category: string;
  description: string;
  details: ReactNode;
}) {
  const [open, show] = useState(false);
  const available = canOpenCatalogDetails(life);
  return <>
    <PrimaryCatalog label={label} title={title} detail={detail} value={value} icon={icon} avatar={avatar}
      opensDialog disabled={!available} onClick={() => show(true)}>
      {children}
    </PrimaryCatalog>
    {open && available && <DetailDialog mode="details" showCategory={false} title={popupTitle} description={description}
      eventCategory={category} titleIcon={<Icon name={icon} />} onDismiss={() => show(false)}>
      {details}
    </DetailDialog>}
  </>;
}
