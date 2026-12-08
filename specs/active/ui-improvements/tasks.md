# Tasks: UI improvements: native feel pass

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Prerequisite: `session-type` is merged into (or stacked below) this branch. T2 restyles its chip row.

## T1 — Theme pass: 12 px corners, no all-caps, taller buttons and chips
- covers: [R1, R2, R3, R11]
- runner: implementer
- allowed files: `src/theme/theme.ts`, `src/theme/__tests__/theme.test.ts`, `src/components/QuickLog.tsx`
- check: `npx vitest run src/theme src/__tests__/theme-usage.test.ts src/components/__tests__/QuickLog.test.tsx`
- tests to add: the R1 and R2 test names from `spec.md`, run against `createAppTheme('light')` and `createAppTheme('dark')`. Assert on the theme object (`shape.borderRadius`, `components.MuiButton.styleOverrides` / `MuiChip`), not on rendered layout.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Add `shape: { borderRadius: 12 }` to `createAppTheme`. Put `textTransform: 'none'` and the min heights in `MuiButton.styleOverrides.root` / `sizeLarge` and `MuiChip.styleOverrides.root`, next to the existing outlined-primary `variants`.
  - Chips stay pill-shaped: MUI chips use their own radius (height / 2), not `shape.borderRadius`. Check that it still holds after the min-height change.
  - R3: `QuickLog.tsx:284` has `borderRadius: 4`, the count badge. Make it an explicit pill (`'999px'`). `borderRadius: 1` or `0.5` elsewhere (InlineNotice, ActiveSessionBar, WorkoutRun) may stay theme-relative.

