import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppThemeProvider } from '../../theme/AppThemeProvider';
import { useReducedMotion } from '../useReducedMotion';

function Reader() {
  const { pref, reduce, setPref } = useReducedMotion();
  setPref('on');
  return <div data-testid="state">{`${pref}:${String(reduce)}`}</div>;
}

describe('useReducedMotion', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns provider values', () => {
    localStorage.setItem('matside.reduceMotion', 'off');
    function Probe() {
      const { pref, reduce } = useReducedMotion();
      return <div data-testid="state">{`${pref}:${String(reduce)}`}</div>;
    }
    render(
      <AppThemeProvider>
        <Probe />
      </AppThemeProvider>,
    );
    expect(screen.getByTestId('state').textContent).toBe('off:false');
  });

  it('falls back outside the provider', () => {
    render(<Reader />);
    expect(screen.getByTestId('state').textContent).toBe('system:false');
    expect(localStorage.getItem('matside.reduceMotion')).toBeNull();
  });
});
