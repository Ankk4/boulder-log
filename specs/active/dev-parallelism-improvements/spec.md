---
status: approved         # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-anchored # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# Dev parallelism: build stacked specs in parallel, integrate serially

## Goal
`/loop /run-stack` judges whether approved specs can build two at a time in separate worktrees, and falls back to today's serial stack when they can't. Specs in a "wave" build at once from the same base, each in its own builder session (a "lane"). The main session then checks the real conflicts and rebases the lanes one by one into the same linear stack that `/ship-stack` already ships. Every wave is measured, so you can drop parallel mode if it doesn't pay off.

## Context
- Builds after `worktree-caches` (per-worktree caches, lockfile guard) and `dexie-version-guard` ship.
- Research (private repo):
  - `research/tech/parallel-agent-worktrees.md`
  - `research/tech/stacked-integration-and-conflict-prediction.md`
  - `research/tech/multi-agent-parallel-dev-evidence.md`
- Relevant code:
  - `.claude/skills/run-stack/SKILL.md`: the serial loop
  - `.claude/skills/run-spec/SKILL.md`: `--queue-pr` wrap-up, task-level worktrees (§2b)
  - `.claude/skills/ship-stack/SKILL.md`: unchanged
  - `.claude/hooks/lib/open-pr.mjs`: `stackPaths`, `readStack`, `queueEntry`
  - `.claude/hooks/log-agents.mjs` line 13 and `verify-on-stop.mjs` line 34: log paths
- Constraints:
  - **Subagents can't nest**, so each lane is its own top-level session.
  - **herdr runs on the host**, so lanes start from printed commands, the way Alt-u works.
  - **Shared-file counts predict textual conflicts poorly.** They only decide wave shape. `git merge-tree` gives the real answer.

## Requirements

### Planner (`.claude/hooks/lib/stack-plan.mjs`, pure and tested)
Input: feature names in approval order, read from `specs/active/<f>/` under a given root. For each spec it collects the union of `allowed files`, whether any task has `schema-change: yes`, every `src/` path mentioned in `tasks.md`, and the optional `after: [<feature>, …]` frontmatter in `spec.md`.

- **R1**: If B's `spec.md` frontmatter has `after: [A]` and A is in the input, B builds after A. _Check:_ `.claude/hooks/__tests__/stack-plan.test.mjs › "after: puts B in a later wave than A"`
- **R2**: If B's `tasks.md` mentions a path that is in A's allowed files and doesn't exist under the root, B builds after A, because A creates it. _Check:_ `stack-plan.test.mjs › "a file created by A and mentioned by B orders B after A"`
- **R3**: Two specs with `schema-change: yes` never share a wave. A spec whose allowed files include `package.json` or `package-lock.json` always gets a wave to itself, because lanes share `node_modules`. _Check:_ `stack-plan.test.mjs › "two schema changes never share a wave"`, `› "a dependency change gets its own wave"`
- **R4**: Two specs in one wave that share more than `OVERLAP_LIMIT` (3) allowed files, or share any file in `HOT_FILES` (initially `src/pages/Session.tsx`), are split. The later-approved spec moves to the next wave. A wave holds at most `--max` specs, default **2**. _Check:_ `stack-plan.test.mjs › "shared hot file splits the wave"`, `› "overlap above the limit splits the wave"`, `› "--max caps wave width at 2 by default"`
- **R5**: The result has `mode: "serial"` when every wave has one spec, and `"parallel"` otherwise. `--serial` forces one spec per wave in approval order. `--parallel` keeps soft overlaps together and reports them. Hard edges (R1–R3) are never dropped. _Check:_ `stack-plan.test.mjs › "all-conflicting backlog is serial"`, `› "--serial forces width 1"`, `› "--parallel keeps hard edges"`
- **R6**: CLI `node .claude/hooks/lib/stack-plan.mjs [--max N] [--serial|--parallel] <f1> <f2> …` prints JSON `{mode, waves, edges, overlaps}` and writes no files. An unknown feature exits 1 and names it. _Check:_ run it on two real features in `specs/active/`. It exits 0, the output parses as JSON (`| node -e 'JSON.parse(require("fs").readFileSync(0,"utf8"))'`), and `git status --porcelain` is unchanged. `stack-plan.test.mjs › "unknown feature exits 1"`

