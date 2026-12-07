---
status: approved       # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-anchored # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# Overview quick stats

## Goal
The Overview's "Quick stats" placeholder becomes a real card for the current week (Mon–Sun). It shows a 7-day bar strip of time climbed per day, then three numbers for the same week: sessions, sends (flashes included) and hardest send. Once there's enough history, sessions and sends also show your usual range. "How's my week going?" gets a one-glance answer without any extra typing.

## Context
- Research:
  - `research/tracking/overview-chart-design-mobile.md` (design rules 1, 3, 4, 8, 10–12, 14, 15).
  - `research/competitors/overview-dashboards-and-charts.md` (quick-stats shortlist).
  - Takeaways entry "2026-11-29 — overview graphs" in `research/README.md`.
- Relevant code:
  - `src/pages/Overview.tsx`: the `PLACEHOLDERS` list holds 'Calendar', 'Streak', 'Quick stats'.
  - `src/db/index.ts`: `useLiveQuery` hooks.
  - `src/db/database.ts`: `sessions` is indexed on `startTime` (ISO strings from `toISOString()`, so they sort lexically).
  - `src/utils/grades.ts`: `frenchGrades` and `colorGrades` are ordered easiest to hardest; `colorRange(name)` gives the French range.
  - `src/types/index.ts`: `Session.duration` is in minutes and optional; `endTime: null` means active; `SessionProblem.flash` and `.send`.
- Related draft: `specs/active/calendar-and-weekly` plans a `weekSummary` in `src/utils/weekly.ts`. This spec's util lives in `src/utils/weekStats.ts`. When that spec is picked up, it should reuse this one rather than duplicate it.
- Chart choice (agreed in the interview): bars on a zero baseline, one per day, with the time written as text. No chart library.

## Requirements

### Data (pure, `src/utils/weekStats.ts`)
- **R1**: The week is the local ISO week containing `now`, from Monday 00:00 to the next Monday 00:00 in local time.
  - Day boundaries are computed by calendar date, not by adding 24 h, so DST weeks still have 7 days.
  - A session belongs to the day of its local `startTime`, even if it runs past midnight.

  _Check:_ `src/utils/__tests__/weekStats.test.ts` › "week starts Monday 00:00 local", "Sunday belongs to the week that began the previous Monday", "a session past midnight counts on its start day", "DST week has 7 days"
- **R2**: Minutes per session are worked out as follows:
  - An ended session uses `duration` when it is a finite number ≥ 0, otherwise `endTime − startTime`.
  - The active session uses `now − startTime`.
  - Negative or invalid values count as 0.
  - Sessions starting after `now` are ignored.
  - Per-day minutes are the sum over that day's sessions.

  _Check:_ `weekStats.test.ts` › "uses duration when present", "falls back to start/end", "active session counts up to now", "two sessions on one day add up", "ignores bad and future values"
- **R3**: The week totals cover every session started in the week, the active one included.
  - **Sessions** is a count of those sessions.
  - **Sends** counts problems with `send` or `flash`. **Flashes** counts problems with `flash`, so flashes are included in sends.
  - **Hardest send** picks the highest `frenchGrade` (by `frenchGrades` order) among sent or flashed problems. Only if none has a known French grade does it pick the highest `colorGrade` (by `colorGrades` order). Unknown or empty grades are ignored. With no sends, it is `null`.

  _Check:_ `weekStats.test.ts` › "counts sessions including the active one", "sends include flashes", "hardest send prefers French", "falls back to colour grade", "no sends gives null"
- **R4**: The usual range comes from past complete weeks.
  - Past weeks are the up to 8 ISO weeks before the current one, counting only weeks on or after the week of the earliest session among those 8. Earlier empty weeks don't count.
  - With fewer than 4 such weeks, there is no usual range.
  - Otherwise usual is the nearest-rank 25th to 75th percentile of the per-week values, computed separately for sessions and for sends. Weeks with no sessions count as 0.
  - Example: `[0, 2, 3, 3, 4, 5]` gives 2–4.

  _Check:_ `weekStats.test.ts` › "no usual with fewer than 4 past weeks", "usual is the middle range", "weeks before the first session are skipped", "a gap of 8+ weeks starts fresh"
- **R5**: Minutes format as `45m`, `1h`, `1h 40m`, with 0 as `0m`. The function takes the week's days as an array, so a later month view reuses it unchanged. _Check:_ `weekStats.test.ts` › "formats minutes"

