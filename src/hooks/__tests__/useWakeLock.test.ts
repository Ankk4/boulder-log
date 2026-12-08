import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWakeLock } from '../useWakeLock';

type Fake = { released: boolean; release: ReturnType<typeof vi.fn<() => Promise<void>>> };

function makeSentinel(): Fake {
  const s: Fake = {
    released: false,
    release: vi.fn<() => Promise<void>>(() => {
      s.released = true;
      return Promise.resolve();
    }),
  };
  return s;
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
}

async function mount(active: boolean) {
  let view!: ReturnType<typeof renderHook<void, { active: boolean }>>;
  await act(async () => {
    view = renderHook(
      ({ active: a }) => {
        useWakeLock(a);
      },
      { initialProps: { active } },
    );
    await Promise.resolve();
  });
  return view;
}

describe('useWakeLock', () => {
  let request: ReturnType<typeof vi.fn<(type: string) => Promise<Fake>>>;
  let sentinels: Fake[];

  beforeEach(() => {
    sentinels = [];
    request = vi.fn<(type: string) => Promise<Fake>>(() => {
      const s = makeSentinel();
      sentinels.push(s);
      return Promise.resolve(s);
    });
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    setVisibility('visible');
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    setVisibility('visible');
  });

  it('requests when enabled', async () => {
    await mount(true);
    expect(request).toHaveBeenCalledWith('screen');
  });

  it('does not request when inactive', async () => {
    await mount(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('releases on end', async () => {
    const view = await mount(true);
    await act(async () => {
      view.rerender({ active: false });
      await Promise.resolve();
    });
    expect(sentinels[0]?.release).toHaveBeenCalled();
  });

  it('releases on unmount', async () => {
    const view = await mount(true);
    view.unmount();
    expect(sentinels[0]?.release).toHaveBeenCalled();
  });

  it('re-acquires on visibility', async () => {
    await mount(true);
    // The browser releases the lock when the page is hidden.
    if (sentinels[0]) sentinels[0].released = true;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not re-request while the lock is held', async () => {
    await mount(true);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('no-op without the API', async () => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    await mount(true);
    expect(request).not.toHaveBeenCalled();
  });

  it('swallows request errors', async () => {
    request.mockRejectedValueOnce(new Error('low battery'));
    await mount(true);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
