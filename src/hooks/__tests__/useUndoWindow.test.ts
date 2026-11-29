import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNDO_WINDOW_MS, useUndoWindow } from '../useUndoWindow';

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('useUndoWindow', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('expires after 5 s', () => {
    const onExpire = vi.fn();
    renderHook(() => useUndoWindow('a', onExpire));
    advance(UNDO_WINDOW_MS - 1);
    expect(onExpire).not.toHaveBeenCalled();
    advance(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('pause holds the remaining time', () => {
    const onExpire = vi.fn();
    const { result } = renderHook(() => useUndoWindow('a', onExpire));
    advance(2000);
    act(() => {
      result.current.pause();
    });
    advance(10000);
    expect(onExpire).not.toHaveBeenCalled();
    act(() => {
      result.current.resume();
    });
    advance(2999);
    expect(onExpire).not.toHaveBeenCalled();
    advance(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('new key restarts the window', () => {
    const onExpire = vi.fn();
    const { rerender } = renderHook(({ k }) => useUndoWindow(k, onExpire), {
      initialProps: { k: 'a' },
    });
    advance(4000);
    rerender({ k: 'b' });
    advance(4000);
    expect(onExpire).not.toHaveBeenCalled();
    advance(1000);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('a new callback identity does not restart the clock', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ cb }) => useUndoWindow('a', cb), {
      initialProps: { cb: first },
    });
    advance(4000);
    rerender({ cb: second });
    advance(1000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('null key never expires', () => {
    const onExpire = vi.fn();
    renderHook(() => useUndoWindow(null, onExpire));
    advance(60000);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('clears timers on unmount', () => {
    const onExpire = vi.fn();
    const { unmount } = renderHook(() => useUndoWindow('a', onExpire));
    unmount();
    advance(10000);
    expect(onExpire).not.toHaveBeenCalled();
  });
});
