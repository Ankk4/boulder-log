# Tasks: Projects

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- `src/setupTests.ts` mocks `dexie` globally, so a real upgrade test needs `fake-indexeddb` (T1) and `vi.unmock('dexie')` at the top of `src/db/__tests__/database.test.ts`. If unmocking doesn't give a real Dexie, stop and report; don't edit `setupTests.ts` to weaken the global mock.
- Inline notices only, no dialogs for confirmation or undo (user preference). Reuse `InlineNotice` and the undo window (`src/hooks/useUndoWindow.ts`) the way `Session.tsx` does.
- No colour literals outside `src/theme/`.

## T1 — Add `fake-indexeddb` dev dependency
- covers: [R1]
- runner: planner
- allowed files: `package.json`, `package-lock.json`
- check: `npm ls fake-indexeddb`
- tests to add: none (T2 uses it).
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes: `npm i -D fake-indexeddb@<exact>` with a release at least two weeks old (check `npm view fake-indexeddb time`). Knip will flag it as unused until T2 imports it; commit T1 and T2 back to back, or fold T1 into T2's commit.

## T2 — Schema v3: `projects` table and `problems.projectId`
- covers: [R1]
- runner: implementer
- allowed files: `src/types/index.ts`, `src/db/database.ts`, `src/db/__tests__/database.test.ts`
- check: `npx vitest run src/db/__tests__/database.test.ts`
- tests to add: the R1 test names from `spec.md`. "v3 upgrade keeps v2 data": open a plain `Dexie('boulderLog')` declaring only the v2 stores, add a session, problem and interval workout, close it, then open `BoulderLogDatabase` and assert the rows are still there and `db.projects` is empty. Use `import 'fake-indexeddb/auto'` and delete the database in `afterEach`.
- parallel-safe: no
- schema-change: yes
- depends-on: [T1]
- notes:
  - `version(3)` repeats every v2 store and adds `projects: 'id, status, updatedAt'` and `projectId` to the `problems` index list. No `upgrade()` callback is needed (no data rewrite).
  - Types: `ProjectStatus`, `Project`, and `projectId?: string` on `SessionProblem`.

## T3 — `projects` util
- covers: [R5]
- runner: implementer
- allowed files: `src/utils/projects.ts`, `src/utils/__tests__/projects.test.ts`
- check: `npx vitest run src/utils/__tests__/projects.test.ts`
- tests to add: the R5 util test names from `spec.md`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T2]
- notes:
  - `projectStats(project, problems)` filters by `projectId`; sessions = distinct `sessionId`s, ordered by `createdAt`. Attempts = sum of `problem.attempts.length` (the `attempts` array on the problem, as `QuickLog` counts it).
  - `sessionsToSend` is null when no linked problem has `flash || send`.
  - Also export `formatProjectStats(stats)` for the R5 strings, and `STATUS_ORDER = ['projecting', 'wishlist', 'sent', 'shelved']` for grouping.

## T4 — Projects page
- covers: [R2, R5]
- runner: implementer
- allowed files: `src/pages/Projects.tsx`, `src/App.tsx`, `src/db/index.ts`, `src/pages/__tests__/Projects.test.tsx`
- check: `npx vitest run src/pages/__tests__/Projects.test.tsx`
- tests to add: the R2 test names and "shows sessions to send" from `spec.md`. Mock `../../db/index` like `SessionDetail.test.tsx` does.
- parallel-safe: no
- schema-change: no
- depends-on: [T3]
- notes:
  - Hooks in `src/db/index.ts`: `useProjects()` (all, live) and `useProjectProblems()` (`db.problems.where('projectId').above('')`, live) for the stats.
  - Add/edit: an inline form at the top of the page (name, `GradePicker` for both scales, optional gym and notes, validated with `sanitizeProblemName` / `sanitizeGrade` / `sanitizeNotes` from `src/utils/validation.ts`). Status: a `Select` on each row.
  - Delete: in a Dexie transaction, delete the project and `modify` its problems to remove `projectId`; keep both for undo, which puts them back.
  - Route `/projects` in `App.tsx`. `getNavIndex` returns `false` for it, which is fine.

## T5 — Log a project from QuickLog; mark it sent
- covers: [R3, R4]
- runner: implementer
- allowed files: `src/components/QuickLog.tsx`, `src/pages/Session.tsx`, `src/components/__tests__/QuickLog.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/components/__tests__/QuickLog.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the R3 and R4 test names from `spec.md`. "marks a project sent and undoes it" drives the flow: send the linked problem, tap "Mark project sent", assert `db.projects.update(id, { status: 'sent', … })`, tap Undo, assert the previous status is written back.
- parallel-safe: no
- schema-change: no
- depends-on: [T4]
- notes:
  - QuickLog gets `projects: Project[]` (open ones) and `onMarkProjectSent(projectId)` props; `Session.tsx` supplies them via `useProjects()` and does the db writes and `showFeedback(..., undo)`.
  - "Log a project" = an `Autocomplete` over the open projects at the top of the add dialog. Picking one fills name and grades and carries `projectId` through `onAddProblem`; `Session.tsx` then sets a wishlist project to projecting.
  - Already logged this session: find the row by `projectId`, close the dialog, `scrollIntoView` + focus the row (respect reduced motion the way the existing scroll code does, ~line 67).

## T6 — Projects in the JSON backup
- covers: [R6]
- runner: implementer
- allowed files: `src/utils/backup.ts`, `src/utils/exportActions.ts`, `src/utils/__tests__/backup.test.ts`, `src/utils/__tests__/exportActions.test.ts`
- check: `npx vitest run src/utils/__tests__/backup.test.ts src/utils/__tests__/exportActions.test.ts`
- tests to add: "backup includes projects" from `spec.md`; extend the existing export test's db mock with `projects.toArray`.
- parallel-safe: yes
- schema-change: no
- depends-on: [T2]
- notes: Add `projects: Project[]` to `BackupTables`; keep `version: 1` (additive field).

## T7 — Projects card on Overview
- covers: [R7, R8]
- runner: implementer
- allowed files: `src/components/ProjectsCard.tsx`, `src/pages/Overview.tsx`, `src/components/__tests__/ProjectsCard.test.tsx`, `src/pages/__tests__/Overview.test.tsx`
- check: `npx vitest run src/components/__tests__/ProjectsCard.test.tsx src/pages/__tests__/Overview.test.tsx`
- tests to add: the R7 test names from `spec.md` (in `Overview.test.tsx`); add `useProjects` to its db mock.
- parallel-safe: yes
- schema-change: no
- depends-on: [T4]
- notes: Card lists `status === 'projecting'` sorted by `updatedAt` desc, max 5, each with grade; footer `Button component={RouterLink} to="/projects"`. Hidden while the hook returns `undefined`.
