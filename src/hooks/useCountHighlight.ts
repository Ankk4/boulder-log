import { useEffect, useRef, useState } from 'react';

export const COUNT_HIGHLIGHT_MS = 700;

const EMPTY: ReadonlySet<string> = new Set<string>();

/**
 * Returns the keys whose count changed since the last render, for a short time.
 * Nothing is highlighted on mount, when a key first appears, or when `resetKey` changes.
 */
export function useCountHighlight(
  counts: Record<string, number>,
  resetKey: string | undefined,
): ReadonlySet<string> {
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(EMPTY);
  const prev = useRef<{ resetKey: string | undefined; counts: Record<string, number> } | null>(
    null,
  );
  const signature = JSON.stringify(counts);

  useEffect(() => {
    const current = JSON.parse(signature) as Record<string, number>;
    const last = prev.current;
    prev.current = { resetKey, counts: current };
    if (last === null || last.resetKey !== resetKey) {
      setHighlighted(EMPTY);
      return;
    }
    const changed = Object.keys(current).filter(
      (k) => k in last.counts && last.counts[k] !== current[k],
    );
    if (changed.length === 0) return;
    setHighlighted(new Set(changed));
    const id = setTimeout(() => {
      setHighlighted(EMPTY);
    }, COUNT_HIGHLIGHT_MS);
    return () => {
      clearTimeout(id);
    };
  }, [signature, resetKey]);

  return highlighted;
}
