import type { ReducedMotionMode } from '@mui/material/styles';

/**
 * Reduced-motion rule for all motion work:
 * - Wrap movement (translate, scale) so it is skipped when `reduce` is true
 *   (see `useReducedMotion`) or under `@media (prefers-reduced-motion: reduce)` via the theme.
 * - Keep opacity/colour fades and informational motion (e.g. timer progress).
 * - Never read `prefers-reduced-motion` in components; the app theme provider owns it.
 */
export type ReduceMotionPref = 'system' | 'on' | 'off';

export function toMuiReducedMotion(pref: ReduceMotionPref): ReducedMotionMode {
  if (pref === 'on') return 'always';
  if (pref === 'off') return 'never';
  return 'system';
}

export function resolveReducedMotion(pref: ReduceMotionPref, osReduce: boolean): boolean {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return osReduce;
}
