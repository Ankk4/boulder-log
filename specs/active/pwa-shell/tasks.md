# Tasks: PWA shell

Rules for splitting:
- One task = one implementer run = one commit. Aim for ≤ 3 source files plus tests.
- Every requirement in `spec.md` appears in at least one task's `covers`.
- `parallel-safe: yes` only if the task's allowed files overlap no other open task, it has no unmet `depends-on`, and `schema-change: no`.
- Notes cite R-IDs and don't restate requirements; if a note and `spec.md` conflict, the requirement wins.
- The `check` is the narrowest thing that proves the task, e.g. `npx vitest run src/utils/__tests__/grades.test.ts`.
- `runner: planner` (default `implementer`) when any allowed file matches `protectedForImplementer` in `.claude/hooks/scope-guard.mjs`. The orchestrator does those tasks itself; they are never parallel-safe. If one edits `.claude/`, expect a permission prompt and say so in its notes.

Cross-cutting notes:
- Components and tests never import `virtual:pwa-register`. Only `src/main.tsx` does, and it hands the update callback to a plain store (`src/utils/appUpdate.ts`), so Vitest needs no virtual module and no service worker.
- Per-device preferences go in `localStorage`, wrapped in try/catch (private mode can throw), with defaults when unreadable.
- No snackbars or dialogs (user preference): the update banner is inline.

## T1 — `vite-plugin-pwa` setup and guarded registration
- covers: [R1, R4, R5]
- runner: planner
- allowed files: `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.app.json` (or whichever tsconfig covers `src/`), `src/main.tsx`, `public/manifest.json`, `index.html`
- check: `npm run build && ls dist | rg -n "sw|workbox"` and `npm run typecheck`
- tests to add: none (T2 tests the store; R1/R4 are manual).
- parallel-safe: no
- schema-change: no
- depends-on: [T2]
- notes:
  - `npm i -D vite-plugin-pwa@<exact 2.x>` (and `workbox-window` if the install warns it's a missing peer). Confirm `npm view vite-plugin-pwa@<v> peerDependencies` covers the installed Vite, and that `npm audit --audit-level=moderate` stays clean.
  - `VitePWA({ registerType: 'prompt', injectRegister: false, manifest: false, workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], navigateFallback: 'index.html' } })`. Keep `public/manifest.json` as the manifest (`start_url`/`scope` `./` already resolve under `/boulder-log/`; R4). Check the built `index.html` links the manifest under `/boulder-log/`.
  - Add `vite-plugin-pwa/client` to the app tsconfig `types` so `virtual:pwa-register` typechecks.
  - `main.tsx`: `if (import.meta.env.PROD) { void import('virtual:pwa-register').then(({ registerSW }) => { const update = registerSW({ onNeedRefresh: () => { setUpdateReady(() => update(true)); } }); }); }`. `setUpdateReady` comes from T2.
  - This touches protected config: the orchestrator runs it, and the knip and audit checks must pass.

## T2 — Update store and inline banner
- covers: [R2]
- runner: implementer
- allowed files: `src/utils/appUpdate.ts`, `src/components/UpdateBanner.tsx`, `src/components/Layout.tsx`, `src/utils/__tests__/appUpdate.test.ts`, `src/components/__tests__/UpdateBanner.test.tsx`
- check: `npx vitest run src/utils/__tests__/appUpdate.test.ts src/components/__tests__/UpdateBanner.test.tsx`
- tests to add: the R2 test names from `spec.md`, plus store tests (subscribe/notify; busy counter never goes below 0).
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - Store: `setUpdateReady(apply: () => void)`, `markBusy(): () => void` (returns an unmark function; a counter, so a timer and a wrap-up can overlap), and `useAppUpdate(): { ready: boolean; busy: boolean; apply(): void }` via `useSyncExternalStore`. Keep the hook in `appUpdate.ts`, not in a component file (`react-refresh/only-export-components`).
  - Banner shows when `ready && !busy`; "Update" calls `apply`. No auto-reload anywhere.
  - `Layout.tsx` renders `<UpdateBanner />` above the routed content.

## T3 — `useWakeLock` hook and keep-awake preferences
- covers: [R3]
- runner: implementer
- allowed files: `src/hooks/useWakeLock.ts`, `src/utils/keepAwake.ts`, `src/hooks/__tests__/useWakeLock.test.ts`, `src/utils/__tests__/keepAwake.test.ts`
- check: `npx vitest run src/hooks/__tests__/useWakeLock.test.ts src/utils/__tests__/keepAwake.test.ts`
- tests to add: the R3 `useWakeLock` test names from `spec.md`; prefs tests for defaults (timer on, session off), round-trip, and a throwing `localStorage`.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - `useWakeLock(active: boolean)`: when `active` and `'wakeLock' in navigator`, request `'screen'`; release on `active` false or unmount; on `visibilitychange` to visible while active, request again. Swallow request errors (low battery, iOS quirks).
  - `keepAwake.ts`: `getKeepAwake(): { timer: boolean; session: boolean }`, `setKeepAwake(kind, on)`, `useKeepAwake()` (live, `useSyncExternalStore` + a `storage` listener), `wakeLockSupported(): boolean`.
  - Mock `navigator.wakeLock` in the test with a fake sentinel that has `release()` and fires `release` events.

## T4 — Settings switches; wire busy and wake lock into timer and session
- covers: [R2, R3, R6]
- runner: implementer
- allowed files: `src/pages/Settings.tsx`, `src/pages/WorkoutRun.tsx`, `src/pages/Session.tsx`, `src/pages/__tests__/Settings.test.tsx`, `src/pages/__tests__/WorkoutRun.test.tsx`, `src/pages/__tests__/Session.test.tsx`
- check: `npx vitest run src/pages/__tests__/Settings.test.tsx src/pages/__tests__/WorkoutRun.test.tsx src/pages/__tests__/Session.test.tsx`
- tests to add: the R3 `Settings.test.tsx` names from `spec.md`; "WorkoutRun marks busy while running" and "Session marks busy in wrap-up" (assert `useAppUpdate().busy` via the store, or that the banner is hidden).
- parallel-safe: no
- schema-change: no
- depends-on: [T2, T3]
- notes:
  - Settings: a "Keep screen awake" card with two `Switch`es and the iOS note (`body2`, `text.secondary`); the whole card is hidden when `wakeLockSupported()` is false.
  - `WorkoutRun.tsx`: while the run is in a running phase, `useEffect(() => (running ? markBusy() : undefined), [running])` and `useWakeLock(running && prefs.timer)`.
  - `Session.tsx`: `markBusy` while `view === 'wrapup'`; `useWakeLock(Boolean(currentSession) && prefs.session)`.
