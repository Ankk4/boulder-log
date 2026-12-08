import { render, screen, act, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// The store is module state, so each test imports a fresh copy.
const load = async () => ({
  UpdateBanner: (await import('../UpdateBanner')).default,
  ...(await import('../../utils/appUpdate')),
});

describe('UpdateBanner', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('renders nothing before an update waits', async () => {
    const { UpdateBanner } = await load();
    const { container } = render(<UpdateBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows when an update waits', async () => {
    const { UpdateBanner, setUpdateReady } = await load();
    const apply = vi.fn<() => void>();
    render(<UpdateBanner />);
    act(() => {
      setUpdateReady(apply);
    });
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
    expect(apply).not.toHaveBeenCalled();
  });

  it('deferred while the timer runs', async () => {
    const { UpdateBanner, markBusy, setUpdateReady } = await load();
    render(<UpdateBanner />);
    act(() => {
      setUpdateReady(vi.fn<() => void>());
    });
    const unmarks: (() => void)[] = [];
    act(() => {
      unmarks.push(markBusy());
    });
    expect(screen.queryByRole('button', { name: 'Update' })).not.toBeInTheDocument();
    act(() => {
      unmarks.forEach((u) => {
        u();
      });
    });
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
  });

  it('reloads only on tap', async () => {
    const { UpdateBanner, setUpdateReady } = await load();
    const apply = vi.fn<() => void>();
    render(<UpdateBanner />);
    act(() => {
      setUpdateReady(apply);
    });
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(apply).toHaveBeenCalledTimes(1);
  });
});
