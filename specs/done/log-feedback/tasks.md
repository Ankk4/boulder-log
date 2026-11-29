# Tasks: Log feedback (motion on the Session screen)

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes (all tasks):
- Movement (scale/translate, list motion) is skipped when `useReducedMotion().reduce` is true (`src/hooks/useReducedMotion.ts`). Colour/opacity changes and the border drain stay.
- Don't write the reduced-motion media-query string anywhere in `src/` outside `src/theme/AppThemeProvider.tsx`, comments included (spec Constraints).
- To set `reduce` in a test, wrap in `ReducedMotionContext.Provider` (`src/hooks/ReducedMotionContext.ts`) with `{ pref: 'on', reduce: true, setPref: vi.fn() }`.
- jsdom has no `ResizeObserver`. Any test rendering a component that uses AutoAnimate does `vi.mock('@formkit/auto-animate/react', ...)` returning `[vi.fn(), setEnabledSpy]`. Don't polyfill in `src/setupTests.ts`.

## T1 — `useUndoWindow` hook
- covers: [R1]
- runner: implementer
- allowed files: `src/hooks/useUndoWindow.ts`, `src/hooks/__tests__/useUndoWindow.test.ts`
- check: `npx vitest run src/hooks/__tests__/useUndoWindow.test.ts`
- tests to add: the R1 test names, with `vi.useFakeTimers()` and `renderHook`. The pause test pauses at 2 s, advances 10 s (no expiry), resumes and expires 3 s later.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Suggested API: `useUndoWindow(key: string | null, onExpire: () => void): { pause(): void; resume(): void }`. Also export `UNDO_WINDOW_MS = 5000`.
  - Keep `onExpire` in a ref so a new callback identity doesn't restart the clock; only a key change does.
  - Pattern reference for timers and cleanup: `src/hooks/useIntervalTimer.ts`.

## T2 — InlineNotice: drain border, hold events, close/exit
- covers: [R4, R5]
- runner: implementer
- allowed files: `src/components/InlineNotice.tsx`, `src/components/__tests__/InlineNotice.test.tsx`
- check: `npx vitest run src/components/__tests__/InlineNotice.test.tsx`
- tests to add:
  - "drain runs for the window and pauses": render with a drain of 5000 ms → the drain element has `animation-duration: 5000ms` and `running`; rerender paused → `paused`.
  - "calls onExited after closing": rerender with `open={false}` → `onExited` is called. Under fake timers, advance past the exit.
  - "reports hold on focus and pointer": focus Undo → `onHoldChange(true)`; blur → `false`; pointerenter/leave the same.
  - Existing tests pass unchanged.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Extend the exported `Notice` type with optional fields, so `Session.tsx`/`QuickLog.tsx` spreads keep compiling. Suggested:
    - `open?: boolean` (default `true`), passed to Collapse/Fade `in`.
    - `onExited?: () => void`, passed to Collapse `onExited`.
    - `drain?: { durationMs: number; paused: boolean }`.
    - `onHoldChange?: (held: boolean) => void`.
  - Drain: replace the static `borderLeft` with an absolutely positioned 3 px bar when `drain` is set.
    - Animate it with a CSS keyframe from `scaleY(1)` to `scaleY(0)`, `transform-origin: bottom`, `linear`, `animation-fill-mode: forwards`, and `animation-play-state` from `paused`.
    - It is informational, so it runs under reduce too. Don't gate it on `reduce`.
    - Without `drain`, keep the static border exactly as now.
  - Hold: `onFocus`/`onBlur` on the root, using `relatedTarget` containment so moving focus inside doesn't toggle, plus `onPointerEnter`/`onPointerLeave`.
  - The colour stays from `theme.palette` (no literals; `src/__tests__/theme-usage.test.ts` enforces it).

## T3 — Session-bar count highlight
- covers: [R9]
- runner: implementer
- allowed files: `src/hooks/useCountHighlight.ts`, `src/hooks/__tests__/useCountHighlight.test.ts`, `src/components/ActiveSessionBar.tsx`, `src/components/__tests__/ActiveSessionBar.test.tsx`
- check: `npx vitest run src/hooks/__tests__/useCountHighlight.test.ts src/components/__tests__/ActiveSessionBar.test.tsx`
- tests to add:
  - The hook tests drive changes mid-flow with `rerender`: no keys on mount, a changed key is highlighted, it clears after the timeout, and a new `resetKey` (session id) gives no highlight.
  - The R9 component test names assert `data-highlight="true"` on only the changed count's span.
  - The existing text assertions (e.g. "2 problems · 1 send") still pass.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Suggested hook: `useCountHighlight(counts: Record<string, number>, resetKey: string | undefined): Set<string>`.
  - Call it before the `if (!session) return null` early return (rules of hooks). Pass `session?.id` as `resetKey` and `sessionStats` from `src/utils/sessions.ts` as the counts. Use `{}` when there's no session.
  - Highlight time isn't pinned; keep it under a second.
  - The "navigating between pages" case is covered by "no highlight on mount": ActiveSessionBar stays mounted in Layout, but attempts/flashes appear only on `/session`. A count appearing must not highlight.
  - Render each part as its own `<span>` with the ` · ` separators between them, so `textContent` is unchanged.
  - The highlight is a background/colour tint from the theme (no literals) with a short colour transition. No movement.

