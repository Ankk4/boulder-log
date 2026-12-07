# Retro: session-type

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| # | Source | Mistake | Layer | Fix kind | Where it landed |
|---|--------|---------|-------|----------|-----------------|
| 1 | implementer T4 | T4's allowed files omitted `src/utils/__tests__/exportActions.test.ts`, which also asserts the problems-CSV header; the intended `session_type` column broke it and the implementer was blocked. Orchestrator updated the one assertion | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: before fixing allowed files, `rg` the tests for every string or export the task changes (here the CSV header) and list each hit. Same class as overview-quick-stats retro row 1 |
| 2 | implementer T3 | Implementer called updating an existing assertion for an intended change "weakening" and deviated from the task notes (type on its own line instead of in the row's `parts`). The reviewer accepted the result | agent | proposed | `.claude/agents/implementer.md`: updating an assertion for an intended behaviour change is allowed; say so in the report instead of routing around it |
| 3 | orchestrator (spec review) | R8's check hardcodes `master...HEAD`, which is wrong on a stacked branch (it would scan the base spec's diff too); ran against the stack base instead | spec | proposed | `.claude/skills/spec/SKILL.md`: diff-range checks say `<base>...HEAD` |
