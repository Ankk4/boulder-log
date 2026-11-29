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

## T5 — Tonal outlined buttons in the theme
- covers: [R15]
- runner: implementer
- allowed files: `src/theme/theme.ts`, `src/theme/__tests__/theme.test.ts`
- check: `npx vitest run src/theme/__tests__/theme.test.ts`
- tests to add: "outlined primary buttons get a tonal fill" (assert the override exists for both modes, e.g. via `createAppTheme(mode).components.MuiButton` variants or by rendering an outlined Button and checking the computed style is not transparent).
- parallel-safe: yes
- schema-change: no
- depends-on: [T4]
- notes:
  - Added after the user's second screenshot (`.shots/20261128-055344.png`): dark primary is `#A9B4BC` and MUI's outlined border is 50% alpha, so Attempt and Check-in read as disabled.
  - Use `components.MuiButton.styleOverrides` or `variants` scoped to `variant: 'outlined', color: 'primary'`: background `alpha(primary.main, ~0.12–0.16)`, hover a bit stronger, `borderColor: primary.main`, `color: text.primary`. Keep the disabled state looking disabled (don't override `.Mui-disabled`).
  - Don't change the brand colours in `brand.ts`.

## T6 — One-row card header
- covers: [R5, R7, R16]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the R16 test names and "a sent chip shows the attempt count" from `spec.md`. Replace "a done card shows the count in the grade line" and update `Color: …` text assertions (intended behaviour change; say so). Session label assertions match `Sent` by regex if the chip text becomes `Sent · N`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T4]
- notes:
  - Swatch: reuse `colorGrades` from `src/utils/grades.ts` (add a small exported lookup there only if needed, with a test in `src/utils/__tests__/` — then add those two files to this task's report as a deviation; prefer an inline `find`). Match the GradePicker swatch look (rounded square, `text.secondary` border), ~14px. Give it `aria-hidden` and keep the range as text.
  - Row order: name (`noWrap`, flex 1, minWidth 0), grade (flexShrink 0), chip, delete. Remove the second Typography line entirely.
  - Drop `color="primary"` from Attempt only if T5's override makes it redundant; leaving it is fine.

## T7 — Flashed star colour and header alignment
- covers: [R17, R18]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx`
- tests to add: the R17 and R18 test names from `spec.md`.
- parallel-safe: no
- schema-change: no
- depends-on: [T5, T6]
- notes:
  - Added after the user's third screenshot (`.shots/20261128-060724.png`): grades floated right next to chips of different widths, so they didn't line up.
  - R17: set the Chip's icon colour via `sx={{ '& .MuiChip-icon': { color: 'secondary.main' } }}` (MUI sets the filled chip icon colour itself, so a plain `color` prop on the icon may lose; check it wins). Test can assert the sx/class or the icon's `color` style; pick what's not brittle.
  - R18: two inner Stacks: left `{ flex: 1, minWidth: 0 }` with name (`noWrap`, `minWidth: 0`) then grade (`flexShrink: 0`); right `{ flexShrink: 0 }` with chip then delete. `alignItems: 'center'` on all rows. The test asserts DOM grouping (grade and name share a parent; chip and delete share another), not pixels.
  - Problem order is unchanged (R4).

## T8 — Active-then-completed order, grade before name
- covers: [R4, R18]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/components/__tests__/QuickLog.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the two new R4 test names, and rename/update "the grade follows the name and the chip sits with delete" to the R18 name, asserting the grade element comes before the name in DOM order (intended behaviour change; say so).
- parallel-safe: no
- schema-change: no
- depends-on: [T7]
- notes:
  - User's direction after T7: newest added on top, completed sink to the bottom, completed also newest-first by `createdAt`.
  - R4: one comparator on a copy: `done` (flash || send) ascending, then `createdAt` desc. Don't mutate the prop. Existing R4 tests should still pass where all problems are active; check any Session tests that rely on card order.
  - R18: swap order inside the left group: grade group (`flexShrink: 0`) first, then name (`noWrap`, `minWidth: 0`). Keep the right group unchanged.