## T4 — Add AutoAnimate; History list
- covers: [R10, R11]
- runner: planner
- allowed files: `package.json`, `package-lock.json`, `src/components/PastSessionsList.tsx`, `src/components/__tests__/PastSessionsList.test.tsx`
- check: `node -p "require('./package.json').dependencies['@formkit/auto-animate']"` prints `0.10.2` && `npx vitest run src/components/__tests__/PastSessionsList.test.tsx` && `npm run knip`
- tests to add: "list animation off under reduce". Mock `@formkit/auto-animate/react`, render under a reduce context, and expect `setEnabled` to have been called with `false`. Without reduce, it is called with `true` or not called with `false`.
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes:
  - Install with `npm install --save-exact @formkit/auto-animate@0.10.2` (package.json is protected, hence `runner: planner`). The lockfile must resolve 0.10.2.
  - Use it in this task so knip doesn't flag an unused dependency.
  - Wiring:
    - `const [listRef, setEnabled] = useAutoAnimate<HTMLUListElement>({ disrespectUserMotionPreference: true })`.
    - `useEffect(() => { setEnabled(!reduce); }, [reduce, setEnabled])`.
    - Put the ref on the element whose direct children are the session rows.
  - Run `npm audit --audit-level=moderate` once and report the result.

## T5 — Wire the undo window into Session
- covers: [R2, R3]
- runner: implementer
- allowed files: `src/pages/Session.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/pages/__tests__/Session.test.tsx`
- tests to add:
  - The R2 and R3 test names from `spec.md`. "a new log restarts the window" logs, advances 4 s, logs again, advances 4 s → the notice is still there, and is gone after 1.5 s more.
  - "undo notice is gone after 5 s" also asserts the Undo button is gone and no undo DB call happened.
  - Use `vi.useFakeTimers()` and `act(() => vi.advanceTimersByTime(...))`.
- parallel-safe: no
- schema-change: no
- depends-on: [T1, T2]
- notes:
  - Add a `windowed` flag (or compute one) on `Feedback`. It is true for info + undo, except `{ kind: 'top' }` "Session ended" (R2 exemption).
  - Give each feedback a fresh key per `showFeedback` call (e.g. a counter in a ref, or `newId()` from `src/utils/id.ts`) and pass it to `useUndoWindow` when windowed, `null` otherwise.
  - On expire, set `leaving: true` and hand the notice `open: false`. The notice's `onExited` then does `setFeedback(null)`, guarded so a newer feedback isn't cleared.
  - `noticeFor` adds `drain: { durationMs: UNDO_WINDOW_MS, paused }` and `onHoldChange` (→ `pause`/`resume`, plus a `paused` state for the drain) to windowed notices.
  - `runUndo` keeps its current behaviour.
  - Don't change the delete target here (T6 does).

## T6 — Delete in place
- covers: [R6]
- runner: implementer
- allowed files: `src/pages/Session.tsx`, `src/components/QuickLog.tsx`, `src/pages/__tests__/Session.test.tsx`, `src/components/__tests__/QuickLog.test.tsx`
- check: `npx vitest run src/pages/__tests__/Session.test.tsx src/components/__tests__/QuickLog.test.tsx`
- tests to add: the R6 test names from `spec.md`. The QuickLog test passes a deleted-problem notice with a problem snapshot and asserts the row sits between its sorted neighbours.
- parallel-safe: no
- schema-change: no
- depends-on: [T5]
- notes:
  - Add a feedback target `{ kind: 'deleted'; problem: SessionProblem }` for the delete notice. Save errors keep `{ kind: 'add' }`.
  - Pass QuickLog a `deletedNotice?: Notice & { problem: SessionProblem }`.
  - QuickLog merges the snapshot into the list it sorts (same comparator) and renders the slim row (an `InlineNotice` inside a list item, no card chrome) in place of a card for that id. Skip the snapshot if the live list already contains the id, i.e. after undo.
  - The undo path still uses `insertProblem` from `src/utils/undo.ts`.

## T7 — QuickLog motion: list, badge bump, sent state; end-to-end walk
- covers: [R7, R8, R10, R12]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx`
- tests to add:
  - "list animation off under reduce" (as in T4, for the problem `List`).
  - Existing QuickLog tests keep passing with the AutoAnimate mock added at file top.
- parallel-safe: no
- schema-change: no
- depends-on: [T4, T6]
- notes:
  - List: same `useAutoAnimate` wiring as T4, ref on the MUI `List` (its direct children are the cards and the deleted row).
  - Badge bump (R7): a CSS keyframe scale (≈1 → 1.2 → 1, ~150 ms) on the `attempt-count` box.
    - Restart it per tap by keying the animated inner element on `attemptCount`, so a fresh element restarts the animation and nothing queues.
    - Under `reduce`, render without the animation.
    - Keep `data-testid="attempt-count"` on an element whose text is the count.
  - Sent state (R8): the card `Paper` gets a theme-based success tint when `done`, with a ~200 ms `background-color` transition. Wrap the chip in MUI `Fade` (`in` + `appear`). The theme already handles reduce for Fade.
  - No colour literals (theme-usage test).
  - R12 is manual. After T7, the orchestrator runs `npm start` and walks R12 steps 1–9 at 390×844 (`box-shot` for stills; the motion itself needs a real look). Use Settings → Reduce motion On for step 7.
