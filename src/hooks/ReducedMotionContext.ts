import { createContext } from 'react';
import type { ReduceMotionPref } from '../theme/motion';

export interface ReducedMotionValue {
  pref: ReduceMotionPref;
  reduce: boolean;
  setPref: (pref: ReduceMotionPref) => void;
}

export const ReducedMotionContext = createContext<ReducedMotionValue | null>(null);
