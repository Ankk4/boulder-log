# Tasks: Session type

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- The type is a top-level optional field on `Session` (`type?: SessionTypeId`), not part of `PreSessionData`. No Dexie `version()` bump.
- No colour literals outside `src/theme/` (`src/__tests__/theme-usage.test.ts`). The type's colour is a theme palette key (e.g. `'primary' | 'secondary' | 'success' | 'info' | 'warning'`), resolved through `theme.palette` where it's drawn.
- Knip counts test files as entries, so a util used only by its own test is fine until a later task wires it in.

## T1 — `sessionTypes` util and the `Session.type` field
- covers: [R2, R6, R7]
- runner: implementer
- allowed files: `src/utils/sessionTypes.ts`, `src/utils/__tests__/sessionTypes.test.ts`, `src/types/index.ts`
- check: `npx vitest run src/utils/__tests__/sessionTypes.test.ts`
- tests to add: the R2, R6 and R7 test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Suggested exports: `SESSION_TYPES` (readonly array of `{ id, label, letter, color }`), `type SessionTypeId`, `DEFAULT_SESSION_TYPE = 'bouldering'`, `parseSessionType(value: unknown): SessionTypeId | undefined`, `sessionTypeLabel(value: unknown): string` (returns "—" for missing or unknown), `defaultSessionType(sessions: Session[]): SessionTypeId`.
  - Ids: `bouldering`, `training`, `complementary`, `competition`, `active-rest`. Letters must be unique: complementary and competition can't both be "C".
  - `defaultSessionType` picks the session with the latest `startTime` and runs its type through `parseSessionType`; on `undefined` it falls back to the default (R2, R6).

## T2 — Type chips on the check-in, saved on start
- covers: [R1, R3, R8]
- runner: implementer
- allowed files: `src/components/PreSessionForm.tsx`, `src/pages/Session.tsx`, `src/components/__tests__/PreSessionForm.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/components/__tests__/PreSessionForm.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the R1 test names and "saves the session type on start" from `spec.md`. The save test asserts on the object passed to the mocked `db.sessions.add`.
- parallel-safe: no
- schema-change: no
- depends-on: [T1]
- notes:
  - Pass the type into `PreSessionForm` as separate optional props (`sessionType`, `onSessionTypeChange`); render the chip row only when they're given, so the live check-in edit (`changeLiveCheckIn`) doesn't show it.
  - In `Session.tsx`, seed the state from `defaultSessionType` over the sessions it already loads, and set `type` on the new session in `startSession`.
  - Chips: MUI `Chip` with `aria-pressed` (or a `ToggleButtonGroup` with `exclusive` that ignores a `null` change), so one stays selected. Height ≥ 40 px, wrapping at 360 px (spec constraint).

## T3 — Show the type in History rows and on the detail page
- covers: [R3, R4]
- runner: implementer
- allowed files: `src/components/PastSessionsList.tsx`, `src/pages/SessionDetail.tsx`, `src/components/__tests__/PastSessionsList.test.tsx`, `src/pages/__tests__/SessionDetail.test.tsx`
- check: `npx vitest run src/components/__tests__/PastSessionsList.test.tsx src/pages/__tests__/SessionDetail.test.tsx`
- tests to add: the R3 "shows a session without a type" and R4 test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T1]
- notes: Use `sessionTypeLabel` for both places. The row already builds a `parts` list (duration, RPE); add the label there.

## T4 — Type in backup and problems CSV
- covers: [R5]
- runner: implementer
- allowed files: `src/utils/backup.ts`, `src/utils/__tests__/backup.test.ts`
- check: `npx vitest run src/utils/__tests__/backup.test.ts`
- tests to add: the R5 test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T1]
- notes: `buildBackup` copies the sessions table, so the JSON part only needs a test. Add `session_type` to `buildProblemsCsv` after `session_end`, using `parseSessionType(...) ?? ''`, and update the existing header assertion in `backup.test.ts` (an intended change).
