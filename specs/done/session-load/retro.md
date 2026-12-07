# Retro: session-load

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| 1 | orchestrator T2 review | `src/types/index.ts` still comments `rpe` as `// 1-10` after the CR-10 change to 0–10; the file was outside T2's allowed files, so the stale comment shipped | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: when a task changes a value range, `rg` for the old range in types and comments and add those files to the allowed list. Same class as overview-quick-stats and session-type row 1 |
| 2 | implementer T3 | T3's notes said the override is saved with `db.sessions.update`, but Save & end writes with `put`; the implementer asserted on `put` and reported it | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: name the DB call in task notes only after `rg`-ing the code path, otherwise describe the observable effect |
| 3 | orchestrator (spec review) | R7's check hardcodes `master...HEAD` again (session-type row 3); ran against `feature/session-type` instead | spec | proposed | Same fix as session-type row 3: diff-range checks say `<base>...HEAD` |
