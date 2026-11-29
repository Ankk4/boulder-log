import { act, render, screen } from '@testing-library/react';
import { useTheme } from '@mui/material/styles';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { AppThemeProvider } from '../AppThemeProvider';

function Probe() {
  const { pref, reduce, setPref } = useReducedMotion();
  const theme = useTheme();
  return (
    <div>
      <div data-testid="state">{`${pref}:${String(reduce)}:${theme.motion.reducedMotion}`}</div>
      <button
        onClick={() => {
          setPref('on');
        }}
      >
        on
      </button>
    </div>
  );
}

const realMatchMedia = window.matchMedia.bind(window);

function mockMatchMedia() {
  let listener: ((e: MediaQueryListEvent) => void) | undefined;
  const add = vi.fn((_type: string, l: (e: MediaQueryListEvent) => void) => {
    listener = l;
  });
  const remove = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: add,
    removeEventListener: remove,
  });
  return {
    add,
    remove,
    fire: (matches: boolean) => {
      act(() => {
        listener?.({ matches } as MediaQueryListEvent);
      });
    },
  };
}

const state = () => screen.getByTestId('state').textContent;

describe('AppThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.matchMedia = realMatchMedia;
  });

  it('setPref updates the theme mid-session', () => {
    render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    expect(state()).toBe('system:false:system');
    act(() => {
      screen.getByText('on').click();
    });
    expect(state()).toBe('on:true:always');
    expect(localStorage.getItem('matside.reduceMotion')).toBe('on');
  });

  it('OS change flips reduce under system', () => {
    const mm = mockMatchMedia();
    render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    expect(state()).toBe('system:false:system');
    mm.fire(true);
    expect(state()).toBe('system:true:system');
    mm.fire(false);
    expect(state()).toBe('system:false:system');
  });

  it('OS change ignored under on and off', () => {
    const mm = mockMatchMedia();
    localStorage.setItem('matside.reduceMotion', 'off');
    const { unmount } = render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    mm.fire(true);
    expect(state()).toBe('off:false:never');
    unmount();

    localStorage.setItem('matside.reduceMotion', 'on');
    render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    mm.fire(false);
    expect(state()).toBe('on:true:always');
  });

  it('removes the media listener on unmount', () => {
    const mm = mockMatchMedia();
    const { unmount } = render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    expect(mm.add).toHaveBeenCalledWith('change', expect.any(Function));
    unmount();
    expect(mm.remove).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('treats a missing matchMedia as no OS reduce', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    expect(state()).toBe('system:false:system');
  });
});
