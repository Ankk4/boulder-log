---
status: approved
commitment: spec-anchored
---

# Session type

## Goal
Each session carries one type tag (e.g. bouldering, training, complementary, competition, active rest), so later views (calendar, weekly summary, load) can tell a limit day from a recovery day. Picking it costs one tap because the last used type is preselected.

## Context
- Research: `research/tracking/session-reflection-and-review-loop.md` §3 (type taxonomy), `research/README.md` takeaways pass 1, conclusions 1 and 5 (type is the field later views key on; type is a separate axis from training phase)
- Relevant code: `src/types/index.ts` (`Session`, `PreSessionData`), `src/components/PreSessionForm.tsx`, `src/pages/Session.tsx`, `src/components/PastSessionsList.tsx`, `src/utils/backup.ts`, `src/utils/validation.ts`
- Relevant code also: `src/utils/csv.ts` (CSV export), `src/pages/History.tsx`, `src/pages/SessionDetail.tsx`

## Requirements
- **R1**: The check-in shows a single-select "Session type" chip row with the fixed list `SESSION_TYPES` from `src/utils/sessionTypes.ts`: bouldering, training (board, hangboard, campus), complementary (strength, mobility), competition, active rest. Exactly one type is always selected. _Check:_ `src/components/__tests__/PreSessionForm.test.tsx` › "shows the session type chips", "always has one type selected"
- **R2**: The type preselects the most recently started earlier session's type. With no earlier session, or when that session has no type, it falls back to the default type, `bouldering`. _Check:_ `src/utils/__tests__/sessionTypes.test.ts` › "uses the last session's type", "falls back to the default"
- **R3**: The chosen type is saved on the session when it starts, and old sessions without a type still load and display. _Check:_ `src/pages/__tests__/Session.test.tsx` › "saves the session type on start", `PastSessionsList.test.tsx` › "shows a session without a type"
- **R4**: Each History row and the session detail page show the type label. A session without a type shows "—", never the default type. _Check:_ `PastSessionsList.test.tsx` › "row shows the session type", "untyped session shows a dash"; `SessionDetail.test.tsx` › "shows the session type"
- **R5**: The JSON backup (`buildBackup`) carries the session's type. The problems CSV (`buildProblemsCsv`) has a `session_type` column holding the type id, empty for an untyped session. _Check:_ `src/utils/__tests__/backup.test.ts` › "backup keeps the session type", "problems csv has a session_type column"
- **R6**: A stored value that isn't in `SESSION_TYPES` is treated as missing: it shows "—", is never shown raw, and isn't used as the preselected type. _Check:_ `sessionTypes.test.ts` › "rejects unknown types", "does not preselect an unknown type"
- **R7**: Each type in `SESSION_TYPES` has a stable id, a label, a one-letter abbreviation and a colour (theme palette key), for later views such as the calendar. Colour is always paired with the letter or label, never the only signal. _Check:_ `sessionTypes.test.ts` › "every type has a label, letter and colour", "letters are unique"
- **R8**: No skipped or focused tests are added. _Check:_ `git diff master...HEAD -- . ':!specs' | rg '^\+.*\b(it|test|describe)\.(skip|only)\('` prints nothing

## Constraints
- No Dexie `version()` bump: `type` is not indexed. Indexing it later for calendar queries would be its own spec.
- The type list lives in one util with stable string ids. Labels can change without migrating data.
- Mobile-first: chips at least 40 px tall, wrapping at 360 px.

## Out of scope
- A second "intent" tag (limit, volume, technique, projecting).
- Training phase (base, strength, power-endurance…); that belongs to a goals/phases spec.
- Logging rest days as sessions.
- Editing the type of a past session.
- Filtering History by type.

## Decisions
- Five types; "bouldering" is separate from "training".
- First-session default: bouldering.
- Timer runs (`IntervalRun`) get no type field.
- Untyped old sessions show "—".
- There is no backup restore in the app (export only), so nothing here restores.
- Per-type colour and letter are defined here (R7) for the calendar spec.
