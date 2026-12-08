---
status: approved       # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-first # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# UI improvements: native feel pass

## Goal
The app should stop looking like a default MUI web form on a phone. Starting a session should be: pick a type, then tap a clear Start button under your thumb. The screen should have one header, no nested cards, no wall of "Not recorded", and a bottom nav that doesn't shift.

## Context
- Research: `research/tracking/qol-mobile-interaction-patterns.md` (48 px targets, 8 px gaps, thumb reach), `research/README.md` QoL list items 3 and 9. This repo is public, so link the notes by path and don't quote them.
- Before: `.shots/20261208-140606.png` (390 px wide, dark mode).
- Relevant code: `src/theme/theme.ts`, `src/theme/brand.ts`, `src/components/Layout.tsx`, `src/components/PageHeader.tsx`, `src/components/PreSessionForm.tsx`, `src/pages/Session.tsx` (check-in branches ~line 430–475), `src/components/QuickLog.tsx:284`
- Builds on `specs/active/session-type` (the type chip row). This spec is approved after it, so `/run-stack` builds it on top. It replaces that spec's "wrapping at 360 px" constraint with R7 below.

## Requirements
- **R1**: The theme sets `shape.borderRadius` to 12 and `textTransform: 'none'` for buttons, so no button text is upper-cased. _Check:_ `src/theme/__tests__/theme.test.ts` › "uses 12 px corners", "buttons keep their text case" (both modes)
- **R2**: Buttons and chips are taller than MUI's defaults: medium buttons at least 40 px, large buttons at least 48 px, and medium chips at least 36 px. _Check:_ `theme.test.ts` › "buttons and chips have touch-sized min heights"; manual: `npm start` at 390×844 → Session and Timer pages → buttons and chips look taller and rounder than in the before shot
- **R3**: No `sx` border-radius multiplier above 1 remains (at 12 px, the QuickLog count badge's `borderRadius: 4` would become 48 px). Pills and badges use an explicit px value. _Check:_ `rg -n "borderRadius: ([2-9]|1\.\d)" src -g '!**/__tests__/**'` prints nothing; manual: QuickLog attempt-count badge, InlineNotice, ActiveSessionBar and WorkoutRun look the same as before or rounder, and nothing turns into a blob
- **R4**: Both check-in views (new session and the live session's "check-in" view) have no outer card. The sections sit on the page background as flat lists: each row is a full-width line with a hairline divider between rows, with no per-row border, elevation or different background. Rows still expand and collapse as before. _Check:_ existing `PreSessionForm.test.tsx` expand/collapse tests pass; manual: `npm start` at 390×844 → Session → no box-in-box: no card around the form and no bordered tile per row
- **R5**: Section headings ("Session type", "How you feel", "Plan") are small, muted overline labels (`text.secondary`), clearly smaller than the row titles ("Physical", "Goals"). They stay headings for screen readers. _Check:_ `PreSessionForm.test.tsx` › "section labels are headings"; manual: the row titles stand out more than the section labels
- **R6**: A row with nothing recorded shows only its title and the expand chevron, with no summary line. When the climber sets a value, the summary appears in that row. When they clear it, the summary goes away again. The text "Not recorded" is gone from the app. _Check:_ `PreSessionForm.test.tsx` › "empty row shows only its title", "summary appears after a value is set and hides when cleared" (drives the change mid-test); `rg -n "Not recorded" src -g '!**/__tests__/**'` prints nothing
- **R7**: The session type chips sit in one row that never wraps and scrolls sideways when it overflows. The row has a fixed height, so picking a chip doesn't move the content below. When the form opens, the selected chip is in view. _Check:_ manual: `npm start` at 360×740 → Session → the chips are on one line, the row swipes sideways, and with "Active rest" preselected (set it on the previous session) it is visible without swiping
- **R8**: "Start session" (new-session view) and "Done" (live check-in view) are filled buttons in the accent colour (`secondary`), at least 48 px tall and full width. They are pinned at the bottom of the viewport, just above the bottom nav on phones (bottom edge of the content column on desktop), and stay visible while the form scrolls. The page gets enough bottom padding that the last row (Notes, and the backup reminder) can scroll fully above the button. In the DOM, the button comes after the form, so keyboard order follows the screen. Both buttons still do what they did. _Check:_ `src/pages/__tests__/Session.test.tsx` › "start button follows the check-in form", "start button starts a session", "done button returns to the live view"; manual: 390×844 → expand every row → scroll to the end → Notes field and backup reminder are fully visible above the pinned button, and the button doesn't look disabled in either theme
- **R9**: On phones (below `md`), the sticky app bar shows the current page's title, plus that page's `PageHeader` action if it has one, in place of the "Matside" text. The page body no longer shows its own title. The logo stays as a link to Overview with the accessible name "Matside". The page title is the single level-1 heading. When the climber navigates to another page, the app bar title changes to that page's. Desktop is unchanged: "Matside" heading, nav tabs, and the in-page title. Focus mode still hides the app bar. _Check:_ `src/components/__tests__/Layout.test.tsx` › "phone app bar shows the page title", "phone app bar title follows navigation", "phone app bar shows the page action", "desktop keeps Matside and the in-page title", "logo links to overview"; manual: 390×844 → each nav tab → one header bar with the right title; Timer shows its "New" button in the bar
- **R10**: In the bottom nav, the active item has a rounded pill behind its icon (Material 3 style, theme colour, works in light and dark). Labels have the same font size selected and unselected, so switching tabs moves nothing. `aria-current="page"` stays on the active item. Labels clear the home-indicator area: the safe-area inset is padding below the nav, not overlapping it. _Check:_ `Layout.test.tsx` › "active nav item is marked current"; manual: 390×844 → tap through all five tabs → no label grows or shifts and the pill moves to the tapped tab; on an iPhone or a Chromium device profile with a safe-area inset, the labels sit above the home indicator
- **R11**: No colour literals are added outside `src/theme/`, and nothing is suppressed or skipped. _Check:_ `src/__tests__/theme-usage.test.ts` passes; `git diff master...HEAD -- . ':!specs' | rg '^\+.*(\b(it|test|describe)\.(skip|only)\(|eslint-disable|@ts-ignore|as any)'` prints nothing

## Constraints
- No data model change and no Dexie `version()` bump.
- Light and dark modes both. Colours come from theme tokens (`theme-usage.test.ts` enforces this).
- Touch targets at least 48 px for the pinned action and nav items, with 8 px gaps (research note above).
- Inline UI only: no new snackbars, toasts or dialogs (user preference).
- Phone layout is the target. Desktop (`md` and up) only needs to stay correct, not to change.
- Existing tests that assert old behaviour (the "Not recorded" summary in `PreSessionForm.test.tsx`, and the "Matside" heading on phone in `Layout.test.tsx`) are updated as intended behaviour changes, not deleted. Each task says which tests it changes.

## Out of scope
- An iOS-style large title that shrinks on scroll.
- Removing cards from other pages (Overview, SessionDetail, Settings, History). They only change through the theme.
- The live QuickLog and wrap-up views of the Session page, apart from the theme.
- Check-in content changes (new items, "same as last time", quick start). Those belong to `checkin-v2`.
- New brand colours, or a light/dark/system setting.
- Desktop navigation changes.

## Decisions
- Scope: all eight points from the review.
- Empty rows hide their summary, and the check-in keeps its rows (it doesn't collapse into one optional row).
- Section style: flat list with dividers, with no card per section.
- Type chips: a single row that scrolls sideways (amends `session-type`).
- Header: on phones the page title goes in the app bar; desktop stays as it is.
- Radius: 12 px.
- The pinned action applies to both Start and Done.
- Pinned button colour: `secondary` (the warm accent). Dark mode's `primary` (#A9B4BC) is the pale grey that makes Start look disabled.

## Open questions
- None.
