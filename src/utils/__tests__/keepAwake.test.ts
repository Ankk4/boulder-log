import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getKeepAwake, setKeepAwake, useKeepAwake, wakeLockSupported } from '../keepAwake';

describe('keepAwake prefs', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('defaults timer on, session off', () => {
    expect(getKeepAwake()).toEqual({ timer: true, session: false });
  });

  it('round-trips both switches', () => {
    setKeepAwake('timer', false);
    setKeepAwake('session', true);
    expect(getKeepAwake()).toEqual({ timer: false, session: true });
  });

  it('falls back to defaults when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(getKeepAwake()).toEqual({ timer: true, session: false });
    expect(() => {
      setKeepAwake('timer', false);
    }).not.toThrow();
  });

  it('useKeepAwake updates live and on storage events', () => {
    const { result } = renderHook(() => useKeepAwake());
    expect(result.current).toEqual({ timer: true, session: false });
    act(() => {
      setKeepAwake('session', true);
    });
    expect(result.current).toEqual({ timer: true, session: true });
    localStorage.setItem('matside.keepAwake.timer', 'off');
    act(() => {
      window.dispatchEvent(new Event('storage'));
    });
    expect(result.current).toEqual({ timer: false, session: true });
  });

  it('wakeLockSupported reflects navigator', () => {
    expect(wakeLockSupported()).toBe(false);
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: vi.fn() },
    });
    expect(wakeLockSupported()).toBe(true);
  });
});
