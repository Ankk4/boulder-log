---
name: ship-stack
description: Hand off the next queued stacked PR (from /run-stack) for pushing, in build order. Run once per PR.
argument-hint: "[--dry-run]"
disable-model-invocation: true
---

Run `node .claude/hooks/lib/open-pr.mjs --ship-next $ARGUMENTS` from the repo root and show its output.

The script reads the stack manifest and takes the first branch not on origin yet. It refuses if that branch's base isn't pushed. Otherwise it switches to the branch, runs the checks (clean tree, `npm run verify`, the `research/` guard), and then:
- **claude-box without a token** (the normal case): it writes `claude-box-pr.json` with that PR's branch, base, title and body. Tell the user: "Push PR n/N with Alt-u, then run `/ship-stack` again."
- **with a token**: it pushes and opens a draft PR against the entry's base. Show the URL.
- **every branch on origin**: it says "Stack shipped". Remind the user to merge bottom-up.

If it refuses, show the reason and stop. Never push another way, retry with other flags, or edit the manifest to get past a refusal. A "Push <base> first" refusal usually means the previous Alt-u hasn't run yet.

A stacked PR must target its base branch, not master. If the user reports that Alt-u opened it against master, the host's `tx ship` is ignoring the `base` field. That needs fixing on the host, outside this repo. Until then, they can retarget it with `gh pr edit <n> --base <base>`.
