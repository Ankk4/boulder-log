import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import WeekBars from '../WeekBars';

// Monday 2026-03-02 .. Sunday 2026-03-08
const mk = (minutes: number[]) =>
  minutes.map((m, i) => ({ date: new Date(2026, 2, 2 + i), minutes: m }));
const TODAY = new Date(2026, 2, 4, 15, 0);

const at = <T,>(arr: T[], i: number): T => {
  const v = arr[i];
  if (v === undefined) throw new Error(`no item at ${String(i)}`);
  return v;
};

describe('WeekBars', () => {
  it('renders 7 days Monday first', () => {
    render(<WeekBars days={mk([0, 0, 0, 0, 0, 0, 0])} today={TODAY} />);
    const cols = screen.getAllByTestId('week-day');
    expect(cols).toHaveLength(7);
    const first = within(at(cols, 0)).getByTestId('week-label');
    expect(first.textContent).toBe(
      new Date(2026, 2, 2).toLocaleDateString(undefined, { weekday: 'narrow' }),
    );
    const last = within(at(cols, 6)).getByTestId('week-label');
    expect(last.textContent).toBe(
      new Date(2026, 2, 8).toLocaleDateString(undefined, { weekday: 'narrow' }),
    );
  });

  it('bar heights are proportional', () => {
    render(<WeekBars days={mk([30, 120, 0, 0, 0, 0, 0])} today={TODAY} />);
    const bars = screen.getAllByTestId('week-bar');
    expect(bars).toHaveLength(2);
    const h = bars.map((b) => parseFloat(b.style.height || getComputedStyle(b).height));
    expect(at(h, 1) / at(h, 0)).toBeCloseTo(4);
    expect(at(bars, 0).getAttribute('data-minutes')).toBe('30');
    expect(at(screen.getAllByTestId('week-time'), 0).textContent).toBe('30m');
    expect(at(screen.getAllByTestId('week-time'), 1).textContent).toBe('2h');
  });

  it('empty day has no label', () => {
    render(<WeekBars days={mk([45, 0, 0, 0, 0, 0, 0])} today={TODAY} />);
    const col = at(screen.getAllByTestId('week-day'), 1);
    expect(within(col).getByTestId('week-time').textContent).toBe('');
    expect(within(col).getByTestId('week-tick')).toBeTruthy();
    expect(within(col).queryByTestId('week-bar')).toBeNull();
  });

  it('marks today without colour alone', () => {
    render(<WeekBars days={mk([0, 0, 10, 0, 0, 0, 0])} today={TODAY} />);
    const labels = screen.getAllByTestId('week-label');
    const todayLabel = at(labels, 2);
    expect(todayLabel.getAttribute('aria-current')).toBe('date');
    const style = getComputedStyle(todayLabel);
    expect(style.fontWeight === '700' || style.textDecorationLine === 'underline').toBe(true);
    expect(labels.filter((l) => l.hasAttribute('aria-current'))).toHaveLength(1);
  });

  it('has a text summary', () => {
    render(<WeekBars days={mk([60, 130, 0, 0, 0, 0, 0])} today={TODAY} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'This week: 3h 10m over 2 days',
    );
  });

  it('has a data table', () => {
    render(<WeekBars days={mk([60, 0, 0, 0, 0, 0, 0])} today={TODAY} />);
    const rows = screen.getAllByRole('row', { hidden: true });
    expect(rows).toHaveLength(7);
    expect(within(at(rows, 0)).getByText('1h')).toBeTruthy();
    expect(within(at(rows, 1)).getByText('0m')).toBeTruthy();
  });
});
