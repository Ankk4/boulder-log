---
status: approved       # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-anchored # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# Log feedback: motion on the Session screen

## Goal
Every log tap gets a quick confirmation where the thumb is. The session bar shows which total changed, and list changes are easy to track by eye. Undo notices get a visible 5 s window that drains and then closes, so the safety net is obvious and doesn't linger forever.

## Context
- Research: `research/tech/animation-and-motion.md` §5 (feedback), §4 (lists), §12 "Session" readings, "Implications" items 2–4. Takeaways entry 2026-11-29 in `research/README.md`.
- Builds on `specs/done/motion-is-lotion/`:
  - `useReducedMotion()` (`src/hooks/useReducedMotion.ts`) gives `{ pref, reduce, setPref }`.
  - `theme.motion.reducedMotion` makes MUI Collapse/Fade instant under reduce.
  - The rule in `src/theme/motion.ts`: skip movement (translate/scale) under reduce; keep opacity/colour fades and informational motion.
- Relevant code:
  - `src/pages/Session.tsx` holds `feedback` state. `showFeedback(target, message, severity, undo?)` and `runUndo` are there.
    - `handleAddProblem`, attempt logging and `handleDeleteProblem` all show info notices with undo.
    - Delete currently targets `{ kind: 'add' }`, so its notice shows under Add Problem.
    - "Session ended" targets `{ kind: 'top' }`.
    - Notices never expire today; they stay until replaced.
  - `src/components/InlineNotice.tsx` enters with Collapse + Fade (150 ms) and has a 3 px left border in the tone colour.
  - `src/components/QuickLog.tsx` renders the problem `List`, sorted with not-done first, then newest first. Send/Flash therefore moves a card down. It also renders the attempt badge (`data-testid="attempt-count"`) and the Flashed/Sent chip.
  - `src/components/ActiveSessionBar.tsx` joins the counts into one string (`parts.join(' · ')`). It shows problems and sends everywhere, and attempts and flashes on `/session` only.
  - `src/components/PastSessionsList.tsx` is the History list (delete via a confirm dialog).
  - `src/utils/undo.ts` (`insertProblem`, `removeProblem`, `replaceProblem`).

## Requirements

### Undo window
- **R1**: A `useUndoWindow` hook in `src/hooks/` runs one countdown per notice key. It works as follows:
  - Expires after `UNDO_WINDOW_MS` = 5000 ms of unpaused time.
  - `pause()` stops the clock; `resume()` continues from the remaining time.
  - A new key restarts the full window.
  - A `null` key means no countdown.
  - Timers are cleared on unmount.

  _Check:_ `src/hooks/__tests__/useUndoWindow.test.ts` › "expires after 5 s", "pause holds the remaining time", "new key restarts the window", "null key never expires", "clears timers on unmount"
- **R2**: In Session, every info notice that offers Undo (Problem added, Attempt/Flash/Send logged, Problem deleted) expires 5 s after it appears.
  - On expiry it collapses out, then the feedback is cleared and Undo is no longer offered.
  - A new action inside the window replaces the notice and restarts the window.
  - Undo pressed before expiry works as today.
  - Error notices and notices without Undo don't expire.
  - "Session ended · Undo" is exempt: it keeps today's behavior (static border, no expiry). Undo is the only way back into a finished session, and Finish is often when the phone gets pocketed.

  _Check:_ `src/pages/__tests__/Session.test.tsx` (fake timers) › "undo notice is gone after 5 s", "a new log restarts the window", "undo before expiry still reverts", "save error notice does not expire", "session ended notice does not expire"
- **R3**: The countdown pauses while the notice has focus within it (e.g. keyboard or screen-reader focus on Undo) or a pointer over it, and resumes when focus or pointer leaves. _Check:_ `src/pages/__tests__/Session.test.tsx` › "focus on Undo pauses the window"
- **R4**: The notice's left border is the timer.
  - It shrinks linearly from full height to zero over the remaining window, and stops while paused.
  - It stays under reduce motion, because it carries information.
  - Notices without a window keep the static border.

  _Check:_ `src/components/__tests__/InlineNotice.test.tsx` › "drain runs for the window and pauses", asserting the drain element's `animation-duration` and `animation-play-state` styles. Also manual (R12).
- **R5**: `InlineNotice` can leave. When it's told to close, it collapses out (instant under reduce via the theme) and reports when it's gone, so the parent clears state only after the exit. _Check:_ `src/components/__tests__/InlineNotice.test.tsx` › "calls onExited after closing"

