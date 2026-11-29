import { useContext } from 'react';
import { ReducedMotionContext } from './ReducedMotionContext';
import type { ReducedMotionValue } from './ReducedMotionContext';

const FALLBACK: ReducedMotionValue = {
  pref: 'system',
  reduce: false,
  setPref: () => undefined,
};

/** The reduce-motion preference and its effective value. Safe outside the provider. */
export function useReducedMotion(): ReducedMotionValue {
  return useContext(ReducedMotionContext) ?? FALLBACK;
}
