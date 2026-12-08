import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// The store is module state, so each test imports a fresh copy.
const load = () => import('../appUpdate');

describe('appUpdate store', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('starts not ready and not busy', async () => {
    const { useAppUpdate } = await load();
    const { result } = renderHook(() => useAppUpdate());
    expect(result.current.ready).toBe(false);
    expect(result.current.busy).toBe(false);
  });

  it('notifies subscribers when an update is ready and applies it', async () => {
    const { setUpdateReady, useAppUpdate } = await load();
    const fn = vi.fn<() => void>();
    const { result } = renderHook(() => useAppUpdate());
    act(() => {
      setUpdateReady(fn);
    });
    expect(result.current.ready).toBe(true);
    result.current.apply();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('counts overlapping busy marks and never goes below zero', async () => {
    const { markBusy, useAppUpdate } = await load();
    const { result } = renderHook(() => useAppUpdate());
    const marks: (() => void)[] = [];
    act(() => {
      marks.push(markBusy(), markBusy());
    });
    const [a, b] = marks as [() => void, () => void];
    expect(result.current.busy).toBe(true);
    act(() => {
      a();
    });
    expect(result.current.busy).toBe(true);
    act(() => {
      a();
      b();
      b();
    });
    expect(result.current.busy).toBe(false);
    act(() => {
      markBusy();
    });
    expect(result.current.busy).toBe(true);
  });
});
