import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useCountHighlight, COUNT_HIGHLIGHT_MS } from '../useCountHighlight';

type Props = { counts: Record<string, number>; resetKey: string | undefined };

describe('useCountHighlight', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = (initial: Props) =>
    renderHook((p: Props) => useCountHighlight(p.counts, p.resetKey), { initialProps: initial });

  it('highlights nothing on mount', () => {
    const { result } = setup({ counts: { a: 1, b: 2 }, resetKey: 's' });
    expect(result.current.size).toBe(0);
  });

  it('highlights only the changed key', () => {
    const { result, rerender } = setup({ counts: { a: 1, b: 2 }, resetKey: 's' });
    rerender({ counts: { a: 1, b: 3 }, resetKey: 's' });
    expect([...result.current]).toEqual(['b']);
  });

  it('clears after the timeout', () => {
    const { result, rerender } = setup({ counts: { a: 1 }, resetKey: 's' });
    rerender({ counts: { a: 2 }, resetKey: 's' });
    expect(result.current.has('a')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(COUNT_HIGHLIGHT_MS + 1);
    });
    expect(result.current.size).toBe(0);
  });

  it('does not highlight a key that newly appears', () => {
    const { result, rerender } = setup({ counts: { a: 1 }, resetKey: 's' });
    rerender({ counts: { a: 1, b: 0 }, resetKey: 's' });
    expect(result.current.size).toBe(0);
  });

  it('does not highlight when resetKey changes', () => {
    const { result, rerender } = setup({ counts: { a: 1 }, resetKey: 's1' });
    rerender({ counts: { a: 5 }, resetKey: 's2' });
    expect(result.current.size).toBe(0);
  });

  it('clears the timer on unmount', () => {
    const { rerender, unmount } = setup({ counts: { a: 1 }, resetKey: 's' });
    rerender({ counts: { a: 2 }, resetKey: 's' });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
