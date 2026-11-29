# Tasks: Motion is lotion (reduced-motion foundation)

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

## T1 — Pref storage, motion mapping, theme argument
- covers: [R1, R2, R3]
- runner: implementer
- allowed files: `src/theme/motion.ts`, `src/theme/__tests__/motion.test.ts`, `src/utils/storage.ts`, `src/utils/__tests__/storage.test.ts`, `src/theme/theme.ts`, `src/theme/__tests__/theme.test.ts`
- check: `npx vitest run src/theme/__tests__/motion.test.ts src/utils/__tests__/storage.test.ts src/theme/__tests__/theme.test.ts`
- tests to add: the R1/R2/R3 test names from `spec.md`; storage tests cover a throwing `localStorage.getItem` → `'system'`.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Export `type ReduceMotionPref = 'system' | 'on' | 'off'` from `src/theme/motion.ts`. `storage.ts` imports it as a type.
  - Put the mapping functions there too (names are your choice, e.g. `toMuiReducedMotion`, `resolveReducedMotion`). Use MUI's `ReducedMotionMode` type from `@mui/material/styles` if it is exported there; otherwise use the literal union.
  - Add the spec's Constraints doc comment (the rule for later motion specs) at the top of `motion.ts`.
  - In `storage.ts`, reuse the existing private `readPref`/`writePref` and add a `REDUCE_MOTION_KEY = 'matside.reduceMotion'` constant beside the others.
  - `createAppTheme(mode, reducedMotion = 'system')` passes `motion: { reducedMotion }` to `createTheme`. Leave `theme.transitions` alone.
  - Knip counts test files as entries, so exports used only by tests are fine until T2 uses them.

## T2 — Provider, context, hook; wire into App
- covers: [R4, R5, R6]
- runner: implementer
- allowed files: `src/hooks/ReducedMotionContext.ts`, `src/hooks/useReducedMotion.ts`, `src/hooks/__tests__/useReducedMotion.test.tsx`, `src/theme/AppThemeProvider.tsx`, `src/theme/__tests__/AppThemeProvider.test.tsx`, `src/App.tsx`
- check: `npx vitest run src/theme/__tests__/AppThemeProvider.test.tsx src/hooks/__tests__/useReducedMotion.test.tsx src/__tests__/App.test.tsx`
- tests to add: the R4/R5 test names from `spec.md`.
  - The OS-change test replaces `window.matchMedia` with a mock that captures the `change` listener, then fires it mid-test and asserts `reduce` flips (pref `system`) or doesn't (pref `on`/`off`).
  - Theme assertions read `useTheme().motion.reducedMotion` from a probe component.
- parallel-safe: no
- schema-change: no
- depends-on: [T1]
- notes:
  - Copy the split from `src/hooks/FocusModeContext.ts` / `FocusModeProvider.tsx` / `useFocusMode.ts`. The context value is `{ pref, reduce, setPref }`, with `null` default.
  - The hook's outside-provider fallback is R5.
  - The provider (`AppThemeProvider`, component-only file for `react-refresh/only-export-components`) reads the initial pref from `storage.ts` and subscribes to `window.matchMedia('(prefers-reduced-motion: reduce)')` with `addEventListener('change')`, removed on cleanup. Guard against a missing `matchMedia` (R4).
  - Build the theme with `useMemo` on `createAppTheme(DEFAULT_THEME_MODE, <mapped pref>)` and render MUI `ThemeProvider` around children.
  - `setPref` writes storage, then sets state.
  - In `App.tsx`, replace the module-level `theme` and `ThemeProvider` with `<AppThemeProvider>`; keep `CssBaseline` inside it. After this, only `theme.ts` and `AppThemeProvider.tsx` mention `createAppTheme` outside tests (R6 check).
  - The global `matchMedia` mock in `src/setupTests.ts` returns `matches: false`. Don't edit setupTests; override per test and restore afterwards.

## T3 — Settings "Reduce motion" control
- covers: [R7]
- runner: implementer
- allowed files: `src/pages/Settings.tsx`, `src/pages/__tests__/Settings.test.tsx`
- check: `npx vitest run src/pages/__tests__/Settings.test.tsx`
- tests to add: the R7 test names from `spec.md`.
  - Render inside `AppThemeProvider`. Outside it, `setPref` is a no-op.
  - Seed `localStorage` for the "stored pref" case.
  - Assert the selected option via `aria-pressed`/`checked` and `localStorage.getItem('matside.reduceMotion')`.
  - Keep the existing heading/DataCard test passing.
- parallel-safe: yes (once T2 is merged; no file overlap with T4)
- schema-change: no
- depends-on: [T2]
- notes:
  - Use `useReducedMotion()`. A labelled single-choice group (MUI `ToggleButtonGroup` with `exclusive` and `aria-label`, or a `RadioGroup`) is fine. Layout and wording beyond R7 are your call; check layout manually.
  - Ignore a `null` change from `ToggleButtonGroup`, which fires when the user re-clicks the selected option.
  - Helper text is plain inline text, not a toast (user dislikes popups).
  - Place it below `DataCard`. Wrap it in a card or section consistent with `DataCard`'s look.

## T4 — InlineNotice relies on the theme; end-to-end check
- covers: [R8, R9]
- runner: implementer
- allowed files: `src/components/InlineNotice.tsx`, `src/components/__tests__/InlineNotice.test.tsx`
- check: `npx vitest run src/components/__tests__/InlineNotice.test.tsx && test "$(rg -l 'prefers-reduced-motion' src --glob '!**/__tests__/**')" = src/theme/AppThemeProvider.tsx`
- tests to add: none required; existing tests must pass unchanged.
- parallel-safe: no
- schema-change: no
- depends-on: [T2, T3]
- notes:
  - Remove `useMediaQuery` and the `reduceMotion ? 0 : ENTER_MS` branch, and pass `timeout={ENTER_MS}`. MUI's `theme.motion.reducedMotion` (set by T2) now makes Collapse/Fade instant under reduce.
  - Drop the now-unused `useMediaQuery` import.
  - R9 is manual. After T4, the orchestrator runs `npm start` and walks R9's steps (DevTools rendering → emulate `prefers-reduced-motion: reduce` for step 5; `box-shot` at 390×844 for the Settings layout). It depends on T3 only so that R9 runs on the finished feature.
