import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { ReducedMotionContext } from '../hooks/ReducedMotionContext';
import { getReduceMotionPref, setReduceMotionPref } from '../utils/storage';
import { resolveReducedMotion, toMuiReducedMotion } from './motion';
import type { ReduceMotionPref } from './motion';
import { createAppTheme, DEFAULT_THEME_MODE } from './theme';

const QUERY = '(prefers-reduced-motion: reduce)';

function readOsReduce(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ReduceMotionPref>(getReduceMotionPref);
  const [osReduce, setOsReduce] = useState(readOsReduce);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      setOsReduce(e.matches);
    };
    mql.addEventListener('change', onChange);
    return () => {
      mql.removeEventListener('change', onChange);
    };
  }, []);

  const setPref = useCallback((next: ReduceMotionPref) => {
    setReduceMotionPref(next);
    setPrefState(next);
  }, []);

  const theme = useMemo(() => createAppTheme(DEFAULT_THEME_MODE, toMuiReducedMotion(pref)), [pref]);
  const value = useMemo(
    () => ({ pref, reduce: resolveReducedMotion(pref, osReduce), setPref }),
    [pref, osReduce, setPref],
  );

  return (
    <ReducedMotionContext.Provider value={value}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </ReducedMotionContext.Provider>
  );
}
