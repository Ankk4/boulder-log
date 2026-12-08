import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, it, expect } from 'vitest';
import PersonalBestsCard from '../PersonalBestsCard';
import type { Bests } from '../../utils/personalBests';

const date = '2025-03-04T10:00:00.000Z';
const renderCard = (bests: Bests) =>
  render(
    <MemoryRouter>
      <PersonalBestsCard bests={bests} />
    </MemoryRouter>,
  );

describe('PersonalBestsCard', () => {
  it('renders nothing without bests', () => {
    const { container } = renderCard({ french: {}, colour: {} });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows only the values that exist, with date and link', () => {
    renderCard({
      french: {
        flash: { grade: '6c', date, sessionId: 'a' },
        send: { grade: '7a', date, sessionId: 'b' },
      },
      colour: {},
    });
    expect(screen.getByRole('heading', { level: 3, name: 'Personal bests' })).toBeInTheDocument();
    const flash = screen.getByRole('link', { name: /French flash: 6c/ });
    expect(flash).toHaveAttribute('href', '/sessions/a');
    expect(flash).toHaveTextContent(new Date(date).toLocaleDateString());
    expect(screen.getByRole('link', { name: /French send: 7a/ })).toHaveAttribute(
      'href',
      '/sessions/b',
    );
    expect(screen.queryByText(/Colour/)).not.toBeInTheDocument();
  });
});
