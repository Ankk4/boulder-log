# Retro: personal-bests

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| 1 | implementer T3 | T3 added `useCompletedProblems` and rendered it on Overview, but `src/__tests__/App.test.tsx` (factory mock of `../db/index`, renders Overview) was not in its allowed files; App's routing tests failed and the implementer was blocked. Orchestrator added the 2-line mock | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: when a task adds a `db/index` export used by a page, list every test that factory-mocks `db/index` and renders that page (`rg -l "vi.mock\('(\.\./)+db/index'"`). Third repeat of overview-quick-stats row 1; consider a hook that flags it at `/spec` time |
| 2 | reviewer (spec review) | R3 says "one line per PB", but T2's notes prescribed `join('. ')`, so the notice is one sentence ("Session ended. New best: flash 6c"). The reviewer accepted it as optional | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: task notes that give an exact format must match the requirement's wording; recheck notes against R-text before approval |