### Data access
- **R6**: A live hook returns the sessions with `startTime` on or after a given ISO string, read via the `startTime` index. It updates when sessions change. _Check:_ `npx tsc -b` passes. The Overview tests mock the hook (as they do for `useCurrentSession`) and drive it.

### Card (`Quick stats` on Overview)
- **R7**: The "Quick stats" placeholder is replaced by the real card. "Calendar" and "Streak" stay as placeholders. While data is loading, the card shows its title only, never zeros. _Check:_ `src/pages/__tests__/Overview.test.tsx` › "quick stats replaces its placeholder", "calendar and streak placeholders remain", "no zeros while loading"
- **R8**: The card shows the week strip.
  - There are 7 day columns, Monday first. Each has a bar whose height is proportional to that day's minutes from a zero baseline, with the formatted time written under it.
  - A day with 0 minutes shows a faint baseline tick and no time label, so it reads as "no climbing" rather than missing.
  - The scale has a fixed minimum, so one short session doesn't fill the full height. The implementer picks the value; it is checked manually.
  - Today's day label is marked by weight or underline, not by colour alone.

  _Check:_ `src/components/__tests__/WeekBars.test.tsx` › "renders 7 days Monday first", "bar heights are proportional", "empty day has no label", "marks today without colour alone". Also manual (R12).
- **R9**: Under the strip, three numbers are shown:
  - "**3** sessions", with "usual 2–4" once a usual exists.
  - "**7** sends · 2 flashes", with its usual. The flashes part is hidden when 0.
  - "Hardest **6b+**", or for colour "Hardest **Napakka** · 6a+-6b+", or "No sends yet this week".

  Singular forms are used for 1 ("1 session", "1 send", "1 flash"). The usual range uses the same text colour as other secondary text: never red or green, and no arrows or deltas. A week with no sessions still shows the zero numbers, the strip and the usual range (if any), framed neutrally. _Check:_ `src/components/__tests__/QuickStatsCard.test.tsx` › "shows week numbers", "shows usual only with history", "singular forms", "colour-grade hardest shows the range", "empty week is neutral"
- **R10**: The strip is exposed as one `role="img"` with an `aria-label` summary ("This week: 3 h 10 m over 3 days"). A visually hidden table lists each day and its time. _Check:_ `WeekBars.test.tsx` › "has a text summary", "has a data table"
- **R11**: The card stays current while open.
  - With an active session, its bar and total grow at least once a minute.
  - When the clock passes Sunday 24:00 with the app open, the card switches to the new week within a minute, without a reload.

  _Check:_ `QuickStatsCard.test.tsx` (fake timers, `vi.setSystemTime`) › "active session bar grows", "rolls over to the new week at Monday midnight"

### End to end
- **R12**: _Check:_ manual: `npm start` at 390×844, in light and dark themes:
  1. With no sessions ever, the card shows an empty strip and "No sends yet this week", with nothing that reads as failure.
  2. Log a session today, with one French-graded and one colour-graded send → today's bar appears with its time, sessions, sends and hardest update, and hardest shows the French grade.
  3. During an active session the bar grows.
  4. Bars and ticks are clearly visible in both themes (aim for 3:1 against the card), and day labels and times aren't clipped or wrapped.
  5. No horizontal scroll.
  6. With DevTools, check that a screen reader reads the summary.

## Constraints
- No Dexie schema change. Read with the existing `startTime` index.
- No new dependencies: no chart or date library. Bars are MUI `Box` elements or inline SVG; colours come from `theme.palette` (no literals; `src/__tests__/theme-usage.test.ts`).
- Read only the range needed: from 8 weeks before this week's Monday onward.
- The aggregation is a pure function of `(sessions, now)`, memoised in the component.
- Don't name the reduced-motion media query in `src/` (motion-is-lotion rule). If bars animate at all, it is a height/scale change skipped under `useReducedMotion().reduce`. No animation is required.
- Inline text only: no tooltips, popovers or snackbars.

## Out of scope
- Tapping a day or bar (detail readout, navigation to sessions).
- Month or year views. The util and `WeekBars` take a list of days, so that comes later.
- Time-of-day timeline and per-day problem or send bars.
- Streaks, goals, badges, trends or sparklines.
- Hardest-send trend over weeks (`personal-bests`) and session load (`session-load`).
- Timer runs (`IntervalRun`) in any number.
- Week-start setting (always Monday).

## Open questions
- (none)
