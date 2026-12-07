import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import Overview from '../Overview';
import { useCompletedProblems, useCurrentSession, useSessionsSince } from '../../db/index';
import type { Session, SessionProblem } from '../../types';

vi.mock('../../db/index', () => ({
  useCurrentSession: vi.fn<typeof useCurrentSession>(),
  useSessionsSince: vi.fn<typeof useSessionsSince>(),
  useCompletedProblems: vi.fn<typeof useCompletedProblems>(),
}));

const problem: SessionProblem = {
  id: 'p1',
  name: 'P',
  frenchGrade: '6c',
  colorGrade: '',
  attempts: [],
  flash: true,
  sessionId: 'sess-9',
  createdAt: '2025-03-04T10:00:00.000Z',
};

const Path = () => <div data-testid="path">{useLocation().pathname}</div>;

const activeSession: Session = {
  id: 's1',
  startTime: new Date().toISOString(),
  endTime: null,
  preSessionData: {
    sleepQuality: 5,
    energyLevel: 5,
    fingerSoreness: 5,
    motivation: 5,
    restDays: 1,
    nutrition: 'moderate',
    stress: 'medium',
    goals: [],
    additionalNotes: '',
  },
  problems: [],
};

const renderOverview = () =>
  render(
    <MemoryRouter initialEntries={['/overview']}>
      <Overview />
      <Path />
    </MemoryRouter>,
  );

describe('Overview', () => {
  beforeEach(() => {
    vi.mocked(useCurrentSession).mockReturnValue(null);
    vi.mocked(useSessionsSince).mockReturnValue([]);
    vi.mocked(useCompletedProblems).mockReturnValue([]);
  });

  it('shows personal bests', () => {
    vi.mocked(useCompletedProblems).mockReturnValue([problem]);
    renderOverview();
    expect(screen.getByRole('heading', { level: 3, name: 'Personal bests' })).toBeInTheDocument();
    expect(screen.getByText('French flash: 6c')).toBeInTheDocument();
    expect(screen.getByText('French send: 6c')).toBeInTheDocument();
  });

  it('links a best to its session', () => {
    vi.mocked(useCompletedProblems).mockReturnValue([problem]);
    renderOverview();
    expect(screen.getByRole('link', { name: /French flash: 6c/ })).toHaveAttribute(
      'href',
      '/sessions/sess-9',
    );
  });

  it('hides the card without bests', () => {
    renderOverview();
    expect(screen.queryByRole('heading', { name: 'Personal bests' })).not.toBeInTheDocument();
  });

  it('hides the card while loading', () => {
    vi.mocked(useCompletedProblems).mockReturnValue(undefined);
    renderOverview();
    expect(screen.queryByRole('heading', { name: 'Personal bests' })).not.toBeInTheDocument();
  });

  it('shows Start session without an active session', () => {
    renderOverview();
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start session' })).toHaveAttribute('href', '/session');
    expect(screen.queryByRole('link', { name: 'Resume session' })).not.toBeInTheDocument();
  });

  it('shows Resume session with an active session', () => {
    vi.mocked(useCurrentSession).mockReturnValue(activeSession);
    renderOverview();
    expect(screen.getByRole('link', { name: 'Resume session' })).toHaveAttribute(
      'href',
      '/session',
    );
    expect(screen.queryByRole('link', { name: 'Start session' })).not.toBeInTheDocument();
  });

  it('renders no session card while loading', () => {
    vi.mocked(useCurrentSession).mockReturnValue(undefined);
    renderOverview();
    expect(screen.queryByRole('link', { name: /session$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  });

  it('Start session goes to the session page', async () => {
    renderOverview();
    await userEvent.click(screen.getByRole('link', { name: 'Start session' }));
    expect(screen.getByTestId('path')).toHaveTextContent('/session');
  });

  it('only the streak placeholder remains', () => {
    renderOverview();
    expect(screen.getByRole('heading', { level: 3, name: 'Streak' })).toBeInTheDocument();
    expect(screen.getAllByText('Coming soon')).toHaveLength(1);
  });

  it('shows the calendar card', () => {
    renderOverview();
    expect(screen.getByRole('heading', { level: 3, name: 'Calendar' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('week-line')).not.toBeInTheDocument();
  });

  it('links to the full calendar', () => {
    renderOverview();
    expect(screen.getByRole('link', { name: 'Open calendar' })).toHaveAttribute(
      'href',
      '/history?layout=calendar',
    );
  });

  it('calendar card shows only its title while loading', () => {
    vi.mocked(useSessionsSince).mockReturnValue(undefined);
    renderOverview();
    expect(screen.getByRole('heading', { level: 3, name: 'Calendar' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open calendar' })).not.toBeInTheDocument();
  });

  it('quick stats replaces its placeholder', () => {
    renderOverview();
    expect(screen.getByRole('heading', { level: 3, name: 'Quick stats' })).toBeInTheDocument();
    expect(screen.getByText('No sends yet this week')).toBeInTheDocument();
  });

  it('no zeros while loading', () => {
    vi.mocked(useSessionsSince).mockReturnValue(undefined);
    renderOverview();
    expect(screen.getByRole('heading', { level: 3, name: 'Quick stats' })).toBeInTheDocument();
    expect(screen.queryByText(/sessions/)).not.toBeInTheDocument();
    expect(screen.queryByText('No sends yet this week')).not.toBeInTheDocument();
  });
});
