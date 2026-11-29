import { render, screen, fireEvent, act } from '@testing-library/react';
import { vi, describe, it, expect } from 'vitest';
import InlineNotice from '../InlineNotice';

describe('InlineNotice', () => {
  it('info uses status role', () => {
    render(<InlineNotice message="Attempt logged" severity="info" />);
    expect(screen.getByRole('status')).toHaveTextContent('Attempt logged');
  });

  it('error uses alert role', () => {
    render(<InlineNotice message="Couldn't save. Try again." severity="error" />);
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't save. Try again.");
  });

  it('renders Undo only with onUndo', () => {
    const { rerender } = render(<InlineNotice message="m" severity="info" />);
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    rerender(
      <InlineNotice
        message="m"
        severity="info"
        onUndo={() => {
          /* noop */
        }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it('Undo calls onUndo', () => {
    const onUndo = vi.fn<() => void>();
    render(<InlineNotice message="m" severity="info" onUndo={onUndo} />);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('drain runs for the window and pauses', () => {
    const { rerender } = render(
      <InlineNotice
        message="m"
        severity="info"
        drain={{ key: 'a', durationMs: 5000, paused: false }}
      />,
    );
    const drain = screen.getByTestId('notice-drain');
    expect(drain.style.animationDuration).toBe('5000ms');
    expect(drain.style.animationPlayState).toBe('running');
    rerender(
      <InlineNotice
        message="m"
        severity="info"
        drain={{ key: 'a', durationMs: 5000, paused: true }}
      />,
    );
    expect(screen.getByTestId('notice-drain').style.animationPlayState).toBe('paused');
  });

  it('a new drain key restarts the drain', () => {
    const { rerender } = render(
      <InlineNotice
        message="m"
        severity="info"
        drain={{ key: 'a', durationMs: 5000, paused: false }}
      />,
    );
    const first = screen.getByTestId('notice-drain');
    rerender(
      <InlineNotice
        message="m"
        severity="info"
        drain={{ key: 'a', durationMs: 5000, paused: false }}
      />,
    );
    expect(screen.getByTestId('notice-drain')).toBe(first);
    rerender(
      <InlineNotice
        message="m"
        severity="info"
        drain={{ key: 'b', durationMs: 5000, paused: false }}
      />,
    );
    expect(screen.getByTestId('notice-drain')).not.toBe(first);
  });

  it('has no drain element without a drain', () => {
    render(<InlineNotice message="m" severity="info" />);
    expect(screen.queryByTestId('notice-drain')).not.toBeInTheDocument();
  });

  it('calls onExited after closing', () => {
    vi.useFakeTimers();
    try {
      const onExited = vi.fn<() => void>();
      const { rerender } = render(<InlineNotice message="m" severity="info" onExited={onExited} />);
      expect(onExited).not.toHaveBeenCalled();
      rerender(<InlineNotice message="m" severity="info" open={false} onExited={onExited} />);
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(onExited).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports hold on focus and pointer', () => {
    const onHoldChange = vi.fn<(held: boolean) => void>();
    render(
      <InlineNotice
        message="m"
        severity="info"
        onUndo={vi.fn<() => void>()}
        onHoldChange={onHoldChange}
      />,
    );
    const undo = screen.getByRole('button', { name: 'Undo' });
    act(() => {
      undo.focus();
    });
    expect(onHoldChange).toHaveBeenLastCalledWith(true);
    act(() => {
      undo.blur();
    });
    expect(onHoldChange).toHaveBeenLastCalledWith(false);
    onHoldChange.mockClear();
    const root = screen.getByRole('status');
    fireEvent.pointerEnter(root);
    expect(onHoldChange).toHaveBeenLastCalledWith(true);
    fireEvent.pointerLeave(root);
    expect(onHoldChange).toHaveBeenLastCalledWith(false);
  });
});
