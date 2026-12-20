import type { SocialPlatform } from '../src/engine/socialMediaTypes';

export function SocialPlatformLogo({ platform, small = false }: { platform: SocialPlatform; small?: boolean }) {
  const sizeClass = small ? 'social-brand-logo social-brand-logo--sm' : 'social-brand-logo';

  if (platform === 'gram') {
    const gradId = small ? 'ig-grad-sm' : 'ig-grad';
    return (
      <svg className={sizeClass} viewBox="0 0 32 32" role="img" aria-label="Instagram">
        <defs>
          <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="10%" stopColor="#fdf497" />
            <stop offset="45%" stopColor="#fd5949" />
            <stop offset="68%" stopColor="#d6249f" />
            <stop offset="100%" stopColor="#285aeb" />
          </radialGradient>
        </defs>
        <rect width="32" height="32" rx="8" fill={`url(#${gradId})`} />
        <rect x="7.2" y="7.2" width="17.6" height="17.6" rx="5.2" fill="none" stroke="#ffffff" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="4.2" fill="none" stroke="#ffffff" strokeWidth="2.2" />
        <circle cx="21.4" cy="10.6" r="1.25" fill="#ffffff" />
      </svg>
    );
  }

  if (platform === 'tube') {
    return (
      <svg className={sizeClass} viewBox="0 0 32 32" role="img" aria-label="YouTube">
        <rect width="32" height="32" rx="8" fill="#ff0000" />
        <path d="M13 11.2 L22 16 L13 20.8 Z" fill="#ffffff" />
      </svg>
    );
  }

  if (platform === 'tok') {
    return (
      <svg className={sizeClass} viewBox="0 0 32 32" role="img" aria-label="TikTok">
        <rect width="32" height="32" rx="8" fill="#0b0b0f" />
        <path
          d="M18.4 7.5 V18.6 A4.2 4.2 0 1 1 14.2 14.4 V17.1 A1.7 1.7 0 1 0 15.9 18.8 V7.5 H18.4 C18.8 10.1 20.8 11.9 23.3 12.1 V14.6 C21.2 14.5 19.6 13.7 18.4 12.6 Z"
          fill="#25f4ee"
          transform="translate(-0.9 -0.8)"
        />
        <path
          d="M18.4 7.5 V18.6 A4.2 4.2 0 1 1 14.2 14.4 V17.1 A1.7 1.7 0 1 0 15.9 18.8 V7.5 H18.4 C18.8 10.1 20.8 11.9 23.3 12.1 V14.6 C21.2 14.5 19.6 13.7 18.4 12.6 Z"
          fill="#fe2c55"
          transform="translate(0.9 0.8)"
        />
        <path
          d="M18.4 7.5 V18.6 A4.2 4.2 0 1 1 14.2 14.4 V17.1 A1.7 1.7 0 1 0 15.9 18.8 V7.5 H18.4 C18.8 10.1 20.8 11.9 23.3 12.1 V14.6 C21.2 14.5 19.6 13.7 18.4 12.6 Z"
          fill="#ffffff"
        />
      </svg>
    );
  }

  return (
    <svg className={sizeClass} viewBox="0 0 32 32" role="img" aria-label="Facebook">
      <rect width="32" height="32" rx="8" fill="#1877f2" />
      <path
        d="M18.2 26 V17.1 H21.2 L21.7 13.6 H18.2 V11.4 C18.2 10.4 18.5 9.7 20 9.7 H21.8 V6.6 C21.5 6.5 20.3 6.4 19 6.4 C16.3 6.4 14.5 8 14.5 11.1 V13.6 H11.6 V17.1 H14.5 V26 Z"
        fill="#ffffff"
      />
    </svg>
  );
}
