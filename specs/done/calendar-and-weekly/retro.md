# Retro: calendar-and-weekly

What went wrong while this spec was built, and where the fix landed so it doesn't repeat. One row per mistake.

- `Layer` is the layer that made the mistake: `spec`, `agent`, `tooling` or `orchestrator`.
- `Fix kind`: `hook`, `lint`, `test`, `rule` or `log` (`proposed` while a `--draft-pr` row waits for the user's approval).
- Fix ranking: enforce with a hook, lint rule or test first; otherwise a one-line rule in the file that layer reads; `log` only when the fix is unknown.
- Issues found after merge are appended here later, in the same row format, with `Source` set to e.g. `user after merge`.
- This repo is public: no `research/` content (competitor detail, notes) goes in this file. Link a research note by path if needed.

| 1 | orchestrator (preflight) | The tasks' cross-cutting notes said to reuse `sessionMinutes` from `src/utils/weekStats.ts`, but it was module-private and that file was in no task's allowed files. Orchestrator exported it before T1 (folded into the T1 commit) | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: for every helper the notes say to reuse, `rg 'export .*<name>'`; if it isn't exported, add its file to the first task that needs it. Same class as the earlier specs' row 1 |
| 2 | implementer T4 | Adding an always-present "Open calendar" link broke an existing Overview test that asserted no links at all while loading; the implementer narrowed it to "no session link" (reviewer accepted). T4's notes only foresaw the placeholder test change | spec | proposed | `.claude/skills/spec/SKILL.md` Phase 3: when a task adds a link or button to a page, `rg` that page's tests for broad `queryByRole('link'|'button')` assertions and name them in the notes |
| 3 | reviewer T4 | T4 rendered the calendar card after the Streak placeholder, though R6 says the Calendar placeholder *becomes* the card; caught in review, fixed in follow-up 1 | spec | proposed | `.claude/skills/spec/SKILL.md`: when a requirement replaces a UI element, the task notes say "in the same position" |
| 4 | orchestrator (spec review) | R7's check hardcodes `master...HEAD` again (third spec in a row); ran against `feature/session-load` | spec | proposed | Same fix as session-type row 3: diff-range checks say `<base>...HEAD` |