### Delete in place
- **R6**: Deleting a problem replaces its card with a slim "Problem deleted · Undo" row in the same list slot, not under Add Problem.
  - Undo restores the card into that slot.
  - Expiry collapses the row out (R2).
  - Save errors for add/delete still show under Add Problem.

  _Check:_ `src/pages/__tests__/Session.test.tsx` › "deleted row shows where the card was", "undo restores the card in place". `src/components/__tests__/QuickLog.test.tsx` › "renders the deleted row at the problem's sorted position"

### Tap feedback
- **R7**: When a problem's attempt count changes, its badge plays a short scale bump that restarts on each tap (rapid taps never queue). It is skipped under reduce. _Check:_ manual (R12)
- **R8**: When a problem becomes sent or flashed, the card's background tints and the Flashed/Sent chip fades in. Both are colour/opacity changes, so they stay under reduce. _Check:_ manual (R12)

### Session bar
- **R9**: When a count shown in the active-session bar changes, that count (and only that one) briefly highlights, then returns to normal.
  - No highlight on mount, on navigating between pages, or when the session changes (new session started).
  - The bar's text content stays the same as today (e.g. "2 problems · 1 send"), so screen readers read it unchanged.
  - The highlight is a colour/tint change, so it stays under reduce.

  _Check:_ `src/components/__tests__/ActiveSessionBar.test.tsx` (fake timers) › "highlights only the changed count mid-session", "highlight clears after a moment", "no highlight on mount", "no highlight when a new session starts", asserting a `data-highlight` attribute on each count span.

### Lists
- **R10**: The QuickLog problem list and the History past-sessions list animate insert, remove and reorder with `@formkit/auto-animate` (Send moving a card down included). Movement is turned off when `useReducedMotion().reduce` is true. The library's own OS check is overridden (`disrespectUserMotionPreference: true`), so the in-app setting wins both ways. _Check:_ `src/components/__tests__/QuickLog.test.tsx` and `src/components/__tests__/PastSessionsList.test.tsx` › "list animation off under reduce", which mocks `@formkit/auto-animate/react` and asserts the enable setter receives `false`.
- **R11**: The dependency is pinned exactly to `@formkit/auto-animate` `0.10.2` in `dependencies`. 0.11.0 is under two weeks old. _Check:_ `node -p "require('./package.json').dependencies['@formkit/auto-animate']"` prints `0.10.2`. `npm ls @formkit/auto-animate` resolves `0.10.2`.

### End to end
- **R12**: _Check:_ manual: `npm start` at 390×844, with an active session:
  1. Tap Attempt a few times fast → the badge bumps on every tap, nothing queues, and the bar's attempt count highlights.
  2. Tap Send → the card tints and the chip fades in, the card slides to its new place, and the bar's send count highlights.
  3. Watch the "Send logged" notice → its border drains in 5 s, then it collapses out and the card doesn't snap.
  4. Tab to Undo → the drain stops; tab away → it resumes.
  5. Add a problem → the new card enters and the cards below slide down.
  6. Delete a problem → the card leaves, and the "Problem deleted · Undo" row appears in its slot. Undo puts the card back there.
  7. Settings → Reduce motion **On** → repeat steps 1–6: no bump, no sliding; tint, chip fade, highlight and border drain still show.
  8. History → delete a past session → the row leaves smoothly.
  9. Finish the session → "Session ended · Undo" stays with a static border past 5 s; Undo still reopens the session.

## Constraints
- No Dexie schema change. The undo window is UI state only.
- Animate `transform` and `opacity` for movement. Colour highlights are fine on small elements.
- Exact durations and easings beyond the 5 s window aren't pinned. Follow the research budget (log taps ~100–150 ms, highlights well under a second), and check them in R12.
- Keep motion-is-lotion's rule green: no file outside the provider names the reduced-motion media query. `test "$(rg -l 'prefers-reduced-motion' src --glob '!**/__tests__/**')" = src/theme/AppThemeProvider.tsx` must still pass. Doc comments written for this spec must not contain that string.
- No snackbars or toasts (user preference). Everything stays inline.
- No looping or ambient animation. The red session dot stays static.

## Out of scope
- Timer motion in `WorkoutRun` (progress bar scaleX, phase-label fade, last-3-s pulse): a separate `timer-motion` spec.
- View Transitions and navigation motion (`nav-transitions`), and onboarding cues (`contextual-onboarding`).
- Haptics.
- Changing History's delete confirm dialog to inline undo.
- Animating check-in accordions or goal chips (PreSessionForm).
- A user setting for the undo window length.

## Open questions
- (none)
