---
status: approved         # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-first # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# Worktree caches: per-worktree build state and a lockfile guard

## Goal
Two worktrees can run `npm run verify` at the same time without overwriting each other's build state. A worktree that borrows the main checkout's `node_modules` can't pass verify with a different lockfile. This helps today's task-level worktrees (`/run-spec` §2b), and it's the prerequisite for `dev-parallelism-improvements`.

## Context
- Research: `research/tech/parallel-agent-worktrees.md` (private repo)
- Relevant code:
  - `.claude/hooks/lib/ensure-deps.mjs`: symlinks the main checkout's `node_modules` into a linked worktree
  - `.claude/hooks/verify-on-stop.mjs`: the pass stamp at line 85
  - the `tsBuildInfoFile` paths in `tsconfig.app.json`, `tsconfig.test.json` and `tsconfig.node.json`
  - `vite.config.ts`
- Prettier, Knip and ESLint run without `--cache`, so the caches below are the only shared ones that matter.

## Requirements
- **R1**: No tsconfig keeps its `tsBuildInfoFile` under `node_modules`. Each points to `./.cache/tsbuild/<name>.tsbuildinfo`. _Check:_ `rg -n 'tsBuildInfoFile' tsconfig.app.json tsconfig.test.json tsconfig.node.json` prints 3 lines, all containing `.cache/tsbuild/` and none containing `node_modules`.
- **R2**: The verify pass stamp lives in `<worktree root>/.cache/claude-verify/`, where the root is `git rev-parse --show-toplevel` of the hook's cwd. _Check:_ `rg -n "node_modules', '\.cache'" .claude/hooks/verify-on-stop.mjs` prints nothing, and `rg -n "'\.cache', 'claude-verify'" .claude/hooks/verify-on-stop.mjs` prints 1 line.
- **R3**: Vite/Vitest `cacheDir` is `.cache/vite`, and `.cache/` is gitignored. _Check:_ `rg -n "cacheDir: '\.cache/vite'" vite.config.ts` prints 1 line, and `git check-ignore -q .cache/x` exits 0.
- **R4**: `depsDrift(dir)`, exported from `ensure-deps.mjs`, applies in a linked worktree whose `node_modules` is a symlink. There it returns a message when the worktree's `package-lock.json` differs byte-for-byte from the `package-lock.json` next to the symlink's target. Otherwise it returns `null`, which covers the main checkout, a real `node_modules` folder and matching lockfiles. `verify-on-stop.mjs` calls it after `ensureDeps`. On drift it exits 1 with that message, before running `npm run verify` and without writing a stamp. The message says dependency changes belong in the main checkout. _Check:_ `.claude/hooks/__tests__/ensure-deps.test.mjs › "depsDrift: null when lockfiles match"`, `› "depsDrift: message when the worktree lockfile differs"`, `› "depsDrift: null in the main checkout"`
- **R5**: Two worktrees running `npm run verify` at the same time both pass. _Check:_ `manual:` create two worktrees from the branch, then run `(cd A && npm run verify) & (cd B && npm run verify); wait`. Both exit 0. Each has its own `.cache/tsbuild/` and `.cache/claude-verify/`, and `node_modules/.tmp/` gains no new `.tsbuildinfo`.

## Constraints
- Every edited file is protected from implementers (`.claude/`, `tsconfig*.json`, `vite.config.ts`), so every task is `runner: planner`. `.gitignore` isn't protected.
- `npm run verify` must still pass in the main checkout with a cold `.cache/`.
- After the change, run `rm -rf node_modules/.tmp/*.tsbuildinfo` once so stale files don't mislead anyone. They are otherwise harmless.

## Out of scope
- Blocking `npm install` or `npm ci` in worktrees with a hook. The R4 guard catches the result. `dev-parallelism-improvements` keeps dependency-changing specs out of parallel lanes.
- Per-worktree `node_modules` installs.
