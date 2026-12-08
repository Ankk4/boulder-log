# Tasks: Calendar and weekly summary

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- Precondition: `overview-quick-stats`, `session-type` and `session-load` are in this branch's base. Reuse `weekStart`, `weekDays`, `sessionMinutes` (`src/utils/weekStats.ts`), `useSessionsSince` (`src/db/index.ts`), `sessionLoad` (`src/utils/load.ts`), `SESSION_TYPES`/`parseSessionType` (`src/utils/sessionTypes.ts`). If any is missing, stop and report.
- No colour literals outside `src/theme/`; marker tint comes from the type's palette key via `theme.palette`. Neutral marker: `text.disabled`.
- No date library (spec constraint). ISO week number: compute from the Thursday of the week (`weekStart` + 3 days), local time.
- No dialogs or popovers for multi-session days (user preference: inline over popups).

## T1 — `weekly` util
- covers: [R4]
- runner: implementer
- allowed files: `src/utils/weekly.ts`, `src/utils/__tests__/weekly.test.ts`
- check: `npx vitest run src/utils/__tests__/weekly.test.ts`
- tests to add: the R4 test names from `spec.md`, plus `isoWeekNumber` for 2026-12-28 (week 53) and 2027-01-04 (week 1).
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Exports: `weekSummary(sessions, weekStart: Date)`, `isoWeekNumber(date: Date): number`, `monthGrid(year, month): Date[][]` (Monday-first weeks covering the month, each 7 local midnights).
  - Sends = problems with `flash || send`. Problems: `session.problems.length`.
  - Pure; no `Date.now()` inside.

## T2 — `SessionCalendar` component
- covers: [R2, R3, R5]
- runner: implementer
- allowed files: `src/components/SessionCalendar.tsx`, `src/components/__tests__/SessionCalendar.test.tsx`
- check: `npx vitest run src/components/__tests__/SessionCalendar.test.tsx`
- tests to add: the R2, R3 and R5 test names from `spec.md`. Pass `sessions` and `now` as props so tests need no db mock; wrap in `MemoryRouter` and assert navigation with a `Routes` stub for `/sessions/:id`.
- parallel-safe: no
- schema-change: no
- depends-on: [T1]
- notes:
  - Props: `sessions: Session[]`, `now: Date`, `month: Date` (any day in the shown month), `onMonthChange?: (month: Date) => void` (absent → no month buttons), `compact?: boolean` (hides week lines; used by T4). The parent owns the month and the query.
  - Grid: CSS grid with 8 columns (week no. + 7 days), cells ≥ 40 px, `minWidth: 0` so 360 px doesn't scroll. Use `role="grid"`-free markup: a `table` with `th scope="col"` for weekday headers is simplest and accessible.
  - Marker: small `Box` with the type letter; untyped → "·" in `text.disabled`. More than 3 → "+n".
  - Multi-session day: tapping toggles an inline list below the grid (links to `/sessions/:id` with time and type label).
  - Each day button gets an `aria-label` such as "3 December, 2 sessions".

## T3 — History layout switch
- covers: [R1]
- runner: implementer
- allowed files: `src/pages/History.tsx`, `src/pages/__tests__/History.test.tsx`
- check: `npx vitest run src/pages/__tests__/History.test.tsx`
- tests to add: the R1 test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T2]
- notes:
  - `useSearchParams`; `ToggleButtonGroup exclusive` "List | Calendar" that ignores a `null` change. Switching back to list removes the `layout` param.
  - History holds `month` state (starts at `now`) and reads `useSessionsSince(min(first grid day of month, weekStart(now) − 7 days))`, so both the grid and the two week lines are covered.
  - Mock `../../db/index` like the other page tests.

## T4 — Overview calendar card
- covers: [R6, R7]
- runner: implementer
- allowed files: `src/pages/Overview.tsx`, `src/pages/__tests__/Overview.test.tsx`
- check: `npx vitest run src/pages/__tests__/Overview.test.tsx`
- tests to add: the R6 test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T2]
- notes:
  - Remove "Calendar" from `PLACEHOLDERS`; the existing placeholder test then expects only "Streak" as "Coming soon". Update that assertion and say so (intended change).
  - Card: `SessionCalendar compact` with `useSessionsSince(<first grid day ISO>)` and an "Open calendar" `Link` (react-router `component={RouterLink}`) to `/history?layout=calendar`.
  - While the hook returns `undefined`, render the card title only (same rule as Quick stats).
