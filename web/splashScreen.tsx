import { useEffect, useState } from 'react';

const SPLASH_KEY = 'mortal_disclaimer_seen_v1';

export function shouldShowSplash(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(SPLASH_KEY) !== '1';
  } catch {
    return false;
  }
}

export function SplashDisclaimer({ onDone }: { onDone: () => void }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 2100);
    const doneTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(SPLASH_KEY, '1');
      } catch {
        // Ignore storage restrictions
      }
      onDone();
    }, 2550);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const dismissNow = () => {
    try {
      window.sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
    onDone();
  };

  return (
    <div
      className={`mortal-splash${fading ? ' mortal-splash--fading' : ''}`}
      role="dialog"
      aria-label="Fictional world disclaimer"
      onClick={dismissNow}
    >
      <div className="mortal-splash-copy">
        <p>
          ALL CHARACTERS AND EVENTS IN THIS GAME ARE FICTIONAL AND ARE RANDOMLY GENERATED.
          ANY RESEMBLANCE TO REAL PEOPLE OR REAL EVENTS IS COINCIDENTAL.
        </p>
        <p>
          ALL ENTITIES (WITH SOME EXCEPTIONS) ARE ALSO FICTIONAL AND ARE RANDOMLY GENERATED.
          ALL TRADEMARKS ARE THE PROPERTY OF THEIR RESPECTIVE OWNERS.
        </p>
      </div>
    </div>
  );
}
