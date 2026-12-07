---
status: approved
commitment: spec-anchored
---

# Calendar and weekly summary

## Goal
History gets a month calendar, with a compact copy on Overview, so you can see gaps, clusters and back-to-back hard days at a glance. It also gets a per-week summary (sessions, time, problems, sends, load), so consistency shows without reading every row.

## Context
- Research: `research/tracking/session-reflection-and-review-loop.md` §4 (calendar) and §5 (ISO-week summary), `research/tracking/evidence-self-monitoring-goals-motivation.md` (feedback bundled with goals; a repairable weekly streak is defensible, no reward badges)
- Relevant code: `src/pages/History.tsx` (`/history`), `src/components/PastSessionsList.tsx`, `src/pages/Overview.tsx` ("Calendar" placeholder from nav-rework R7), `src/db/index.ts`, `src/utils/weekStats.ts` (`weekStart`, `sessionMinutes`), `src/utils/load.ts` (`sessionLoad`), `src/utils/sessionTypes.ts`
- **Precondition:** `overview-quick-stats`, `session-type` and `session-load` have shipped (week helpers, type letter/colour, `sessionLoad`).

## Requirements
- **R1**: History has a "List | Calendar" switch, and the choice is in the URL (`/history?layout=calendar`). The list is the default; an unknown `layout` value shows the list. _Check:_ `src/pages/__tests__/History.test.tsx` › "calendar layout follows the query", "list is the default"
- **R2**: The calendar shows one month as a Monday-first grid with ISO week numbers in the first column. Today is marked, and previous/next month buttons work. A month with no sessions still renders the grid. _Check:_ `src/components/__tests__/SessionCalendar.test.tsx` › "renders a Monday-first month", "shows week numbers", "navigates months", "renders an empty month"
- **R3**: A day with sessions shows a marker per session (up to 3, then "+n"), tinted and lettered by session type (`SESSION_TYPES`); an untyped session gets a neutral marker. Colour is never the only signal. Tapping a day with one session opens `/sessions/:id`; with several, it lists them inline to choose from (no dialog or popup). Only sessions appear, never timer runs. _Check:_ `SessionCalendar.test.tsx` › "marks session days", "letters markers by type", "opens a single session", "lists multiple sessions on a day"; `manual: npm start → History → Calendar at 360 px → markers readable, letters visible, no horizontal scroll`
- **R4**: `weekSummary(sessions, weekStart)` in `src/utils/weekly.ts` returns sessions, total minutes, problems, sends (flash + send, one number) and load (sum of non-null `sessionLoad`, or null when no session that week has a load). It counts only ended sessions, and assigns each session to the week of its local start date. _Check:_ `src/utils/__tests__/weekly.test.ts` › "sums a week", "ignores the active session", "spans a year boundary", "load is null without any load"
- **R5**: Under the History calendar, the current and previous ISO weeks each show a one-line summary from `weekSummary`. _Check:_ `SessionCalendar.test.tsx` › "shows this week and last week"
- **R6**: Overview's "Calendar" placeholder becomes a compact calendar card: the current month with the same markers and day taps as R3, no month navigation and no week lines, plus an "Open calendar" link to `/history?layout=calendar`. "Streak" stays a placeholder. _Check:_ `src/pages/__tests__/Overview.test.tsx` › "shows the calendar card", "links to the full calendar"; `manual: npm start → Overview at 360 px → compact month fits the card, no horizontal scroll`
- **R7**: No skipped or focused tests are added. _Check:_ `git diff master...HEAD -- . ':!specs' | rg '^\+.*\b(it|test|describe)\.(skip|only)\('` prints nothing

## Constraints
- No Dexie `version()` bump. Read sessions with the existing `startTime` index, filtered to the month shown.
- No calendar or date library; MUI and plain `Date` only.
- No horizontal scroll at 360 px. Day cells are at least 40 px.

## Out of scope
- Planned or future sessions.
- Streaks of any kind (a later spec fills Overview's "Streak" placeholder).
- Timer runs on the calendar.
- Year view and heatmaps.
- Charts or trends beyond the two week lines.
- A week summary on Overview (Quick stats covers the current week).

## Decisions
- Calendar lives in both places: full (month navigation, week lines) in History behind a switch, compact (current month) on Overview.
- List is History's default layout.
- Sessions only; timer runs stay off the calendar.
- "Sends" counts flashes too, as one number.
- No streak in this spec.
