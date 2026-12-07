import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import SessionCalendar from '../SessionCalendar';
import type { Session } from '../../types';
import type { SessionTypeId } from '../../utils/sessionTypes';

// December 2026: 1st is a Tuesday, 31st a Thursday.
const NOW = new Date(2026, 11, 9, 12, 0);
const MONTH = new Date(2026, 11, 1);

const make = (id: string, day: number, hour: number, type?: SessionTypeId): Session => {
  const start = new Date(2026, 11, day, hour, 0);
  return {
    id,
    startTime: start.toISOString(),
    endTime: new Date(start.getTime() + 60 * 60000).toISOString(),
    type,
    preSessionData: { goals: [], additionalNotes: '' },
    problems: [],
  };
};

const renderCal = (
  sessions: Session[],
  props: Partial<React.ComponentProps<typeof SessionCalendar>> = {},
) =>
  render(
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={<SessionCalendar sessions={sessions} now={NOW} month={MONTH} {...props} />}
        />
        <Route path="/sessions/:id" element={<div>detail page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('SessionCalendar', () => {
  it('renders a Monday-first month', () => {
    renderCal([]);
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(8);
    expect(headers[1]?.textContent).toBe(
      new Date(2026, 11, 7).toLocaleDateString(undefined, { weekday: 'short' }),
    );
    // Dec 1 is a Tuesday: the first row starts on Mon 30 Nov.
    const firstRow = screen.getAllByRole('row')[1];
    expect(firstRow).toBeDefined();
    if (firstRow) {
      const buttons = within(firstRow).getAllByRole('button', { hidden: true });
      expect(buttons[0]?.getAttribute('aria-label')).toMatch(/^30 /);
      expect(buttons[1]?.getAttribute('aria-label')).toMatch(/^1 /);
    }
    expect(
      screen.getByRole('button', { name: /^9 /, hidden: true }).getAttribute('aria-current'),
    ).toBe('date');
  });

  it('shows week numbers', () => {
    renderCal([]);
    const nums = screen.getAllByTestId('week-number').map((n) => n.textContent);
    expect(nums).toEqual(['49', '50', '51', '52', '53']);
  });

  it('navigates months', async () => {
    const user = userEvent.setup();
    const Harness = () => {
      const [m, setM] = useState(MONTH);
      return <SessionCalendar sessions={[]} now={NOW} month={m} onMonthChange={setM} />;
    };
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>,
    );
    const title = (d: Date) => d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    expect(screen.getByRole('heading', { name: title(new Date(2026, 11, 1)) })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('heading', { name: title(new Date(2027, 0, 1)) })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('heading', { name: title(new Date(2026, 10, 1)) })).toBeTruthy();
  });

  it('has no month buttons without onMonthChange', () => {
    renderCal([]);
    expect(screen.queryByRole('button', { name: 'Next month' })).toBeNull();
  });

  it('renders an empty month', () => {
    renderCal([]);
    expect(screen.getAllByTestId('week-number')).toHaveLength(5);
    expect(screen.queryAllByTestId('session-marker')).toHaveLength(0);
  });

  it('marks session days', () => {
    renderCal([make('a', 3, 9, 'bouldering'), make('b', 3, 18, 'training')]);
    expect(screen.getByRole('button', { name: '3 December, 2 sessions' })).toBeTruthy();
    expect(screen.getAllByTestId('session-marker')).toHaveLength(2);
  });

  it('letters markers by type', () => {
    renderCal([
      make('a', 2, 9, 'bouldering'),
      make('b', 3, 9, 'training'),
      make('c', 4, 9, 'competition'),
      make('d', 5, 9),
    ]);
    const letters = screen.getAllByTestId('session-marker').map((m) => m.textContent);
    expect(letters).toEqual(['B', 'T', 'C', '·']);
  });

  it('shows +n beyond three markers', () => {
    renderCal([
      make('a', 3, 8, 'bouldering'),
      make('b', 3, 9, 'bouldering'),
      make('c', 3, 10, 'bouldering'),
      make('d', 3, 11, 'bouldering'),
      make('e', 3, 12, 'bouldering'),
    ]);
    expect(screen.getAllByTestId('session-marker')).toHaveLength(3);
    expect(screen.getByText('+2')).toBeTruthy();
  });

  it('opens a single session', async () => {
    const user = userEvent.setup();
    renderCal([make('a', 3, 9, 'bouldering')]);
    await user.click(screen.getByRole('button', { name: '3 December, 1 session' }));
    expect(screen.getByText('detail page')).toBeTruthy();
  });

  it('lists multiple sessions on a day', async () => {
    const user = userEvent.setup();
    renderCal([make('a', 3, 9, 'bouldering'), make('b', 3, 18, 'training')]);
    expect(screen.queryByRole('link')).toBeNull();
    const day = screen.getByRole('button', { name: '3 December, 2 sessions' });
    await user.click(day);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute('href')).toBe('/sessions/a');
    expect(links[1]?.getAttribute('href')).toBe('/sessions/b');
    expect(links[1]?.textContent).toContain('Training');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(day);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows this week and last week', () => {
    renderCal([make('a', 8, 9, 'bouldering'), make('b', 2, 9, 'training'), make('c', 3, 9)]);
    const lines = screen.getAllByTestId('week-line').map((l) => l.textContent);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('This week (week 50)');
    expect(lines[0]).toContain('1 session ·');
    expect(lines[1]).toContain('Last week (week 49)');
    expect(lines[1]).toContain('2 sessions');
  });

  it('hides week lines when compact', () => {
    renderCal([], { compact: true });
    expect(screen.queryAllByTestId('week-line')).toHaveLength(0);
  });
});
