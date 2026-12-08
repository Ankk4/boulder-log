import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RatingPicker from '../RatingPicker';

describe('RatingPicker', () => {
  it('renders the given range', () => {
    render(<RatingPicker label="Rest days" value={null} min={0} max={7} onChange={vi.fn()} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7']);
  });

  it('renders 1 to 10 by default', () => {
    render(<RatingPicker label="RPE" value={null} onChange={vi.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(10);
  });

  it('shows the anchor for the selected value', () => {
    const anchors = { 0: 'Rest', 7: 'Very hard' };
    const { rerender } = render(
      <RatingPicker label="RPE" value={7} min={0} anchors={anchors} onChange={vi.fn()} />,
    );
    expect(screen.getByText('Very hard')).toBeInTheDocument();
    rerender(<RatingPicker label="RPE" value={6} min={0} anchors={anchors} onChange={vi.fn()} />);
    expect(screen.queryByText('Very hard')).not.toBeInTheDocument();
    rerender(
      <RatingPicker label="RPE" value={null} min={0} anchors={anchors} onChange={vi.fn()} />,
    );
    expect(screen.queryByText('Rest')).not.toBeInTheDocument();
  });

  it('clears on re-tap', async () => {
    const onChange = vi.fn<(next: number | null) => void>();
    render(<RatingPicker label="RPE" value={5} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: '5' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
