---
status: approved       # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-anchored # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# Motion is lotion: reduced-motion foundation

## Goal
The app respects the climber's motion preference. MUI transitions follow the OS "reduce motion" setting by default, and an in-app **Reduce motion: System / On / Off** setting overrides it. Later motion specs (log feedback, timer polish, nav transitions) then build on one switch instead of each reading the media query.

## Context
- Research: `research/tech/animation-and-motion.md` §9 (accessibility and reduced motion), §11 (tooling), "Implications" item 1. Takeaways entry 2026-11-29 in `research/README.md`.
- MUI 9.5 supports `createTheme({ motion: { reducedMotion } })` with `'never' | 'system' | 'always'` (`node_modules/@mui/material/styles/createMotion.d.ts`). It defaults to `'never'`, so the OS setting is ignored today. Under `system`/`always`, Collapse, Fade, Accordion, Menu, Dialog and LinearProgress skip their animation and keep their callbacks.
- Relevant code:
  - `src/App.tsx` builds the theme once at module level (`createAppTheme(DEFAULT_THEME_MODE)`).
  - `src/theme/theme.ts` has `createAppTheme(mode)`.
  - `src/components/InlineNotice.tsx` reads `(prefers-reduced-motion: reduce)` itself via `useMediaQuery`. It is the only reader in `src/`.
  - `src/utils/storage.ts` has the `readPref`/`writePref` localStorage helpers (keys prefixed `matside.`). They swallow storage errors.
  - `src/hooks/FocusModeContext.ts` + `FocusModeProvider.tsx` + `useFocusMode.ts` is the context/provider/hook split to copy.
  - `src/pages/Settings.tsx` currently renders only `PageHeader` + `DataCard`.

## Requirements

- **R1**: The preference is stored in localStorage under `matside.reduceMotion` as `'system' | 'on' | 'off'`. A missing or unknown value, or storage that throws, reads as `'system'`. _Check:_ `src/utils/__tests__/storage.test.ts › "reduce-motion pref defaults to system"`, `› "reduce-motion pref round-trips on and off"`, `› "reduce-motion pref ignores unknown values"`
- **R2**: A pure mapping in `src/theme/motion.ts`:
  - `system → 'system'`, `on → 'always'`, `off → 'never'` for MUI.
  - Effective reduce is `true` for `on`, `false` for `off`, and the OS value for `system`.

  _Check:_ `src/theme/__tests__/motion.test.ts › "maps prefs to MUI reducedMotion"`, `› "resolves effective reduce from pref and OS"`
- **R3**: `createAppTheme(mode, reducedMotion?)` sets `theme.motion.reducedMotion`, defaulting to `'system'` when no argument is passed. _Check:_ `src/theme/__tests__/theme.test.ts › "reduced motion defaults to system"`, `› "reduced motion follows the argument"`
- **R4**: An app-level provider owns the preference and the MUI `ThemeProvider`.
  - Calling `setPref` mid-session persists the value and changes `theme.motion.reducedMotion` for consumers without a reload.
  - With pref `system`, an OS media-query change mid-session flips the effective `reduce` value.
  - With `on`/`off`, OS changes are ignored.
  - The media-query listener is removed on unmount.
  - Without `matchMedia`, OS reduce counts as `false`.

  _Check:_ `src/theme/__tests__/AppThemeProvider.test.tsx › "setPref updates the theme mid-session"`, `› "OS change flips reduce under system"`, `› "OS change ignored under on and off"`, `› "removes the media listener on unmount"`
- **R5**: `useReducedMotion()` returns `{ pref, reduce, setPref }`. Outside the provider it returns `pref: 'system'`, `reduce: false` and a no-op `setPref`, and doesn't throw. _Check:_ `src/hooks/__tests__/useReducedMotion.test.tsx › "returns provider values"`, `› "falls back outside the provider"`
- **R6**: `App.tsx` uses the provider, so the whole app (pages, Layout, dialogs) gets the preference-driven theme. Theme mode stays `DEFAULT_THEME_MODE`. _Check:_ `npx vitest run src/__tests__/App.test.tsx` passes, and `rg -n "createAppTheme" src --glob '!**/__tests__/**'` matches only `src/theme/theme.ts` and the provider file.
- **R7**: Settings shows a "Reduce motion" control with three options: System, On, Off.
  - The current pref is selected on load.
  - Choosing an option saves it immediately (no Save button, no snackbar or toast).
  - Short inline helper text says System follows the device setting.
  - Each option is a ≥ 48 px touch target and is exposed to assistive tech as a single-choice group.

  _Check:_ `src/pages/__tests__/Settings.test.tsx › "reduce motion shows the stored pref"`, `› "choosing On saves and selects it"`
- **R8**: No component reads `prefers-reduced-motion` directly. `InlineNotice` drops its `useMediaQuery` and fixed-zero timeout and relies on the theme. Its 150 ms enter stays when motion is allowed. _Check:_ `rg -l "prefers-reduced-motion" src --glob '!**/__tests__/**'` prints only the provider file (`src/theme/AppThemeProvider.tsx`). `npx vitest run src/components/__tests__/InlineNotice.test.tsx` passes.
- **R9**: End-to-end behavior.
  - _Check:_ manual: `npm start` →
    1. Settings → Reduce motion **On** (OS reduce off).
    2. Open New session and expand a check-in accordion → it opens instantly.
    3. Log a problem → the inline "Problem added" notice appears without sliding.
    4. Switch to **Off** → the accordion and notice animate again, with no reload.
    5. Switch to **System** with the OS/DevTools "prefers-reduced-motion: reduce" emulation on → instant again.
  - _Check:_ manual: with **On**, run a workout timer → the progress bar still advances each second and the phase background still changes colour (information is kept, only movement goes).
  - _Check:_ manual: at 390×844 the Settings control fits without horizontal scroll and the options are easy to tap.

## Constraints
- No Dexie schema change. The pref is a device-level localStorage value, like the backup snooze, and isn't part of backup/export.
- No new dependencies.
- The reduced-motion rule for later specs: wrap movement (translate, scale) so it is skipped when `reduce` is true or under `@media (prefers-reduced-motion: reduce)` via the theme. Keep opacity/colour fades and informational motion (timer progress). Put this as a short doc comment in `src/theme/motion.ts` so future implementers find it.
- Keep `theme.transitions` at MUI's defaults. Don't add custom duration tokens until a spec uses them (knip fails on unused exports).
- Files stay split for `react-refresh/only-export-components`: context, hook and provider component each in their own file.

## Out of scope
- Any new animation (log-tap feedback, counter highlight, undo-border drain, list FLIP, timer pulse/phase-label fade, View Transitions, onboarding cues). These belong to later specs from the research note. The planned list animation will use `@formkit/auto-animate` (decided in this interview), added by that spec.
- Changing the WorkoutRun background colour fade. It is a colour fade and stays under reduce.
- A haptics setting, a light/dark theme toggle, or other new Settings sections.
- Custom motion tokens or `linear()` springs.

## Open questions
- (none)
