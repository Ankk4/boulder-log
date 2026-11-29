import { useCallback, useEffect, useRef } from 'react';

export const UNDO_WINDOW_MS = 5000;

interface UndoWindowControls {
  pause: () => void;
  resume: () => void;
}

/**
 * One countdown per notice key. Expires after UNDO_WINDOW_MS of unpaused time.
 * A new key restarts the full window; a null key means no countdown.
 */
export function useUndoWindow(key: string | null, onExpire: () => void): UndoWindowControls {
  const onExpireRef = useRef(onExpire);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingRef = useRef(UNDO_WINDOW_MS);
  const startedAtRef = useRef(0);
  const pausedRef = useRef(false);
  const keyRef = useRef(key);

  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    clear();
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      remainingRef.current = 0;
      onExpireRef.current();
    }, remainingRef.current);
  }, [clear]);

  useEffect(() => {
    keyRef.current = key;
    remainingRef.current = UNDO_WINDOW_MS;
    if (key !== null && !pausedRef.current) {
      start();
    }
    return clear;
  }, [key, start, clear]);

  const pause = useCallback(() => {
    pausedRef.current = true;
    if (timerRef.current !== null) {
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedAtRef.current),
      );
      clear();
    }
  }, [clear]);

  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    if (keyRef.current !== null && remainingRef.current > 0) {
      start();
    }
  }, [start]);

  return { pause, resume };
}
