# Tasks: Personal bests

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- Read problems from the `problems` table (`db.problems`), not `session.problems`. Date of a PB = the problem's `createdAt`; session = its `sessionId`.
- Text only: no confetti, sound, badge or colour literal (spec constraint; `src/__tests__/theme-usage.test.ts`).

## T1 — `personalBests` util
- covers: [R1, R2, R3]
- runner: implementer
- allowed files: `src/utils/personalBests.ts`, `src/utils/__tests__/personalBests.test.ts`
- check: `npx vitest run src/utils/__tests__/personalBests.test.ts`
- tests to add: the R1–R3 util test names from `spec.md`, plus "no new best for a first-ever scale".
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Shape: `type Best = { grade: string; date: string; sessionId: string }`; `type Bests = { french: { flash?: Best; send?: Best }; colour: { flash?: Best; send?: Best } }`.
  - Hardness = index in `frenchGrades` / `colorGrades` (by `.name`) from `src/utils/grades.ts`; `-1` means unknown → ignore. Empty grade strings are unknown.
  - `newBests(before, after): { scale: 'french' | 'colour'; kind: 'flash' | 'send'; grade: string }[]` includes only categories where `before` had a value and `after` is strictly harder.
  - `formatNewBest(item)` → "New best: flash 6c" / "New best: send Blue" (used by T2).

## T2 — New-best lines in the Save & end notice
- covers: [R3, R5]
- runner: implementer
- allowed files: `src/pages/Session.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/pages/__tests__/Session.test.tsx`
- tests to add: "shows a new best after save and end" and "undo hides the new-best notice" from `spec.md`. Drive the flow: earlier ended session with a 6b flash in the mocked problems, current session with a 6c flash, Save & end, assert the notice text; then press Undo and assert the text is gone.
- parallel-safe: yes
- schema-change: no
- depends-on: [T1]
- notes:
  - In `endSession`, before `db.sessions.put`, read `db.problems.toArray()` once; compute `before` from problems whose `sessionId !== currentSession.id` and `after` from all. A read failure must not block ending: on error, skip the lines.
  - Message: `['Session ended', ...newBests.map(formatNewBest)].join('. ')`, e.g. "Session ended. New best: flash 6c".
  - Mock `db.problems.toArray` in the existing `../../db/index` mock.

## T3 — Personal bests card on Overview
- covers: [R4, R6]
- runner: implementer
- allowed files: `src/components/PersonalBestsCard.tsx`, `src/db/index.ts`, `src/pages/Overview.tsx`, `src/components/__tests__/PersonalBestsCard.test.tsx`, `src/pages/__tests__/Overview.test.tsx`
- check: `npx vitest run src/components/__tests__/PersonalBestsCard.test.tsx src/pages/__tests__/Overview.test.tsx`
- tests to add: the R4 test names from `spec.md` (in `Overview.test.tsx`), and card-level rendering tests in `PersonalBestsCard.test.tsx` with `bests` passed as a prop.
- parallel-safe: yes
- schema-change: no
- depends-on: [T1]
- notes:
  - Hook in `src/db/index.ts`: `useCompletedProblems()` → `useLiveQuery(() => db.problems.filter((p) => Boolean(p.flash || p.send)).toArray())`. Add it to the `Overview.test.tsx` db mock.
  - Card: `Card` + `List`; each value is `ListItemButton component={RouterLink} to={`/sessions/${id}`}` with secondary text = local date (`toLocaleDateString`).
  - Hidden when the hook result is `undefined` (loading) or has no bests. Place it after Quick stats.
