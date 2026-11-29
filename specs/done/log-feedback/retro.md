# Retro: log-feedback

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| # | Source | Mistake | Layer | Fix kind | Where it landed |
|---|--------|---------|-------|----------|-----------------|
| 1 | reviewer (T6, optional) | Session test "deleted row shows where the card was" asserted almost nothing about position (`indexOf >= 0`, "has a sibling"). | agent | test | `src/pages/__tests__/Session.test.tsx`: the deleted problem sits between a newer and an older one; the test asserts both neighbours. |
| 2 | verify gate (T7) | Implementer wrote `QuickLog.tsx` from a Bash script, skipping the Prettier hook; `format:check` failed until it ran Prettier by hand. | agent | rule | `.claude/agents/implementer.md` Rules: writing files from Bash skips the format hook too. |
| 3 | preflight | `CLAUDE.md` was dirty when the run started; committed on the feature branch as its own commit with the user's OK. | orchestrator | log | Unknown fix; one-off edit made outside a run. |
| 4 | user manual test (R12) | The drain bar didn't restart when a new notice replaced the old one (e.g. rapid Attempt taps): the hook's timer reset, but the CSS animation element stayed mounted. Spec R4 and R12 didn't say a new notice restarts the bar. | spec | test | `src/components/__tests__/InlineNotice.test.tsx` › "a new drain key restarts the drain"; `drain` now takes a `key`. |
