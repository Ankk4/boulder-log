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
- **R4**: Problem cards are listed newest first by `createdAt`. When a problem is added while the list is shown, it appears at the top. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "lists problems newest first"` and `› "a problem added later renders first"` (rerender with an extra problem)

### Card buttons and sent state
- **R5**: Each card shows its attempt count next to the title as `1 attempt` or `N attempts` (`0 attempts` included), counting every logged attempt including the flash or send. The Attempt button no longer shows the count. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "shows the attempt count by the title"` (replaces the `Attempt (n)` assertions)
- **R6**: On an active card, Attempt is an outlined button and Send is a filled button. Both keep the existing behaviour (Send logs a flash with no attempts, otherwise a send). _Check:_ `src/components/__tests__/QuickLog.test.tsx › "attempt is outlined and send is filled"`, plus manual: R10's run → the two buttons look clearly different in weight.
- **R7**: A sent card shows a `Sent ✓` label and a flashed card shows a `Flashed` label. Neither shows Attempt or Send buttons. The swap happens while the card is shown, not only on mount. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "a sent problem shows Sent and no buttons"`, `› "a flashed problem shows Flashed"`, `› "sending swaps the buttons for the label"` (rerender the same problem with `send: true`)
- **R8**: The inline undo notice for a problem still renders on that problem's card after it is sent or flashed, so "Send logged · Undo" stays reachable. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "undo notice shows on a sent card"`

### Quick delete
- **R9**: Every card, active or sent, has a delete icon button labelled `Delete <problem name>`. Tapping it calls `onDeleteProblem(problemId)` straight away, with no confirmation dialog. _Check:_ `src/components/__tests__/QuickLog.test.tsx › "delete calls onDeleteProblem without a dialog"`
- **R10**: Deleting removes the problem and all its attempts from `db.problems`, `db.attempts` and the session's `problems`, then shows the inline notice `Problem deleted` with Undo under the Add bar (the `add` notice slot). _Check:_ `src/pages/__tests__/Session.test.tsx › "deletes a problem and its attempts"`, plus manual: `npm start` → start a session, add 3 problems, log an attempt on one, delete it → card gone, the top bar's problem and attempt counts drop, `Problem deleted · Undo` shows under Add, no popup.
- **R11**: Undo after a delete restores the problem, its attempts, and its original position in the session's `problems`. _Check:_ `src/utils/__tests__/undo.test.ts › "insertProblem puts the problem back at its index"` and `› "insertProblem appends when the index is past the end"`; `src/pages/__tests__/Session.test.tsx › "undo restores a deleted problem"` (delete, then tap Undo mid-flow)
- **R12**: If the delete fails to save, the existing inline save error shows in the `add` notice slot and the problem stays listed. _Check:_ `src/pages/__tests__/Session.test.tsx › "a failed delete shows an inline error"`

### Add bar
- **R13**: The Add Problem bar has the same background as the card around it, so no darker band shows. It stays sticky above the bottom nav on phones, and the Add Problem button spans the full width. The Add Problem dialog stays a dialog. _Check:_ manual: `npm start` → `box-shot` at `390x844` with ≥ 4 problems, scrolled → no visible band behind Add, the bar sticks above the nav, and the button is full width; at desktop width the bar is static.
- **R14**: Visual pass on the sent state. _Check:_ manual: same run as R13 → sent and flashed cards are visibly shorter than active ones, and the `Sent ✓` / `Flashed` label is readable in dark and light theme.

## Constraints
- No schema change. Legacy problems that have both grades stay as they are, and their cards keep showing both.
- No new popups: delete has no confirm dialog, and its undo is inline (see memory note on popups).
- Mobile first: touch targets stay at least 48px high, including the delete icon button.
- Keep the existing a11y conventions from `specs/done/ui-a11y-pass/`: the notice role is `status`, and buttons have visible or aria labels.

## Out of scope
- Editing a problem's name or grade.
- Moving the add form inline (it stays a dialog).
- Changing the card subtitle text (`French Grade: … | Color: …`) or the colour-range wording.
- Migrating or cleaning legacy problems that have both grades.
- Taking back a single attempt after its undo notice is gone.
- The History / SessionDetail views.

## Open questions
- (none, settled in the interview: one-or-the-other grades, newest first, outlined Attempt + filled Send with sent labels, sticky same-surface add bar, quick delete with inline undo and no confirm)
