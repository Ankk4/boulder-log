# Tasks: Dev parallelism

Every task edits `.claude/`, `specs/TEMPLATE/` or `CLAUDE.md`, so every task is `runner: planner` and none is parallel-safe. Build this spec after `worktree-caches` and `dexie-version-guard` are merged.

## T1 — `stack-plan.mjs` planner
- covers: [R1, R2, R3, R4, R5, R6]
- runner: planner
- allowed files: `.claude/hooks/lib/stack-plan.mjs`, `.claude/hooks/__tests__/stack-plan.test.mjs`
- check: `node --test .claude/hooks/__tests__/stack-plan.test.mjs`
- tests to add: every test named in R1–R6. Build fixture `specs/active/<f>/{spec.md,tasks.md}` trees in `mkdtemp`, and run the CLI cases with `execFileSync('node', [script, ...], { cwd })`.
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes:
  - Parsing:
    - Allowed files are the backtick-quoted paths on `- allowed files:` lines.
    - A trailing `/` entry (e.g. `src/theme/`) is a folder. It overlaps any path under it.
    - Frontmatter values can carry `# comments`. Strip them before reading `status`, or `after: [a, b]`.
    - A missing `spec.md` (quick spec) means no `after:`.
  - Waves: Kahn's algorithm over the hard edges. Take candidates in approval order. Then fill each wave greedily: a spec goes in the first wave after all its predecessors where it has no soft conflict and the width is under `--max`.
  - `OVERLAP_LIMIT`, `HOT_FILES` and the parser stay unexported unless a test imports them. Knip checks this.
  - Write the CLI's argument parsing like `open-pr.mjs`, with `opt()` and `refuse()`.

## T2 — `lanes.mjs` lanes file and lock
- covers: [R7, R8, R9]
- runner: planner
- allowed files: `.claude/hooks/lib/lanes.mjs`, `.claude/hooks/__tests__/lanes.test.mjs`
- check: `node --test .claude/hooks/__tests__/lanes.test.mjs`
- tests to add: every test named in R7–R9.
  - Concurrency: spawn two `node` child processes that each `set` a different lane in a loop, about 20 times. Assert both final statuses persist and no lock file is left over.
  - Stale lock: plant a lock file, set its mtime 31 s in the past with `utimesSync`, and check the takeover.
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes:
  - Resolve the git common dir the way `stackPaths` does in `open-pr.mjs:56`, so it works from any worktree. Copy the 2-line pattern rather than exporting from `open-pr.mjs`.
  - Lock path: `<common>/claude-box-lanes.lock`.
  - Write the JSON through a temp file plus `renameSync`, so readers never see a half-written file.
  - Export `writeWave(commonDir, {baseSha, features})` for the skill, plus the CLI `set`. `writeWave` validates `baseSha` with `/^[0-9a-f]{40}$/`.

## T3 — hook logs go to the main checkout
- covers: [R10]
- runner: planner
- allowed files: `.claude/hooks/log-agents.mjs`, `.claude/hooks/verify-on-stop.mjs`, `.claude/hooks/__tests__/log-agents.test.mjs`
- check: `node --test .claude/hooks/__tests__/log-agents.test.mjs`
- tests to add: the two R10 cases. Fixture: a main checkout and a linked worktree, as in `ensure-deps.test.mjs` `setup()`. Pipe a SubagentStart JSON with `cwd` set to the worktree into `log-agents.mjs`, with `CLAUDE_PROJECT_DIR` set to the worktree. Assert the line lands in `<main>/.claude/logs/agents.jsonl` when that folder exists, and in the worktree's own `.claude/logs/` when it doesn't.
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes:
  - Add one `logDir(cwd)` helper to `log-agents.mjs`:
    1. `dirname(resolve(cwd, git rev-parse --git-common-dir))/.claude/logs` when it exists
    2. else `CLAUDE_PROJECT_DIR ?? cwd` + `/.claude/logs`, as today
  - Import the helper into `verify-on-stop.mjs` for the trace at line 34. Knip accepts the export because another module imports it.

## T4 — `/run-spec --lane`
- covers: [R11]
- runner: planner
- allowed files: `.claude/skills/run-spec/SKILL.md`
- check: the R11 `rg` commands in `spec.md`
- tests to add: none (skill text)
- parallel-safe: no
- schema-change: no
- depends-on: [T2]
- notes:
  - Add `--lane` to the argument-hint and to the arguments paragraph. `--base` may be a SHA in lane mode, and the preflight's "another branch" case covers it: `git switch -c feature/<f> <sha>`.
  - At preflight end, run `lanes.mjs set <f> building`.
  - In §4, give `--lane` the same hands-off wrap-up as `--queue-pr`, but replace step 4 with `lanes.mjs set <f> built`. On any stop, use `set <f> failed --reason "<one line>"`.
  - State that the lane never runs `npm install` or `npm ci`. If a task needs one, the lane fails with that reason.

## T5 — `/run-stack` parallel mode
- covers: [R12, R13, R14, R15, R16, R17]
- runner: planner
- allowed files: `.claude/skills/run-stack/SKILL.md`
- check: the R12–R16 `rg` commands in `spec.md`, then the R17 end-to-end run with the user (manual)
- tests to add: none (skill text)
- parallel-safe: no
- schema-change: no
- depends-on: [T1, T2, T3, T4]
- notes:
  - Keep §1–§2 as they are. After ordering, run `stack-plan.mjs`. In serial mode the rest of the skill is unchanged.
  - Add a "Parallel mode" section with these steps: fan-out (R13), poll (R14), merge-tree check and wave log (R14), integrate (R15), summary (R16).
  - Each iteration is one `ScheduleWakeup` step, so the loop state lives in the lanes file, not in the conversation.
  - Write `--update-refs` only in a sentence that forbids it.
  - In serial mode, the R16 summary is skipped.

## T6 — docs: `after:`, lanes, kill criterion
- covers: [R18]
- runner: planner
- allowed files: `specs/TEMPLATE/spec.md`, `.claude/skills/spec/SKILL.md`, `CLAUDE.md`
- check: the R18 `rg` commands in `spec.md`
- tests to add: none (docs)
- parallel-safe: no
- schema-change: no
- depends-on: [T5]
- notes:
  - Template: add `after: []` to the frontmatter, with a short comment.
  - `/spec` Phase 3: set `after:` when a task mentions files another approved spec creates.
  - CLAUDE.md:
    - Extend the `/loop /run-stack` bullet with parallel mode and lanes.
    - Add a row or a note to "Which box does what": lanes are builder tabs in worktrees.
    - Add the kill criterion with the "guesses" caveat.
    - Keep it short. CLAUDE.md is loaded every session.
