---
status: approved
commitment: spec-anchored
---

# Session load

## Goal
Each ended session shows its load (session RPE × minutes), shown next to the RPE and minutes it comes from. History shows a plain week-over-week comparison once there's enough data, so the climber can spot a jump in volume without the app telling them what it means.

## Context
- Research: `research/sport/evidence-training-load-and-rpe.md` (sRPE validity and timing; monotony/strain not supported; ACWR only descriptive), `research/README.md` takeaways pass 2, conclusion 4 (show less: no monotony/strain, week-over-week only after 3 complete weeks, no zones or risk words)
- Relevant code: `src/types/index.ts` (`PostSessionReview.rpe`, `Session.duration`), `src/components/PostSessionReview.tsx`, `src/components/PastSessionsList.tsx`, `src/utils/duration.ts`
- Also: `src/components/RatingPicker.tsx`, `src/components/SessionWrapUp.tsx`, `src/pages/Session.tsx` (saves `duration` on Save & end), `src/utils/validation.ts` (`sanitizePostSessionReview` clamps ratings to 1–10)
- **Precondition:** `overview-quick-stats` has shipped: reuse its `weekStart` from `src/utils/weekStats.ts` for week maths instead of a second ISO-week helper.

## Requirements
- **R1**: `sessionLoad(session)` in `src/utils/load.ts` returns `rpe × duration` (minutes), or `null` when the RPE or duration is missing or the session is active. An RPE of 0 gives a load of 0, not null. _Check:_ `src/utils/__tests__/load.test.ts` › "multiplies rpe by minutes", "null without rpe", "null for an active session", "rpe 0 gives load 0"
- **R2**: The session detail page shows "Load <n> (RPE <r> × <m> min)" when the load isn't null, and nothing otherwise. The wrap-up shows the same line as a preview from the chosen RPE and the duration that will be saved (elapsed or override). _Check:_ `SessionDetail.test.tsx` › "shows the load with its parts", "hides load without rpe"; `Session.test.tsx` › "wrap-up previews the load"
- **R3**: In wrap-up, the climber can correct the duration used for load (e.g. the session ran on while they rested at home). The override is saved as minutes in `duration` on Save & end, and `startTime`/`endTime` stay unchanged. Without an override the duration is computed as today. _Check:_ `Session.test.tsx` › "duration override changes the saved duration only"
- **R4**: `weeklyLoads(sessions)` groups ended sessions by ISO week (Monday start, local time) and sums the loads. Sessions without a load count toward the session count but not the sum. _Check:_ `load.test.ts` › "groups by ISO week", "spans a year boundary", "skips null loads in the sum"
- **R5**: History shows "This week: <n> · last week: <m> (<±p>%)" only once there are 3 complete ISO weeks with at least one load. The text is descriptive only: no colours meaning good or bad, and no words like risk, danger, overtraining or injury. _Check:_ `PastSessionsList.test.tsx` › "hides the week comparison before 3 weeks", "shows the week comparison after 3 weeks"; `rg -n -i "risk|danger|overtrain|injur" src/utils/load.ts src/components/PastSessionsList.tsx` prints nothing
- **R6**: The wrap-up RPE uses the CR-10 scale: 0–10, and the selected value shows its verbal anchor (0 rest, 1 very easy, 2 easy, 3 moderate, 4 somewhat hard, 5 hard, 7 very hard, 10 maximal; 6, 8 and 9 show no anchor). Saved RPE is clamped to 0–10; energy-after stays 1–10. Existing 1–10 values need no migration. _Check:_ `src/components/__tests__/RatingPicker.test.tsx` › "shows the anchor for the selected value"; `src/utils/__tests__/validation.test.ts` › "keeps rpe 0", "energy after still clamps to 1"; `manual: npm start → end a session at 360 px → RPE row 0–10 wraps cleanly, anchor text visible under the row`
- **R7**: No skipped or focused tests are added. _Check:_ `git diff master...HEAD -- . ':!specs' | rg '^\+.*\b(it|test|describe)\.(skip|only)\('` prints nothing

## Constraints
- Load is derived, never stored. Only the duration override is written, and it goes into the existing `duration` field.
- No Dexie `version()` bump.
- Pure utils with tests. Week maths uses local time with an ISO-week helper; no new date library.

## Out of scope
- Monotony, strain, ACWR zones, readiness scores or any risk wording.
- Charts. The calendar-and-weekly spec owns the weekly view.
- Load per session type (needs `session-type`; add it later).
- Load for timer runs.

## Decisions
- RPE switches to CR-10 (0–10 with verbal anchors). Old 1–10 values are valid CR-10 values.
- RPE is asked in wrap-up, as today; no delayed nudge.
- The duration override lives in wrap-up only; editing past sessions stays out of scope.
- Week-over-week shows after 3 complete ISO weeks with a load.
- Label: "Load", no unit.
