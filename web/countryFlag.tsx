import { useId } from 'react';
import type { CountryId } from '../src/data/geography';

export function CountryFlag({ countryId, label }: { countryId: CountryId; label: string }) {
  const uid = useId().replace(/:/g, '');
  const clipId = `flag-clip-${countryId}-${uid}`;
  return (
    <svg
      className="profile-country-flag"
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="11" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {countryId === 'id' && (
          <>
            <rect width="24" height="12" fill="#dc1f26" />
            <rect y="12" width="24" height="12" fill="#ffffff" />
          </>
        )}
        {countryId === 'jp' && (
          <>
            <rect width="24" height="24" fill="#ffffff" />
            <circle cx="12" cy="12" r="5.4" fill="#bc002d" />
          </>
        )}
        {countryId === 'fr' && (
          <>
            <rect width="8" height="24" fill="#0055a4" />
            <rect x="8" width="8" height="24" fill="#ffffff" />
            <rect x="16" width="8" height="24" fill="#ef4135" />
          </>
        )}
        {countryId === 'it' && (
          <>
            <rect width="8" height="24" fill="#009246" />
            <rect x="8" width="8" height="24" fill="#ffffff" />
            <rect x="16" width="8" height="24" fill="#ce2b37" />
          </>
        )}
        {countryId === 'de' && (
          <>
            <rect width="24" height="8" fill="#18181b" />
            <rect y="8" width="24" height="8" fill="#dd0000" />
            <rect y="16" width="24" height="8" fill="#ffce00" />
          </>
        )}
        {countryId === 'cn' && (
          <>
            <rect width="24" height="24" fill="#de2910" />
            <polygon points="7.5,5.4 8.6,8.8 12.1,8.8 9.2,10.8 10.3,14.1 7.5,12.1 4.7,14.1 5.8,10.8 2.9,8.8 6.4,8.8" fill="#ffde00" />
            <circle cx="13.8" cy="5.8" r="1.05" fill="#ffde00" />
            <circle cx="15.5" cy="8.4" r="1.05" fill="#ffde00" />
            <circle cx="15.2" cy="11.5" r="1.05" fill="#ffde00" />
            <circle cx="13.2" cy="13.8" r="1.05" fill="#ffde00" />
          </>
        )}
        {countryId === 'us' && (
          <>
            <rect width="24" height="24" fill="#ffffff" />
            <rect y="0" width="24" height="2.6" fill="#b22234" />
            <rect y="4.8" width="24" height="2.6" fill="#b22234" />
            <rect y="9.6" width="24" height="2.6" fill="#b22234" />
            <rect y="14.4" width="24" height="2.6" fill="#b22234" />
            <rect y="19.2" width="24" height="2.6" fill="#b22234" />
            <rect width="12" height="12.5" fill="#3c3b6e" />
            <circle cx="4.2" cy="4.4" r="1" fill="#ffffff" />
            <circle cx="8.2" cy="4.4" r="1" fill="#ffffff" />
            <circle cx="6.2" cy="6.8" r="1" fill="#ffffff" />
            <circle cx="4.2" cy="9.2" r="1" fill="#ffffff" />
            <circle cx="8.2" cy="9.2" r="1" fill="#ffffff" />
          </>
        )}
        {countryId === 'gb' && (
          <>
            <rect width="24" height="24" fill="#012169" />
            <path d="M0,0 L24,24 M24,0 L0,24" stroke="#ffffff" strokeWidth="4.4" />
            <path d="M0,0 L24,24 M24,0 L0,24" stroke="#c8102e" strokeWidth="2.1" />
            <path d="M12,0 V24 M0,12 H24" stroke="#ffffff" strokeWidth="6" />
            <path d="M12,0 V24 M0,12 H24" stroke="#c8102e" strokeWidth="3.4" />
          </>
        )}
        {countryId === 'kr' && (
          <>
            <rect width="24" height="24" fill="#ffffff" />
            <path d="M12,7 A5,5 0 0 1 17,12 A2.5,2.5 0 0 1 12,12 A2.5,2.5 0 0 0 7,12 A5,5 0 0 1 12,7 Z" fill="#cd2e3a" />
            <path d="M12,17 A5,5 0 0 1 7,12 A2.5,2.5 0 0 1 12,12 A2.5,2.5 0 0 0 17,12 A5,5 0 0 1 12,17 Z" fill="#0047a0" />
            <path d="M4.5,6.8 L6.8,4.5 M17.2,4.5 L19.5,6.8 M4.5,17.2 L6.8,19.5 M17.2,19.5 L19.5,17.2" stroke="#18181b" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
        {countryId === 'au' && (
          <>
            <rect width="24" height="24" fill="#012169" />
            <path d="M0,0 L12,12 M12,0 L0,12" stroke="#ffffff" strokeWidth="2.4" />
            <path d="M0,0 L12,12 M12,0 L0,12" stroke="#c8102e" strokeWidth="1.1" />
            <path d="M6,0 V12 M0,6 H12" stroke="#ffffff" strokeWidth="3.4" />
            <path d="M6,0 V12 M0,6 H12" stroke="#c8102e" strokeWidth="1.8" />
            <circle cx="6.2" cy="17.2" r="1.9" fill="#ffffff" />
            <circle cx="17.5" cy="7.5" r="1.25" fill="#ffffff" />
            <circle cx="19.6" cy="12" r="1.1" fill="#ffffff" />
            <circle cx="15.4" cy="12.6" r="1.1" fill="#ffffff" />
            <circle cx="17.4" cy="17.4" r="1.3" fill="#ffffff" />
          </>
        )}
        {countryId === 'veyra' && (
          <>
            <rect width="24" height="24" fill="#1d4ed8" />
            <path d="M0,14 Q12,9 24,14 L24,24 L0,24 Z" fill="#0f766e" />
            <polygon points="12,4.8 13.3,8.6 17.2,8.6 14,10.9 15.2,14.6 12,12.3 8.8,14.6 10,10.9 6.8,8.6 10.7,8.6" fill="#fbbf24" />
          </>
        )}
      </g>
      <circle cx="12" cy="12" r="11" fill="none" stroke="rgba(15, 23, 42, 0.16)" strokeWidth="1.2" />
    </svg>
  );
}
