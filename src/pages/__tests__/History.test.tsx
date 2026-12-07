import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { Session } from '../../types';
import { useSessionsSince } from '../../db/index';
import History from '../History';

vi.mock('../../components/PastSessionsList', () => ({
  default: () => <div>PastSessionsList stub</div>,
}));
vi.mock('../../components/DataCard', () => ({ default: () => <div>DataCard stub</div> }));
vi.mock('../../components/SessionCalendar', () => ({
  default: ({ sessions }: { sessions: Session[] }) => (
    <div>SessionCalendar stub {String(sessions.length)}</div>
  ),
}));
vi.mock('../../db/index', () => ({
  useSessionsSince: vi.fn<typeof useSessionsSince>(),
}));

function Search() {
  return <div data-testid="search">{useLocation().search}</div>;
}

const renderAt = (url = '/history') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <History />
      <Search />
    </MemoryRouter>,
  );

describe('History', () => {
  beforeEach(() => {
    vi.mocked(useSessionsSince).mockReturnValue([]);
  });

  it('shows the heading and past sessions', () => {
    renderAt();
    expect(screen.getByRole('heading', { name: 'History' })).toBeInTheDocument();
    expect(screen.getByText('PastSessionsList stub')).toBeInTheDocument();
  });

  it('has no back button', () => {
    renderAt();
    expect(screen.queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
  });

  it('does not show the data card', () => {
    renderAt();
    expect(screen.queryByText('DataCard stub')).not.toBeInTheDocument();
  });

  it('list is the default', () => {
    renderAt();
    expect(screen.getByText('PastSessionsList stub')).toBeInTheDocument();
    expect(screen.queryByText(/SessionCalendar stub/)).not.toBeInTheDocument();
  });

  it('unknown layout shows the list', () => {
    renderAt('/history?layout=bogus');
    expect(screen.getByText('PastSessionsList stub')).toBeInTheDocument();
  });

  it('calendar layout follows the query', () => {
    renderAt('/history?layout=calendar');
    expect(screen.getByText('SessionCalendar stub 0')).toBeInTheDocument();
    expect(screen.queryByText('PastSessionsList stub')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Calendar' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('renders nothing for the calendar while sessions load', () => {
    vi.mocked(useSessionsSince).mockReturnValue(undefined);
    renderAt('/history?layout=calendar');
    expect(screen.queryByText(/SessionCalendar stub/)).not.toBeInTheDocument();
  });

  it('switching layouts updates the query', async () => {
    const user = userEvent.setup();
    renderAt();
    await user.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getByTestId('search')).toHaveTextContent('?layout=calendar');
    expect(screen.getByText('SessionCalendar stub 0')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(screen.getByText('SessionCalendar stub 0')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'List' }));
    expect(screen.getByTestId('search')).toHaveTextContent('');
    expect(screen.getByText('PastSessionsList stub')).toBeInTheDocument();
  });
});
