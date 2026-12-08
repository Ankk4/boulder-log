# Tasks: Worktree caches

## T1 — move tsbuildinfo, verify stamp and Vite cache into a per-worktree `.cache/`
- covers: [R1, R2, R3]
- runner: planner
- allowed files: `tsconfig.app.json`, `tsconfig.test.json`, `tsconfig.node.json`, `vite.config.ts`, `.gitignore`, `.claude/hooks/verify-on-stop.mjs`
- check: the R1–R3 commands in `spec.md`, then `npm run verify`
- tests to add: none (config, covered by the grep checks)
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes:
  - Point `tsBuildInfoFile` at `./.cache/tsbuild/<app|test|node>.tsbuildinfo`.
  - In `verify-on-stop.mjs`, take the stamp root from `git rev-parse --show-toplevel` run in `cwd`. Wrap it in try/catch and fall back to `cwd`, because the hook also runs from subfolders. The `git` helper is already in that file (line 54). Keep the `'.cache', 'claude-verify'` path segments together so the R2 grep matches.
  - Put `cacheDir` at the top level of the Vite config, so Vitest inherits it.
  - `.gitignore`: add `.cache/` under "Agent workflow".
  - Run `npm run verify` twice: cold, then warm. The second run should be a stamp skip when nothing changed.
  - Then `rm -f node_modules/.tmp/*.tsbuildinfo`.
  - These files are protected from implementers, so expect permission prompts for `.claude/`.

## T2 — `depsDrift` lockfile guard and the concurrency check
- covers: [R4, R5]
- runner: planner
- allowed files: `.claude/hooks/lib/ensure-deps.mjs`, `.claude/hooks/verify-on-stop.mjs`, `.claude/hooks/__tests__/ensure-deps.test.mjs`
- check: `node --test .claude/hooks/__tests__/ensure-deps.test.mjs`, then `npm run verify`
- tests to add: the three `depsDrift` cases named in R4, reusing the `setup()` main-plus-worktrees fixture in `ensure-deps.test.mjs`. For the drift case, write different `package-lock.json` content in the main checkout and in the worktree, and symlink the worktree's `node_modules` to the main one.
- parallel-safe: no
- schema-change: no
- depends-on: [T1]
- notes:
  - `depsDrift(dir)`:
    - Use `lstatSync(join(top, 'node_modules')).isSymbolicLink()`.
    - Compare against `join(dirname(realpathSync(nodeModules)), 'package-lock.json')`.
    - Compare the file bytes. A missing lockfile on either side returns `null`.
    - Reuse the `git()` helper and the toplevel lookup already in `ensure-deps.mjs`.
  - In `verify-on-stop.mjs`, call it right after `ensureDeps(cwd)`. On drift, `trace('deps-drift')`, print the message and exit 1. In hook mode, use the same blocking output the file already uses for a verify failure.
  - R5 is manual and the planner does it. Create two worktrees with `git worktree add`, run both verifies at once, check each `.cache/`, then remove the worktrees.
