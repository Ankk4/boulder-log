# Tasks: Iterate problem UI

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

## T1 — Grade picker: French grade and colour are mutually exclusive
- covers: [R1]
- runner: implementer
- allowed files: `src/components/GradePicker.tsx`, `src/components/__tests__/GradePicker.test.tsx`
- check: `npx vitest run src/components/__tests__/GradePicker.test.tsx`
- tests to add: "picking a French grade clears the colour", "picking a colour clears the French grade" (assert the other `on…Change` is called with `''`; existing deselect tests stay green)
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes: Keep the props API unchanged; the picker calls both callbacks on select. Deselecting a chip must not call the other callback.

## T2 — QuickLog cards: one-grade add, newest first, count by title, outlined/filled buttons, sent labels, add bar surface
- covers: [R2, R3, R4, R5, R6, R7, R8, R13, R14]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the R2–R8 test names from `spec.md`. Update the existing `Attempt (n)` assertions to the R5 count (say so in the report; intended behaviour change). Update "dialog preselects the last grades" only if it breaks.
- parallel-safe: no
- schema-change: no
- depends-on: [T1]
- notes:
  - R2: `lastUsedGrades` in `src/utils/problemDefaults.ts` returns both; in `openDialog` drop the colour when a French grade is present. Don't change `lastUsedGrades`.
  - R3: also guard in `handleAddProblem` (clear `colorGrade` when `frenchGrade` is set) so the rule holds even if the picker changes.
  - R4: sort a copy (`[...problems].sort(...)` by `createdAt` desc); don't mutate the prop.
  - R7: show the label when `problem.flash || problem.send`; `Flashed` wins if both are set. Keep `data-testid="attempt-button"` / `"send-button"` on active cards.
  - R8: the `problemNotice?.problemId === problem.id` render must stay outside the active-only branch.
  - R13: the sticky `Stack` currently uses `bgcolor: 'background.default'`; it sits inside the Session `Paper`. Dark-mode MUI Paper adds an elevation `backgroundImage`, so match that surface (e.g. inherit), then verify with `box-shot` at `390x844` and desktop width. Report what you saw.
  - R14: compact = no button row; keep min 48px touch target only for interactive elements.
  - Don't add the delete button here (T3).

## T3 — Quick delete with inline undo
- covers: [R9, R10, R11, R12]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`, `src/pages/Session.tsx`, `src/pages/__tests__/Session.test.tsx`, `src/utils/undo.ts`, `src/utils/__tests__/undo.test.ts`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx src/pages/__tests__/Session.test.tsx src/utils/__tests__/undo.test.ts`
- tests to add: the R9–R12 test names from `spec.md`.
- parallel-safe: no
- schema-change: no
- depends-on: [T2]
- notes:
  - R9: add required prop `onDeleteProblem: (problemId: string) => void` to QuickLog and wire it in `Session.tsx` in the same task (typecheck and knip fail otherwise). Use an MUI `IconButton` with `DeleteOutline` from `@mui/icons-material`, `aria-label={`Delete ${problem.name}`}`, at least 48×48.
  - R10: follow the `handleAddProblem` / `handleAddAttempt` pattern in `Session.tsx`: read the problem's attempts via `db.attempts.where('problemId').equals(id).toArray()`, delete them (`db.attempts.delete` per id, or `bulkDelete`), `db.problems.delete`, then `db.sessions.put` with `removeProblem` from `src/utils/undo.ts`. Feedback goes to `showFeedback({ kind: 'add' }, 'Problem deleted', 'info', undo)`.
  - R11: add `insertProblem(problems, problem, index)` to `src/utils/undo.ts` (clamp index to the list length). Undo re-adds the problem and its attempts (`db.problems.add`/`put`, `db.attempts.add`/`bulkAdd`) and updates the session from a fresh `db.sessions.get`, like the existing undos.
  - R12: on error call `showSaveError({ kind: 'add' })`.
  - The Session test `mockDb` lacks any `bulk*` methods you choose to use; add them to the mock with typed `vi.fn<typeof db.attempts.bulkAdd>()` like the others.
  - Don't add a db-layer method in `src/db/database.ts` (no tests exist there and Dexie is mocked).

## T4 — Button and label polish (revised R5, R6, R7)
- covers: [R5, R6, R7, R14]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the revised R5–R7 test names from `spec.md`. Replace "shows the attempt count by the title" with the two R5 tests (intended behaviour change; say so). Update the Session `it.each` label assertion from `Sent ✓` to `Sent`.
- parallel-safe: no
- schema-change: no
- depends-on: [T3]
- notes:
  - Added after the user reviewed T2 in the app (screenshot `.shots/20261128-054108.png`): the grey outlined Attempt looked disabled and the count by the title floated.
  - R5 badge: a small pill at the right end of the Attempt button (e.g. a `Box` or MUI `Chip size="small"` as `endIcon`), not MUI `Badge` overlapping the corner. Give it an accessible name so the button reads e.g. `Attempt, 5 attempts` (use `aria-label` on the button); keep `data-testid="attempt-button"`.
  - R6: `variant="outlined" color="primary"` for Attempt, `variant="contained" color="success"` for Send. Delete `IconButton` gets `sx={{ color: 'text.secondary' }}`.
  - R7: MUI `Chip size="small" color="success"` with `CheckIcon` / `StarIcon` from `@mui/icons-material` (check the names exist). Keep it on the title row before the delete icon; the title keeps `noWrap` and shrinks.
  - The R8 notice and R9 delete button must stay on done cards.
