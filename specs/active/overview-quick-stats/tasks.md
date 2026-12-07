# Tasks: Overview quick stats

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- No colour literals outside `src/theme/` (`src/__tests__/theme-usage.test.ts`). Use `theme.palette` (e.g. `primary.main` for bars, `text.disabled`/`divider` for the empty-day tick, `text.secondary` for usual).
- Don't write the reduced-motion media-query string anywhere in `src/` (motion-is-lotion rule). No animation is needed here.
- Knip counts test files as entries, so a component or util used only by its own test is fine until T3 wires it in. A new export used nowhere is not fine (e.g. a db hook with no test and no caller), which is why the hook lands in T3.

## T1 — `weekStats` util
- covers: [R1, R2, R3, R4, R5]
- runner: implementer
- allowed files: `src/utils/weekStats.ts`, `src/utils/__tests__/weekStats.test.ts`
- check: `npx vitest run src/utils/__tests__/weekStats.test.ts`
- tests to add:
  - The R1–R5 test names from `spec.md`.
  - Build local dates with `new Date(y, m, d, h, min)`.
  - For the DST test, pick the EU last-Sunday-of-March week and assert 7 days with correct dates. It must pass whatever TZ the runner uses, so assert calendar dates (`getDate()`), not millisecond gaps.
  - The R4 example `[0, 2, 3, 3, 4, 5]` → `{ low: 2, high: 4 }`.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Suggested exports (keep only what T2/T3 use plus what the tests need):
    - `weekStart(now: Date): Date` (local Monday 00:00).
    - `weekDays(start: Date): Date[]` (7 local midnights via `setDate(+1)`).
    - `sessionMinutes(session, now): number`.
    - `weekStats(sessions, now): { days: { date: Date; minutes: number }[]; sessions; sends; flashes; hardest: { grade: string; scale: 'french' | 'colour' } | null; usualSessions: Range | null; usualSends: Range | null }`.
    - `formatMinutes(minutes): string`.
    - `type Range = { low: number; high: number }`.
  - Grade order: index in `frenchGrades` / `colorGrades` (by `.name`) from `src/utils/grades.ts`; `indexOf === -1` means unknown, so ignore it.
  - Nearest-rank percentile: sort ascending, take the value at index `ceil(p * n) − 1`.
  - Past weeks (R4) are computed from `weekStart(now)` stepping back 7 calendar days at a time, again with `setDate`, not ms.
  - Pure functions only: no `Date.now()` inside, `now` is always passed in.

## T2 — `WeekBars` component
- covers: [R8, R10]
- runner: implementer
- allowed files: `src/components/WeekBars.tsx`, `src/components/__tests__/WeekBars.test.tsx`
- check: `npx vitest run src/components/__tests__/WeekBars.test.tsx`
- tests to add:
  - The R8 and R10 test names from `spec.md`.
  - Proportionality: give days of 30 and 120 minutes (above the minimum scale) and assert the bars' heights (inline style or `data-minutes` plus a percentage height) keep the 1:4 ratio.
  - "marks today": the today label has `fontWeight` bold or an underline, plus `aria-current="date"`.
- parallel-safe: no
- schema-change: no
- depends-on: [T1]
- notes:
  - Props: `days: { date: Date; minutes: number }[]` and `today: Date`. Don't hardcode 7, since a month reuses it later (spec R5 and Out of scope).
  - Day letters come from `date.toLocaleDateString(undefined, { weekday: 'narrow' })`. The labels under the bars use `formatMinutes` from `src/utils/weekStats.ts`.
  - Scale: `max(largest day, MIN_SCALE_MINUTES)`, with the constant chosen by you (spec R8 leaves it to manual review). Heights are a percentage of a fixed-height track, which starts at zero.
  - Accessibility (R10): the wrapper is `role="img"` with an `aria-label` summary. The visually hidden `<table>` reuses the clip pattern in `src/components/ActiveSessionBar.tsx`. The visual columns are `aria-hidden`.

## T3 — QuickStatsCard, sessions hook, Overview wiring; end-to-end walk
- covers: [R6, R7, R9, R11, R12]
- runner: implementer
- allowed files: `src/components/QuickStatsCard.tsx`, `src/components/__tests__/QuickStatsCard.test.tsx`, `src/db/index.ts`, `src/pages/Overview.tsx`, `src/pages/__tests__/Overview.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickStatsCard.test.tsx src/pages/__tests__/Overview.test.tsx`
- tests to add:
  - The R7, R9 and R11 test names from `spec.md`.
  - R11 uses `vi.useFakeTimers()` + `vi.setSystemTime(<Sunday 23:59:30 local>)` with a session that day, advances 60 s, and asserts the strip shows the new week (Monday empty, the old Sunday gone) without remounting.
  - "active session bar grows" advances a minute and asserts the today label changes.
  - Both test files `vi.mock('../../db/index', ...)` with the new hook as a `vi.fn`, the same way `Overview.test.tsx` already mocks `useCurrentSession`. Add the new hook to that existing mock.
- parallel-safe: no
- schema-change: no
- depends-on: [T1, T2]
- notes:
  - Hook (R6) in `src/db/index.ts`: `useSessionsSince(iso: string)` → `useLiveQuery(() => db.sessions.where('startTime').aboveOrEqual(iso).toArray(), [iso])`.
  - `QuickStatsCard` holds `now` state, refreshed every 60 s with `setInterval` (pattern: `src/components/ActiveSessionBar.tsx`). It passes `since` = 8 weeks before `weekStart(now)` as `toISOString()`, and memoises `weekStats(sessions, new Date(now))`.
  - While the hook returns `undefined`, render the title only (R7).
  - Use the card look of the existing placeholders (`Paper sx={{ p: 2 }}`, `Typography variant="h6" component="h3"` titled "Quick stats").
  - In `Overview.tsx`, drop 'Quick stats' from `PLACEHOLDERS` and render `<QuickStatsCard />` after the placeholders, in the same position as today.
  - Numbers: bold the count (e.g. `<Box component="strong">`). Usual uses `color="text.secondary"`.
  - R12 is manual. After T3, the orchestrator runs `npm start` and walks R12 at 390×844 in both themes (`box-shot` for stills; seed sessions through the app).
