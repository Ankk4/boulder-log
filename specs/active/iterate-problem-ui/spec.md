---
status: approved          # draft | approved | done. /run-spec only runs approved specs.
commitment: spec-first # spec-first: frozen after shipping | spec-anchored: kept up to date with the code
---

# Iterate problem UI

## Goal
On the live Session screen, a climber sees their newest problem right under Add, can tell active problems from sent ones at a glance, can't log a French grade that contradicts the gym colour, and can remove a mistaken problem with one tap (and undo it).

## Context
- Source: screenshot `.shots/20261128-050000.png` (phone, live session with three problems).
- Research: none.
- Relevant code:
  - `src/components/QuickLog.tsx`: Add bar, problem cards, Add Problem dialog
  - `src/components/GradePicker.tsx`: French and colour chips
  - `src/pages/Session.tsx`: `handleAddProblem`, `handleAddAttempt`, the `feedback` / `noticeFor` inline-undo plumbing (`FeedbackTarget`)
  - `src/utils/undo.ts`: `removeProblem`, `replaceProblem`
  - `src/utils/problemDefaults.ts`: `lastUsedGrades`, `autoName`, `gradeLabel`
- Inline undo design comes from `specs/done/rework-undo/`. No popups (no snackbar, toast or confirm dialog).

## Requirements

### Grade picker: one or the other
- **R1**: In the grade picker, picking a French grade clears any selected colour, and picking a colour clears any selected French grade. Deselecting a chip still works as before. _Check:_ `src/components/__tests__/GradePicker.test.tsx › "picking a French grade clears the colour"` and `› "picking a colour clears the French grade"`
- **R2**: Opening Add Problem preselects only one grade from the newest problem: its French grade if it has one, otherwise its colour. A legacy problem that has both preselects only the French grade. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "dialog preselects only the French grade when the last problem had both"`
- **R3**: A problem added through the dialog never has both a French grade and a colour. The test picks a colour, then a French grade, then taps Add. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "adds a problem with only one grade"`

### List order
- **R4**: Active problems (not sent or flashed) are listed first, newest first by `createdAt`; a problem added while the list is shown appears at the top. Completed problems (sent or flashed) come after all active ones, also newest first by `createdAt`. Sending or flashing a problem moves its card into the completed group (its R8 notice moves with it). _Check:_ `src/components/__tests__/QuickLog.test.tsx › "lists problems newest first"`, `› "a problem added later renders first"` (rerender with an extra problem), `› "completed problems go below active ones"`, `› "completed problems keep added order among themselves"`

### Card buttons and sent state
- **R5**: On an active card the attempt count is a number badge inside the Attempt button (label stays `Attempt`, badge shows `N`, `0` included). On a sent card the count is in the chip as `Sent · N`; a flashed card's chip stays `Flashed`. Counts include the flash or send. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "attempt button shows the count as a badge"`, `› "a sent chip shows the attempt count"`
- **R6**: On an active card, Attempt is an outlined button in the primary colour (not the default grey) and Send is a filled button in the `success` colour. Both keep the existing behaviour (Send logs a flash with no attempts, otherwise a send). The delete icon uses the secondary text colour. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "attempt is outlined and send is filled"` (also asserts Send uses the success colour), plus manual: R10's run → Attempt doesn't look disabled and Send is clearly the main action.
- **R7**: A sent card shows a green `Sent · N` chip with a check icon and a flashed card shows a green `Flashed` chip with a star icon, on the title row. Neither shows Attempt or Send buttons. The swap happens while the card is shown, not only on mount. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "a sent problem shows Sent and no buttons"`, `› "a flashed problem shows Flashed"`, `› "sending swaps the buttons for the label"` (rerender the same problem with `send: true`)
- **R8**: The inline undo notice for a problem still renders on that problem's card after it is sent or flashed, so "Send logged · Undo" stays reachable. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "undo notice shows on a sent card"`

