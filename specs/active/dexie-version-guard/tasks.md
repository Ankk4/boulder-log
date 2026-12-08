# Tasks: Dexie version guard

Quick spec (no spec.md). Two branches can each add `this.version(n)` to `src/db/database.ts`, and git can still merge them without a conflict. This test catches the duplicate.

## T1 — test that Dexie schema versions are unique and increasing
- covers: [R1]
- runner: implementer
- allowed files: `src/db/__tests__/schemaVersions.test.ts`
- check: `npx vitest run src/db/__tests__/schemaVersions.test.ts`
- tests to add:
  - The test reads `src/db/database.ts` as text with `node:fs`, using a path resolved from `import.meta.url`.
  - It collects every `this.version(<n>)` number in file order.
  - It asserts at least one was found, and that the list is strictly increasing, which also makes the numbers unique.
  - A second case runs the same helper on inline strings: `version(1)…version(2)…version(2)` and `version(2)…version(1)` both fail.
- parallel-safe: yes
- schema-change: no
- depends-on: []
- notes:
  - R1: the duplicate or out-of-order versions described above fail `npm run test:run`.
  - Keep the parsing helper inside the test file. Knip flags exports nobody imports.
  - Read the source text. Dexie is mocked globally in `src/setupTests.ts`, so its runtime can't be inspected.
  - `src/__tests__/theme-usage.test.ts` shows the existing pattern for reading source files in a test.
  - Today the file has `version(1)` and `version(2)` (lines 14 and 20), so the test passes on master.