### Lanes file and logs (`.claude/hooks/lib/lanes.mjs`)
- **R7**: `<git-common-dir>/claude-box-lanes.json` holds `{waves: [{baseSha, lanes: [{feature, worktree, status, startedAt?, endedAt?, reason?}]}]}`. `status` is `planned`, `building`, `built`, `failed` or `dropped`. `baseSha` is the commit SHA the wave forked from, never a branch name. _Check:_ `.claude/hooks/__tests__/lanes.test.mjs › "writeWave records baseSha as a SHA"`
- **R8**: Every update is a short read-modify-write under a lock.
  - Acquire: write a nonce to a temp file, then `link` it to the lock path, which fails if the lock exists.
  - Take over a lock older than 30 s by `rename` over it, then re-read it and continue only if it holds your nonce.
  - Release: unlink only when the lock still holds your nonce.
  - Two processes updating different lanes at once both land.

  _Check:_ `lanes.test.mjs › "concurrent updates from two child processes both persist"`, `› "stale lock is taken over and only the new holder proceeds"`, `› "release leaves someone else's lock alone"`
- **R9**: CLI `node .claude/hooks/lib/lanes.mjs set <feature> <status> [--reason "<text>"]` updates that lane and stamps `startedAt` (on `building`) or `endedAt` (on `built` or `failed`). It never touches `claude-box-stack.json`. An unknown feature or status exits 1. _Check:_ `lanes.test.mjs › "set updates one lane and leaves the stack manifest alone"`, `› "unknown status exits 1"`
- **R10**: `log-agents.mjs` and the `verify-on-stop.mjs` trace write to the main checkout's `.claude/logs/agents.jsonl`: `dirname(git-common-dir)/.claude/logs`, when that folder exists. Otherwise they fall back to today's path. Lane logs then survive worktree cleanup. _Check:_ `.claude/hooks/__tests__/log-agents.test.mjs › "a linked worktree logs to the main checkout"`, `› "falls back when the main checkout has no .claude/logs"`

### Skills
- **R11**: `/run-spec <f> --base <sha> --lane` runs like `--queue-pr`, with the same preflight, tasks, reviews, retro and mark-done commits. It calls `lanes.mjs set <f> building` at the start, and at the end `built`, or `failed` with the reason. It pushes nothing, doesn't call `open-pr.mjs`, and never runs `npm install` or `npm ci`. _Check:_ `rg -n -- '--lane' .claude/skills/run-spec/SKILL.md` matches the argument-hint and the wrap-up, and `rg -n 'lanes\.mjs set' .claude/skills/run-spec/SKILL.md` prints at least 2 lines.
- **R12**: `/run-stack` runs `stack-plan.mjs` on the ordered candidates.
  - Serial mode behaves exactly as today.
  - Parallel mode, first iteration only: shows the waves, edges and predicted overlap files, and asks once for confirmation.
  - `--serial`, `--parallel` and `--max` pass through.

  _Check:_ `rg -n 'stack-plan\.mjs|--serial|--parallel' .claude/skills/run-stack/SKILL.md` prints at least 3 lines. `manual:` `/loop /run-stack` on a backlog where every spec touches `Session.tsx` reports serial and builds as before.
- **R13**: Before a wave fans out, the main session:
  1. commits any untracked approved spec on the tip (`spec: <f>`)
  2. records the tip SHA as `baseSha`
  3. writes the wave to the lanes file
  4. prints one line per lane: `Lane i/N <f>: Alt-p, Ctrl-w <f> → claude-box → /run-spec <f> --base <baseSha> --lane`

  _Check:_ `rg -n 'Alt-p, Ctrl-w' .claude/skills/run-stack/SKILL.md` prints at least 1 line. `manual:` covered by R17.
