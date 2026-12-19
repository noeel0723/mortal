import type { ReactNode } from 'react';
import type { CountryId } from '../src/data/geography';
import type { Emoji } from '../src/theme/tokens';

export type CountryFlagEmoji =
  | 'flagAu' | 'flagCn' | 'flagFr' | 'flagDe' | 'flagId'
  | 'flagIt' | 'flagJp' | 'flagKr' | 'flagGb' | 'flagUs' | 'flagVeyra';

const countryFlagMap: Record<CountryId, CountryFlagEmoji> = {
  au: 'flagAu',
  cn: 'flagCn',
  fr: 'flagFr',
  de: 'flagDe',
  id: 'flagId',
  it: 'flagIt',
  jp: 'flagJp',
  kr: 'flagKr',
  gb: 'flagGb',
  us: 'flagUs',
  veyra: 'flagVeyra',
};

export function countryFlagEmoji(country: CountryId): CountryFlagEmoji {
  return countryFlagMap[country];
}

export function isCountryFlagEmoji(name: Emoji): name is CountryFlagEmoji {
  return name.startsWith('flag') && Object.values(countryFlagMap).includes(name as CountryFlagEmoji);
}

function FlagFrame({ id, children }: { id: string; children: ReactNode }) {
  const clipId = `flag-clip-${id}`;
  return (
    <svg className="emoji-flag-svg" viewBox="0 0 36 26" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="4.2" ry="4.2" />
        </clipPath>
        <linearGradient id={`flag-gloss-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {children}
        <rect x="0.75" y="0.75" width="34.5" height="24.5" fill={`url(#flag-gloss-${id})`} />
      </g>
      <rect x="0.75" y="0.75" width="34.5" height="24.5" rx="4.2" ry="4.2" fill="none" stroke="rgba(15, 23, 42, 0.16)" strokeWidth="1" />
    </svg>
  );
}

export function CountryFlagIcon({ name }: { name: CountryFlagEmoji }) {
  switch (name) {
    case 'flagId':
      return <FlagFrame id="id">
        <rect width="36" height="13" fill="#E1251B" />
        <rect y="13" width="36" height="13" fill="#FFFFFF" />
      </FlagFrame>;

    case 'flagJp':
      return <FlagFrame id="jp">
        <rect width="36" height="26" fill="#FFFFFF" />
        <circle cx="18" cy="13" r="6.4" fill="#DC2626" />
      </FlagFrame>;

    case 'flagFr':
      return <FlagFrame id="fr">
        <rect width="12" height="26" fill="#1D4ED8" />
        <rect x="12" width="12" height="26" fill="#FFFFFF" />
        <rect x="24" width="12" height="26" fill="#E11D48" />
      </FlagFrame>;

    case 'flagDe':
      return <FlagFrame id="de">
        <rect width="36" height="8.7" fill="#1E293B" />
        <rect y="8.7" width="36" height="8.7" fill="#DC2626" />
        <rect y="17.3" width="36" height="8.7" fill="#FACC15" />
      </FlagFrame>;

    case 'flagIt':
      return <FlagFrame id="it">
        <rect width="12" height="26" fill="#16A34A" />
        <rect x="12" width="12" height="26" fill="#FFFFFF" />
        <rect x="24" width="12" height="26" fill="#DC2626" />
      </FlagFrame>;

    case 'flagCn':
      return <FlagFrame id="cn">
        <rect width="36" height="26" fill="#DC2626" />
        <polygon points="7.5,4.2 8.5,7.3 11.7,7.3 9.1,9.2 10.1,12.2 7.5,10.3 4.9,12.2 5.9,9.2 3.3,7.3 6.5,7.3" fill="#FDE047" />
        <circle cx="13.8" cy="5.2" r="1.15" fill="#FDE047" />
        <circle cx="15.5" cy="7.5" r="1.15" fill="#FDE047" />
        <circle cx="15.3" cy="10.4" r="1.15" fill="#FDE047" />
        <circle cx="13.4" cy="12.5" r="1.15" fill="#FDE047" />
      </FlagFrame>;

    case 'flagKr':
      return <FlagFrame id="kr">
        <rect width="36" height="26" fill="#FFFFFF" />
        <circle cx="18" cy="13" r="5.6" fill="#DC2626" />
        <path d="M12.4,13 A5.6,5.6 0 0,0 23.6,13 A2.8,2.8 0 0,1 18,13 A2.8,2.8 0 0,0 12.4,13 Z" fill="#1D4ED8" />
        <g stroke="#1E293B" strokeWidth="1.25" strokeLinecap="round">
          <line x1="6.8" y1="6.4" x2="10.2" y2="3.8" />
          <line x1="8.1" y1="8.1" x2="11.5" y2="5.5" />
          <line x1="9.4" y1="9.8" x2="12.8" y2="7.2" />
          <line x1="25.8" y1="3.8" x2="29.2" y2="6.4" />
          <line x1="24.5" y1="5.5" x2="27.9" y2="8.1" />
          <line x1="23.2" y1="7.2" x2="26.6" y2="9.8" />
          <line x1="6.8" y1="19.6" x2="10.2" y2="22.2" />
          <line x1="8.1" y1="17.9" x2="11.5" y2="20.5" />
          <line x1="9.4" y1="16.2" x2="12.8" y2="18.8" />
          <line x1="25.8" y1="22.2" x2="29.2" y2="19.6" />
          <line x1="24.5" y1="20.5" x2="27.9" y2="17.9" />
          <line x1="23.2" y1="18.8" x2="26.6" y2="16.2" />
        </g>
      </FlagFrame>;

    case 'flagGb':
      return <FlagFrame id="gb">
        <rect width="36" height="26" fill="#1E3A8A" />
        <path d="M0,0 L36,26 M36,0 L0,26" stroke="#FFFFFF" strokeWidth="5.2" />
        <path d="M0,0 L36,26 M36,0 L0,26" stroke="#DC2626" strokeWidth="2.2" />
        <path d="M18,0 V26 M0,13 H36" stroke="#FFFFFF" strokeWidth="6.8" />
        <path d="M18,0 V26 M0,13 H36" stroke="#DC2626" strokeWidth="3.8" />
      </FlagFrame>;

    case 'flagUs':
      return <FlagFrame id="us">
        <rect width="36" height="26" fill="#FFFFFF" />
        {[0, 4, 8, 12, 16, 20, 24].map((y) => <rect key={y} y={y} width="36" height="2.1" fill="#DC2626" />)}
        <rect width="16.5" height="14" fill="#1E3A8A" />
        {[3, 6.8, 10.6].map((y) => [3, 6.5, 10, 13.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.95" fill="#FFFFFF" />))}
      </FlagFrame>;

    case 'flagAu':
      return <FlagFrame id="au">
        <rect width="36" height="26" fill="#1E3A8A" />
        <g>
          <rect width="17" height="13" fill="#1E3A8A" />
          <path d="M0,0 L17,13 M17,0 L0,13" stroke="#FFFFFF" strokeWidth="2.6" />
          <path d="M0,0 L17,13 M17,0 L0,13" stroke="#DC2626" strokeWidth="1.2" />
          <path d="M8.5,0 V13 M0,6.5 H17" stroke="#FFFFFF" strokeWidth="3.6" />
          <path d="M8.5,0 V13 M0,6.5 H17" stroke="#DC2626" strokeWidth="2" />
        </g>
        <circle cx="8.5" cy="19.5" r="2.2" fill="#FFFFFF" />
        <circle cx="27" cy="6.5" r="1.35" fill="#FFFFFF" />
        <circle cx="23.2" cy="12" r="1.25" fill="#FFFFFF" />
        <circle cx="30.8" cy="11.2" r="1.25" fill="#FFFFFF" />
        <circle cx="26.8" cy="19.5" r="1.4" fill="#FFFFFF" />
        <circle cx="29.5" cy="15.2" r="0.85" fill="#FFFFFF" />
      </FlagFrame>;

    case 'flagVeyra':
      return <FlagFrame id="veyra">
        <rect width="36" height="17" fill="#1D4E89" />
        <rect y="17" width="36" height="9" fill="#0F766E" />
        <rect y="15.4" width="36" height="2.4" fill="#FDE68A" />
        <polygon points="18,4.2 19.6,8.2 23.8,9.6 19.6,11 18,15 16.4,11 12.2,9.6 16.4,8.2" fill="#FDE047" />
      </FlagFrame>;
  }
}
