# Retro: overview-quick-stats

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| # | Source | Mistake | Layer | Fix kind | Where it landed |
|---|--------|---------|-------|----------|-----------------|
| 1 | implementer T3 | T3's allowed files omitted `src/__tests__/App.test.tsx`, which also mocks `../db/index`; adding a db hook broke it and the implementer was blocked. Orchestrator added the 2-line mock entry | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: a task that adds a `src/db/index.ts` export lists every test file that `vi.mock`s `db/index` (`rg -l "mock\('.*db/index'" src`) |
| 2 | orchestrator (R12 walk) | `box-shot` couldn't check R12: no `useLiveQuery` resolves in headless Chromium in the box (Overview's existing Start button is missing too), so R12 stays manual | tooling | proposed | `log`: no fix yet; a seeded-DB screenshot path (e.g. Playwright) would be needed |
| 3 | reviewer spec mode | The visually hidden table sits inside the `role="img"` wrapper in `WeekBars`, whose children are presentational, so screen readers may skip it. R10's check only requires it in the DOM | spec | proposed | `test`: assert the table is not a descendant of `role="img"`, and move it out in a follow-up |