### Quick delete
- **R9**: Every card, active or sent, has a delete icon button labelled `Delete <problem name>`. Tapping it calls `onDeleteProblem(problemId)` straight away, with no confirmation dialog. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "delete calls onDeleteProblem without a dialog"`
- **R10**: Deleting removes the problem and all its attempts from `db.problems`, `db.attempts` and the session's `problems`, then shows the inline notice `Problem deleted` with Undo under the Add bar (the `add` notice slot). _Check:_ `src/pages/__tests__/Session.test.tsx › "deletes a problem and its attempts"`, plus manual: `npm start` → start a session, add 3 problems, log an attempt on one, delete it → card gone, the top bar's problem and attempt counts drop, `Problem deleted · Undo` shows under Add, no popup.
- **R11**: Undo after a delete restores the problem, its attempts, and its original position in the session's `problems`. _Check:_ `src/utils/__tests__/undo.test.ts › "insertProblem puts the problem back at its index"` and `› "insertProblem appends when the index is past the end"`; `src/pages/__tests__/Session.test.tsx › "undo restores a deleted problem"` (delete, then tap Undo mid-flow)
- **R12**: If the delete fails to save, the existing inline save error shows in the `add` notice slot and the problem stays listed. _Check:_ `src/pages/__tests__/Session.test.tsx › "a failed delete shows an inline error"`

### Add bar
- **R13**: The Add Problem bar has the same background as the card around it, so no darker band shows. It stays sticky above the bottom nav on phones, and the Add Problem button spans the full width. The Add Problem dialog stays a dialog. _Check:_ manual: `npm start` → `box-shot` at `390x844` with ≥ 4 problems, scrolled → no visible band behind Add, the bar sticks above the nav, and the button is full width; at desktop width the bar is static.
- **R14**: Visual pass on the sent state. _Check:_ manual: same run as R13 → sent and flashed cards are visibly shorter than active ones, and the `Sent` / `Flashed` chip is readable in dark and light theme.
- **R15**: Outlined buttons in the primary colour (Attempt, Check-in, and any other default outlined button) don't look disabled in either theme: a theme override in `src/theme/theme.ts` gives them a light tinted fill of the primary colour, a full-opacity primary border and `text.primary` text. Contained and text buttons are unchanged. _Check:_ `src/theme/__tests__/theme.test.ts › "outlined primary buttons get a tonal fill"`, plus manual: R13's run in both themes → Attempt and Check-in look tappable, and Send / Finish still read as the main action.
- **R16**: Each card's top row holds name, grade, chip (when done) and delete. The grade is the French grade as text, or for a colour grade a colour swatch plus the range with no `Color:` / `French Grade:` prefix. There is no separate grade line, so a done card is one row. A legacy problem with both grades shows both. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "the grade shows on the title row without a prefix"`, `› "a colour grade shows its swatch"`, plus manual: R13's run → names truncate before the grade, chip and delete at 390px.
- **R17**: The star icon in the `Flashed` chip uses the theme's `secondary` colour (the Finish Session amber); the chip itself stays green. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "the flashed star uses the secondary colour"`, plus manual: R13's run → the star is visible on the chip in both themes.
- **R18**: The card's top row reads grade, then name, on the left (the grade first: French grade as text, or colour swatch plus range), with the chip and delete icon pinned to the right edge. Name, grade, chip and delete are vertically centred on one line, and the name truncates first. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "the grade comes before the name and the chip sits with delete"`, plus manual: R13's run → grades start at the same x on every card, and a long name truncates before the chip and delete.

## Constraints
- No schema change. Legacy problems that have both grades stay as they are, and their cards keep showing both.
- No new popups: delete has no confirm dialog, and its undo is inline (see memory note on popups).
- Mobile first: touch targets stay at least 48px high, including the delete icon button.
- Keep the existing a11y conventions from `specs/done/ui-a11y-pass/`: the notice role is `status`, and buttons have visible or aria labels.

## Out of scope
- Editing a problem's name or grade.
- Moving the add form inline (it stays a dialog).
- Changing the card subtitle text (`French Grade: … | Color: …`) or the colour-range wording, beyond R5/R7/R16 (prefixes and `• Completed` removed, grade moved to the title row).
- Migrating or cleaning legacy problems that have both grades.
- Taking back a single attempt after its undo notice is gone.
- The History / SessionDetail views.

## Open questions
- (none, settled in the interview: one-or-the-other grades, newest first, outlined Attempt + filled Send with sent labels, sticky same-surface add bar, quick delete with inline undo and no confirm)
