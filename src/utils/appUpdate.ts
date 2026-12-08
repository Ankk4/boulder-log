import { useSyncExternalStore } from 'react';

interface UpdateState {
  ready: boolean;
  busy: boolean;
}

let apply: () => void = () => undefined;
let busyCount = 0;
let state: UpdateState = { ready: false, busy: false };
const listeners = new Set<() => void>();

const update = (next: Partial<UpdateState>) => {
  const merged = { ...state, ...next };
  if (merged.ready === state.ready && merged.busy === state.busy) return;
  state = merged;
  listeners.forEach((l) => {
    l();
  });
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => state;

export const setUpdateReady = (fn: () => void) => {
  apply = fn;
  update({ ready: true });
};

export const markBusy = (): (() => void) => {
  busyCount += 1;
  update({ busy: true });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    busyCount = Math.max(0, busyCount - 1);
    update({ busy: busyCount > 0 });
  };
};

export const useAppUpdate = () => {
  const s = useSyncExternalStore(subscribe, getSnapshot);
  return {
    ready: s.ready,
    busy: s.busy,
    apply: () => {
      apply();
    },
  };
};
