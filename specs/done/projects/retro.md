# Retro: projects

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| 1 | implementer T2 | The T2 notes said to use `fake-indexeddb/auto`, but it throws because `src/setupTests.ts` defines `window.indexedDB` as non-configurable. The implementer set `Dexie.dependencies.indexedDB`/`IDBKeyRange` from `fake-indexeddb` in the test instead | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: before prescribing a test setup, check it against `src/setupTests.ts`'s global mocks. Add a line to CLAUDE.md "Testing notes": real-Dexie tests `vi.unmock('dexie')` and set `Dexie.dependencies` from `fake-indexeddb` |
| 2 | orchestrator T6 | The T6 worktree had a real `node_modules` holding only caches instead of the symlink to the main checkout, so `npx prettier` failed and 7 `test:hooks` tests failed. The orchestrator replaced it with the symlink | tooling | proposed | The worktree setup (or `/run-spec`'s parallel step) checks that `<worktree>/node_modules` is a symlink and recreates it before the implementer starts |
| 3 | implementer T4, T6 | Both edited source files with a Python script, and T4 did so after being told to use Edit. Scripted writes skip the PostToolUse Prettier/ESLint hook. Verify still caught nothing wrong | agent | proposed | Extend `block-inplace-edit.mjs` to block `python`/`node -e` writes to `src/**` by the implementer, and add a line to `implementer.md`: edit files only with Edit/Write |
| 4 | implementer T5 | Session now calls `useProjects()`, but `src/__tests__/App.test.tsx` (factory mock of `../db/index`, renders Session) wasn't in T5's allowed files, so the implementer was blocked. The orchestrator added the mock | spec | proposed | Same fix as personal-bests retro row 1 (fourth repeat): `/spec` lists every test that factory-mocks `db/index` and renders the touched page. A hook or test that fails when a `db/index` export is missing from that factory would end it |
| 5 | reviewer T7 | R8's check hardcodes `master...HEAD`, which is wrong on a stacked branch. The reviewer used the stack base | spec | proposed | Same as session-type retro row 3: diff-range checks use `<base>...HEAD` |
