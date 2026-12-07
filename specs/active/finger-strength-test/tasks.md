# Tasks: Finger strength test

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- Precondition: `projects` is in this branch's base (schema v3, `fake-indexeddb`, `src/db/__tests__/database.test.ts`). If not, stop and report.
- The disclaimer text (R5) mentions "grade" on purpose; R4's grep only covers `src/utils/strength.ts`, so keep the text in the components, not in that util.
- Inline form, no dialog (user preference).

## T1 — Schema v4: `strengthTests` table
- covers: [R1]
- runner: implementer
- allowed files: `src/types/index.ts`, `src/db/database.ts`, `src/db/__tests__/database.test.ts`
- check: `npx vitest run src/db/__tests__/database.test.ts`
- tests to add: the R1 test names from `spec.md`, following the existing v3 upgrade test (open a plain Dexie with the v3 stores, write rows, reopen with `BoulderLogDatabase`).
- parallel-safe: no
- schema-change: yes
- depends-on: []
- notes: `version(4)` repeats every v3 store and adds `strengthTests: 'id, testedAt'`. Types: `StrengthTest`, `Grip`, `Hands`, `StrengthProtocol = 'max-hang-5s'`.

## T2 — `strength` util
- covers: [R2]
- runner: implementer
- allowed files: `src/utils/strength.ts`, `src/utils/__tests__/strength.test.ts`
- check: `npx vitest run src/utils/__tests__/strength.test.ts`
- tests to add: the R2 test names from `spec.md`, plus `compareToPrevious` cases: same edge/grip/hands → delta; different edge → null.
- parallel-safe: yes
- schema-change: no
- depends-on: [T1]
- notes:
  - Exports: `percentBodyweight(test)`, `compareToPrevious(test, olderTests): { delta: number; since: string } | null` (latest older test with the same `edgeMm`, `grip`, `hands`; delta rounded to one decimal), `STRENGTH_LIMITS` (edge 6–40, bodyweight 20–200, added −100–200).
  - Pure; must not contain the words in R4's grep.

## T3 — Strength test form and list
- covers: [R3, R4, R5]
- runner: implementer
- allowed files: `src/components/StrengthTestForm.tsx`, `src/components/StrengthTestList.tsx`, `src/components/__tests__/StrengthTestForm.test.tsx`, `src/components/__tests__/StrengthTestList.test.tsx`
- check: `npx vitest run src/components/__tests__/StrengthTestForm.test.tsx src/components/__tests__/StrengthTestList.test.tsx`
- tests to add: the R3–R5 test names from `spec.md`, with tests passed in as props (no db mock).
- parallel-safe: no
- schema-change: no
- depends-on: [T2]
- notes:
  - Form props: `lastTest?: StrengthTest`, `onSave(test: Omit<StrengthTest, 'id'>)`, `onCancel()`. Number fields use `inputMode="decimal"` (added load can be negative, so not `numeric`). Errors are inline `helperText` with `error`, as in `WorkoutFormDialog.tsx`.
  - Grip and hands: `ToggleButtonGroup exclusive`, buttons ≥ 40 px.
  - List: newest first; "+4.2 %BW since 3 Nov" from `compareToPrevious`; nothing when null.
  - Disclaimer: one `Typography variant="body2" color="text.secondary"` in both components.

## T4 — Strength tests section on the Timer tab, and backup
- covers: [R6, R7, R8]
- runner: implementer
- allowed files: `src/pages/Workouts.tsx`, `src/db/index.ts`, `src/utils/backup.ts`, `src/utils/exportActions.ts`, `src/pages/__tests__/Workouts.test.tsx`, `src/utils/__tests__/backup.test.ts`, `src/utils/__tests__/exportActions.test.ts`
- check: `npx vitest run src/pages/__tests__/Workouts.test.tsx src/utils/__tests__/backup.test.ts src/utils/__tests__/exportActions.test.ts`
- tests to add: "backup includes strength tests" from `spec.md`; in `Workouts.test.tsx`, "logs a strength test" (open the form, fill it, save → `db.strengthTests.add` called with the raw values and an ISO `testedAt`). Add `useStrengthTests` and `strengthTests.add`/`toArray` to the db mocks.
- parallel-safe: no
- schema-change: no
- depends-on: [T3]
- notes:
  - Hook: `useStrengthTests()` → `useLiveQuery(() => db.strengthTests.orderBy('testedAt').reverse().toArray())`.
  - Section heading "Strength tests" (`Typography variant="h6" component="h3"`, like the other Workouts sections), placed after the workout list.
  - Backup: add `strengthTests` to `BackupTables` and the export read, keeping `version: 1`.
