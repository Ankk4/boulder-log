# Retro: motion-is-lotion

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| # | Source | Mistake | Layer | Fix kind | Where it landed |
|---|--------|---------|-------|----------|-----------------|
| 1 | orchestrator (T1 review) | Reviewer handed back "placeholder" with no verdict; caught by the run-spec rule, re-requested. | agent | rule | `.claude/agents/reviewer.md` Report section: the hand-back must be the full report with the Verdict line. (A SubagentStop hook can't see the hand-back text and fires after delivery, so a hook was not viable.) |
| 2 | orchestrator (T2 review) | Implementer used `@ts-expect-error` in a test to null `window.matchMedia`; reviewer passed it. Fixed with `vi.stubGlobal`. | agent | lint | `eslint.config.js`: `@typescript-eslint/ban-ts-comment` with `ts-expect-error: true`; reviewer.md check-dodging list names it too. |
| 3 | reviewer (T4) | R8's `rg` check also matched the doc comment the spec's Constraints asked for in `motion.ts`, so the check could not pass as specced. Comment reworded (60f737e). | spec | rule | `.claude/skills/spec/SKILL.md` Phase 2: text the spec asks to be written must not match its own grep checks. |
