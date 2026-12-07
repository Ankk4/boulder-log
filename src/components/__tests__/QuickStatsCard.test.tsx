import { act, render, screen } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import QuickStatsCard from '../QuickStatsCard';
import { useSessionsSince } from '../../db/index';
import type { Session, SessionProblem } from '../../types';

vi.mock('../../db/index', () => ({
  useSessionsSince: vi.fn<typeof useSessionsSince>(),
}));

// Wednesday 2026-03-04 12:00 local; week is Mon 2 .. Sun 8 March.
const NOW = new Date(2026, 2, 4, 12, 0);

const problem = (over: Partial<SessionProblem> = {}): SessionProblem => ({
  id: 'p',
  name: 'p',
  frenchGrade: '',
  colorGrade: '',
  attempts: [],
  sessionId: 's',
  createdAt: '',
  ...over,
});

const session = (start: Date, over: Partial<Session> = {}): Session => ({
  id: String(start.getTime()),
  startTime: start.toISOString(),
  endTime: new Date(start.getTime() + 3600_000).toISOString(),
  duration: 60,
  preSessionData: { goals: [], additionalNotes: '' },
  problems: [],
  ...over,
});

const setSessions = (sessions: Session[] | undefined) => {
  vi.mocked(useSessionsSince).mockReturnValue(sessions);
};

const text = () => document.body.textContent;

describe('QuickStatsCard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows only the title while loading', () => {
    setSessions(undefined);
    render(<QuickStatsCard />);
    expect(screen.getByRole('heading', { level: 3, name: 'Quick stats' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(text()).not.toMatch(/session|send|0/);
  });

  it('shows week numbers', () => {
    setSessions([
      session(new Date(2026, 2, 2, 18), {
        problems: [
          problem({ frenchGrade: '6b+', send: true }),
          problem({ frenchGrade: '6a', flash: true }),
          problem({ frenchGrade: '7a' }),
        ],
      }),
      session(new Date(2026, 2, 3, 18)),
    ]);
    render(<QuickStatsCard />);
    expect(text()).toContain('2 sessions');
    expect(text()).toContain('2 sends · 1 flash');
    expect(text()).toContain('Hardest 6b+');
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('shows usual only with history', () => {
    setSessions([session(new Date(2026, 2, 2, 18))]);
    const { unmount } = render(<QuickStatsCard />);
    expect(text()).not.toContain('usual');
    unmount();

    const past = [1, 2, 3, 4].map((w) => session(new Date(2026, 2, 2 - 7 * w, 18)));
    setSessions([...past, session(new Date(2026, 2, 2, 18))]);
    render(<QuickStatsCard />);
    expect(text()).toContain('usual 1–1');
  });

  it('singular forms', () => {
    setSessions([
      session(new Date(2026, 2, 2, 18), {
        problems: [problem({ frenchGrade: '6a', flash: true })],
      }),
    ]);
    render(<QuickStatsCard />);
    expect(text()).toContain('1 session');
    expect(text()).not.toContain('1 sessions');
    expect(text()).toContain('1 send · 1 flash');
    expect(text()).not.toContain('1 sends');
    expect(text()).not.toContain('flashes');
  });

  it('colour-grade hardest shows the range', () => {
    setSessions([
      session(new Date(2026, 2, 2, 18), {
        problems: [problem({ colorGrade: 'Napakka', send: true })],
      }),
    ]);
    render(<QuickStatsCard />);
    expect(text()).toContain('Hardest Napakka · 6a+-6b+');
  });

  it('empty week is neutral', () => {
    setSessions([]);
    render(<QuickStatsCard />);
    expect(text()).toContain('0 sessions');
    expect(text()).toContain('0 sends');
    expect(text()).toContain('No sends yet this week');
    expect(text()).not.toContain('flash');
    expect(screen.getAllByTestId('week-day')).toHaveLength(7);
  });

  it('active session bar grows', () => {
    setSessions([session(new Date(2026, 2, 4, 11, 0), { endTime: null, duration: undefined })]);
    render(<QuickStatsCard />);
    const todayTime = () => screen.getAllByTestId('week-time')[2]?.textContent;
    expect(todayTime()).toBe('1h');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(todayTime()).toBe('1h 1m');
  });

  it('rolls over to the new week at Monday midnight', () => {
    vi.setSystemTime(new Date(2026, 2, 8, 23, 59, 30));
    setSessions([session(new Date(2026, 2, 8, 20, 0))]);
    render(<QuickStatsCard />);
    expect(screen.getAllByTestId('week-time')[6]?.textContent).toBe('1h');
    expect(text()).toContain('1 session');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    const times = screen.getAllByTestId('week-time').map((e) => e.textContent);
    expect(times.every((t) => t === '')).toBe(true);
    expect(text()).toContain('0 sessions');
    const first = screen.getAllByTestId('week-label')[0];
    expect(first?.getAttribute('aria-current')).toBe('date');
  });
});
