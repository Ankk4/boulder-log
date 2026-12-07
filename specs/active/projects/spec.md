---
status: approved
commitment: spec-anchored
---

# Projects

## Goal
A climber can keep a list of problems they're working on across sessions. Each one has a status (wishlist, projecting, sent, shelved), and logging it in a session links the attempts. When it goes, the app shows how many sessions and attempts it took.

## Context
- Research: `research/tracking/progress-records-and-projects.md` §2 (projects with statuses, sessions-to-send), `research/tracking/evidence-self-monitoring-goals-motivation.md` (process goals and milestones)
- Relevant code: `src/db/database.ts` (schema v2), `src/db/index.ts`, `src/types/index.ts`, `src/components/QuickLog.tsx`, `src/utils/backup.ts` (`buildBackup`, export only, no restore), `src/pages/Overview.tsx`, `src/App.tsx`, `src/pages/Session.tsx` (`showFeedback` inline undo notices)

## Requirements
- **R1**: There's a new `projects` table: `id, name, frenchGrade, colorGrade, status, gym?, notes?, createdAt, updatedAt`, with status one of `wishlist | projecting | sent | shelved` and `gym` an optional free-text field. `SessionProblem` gets an optional `projectId`. A Dexie `version(3)` adds the table and indexes `problems.projectId`; existing data loads unchanged. _Check:_ `src/db/__tests__/database.test.ts` › "v3 upgrade keeps v2 data", "adds the projects table"
- **R2**: A Projects page (`/projects`) lists projects grouped by status, with projecting first. You can add, edit, change the status of and delete a project. Status changes are manual only; nothing shelves a project automatically. Delete happens in place with an inline undo notice (as elsewhere, no popup), and deleting a project never deletes logged problems; it only clears their `projectId`. _Check:_ `src/pages/__tests__/Projects.test.tsx` › "groups by status", "adds a project", "changes status", "delete keeps the logged problems", "undo restores a deleted project"
- **R3**: The QuickLog add dialog has "Log a project" with a picker over wishlist and projecting projects. Choosing one fills in the name and grades and sets `projectId`. Logging a wishlist project moves it to projecting. Choosing a project already logged in this session adds no row: the dialog closes and the existing row is scrolled to and focused. _Check:_ `QuickLog.test.tsx` › "logs a project", "wishlist becomes projecting when logged", "a project logged twice reuses its row"
- **R4**: A send or flash on a linked problem whose project isn't sent shows "Mark project sent" on that row (one tap, with an inline undo notice). It's never automatic. _Check:_ `QuickLog.test.tsx` › "offers mark sent on a project send"; `Session.test.tsx` › "marks a project sent and undoes it"
- **R5**: `projectStats(project, problems)` in `src/utils/projects.ts` returns the sessions tried, total attempts, first and last tried dates, and sessions-to-send (counted up to and including the session where it went). The Projects page shows a sent project as "Sent in <n> sessions (<a> attempts)" and an open one as "<n> sessions, <a> attempts". _Check:_ `src/utils/__tests__/projects.test.ts` › "counts sessions and attempts", "sessions to send includes the sending session", "zero for an untried project"; `Projects.test.tsx` › "shows sessions to send"
- **R6**: The JSON backup includes the `projects` table, and problems keep their `projectId`. _Check:_ `src/utils/__tests__/backup.test.ts` › "backup includes projects"
- **R7**: Overview has a "Projects" card listing projecting projects (name and grade, up to 5) with a link to `/projects`; with no projects it shows a short empty line and the link. The page works at 360 px. _Check:_ `src/pages/__tests__/Overview.test.tsx` › "shows projecting projects", "links to projects"; `manual: npm start → Overview → Projects at 360 px → add a project, log it in a session, mark sent → stats show sessions to send`
- **R8**: No skipped or focused tests are added. _Check:_ `git diff master...HEAD -- . ':!specs' | rg '^\+.*\b(it|test|describe)\.(skip|only)\('` prints nothing

## Constraints
- **Schema change:** Dexie `version(3)` with an upgrade path; the schema tasks are `schema-change: yes`.
- The bottom nav doesn't change; Projects is reached from Overview.
- Stats are derived and never stored.

## Out of scope
- Photos or beta videos of a problem.
- Shared or public projects, and outdoor crag or route databases.
- Reset tracking: gyms reset problems, so "shelved" covers a removed problem for now.
- Reminders.

## Decisions
- Reached from an Overview card, not a new tab.
- Optional free-text `gym`; shelving is manual, no auto-shelve on resets.
- A project is logged at most once per session; picking it again reuses the row.
- Headline stat: sessions to send, attempts second.
