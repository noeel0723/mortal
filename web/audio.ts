import type { Action, Life } from '../src/engine/types.ts';

export type SfxCue =
  | 'age'
  | 'tap'
  | 'popup'
  | 'positive'
  | 'money'
  | 'negative'
  | 'death'
  | 'toggle';

type AudioNote = {
  freq: number;
  start: number;
  duration: number;
  gain: number;
  type: OscillatorType;
  slideTo?: number;
};

const cuePresets: Record<SfxCue, readonly AudioNote[]> = {
  age: [
    { freq: 440, start: 0, duration: 0.11, gain: 0.06, type: 'sine' },
    { freq: 587.33, start: 0.065, duration: 0.16, gain: 0.055, type: 'triangle' },
  ],
  tap: [
    { freq: 520, start: 0, duration: 0.045, gain: 0.035, type: 'sine', slideTo: 420 },
  ],
  popup: [
    { freq: 523.25, start: 0, duration: 0.09, gain: 0.045, type: 'sine' },
    { freq: 659.25, start: 0.055, duration: 0.14, gain: 0.04, type: 'sine' },
  ],
  positive: [
    { freq: 523.25, start: 0, duration: 0.11, gain: 0.055, type: 'triangle' },
    { freq: 659.25, start: 0.07, duration: 0.12, gain: 0.055, type: 'triangle' },
    { freq: 783.99, start: 0.14, duration: 0.22, gain: 0.06, type: 'sine' },
  ],
  money: [
    { freq: 783.99, start: 0, duration: 0.075, gain: 0.05, type: 'sine' },
    { freq: 1046.5, start: 0.055, duration: 0.14, gain: 0.045, type: 'sine' },
  ],
  negative: [
    { freq: 329.63, start: 0, duration: 0.13, gain: 0.055, type: 'triangle', slideTo: 261.63 },
    { freq: 246.94, start: 0.09, duration: 0.18, gain: 0.045, type: 'sine' },
  ],
  death: [
    { freq: 293.66, start: 0, duration: 0.32, gain: 0.055, type: 'sine' },
    { freq: 220, start: 0.14, duration: 0.45, gain: 0.05, type: 'sine' },
  ],
  toggle: [
    { freq: 620, start: 0, duration: 0.06, gain: 0.045, type: 'sine', slideTo: 740 },
  ],
};

let audioContext: AudioContext | null = null;
let audioMuted = false;

export function setAudioMuted(muted: boolean) {
  audioMuted = muted;
}

export function isAudioMuted() {
  return audioMuted;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContext) {
    try {
      audioContext = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioContext.state === 'suspended') {
    void audioContext.resume().catch(() => undefined);
  }
  return audioContext;
}

export function playSfx(cue: SfxCue, force = false): boolean {
  if (audioMuted && !force) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;
  const notes = cuePresets[cue];
  const now = ctx.currentTime + 0.005;
  try {
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      if (note.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(note.slideTo, now + note.start + note.duration);
      }
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.linearRampToValueAtTime(note.gain, now + note.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

export function sfxForAction(action: Action, previous: Life, next: Life): SfxCue | null {
  if (next === previous) return null;
  if (!previous.character.causeOfDeath && next.character.causeOfDeath) return 'death';
  if (action.type === 'acknowledge-event') return 'tap';
  if (action.type === 'age') {
    if (next.notices.some((notice) => notice.details?.kind === 'death')) return 'negative';
    if (next.pending) return 'popup';
    return 'age';
  }
  if (
    action.type === 'set-will' ||
    action.type === 'found-business' ||
    action.type === 'business-ipo' ||
    action.type === 'fame-start' ||
    action.type === 'fame-label' ||
    action.type === 'fame-agent' ||
    action.type === 'fwb-propose' ||
    action.type === 'fwb-search' ||
    action.type === 'fwb-dtr' ||
    action.type === 'adult-creator-start' ||
    action.type === 'adult-sugar-start' ||
    action.type === 'combat-debut' ||
    action.type === 'combat-promote' ||
    action.type === 'combat-camp' ||
    action.type === 'social-media-join' ||
    action.type === 'social-media-post' ||
    action.type === 'social-media-verify' ||
    action.type === 'house-use-amenity' ||
    action.type === 'vehicle-ride-together' ||
    action.type === 'politics-policy' ||
    action.type === 'politics-rally' ||
    action.type === 'politics-media' ||
    action.type === 'syndicate-join' ||
    action.type === 'syndicate-promote' ||
    action.type === 'syndicate-work'
  ) return 'positive';
  if (
    action.type === 'buy-asset' ||
    action.type === 'manage-asset' ||
    action.type === 'house-add-amenity' ||
    action.type === 'savings-transfer' ||
    action.type === 'repay-loan' ||
    action.type === 'trade-fund' ||
    action.type === 'gift-asset' ||
    action.type === 'business-finance' ||
    action.type === 'business-invest' ||
    action.type === 'business-relocate' ||
    action.type === 'business-exit' ||
    action.type === 'fame-release' ||
    action.type === 'fame-tour' ||
    action.type === 'fame-sponsor' ||
    action.type === 'fame-merch' ||
    action.type === 'fame-pr' ||
    action.type === 'fwb-getaway' ||
    action.type === 'fwb-cohabit-start' ||
    action.type === 'adult-vip-nightlife' ||
    action.type === 'adult-creator-post' ||
    action.type === 'adult-sugar-date' ||
    action.type === 'adult-sugar-gift' ||
    action.type === 'adult-allure-style' ||
    action.type === 'combat-fight' ||
    action.type === 'social-media-promote' ||
    action.type === 'politics-run' ||
    action.type === 'syndicate-operation'
  ) {
    return 'money';
  }
  if (next.character.bank !== previous.character.bank && Math.abs(next.character.bank - previous.character.bank) >= 100) {
    return 'money';
  }
  if (action.type === 'choose') {
    const happinessDelta = next.character.attributes.happiness - previous.character.attributes.happiness;
    const healthDelta = next.character.attributes.health - previous.character.attributes.health;
    if (happinessDelta + healthDelta <= -6) return 'negative';
    if (happinessDelta + healthDelta >= 6) return 'positive';
    return 'tap';
  }
  if (next.notices.length > previous.notices.length) return 'popup';
  return 'tap';
}

export const audioPresets = cuePresets;
