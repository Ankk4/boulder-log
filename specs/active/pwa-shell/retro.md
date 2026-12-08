# Retro: pwa-shell

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| 1 | implementer T3 | The spec described `src/hooks/useWakeLock.ts` as new, but it already existed and `WorkoutRun.tsx` already used it. The implementer reused it and added a duplicate-request guard without a test; the reviewer flagged it, and follow-up 1 added a test that fails without the guard | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 2: grep for every file, hook and util a task names before calling it new |
| 2 | reviewer T2 | The update-store tests shared module state across tests, so "reloads only on tap" passed even if `setUpdateReady` didn't set `ready`. Follow-up 1 switched to `vi.resetModules()` plus a dynamic import per test | agent | proposed | `.claude/agents/implementer.md`: tests of a module-level store reset the module per test, so no test depends on an earlier one |
| 3 | orchestrator T1 | `vite-plugin-pwa@2.0.0` → `workbox-build@7.4.1` (latest) → `glob@^11` failed `npm audit` with 4 moderate advisories. The spec only said the audit must stay clean. The orchestrator added `overrides: { "workbox-build": { "glob": "14.0.6" } }` | spec | proposed | `/spec` Constraints: for a new dependency, run `npm audit` on a scratch install before approval and write down the plan. Remove the override once workbox-build ships a fixed glob |
| 4 | orchestrator T1 | The orchestrator applied a "versions at least two weeks old" rule that this repo doesn't have, and spent two install attempts (`--before`, `--prefer-dedupe`) trying to avoid fresh transitive `@babel/*` and `@rollup/*` versions | orchestrator | log | No repo rule exists; if one is wanted, it belongs in `.npmrc` or CLAUDE.md, not orchestrator memory |
| 5 | reviewer (spec review) | R6's check hardcodes `master...HEAD`, which is wrong on a stacked branch. The reviewer used the stack base | spec | proposed | Same as session-type retro row 3: diff-range checks use `<base>...HEAD` |
