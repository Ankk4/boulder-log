import { describe, expect, it } from 'vitest';
import { resolveReducedMotion, toMuiReducedMotion } from '../motion';

describe('motion mapping', () => {
  it('maps prefs to MUI reducedMotion', () => {
    expect(toMuiReducedMotion('system')).toBe('system');
    expect(toMuiReducedMotion('on')).toBe('always');
    expect(toMuiReducedMotion('off')).toBe('never');
  });

  it('resolves effective reduce from pref and OS', () => {
    expect(resolveReducedMotion('on', false)).toBe(true);
    expect(resolveReducedMotion('off', true)).toBe(false);
    expect(resolveReducedMotion('system', true)).toBe(true);
    expect(resolveReducedMotion('system', false)).toBe(false);
  });
});