- **R14**: While a wave builds, the main session polls the lanes file with `ScheduleWakeup` at 900 s. Once every lane in the wave has finished, the main session checks the real conflicts before integrating. It runs `git merge-tree --write-tree` for every pair of `built` lanes, and each lane against the current tip. It appends one JSON line per wave to `<git-common-dir>/claude-box-waves.jsonl` with the predicted overlaps (R4) and the actual conflicting files. _Check:_ `rg -n 'merge-tree --write-tree|claude-box-waves\.jsonl|900' .claude/skills/run-stack/SKILL.md` prints at least 3 lines. `manual:` covered by R17.
- **R15**: Integration runs the `built` lanes in approval order. For each one:
  1. `git -c rerere.enabled=true rebase --onto <tip> <baseSha> feature/<f>`, never `--update-refs`, resolving conflicts itself
  2. the verify gate on the integrated tip
  3. a `reviewer` spec-mode review on `<tip>...feature/<f>`
  4. `open-pr.mjs --queue --base <tip>`

  Budget: 2 resolution attempts per spec, then it marks the lane `dropped` with the reason. A `failed` or `dropped` lane is left out, and the loop continues. Later specs with a hard edge on it are dropped too. The end summary lists every dropped spec and its branch. _Check:_ `rg -n 'rebase --onto|rerere|dropped' .claude/skills/run-stack/SKILL.md` prints at least 3 lines, and `rg -n -- '--update-refs' .claude/skills/run-stack/SKILL.md` matches only a line that forbids it.
- **R16**: The run-stack "Done" summary shows, per parallel wave:
  - the serial estimate: the sum of the lane build times
  - the actual time: the slowest lane plus integration
  - the time saved, the integration time, and predicted versus actual conflicts

  It reads these from the lanes file and `claude-box-waves.jsonl`. _Check:_ `rg -n 'serial estimate' .claude/skills/run-stack/SKILL.md` prints at least 1 line. `manual:` covered by R17.
- **R17**: End-to-end, two disjoint quick specs build as one parallel wave and end up as a linear 2-entry stack. _Check:_ `manual:`
  1. Add two fixture quick specs, each touching one separate new `src/utils/*.ts` file and its test.
  2. Run `/loop /run-stack`. The plan says parallel, 1 wave of 2.
  3. Open both lanes with the printed commands.
  4. After both report `built`, `claude-box-waves.jsonl` gains a line with 0 actual conflicts.
  5. `claude-box-stack.json` has 2 entries, the second based on the first's branch.
  6. The summary shows the wave timings, and `/ship-stack --dry-run` hands off PR 1.
  7. Delete the fixtures.

### Docs
- **R18**: `specs/TEMPLATE/spec.md` documents the optional `after:` field, and `/spec` asks for it when a new spec reads files another approved spec creates. CLAUDE.md "Agent workflow" describes:
  - lanes: builder tabs in worktrees, one `/run-spec --lane` each, integrated by the main `/loop /run-stack`
  - that no lane runs `npm install`
  - the kill criterion: after 5 parallel waves, if the median time saved is under 20%, or integration takes more than 25% of the time saved, default to `--serial`. These thresholds are guesses to revisit, not sourced numbers.

  _Check:_ `rg -n '^after:' specs/TEMPLATE/spec.md`, `rg -n 'after:' .claude/skills/spec/SKILL.md`, and `rg -n -- '--lane|kill criterion' CLAUDE.md` each print at least 1 line.

## Constraints
- Every edited file is in `.claude/`, `specs/TEMPLATE/` or `CLAUDE.md`, so every task is `runner: planner`. Edits under `.claude/` may show a permission prompt.
- New libs are ESM `.mjs`, written like `open-pr.mjs`: pure exported helpers plus a CLI section. Tests use `node:test` with `mkdtemp` fixtures. Export only what a test or another module imports, because of Knip.
- `claude-box-stack.json` stays integrator-only, and `/ship-stack` is unchanged.
- Squash merges: a squash-merged lower PR leaves `baseSha` off master's history. The existing run-stack rule applies: when the manifest's first branch is already merged, ask before adding to the stack. Never start a wave from master while a stack is half-merged.

## Out of scope
- A host-side `tx`/herdr command that opens lane tabs from the lanes file.
- Headless `claude -p` lanes, `claude --bg`, `notify_when_idle`, and `gh stack`. Evaluate these later. Native notifications may replace the 900 s polling.
- Learning `OVERLAP_LIMIT` and `HOT_FILES` automatically. You tune them by hand from `claude-box-waves.jsonl`.
- More than 2 lanes by default. `--max` exists, but the default stays 2.

## Open questions
- None.
