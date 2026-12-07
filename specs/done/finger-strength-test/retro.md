# Retro: finger-strength-test

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| 1 | implementer T4 | Workouts now calls `useStrengthTests()`, but `src/__tests__/App.test.tsx` (factory mock of `../db/index`, renders `/workouts`) wasn't in T4's allowed files. The orchestrator added the mock | spec | proposed | Fifth repeat of projects retro row 4. A test that imports `../db/index`'s real exports and fails when the App.test factory misses a `use*` hook would end it, without relying on `/spec` |
| 2 | orchestrator T2 | The orchestrator's T2 note claimed knip ignores unused exports. It flags them, so the implementer added a `STRENGTH_LIMITS` value test, which the reviewer accepted as a real check | orchestrator | proposed | `/run-spec` notes: an export first used by a later task needs a test that imports it. Knip counts test imports |
| 3 | reviewer T3 | The number fields use `inputMode="decimal"`, but R3 allows a negative added load. iOS decimal keypads have no minus key, so an assisted hang may be impossible to type there. Tests can't see this; it's a manual check in the PR | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 2: a numeric field that accepts negatives names its input mode explicitly (`text` with `pattern`, or a sign toggle) |
| 4 | reviewer (spec review) | R8's check hardcodes `master...HEAD`, which is wrong on a stacked branch. The reviewer used the stack base | spec | proposed | Same as session-type retro row 3: diff-range checks use `<base>...HEAD` |
