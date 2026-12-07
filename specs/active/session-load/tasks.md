# Tasks: Session load

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- Precondition: `overview-quick-stats` is merged into this branch's base, so `src/utils/weekStats.ts` (`weekStart`) exists. If it doesn't, stop and report; don't write a second week helper.
- Load is derived, never stored (spec constraints). No Dexie `version()` bump.
- No colour literals outside `src/theme/`. R5's line uses plain `text.secondary`, no good/bad colours.

## T1 — `load` util
- covers: [R1, R4]
- runner: implementer
- allowed files: `src/utils/load.ts`, `src/utils/__tests__/load.test.ts`
- check: `npx vitest run src/utils/__tests__/load.test.ts`
- tests to add: the R1 and R4 test names from `spec.md`. Build dates with `new Date(y, m, d, h, min)`; the year-boundary test uses the week of 2026-12-28 → 2027-01-03.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Suggested exports: `loadOf(rpe: number | null | undefined, minutes: number | undefined): number | null` (used by the wrap-up preview), `sessionLoad(session)`, `weeklyLoads(sessions): { weekStart: Date; sessions: number; load: number }[]`, `formatLoad(load, rpe, minutes): string` ("Load <n> (RPE <r> × <m> min)", shared by T3 and T4), `weekComparison(sessions, now): { thisWeek: number; lastWeek: number; percent: number | null } | null` (null before 3 complete weeks with a load).
  - Group with `weekStart(new Date(session.startTime))` from `src/utils/weekStats.ts`; key by the local date, not ms.
  - `percent` is null when last week's load is 0 (avoid ±Infinity).
  - Pure functions: `now` is passed in.

## T2 — CR-10 RPE scale with anchors
- covers: [R6]
- runner: implementer
- allowed files: `src/components/RatingPicker.tsx`, `src/components/PostSessionReview.tsx`, `src/utils/validation.ts`, `src/components/__tests__/RatingPicker.test.tsx`, `src/utils/__tests__/validation.test.ts`
- check: `npx vitest run src/components/__tests__/RatingPicker.test.tsx src/utils/__tests__/validation.test.ts`
- tests to add: the R6 test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Give `RatingPicker` an optional `anchors?: Partial<Record<number, string>>` prop; render the selected value's anchor under the row (`Typography variant="body2" color="text.secondary"`), nothing when unset or unanchored. Keep the anchor map next to the RPE picker in `PostSessionReview.tsx` (or a constant in `src/utils/`, not in a component file: `react-refresh/only-export-components`).
  - The RPE picker passes `min={0}`. Split `sanitizeRating` so RPE clamps 0–10 and energy-after keeps 1–10.
  - Check existing `PostSessionReview`/`Session` tests still pass; if one asserts ten RPE buttons, update it and say so (intended change).

## T3 — Wrap-up: duration override and load preview
- covers: [R2, R3]
- runner: implementer
- allowed files: `src/components/SessionWrapUp.tsx`, `src/pages/Session.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/pages/__tests__/Session.test.tsx`
- tests to add: "wrap-up previews the load" and "duration override changes the saved duration only" from `spec.md`. Drive it mid-flow: open wrap-up, pick RPE, type an override, Save & end, then assert on the mocked `db.sessions.update` call (`duration` is the override; `startTime` untouched; `endTime` is the real end time).
- parallel-safe: no
- schema-change: no
- depends-on: [T1, T2]
- notes:
  - The override is a numeric `TextField` (`inputMode="numeric"`, label "Minutes for load"), empty by default meaning "use elapsed". Validate with `clampNumber` from `src/utils/validation.ts` (1 to the elapsed minutes rounded up is a sensible range; reject empty/NaN by falling back to elapsed).
  - Save & end today computes `duration` with `Math.round(...)` in `Session.tsx` (~line 254); use the override there when set. Undo of Save & end already clears `duration`, so no change is needed there.
  - Preview uses `loadOf(rpe, minutes)` and `formatLoad`; hide it when null.

## T4 — Load on the detail page and week comparison in History
- covers: [R2, R5, R7]
- runner: implementer
- allowed files: `src/pages/SessionDetail.tsx`, `src/components/PastSessionsList.tsx`, `src/pages/__tests__/SessionDetail.test.tsx`, `src/components/__tests__/PastSessionsList.test.tsx`
- check: `npx vitest run src/pages/__tests__/SessionDetail.test.tsx src/components/__tests__/PastSessionsList.test.tsx`
- tests to add: the R2 `SessionDetail` and R5 `PastSessionsList` test names from `spec.md`. Pin "now" with `vi.setSystemTime` or a `now` prop so the week tests are stable.
- parallel-safe: yes
- schema-change: no
- depends-on: [T1]
- notes:
  - Use `sessionLoad` and `formatLoad` from T1.
  - Percent formatting: `+12%` / `−8%` / omit the bracket when `percent` is null.
  - Run the R5 `rg` check before finishing.
