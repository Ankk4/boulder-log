# Retro: iterate-problem-ui

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| # | Source | Mistake | Layer | Fix kind | Where it landed |
|---|--------|---------|-------|----------|-----------------|
| 1 | verify gate (T2 implementer, `fail-gave-up`) | T2 changed the QuickLog card markup, which broke `src/pages/__tests__/Session.test.tsx` (`getByTestId('attempt-button')`), but that test wasn't in T2's allowed files, so the implementer couldn't fix it and gave up. The spec was patched in 1ba53e1. | spec | proposed | Proposal: a one-line rule in `.claude/skills/spec/SKILL.md` task split: when a task changes a component's markup or test ids, add the tests of every page that renders it (`rg -l <Component> src/pages/__tests__`) to its allowed files. |
| 2 | verify gate (T5 or T6 implementer, `fail-block`) | In an agent worktree, `.claude/hooks/__tests__/lint-edited-file.test.mjs` failed ("Prettier failed for src/d.ts" where it expected the ESLint error). The hook test depends on the checkout it runs in, so worktree runs fail even when the task is fine. | tooling | proposed | Proposal: a test fix, making `lint-edited-file.test.mjs` resolve Prettier/ESLint from its own temp fixture so it passes from a worktree. Cause not yet confirmed. |
| 3 | user, after T3 / T4 / T6 / T7 reviews | The card layout and button styling took four spec revisions after implementation (R5–R7, then R15–R16, then R17–R18, then R4/R18), each found only once the user saw the running UI. | spec | proposed | Proposal: a one-line rule in `.claude/skills/spec/SKILL.md`: for a UI layout change, draft an ASCII mockup of the target (phone width) in spec.md and get it approved before the task split. |
