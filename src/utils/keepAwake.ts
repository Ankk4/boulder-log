import { useSyncExternalStore } from 'react';

export type KeepAwakeKind = 'timer' | 'session';
export type KeepAwakePrefs = { timer: boolean; session: boolean };

const KEYS: Record<KeepAwakeKind, string> = {
  timer: 'matside.keepAwake.timer',
  session: 'matside.keepAwake.session',
};

const DEFAULTS: KeepAwakePrefs = { timer: true, session: false };

const listeners = new Set<() => void>();

function readBool(kind: KeepAwakeKind): boolean {
  try {
    const v = localStorage.getItem(KEYS[kind]);
    if (v === 'on') return true;
    if (v === 'off') return false;
  } catch {
    // Fall through to the default.
  }
  return DEFAULTS[kind];
}

let cached: KeepAwakePrefs = DEFAULTS;

export function getKeepAwake(): KeepAwakePrefs {
  const timer = readBool('timer');
  const session = readBool('session');
  if (cached.timer !== timer || cached.session !== session) {
    cached = { timer, session };
  }
  return cached;
}

export function setKeepAwake(kind: KeepAwakeKind, on: boolean): void {
  try {
    localStorage.setItem(KEYS[kind], on ? 'on' : 'off');
  } catch {
    // Preference is optional; ignore storage failures.
  }
  listeners.forEach((l) => {
    l();
  });
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function useKeepAwake(): KeepAwakePrefs {
  return useSyncExternalStore(subscribe, getKeepAwake, () => DEFAULTS);
}

export function wakeLockSupported(): boolean {
  return 'wakeLock' in navigator;
}