## T2 — Flat check-in rows, overline section labels, hidden empty summaries, scrolling type chips
- covers: [R4, R5, R6, R7]
- runner: implementer
- allowed files: `src/components/PreSessionForm.tsx`, `src/components/__tests__/PreSessionForm.test.tsx`
- check: `npx vitest run src/components/__tests__/PreSessionForm.test.tsx`
- tests to add: the R5 and R6 test names from `spec.md`. The R6 test sets a rating, asserts the summary text is in the row header, clears it (clicking the same value or the clear control, whichever `RatingPicker` uses) and asserts the summary is gone. Update the existing `toHaveTextContent('Not recorded')` assertion (line ~50) to the new empty state. This is an intended behaviour change, so say so in the commit.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - `summarize`, `goalsSummary` and `notesSummary` return `undefined` (or `''`) when empty, and `Group` renders the second `Typography` only when there is a summary.
  - R4 flat rows: `Accordion` with `elevation={0}`, `square`, `disableGutters`, a transparent background, and a `Divider`-style bottom border (`borderBottom: 1, borderColor: 'divider'`). Hide MUI's `&::before` line, so there's exactly one divider per row. Keep the expand/collapse behaviour and its tests.
  - R5: section headings use `variant="overline"` with `color="text.secondary"` and `component="h3"` (they're currently `h6` elements; keep them as headings).
  - R7: the session-type chip row (from `session-type` T2) becomes `display: 'flex'`, `flexWrap: 'nowrap'`, `overflowX: 'auto'` with `flexShrink: 0` chips and a fixed height. Hide the scrollbar visually only if it still scrolls by touch and keyboard. On mount, scroll the selected chip into view with `scrollIntoView({ inline: 'nearest', block: 'nearest' })` inside an effect. jsdom has no `scrollIntoView`, so guard it (`el.scrollIntoView?.(…)` won't type-check under strict rules; check `typeof el.scrollIntoView === 'function'`). R7 is manual only.
  - Colours from theme tokens only (`theme-usage.test.ts`).

## T3 — Session page: no outer card on check-in, pinned Start and Done
- covers: [R4, R8]
- runner: implementer
- allowed files: `src/pages/Session.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/pages/__tests__/Session.test.tsx`
- tests to add: the R8 test names from `spec.md`. "start button follows the check-in form" uses `compareDocumentPosition` between a check-in row header (e.g. the "Physical" button) and the "Start session" button. Assert the session start on the typed `db` mock (see existing tests).
- parallel-safe: no
- schema-change: no
- depends-on: [T5]
- notes:
  - The new-session branch (~line 433) drops its `<Paper>`. In the live branch (~line 459), only the `view === 'checkin'` content moves out of the Paper. The QuickLog and wrap-up views keep it (out of scope).
  - Move "Start session" below `PreSessionForm` and `BackupReminder`. Wrap it in a `position: 'sticky'` box at `bottom: { xs: calc(BOTTOM_NAV_HEIGHT + env(safe-area-inset-bottom)), md: 0 }`, using the `BOTTOM_NAV_HEIGHT` constant T5 adds to `src/theme/layout.ts`. Give it the page background behind it and `py: 1`, so rows scroll under it cleanly. The same goes for "Done".
  - Sticky inside the flow keeps the end of the form reachable without extra padding. If you use `fixed` instead, add matching bottom padding (R8).
  - Button: `variant="contained" color="secondary" size="large" fullWidth`. T1 gives it ≥ 48 px.

## T4 — Page title in the phone app bar
- covers: [R9]
- runner: implementer
- allowed files: `src/components/PageTitleContext.ts`, `src/components/PageTitleProvider.tsx`, `src/components/PageHeader.tsx`, `src/components/Layout.tsx`, `src/components/__tests__/Layout.test.tsx`, `src/components/__tests__/PageHeader.test.tsx`
- check: `npx vitest run src/components/__tests__/Layout.test.tsx src/components/__tests__/PageHeader.test.tsx`
- tests to add: the R9 test names from `spec.md`. "title follows navigation" renders two routes in a `MemoryRouter`, navigates mid-test, and asserts the level-1 heading changes. Update the existing phone-width `getByRole('heading', { name: 'Matside' })` assertions (Layout.test lines ~82, 123) for the new behaviour: on phone, the logo link keeps the name "Matside" and the h1 is the page title. Keep the desktop and focus-mode ones.
- parallel-safe: no
- schema-change: no
- depends-on: []
- notes:
  - `PageTitleContext.ts` holds the context and a `usePageTitleSlot()` hook. `PageTitleProvider.tsx` holds the provider component. Keep them in separate files (`react-refresh/only-export-components`). Export only what's used (knip).
  - `PageHeader` reads the context. When there is a provider and the viewport is below `md`, it registers `{ title, action }` in an effect, clears it on unmount, and renders nothing. Otherwise (desktop, or no provider as in `PageHeader.test`) it renders as today (h2).
  - `Layout` wraps `LayoutShell` in the provider. On phones, the Toolbar shows the logo link (`aria-label="Matside"`, no text), the page title as `Typography component="h1"` with ellipsis, and the action pushed right. Desktop Toolbar is unchanged.
  - The phone/desktop split uses the same `useMediaQuery(theme.breakpoints.up('md'))` as Layout. See how `Layout.test.tsx` mocks `matchMedia` (~line 56).

## T5 — Bottom nav: active pill, fixed label size, safe area
- covers: [R10, R11]
- runner: implementer
- allowed files: `src/components/Layout.tsx`, `src/theme/layout.ts`, `src/components/__tests__/Layout.test.tsx`
- check: `npx vitest run src/components/__tests__/Layout.test.tsx src/__tests__/theme-usage.test.ts`
- tests to add: "active nav item is marked current" from `spec.md` (`aria-current="page"` moves after navigating).
- parallel-safe: no
- schema-change: no
- depends-on: [T4]
- notes:
  - Add `export const BOTTOM_NAV_HEIGHT = 56` (or the height you end up with, at least 56) to `src/theme/layout.ts`. Use it for the `main` bottom padding in `Layout.tsx` (it's currently a literal `56px`). T3 uses it too.
  - Fixed label size: override `'& .MuiBottomNavigationAction-label, & .Mui-selected .MuiBottomNavigationAction-label': { fontSize: '0.75rem' }` (or via `theme.ts` `MuiBottomNavigationAction` if you prefer, but `theme.ts` isn't in this task's files, so keep it in `sx`).
  - Pill: style the icon wrapper of the selected action (`'&.Mui-selected svg'` or a wrapping `Box`) with `bgcolor` from a theme token (e.g. `alpha(theme.palette.secondary.main, 0.24)` computed from `useTheme()`, no literals), `borderRadius: '999px'`, about 64×32 px.
  - Safe area: keep `pb: 'env(safe-area-inset-bottom)'` on the nav Paper and make sure the nav height doesn't absorb it. `viewport-fit=cover` is already in `index.html`.
