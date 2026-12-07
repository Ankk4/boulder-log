import { render, screen } from '@testing-library/react';
import StrengthTestList from '../StrengthTestList';
import type { StrengthTest } from '../../types';

const make = (over: Partial<StrengthTest>): StrengthTest => ({
  id: 'x',
  testedAt: '2026-11-03T12:00:00.000Z',
  protocol: 'max-hang-5s',
  edgeMm: 20,
  grip: 'half-crimp',
  bodyweightKg: 70,
  addedKg: 20,
  hands: 'two',
  ...over,
});

describe('StrengthTestList', () => {
  it('compares like with like', () => {
    render(
      <StrengthTestList
        tests={[
          make({ id: 'old' }),
          make({ id: 'new', testedAt: '2026-12-01T12:00:00.000Z', addedKg: 23 }),
        ]}
      />,
    );
    expect(screen.getByText(/\+4\.3 %BW since 3 Nov/)).toBeInTheDocument();
    expect(screen.getByText(/132\.9 %BW/)).toBeInTheDocument();
  });

  it('does not compare different edges', () => {
    render(
      <StrengthTestList
        tests={[
          make({ id: 'old' }),
          make({ id: 'new', testedAt: '2026-12-01T12:00:00.000Z', edgeMm: 15 }),
        ]}
      />,
    );
    expect(screen.queryByText(/since/)).not.toBeInTheDocument();
  });

  it('lists newest first', () => {
    render(
      <StrengthTestList
        tests={[
          make({ id: 'old' }),
          make({ id: 'new', testedAt: '2026-12-01T12:00:00.000Z', edgeMm: 15 }),
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('1 Dec');
    expect(items[1]).toHaveTextContent('3 Nov');
  });

  it('shows no grade estimate', () => {
    const { container } = render(<StrengthTestList tests={[make({ id: 'a' })]} />);
    expect(container.textContent).not.toMatch(/\b[5-9][abc]\+?/);
  });

  it('shows the indicative note', () => {
    render(<StrengthTestList tests={[]} />);
    expect(
      screen.getByText(
        "Indicative only. Finger strength relates to grade but doesn't predict it. Not medical advice.",
      ),
    ).toBeInTheDocument();
  });
});
