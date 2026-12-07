---
name: run-stack
description: Build every approved boulder-log spec with /run-spec, one per /loop iteration, each feature branch stacked on the previous one, and queue their PRs for /ship-stack. Start it with `/loop /run-stack`.
argument-hint: ""
---

You are the orchestrator. The user starts this as `/loop /run-stack` (dynamic pacing). Each iteration builds **one** spec, then schedules the next one or ends the loop. Only run it when the user typed `/run-stack` or `/loop /run-stack`; never start it on your own. Running it is the user's request to run `/run-spec` with `--queue-pr` on every approved spec, so it may spawn subagents and commit. It never pushes. `/ship-stack` does that later, one PR at a time.

`/loop` calls this skill through the Skill tool, so it must not set `disable-model-invocation` (that blocks the loop's first call).

Builder box only. If `research/` has content, you're in the planner box: say so and stop.

## 1. Stack state
- The manifest is `<git-common-dir>/claude-box-stack.json` (`git rev-parse --git-common-dir`). It is a JSON array of `{branch, base, title, bodyFile}` in build order. Treat a missing file as `[]`.
- The tip is the last entry's `branch`, or `master` when the manifest is empty.
- An existing manifest is a stack you started earlier. If its first entry's branch is already on origin and merged, ask the user before adding to it. They may want to delete the file and start fresh.

## 2. Next spec
- Candidates: folders in `specs/active/` whose `spec.md` frontmatter says `status: approved`. Check the tip (`git show <tip>:specs/active/<f>/spec.md`) and the working tree, since untracked approved specs carry across branch switches. Quick specs (no `spec.md`) are skipped.
- Drop any whose `feature/<f>` is already in the manifest or already in `specs/done/` on the tip.
- Order by approval time, oldest first: `git log -1 --format=%ct -S'status: approved' -- specs/active/<f>/spec.md`, or the file's mtime (`stat -c %Y`) when the change isn't committed.
- First iteration only: show the ordered list (`1. <f> (approved <date>)`). If two specs have the same or an unknown time, ask the user for the order before building.
- If nothing is left, go to step 4 (done).

## 3. Build it
Read `.claude/skills/run-spec/SKILL.md` and follow it with arguments `<f> --base <tip> --queue-pr`. All its rules apply: the preflight, the budget, never editing the spec mid-run, and stopping on a refusal.

After it finishes, the manifest's last entry must be `feature/<f>`. Then:
- If entries remain, call `ScheduleWakeup` with `delaySeconds: 60`, `noop: false`, `prompt: "/loop /run-stack"` and the reason "next approved spec".
- If `/run-spec` stopped (a task over budget, a spec review FAIL, an open-pr refusal, a denied command), call `ScheduleWakeup` with `stop: true`. Report what failed and leave the branch as it is. Never stack the next spec on a branch that didn't queue.

## 4. Done
Call `ScheduleWakeup` with `stop: true`. Then show:
- the stack, one line per entry: `n. feature/<f> → <base>`
- "Run `/ship-stack` to hand off PR 1. Push it with Alt-u, then run `/ship-stack` again for each next one. Merge bottom-up: GitHub retargets the next PR to master when the merged branch is deleted."
