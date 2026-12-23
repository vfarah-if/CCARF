---
name: write-tests
description: Write or review tests for the practice exam app and its scripts so `make check` stays green with coverage at 90% or more. Use when code in app/ or scripts/ changes, when a bug needs a regression test, when the coverage gate fails, or when tests need an independent review.
---

# Test the app and its scripts

Every behaviour in this repository has a test that goes **red** when the behaviour breaks. Unit tests run in Node and browser tests drive the built app in headless Chrome. Both feed one coverage report, and `make check` gates pull requests and publishing through `.github/workflows/test.yml`. Run `make` to see the test targets.

Two roles share this skill, as they do for questions. A **writer** adds tests for a change. A **reviewer** is a fresh agent that did not write the tests it checks. The `test-writer` and `test-reviewer` subagents in `.claude/agents/` take these roles, so run them as separate agents to keep the review independent.

## Where a test goes

| The code | How it is tested | Test file |
|---|---|---|
| Pure logic in `app/lib/` | Imported in Node | `tests/<area>.test.mjs` (format, session, selection, scoring, question, logic) |
| `app/store.js` | In Node, with the in-memory `localStorage` and Claude host defined in its test | `tests/store.test.mjs` |
| `app/theme.js` | In Node, run in a `vm` context with a fake document | `tests/theme.test.mjs` |
| `scripts/lib/` and functions a script exports | Imported in Node | `tests/<script>.test.mjs` |
| A script's command line | Run with `runScript()` against a `tempExam()` fixture edition | `tests/cli.test.mjs` |
| `app/app.js`, meaning rendering, events, dialogs and timers | Headless Chrome through `tests/e2e/chrome.mjs` | `tests/e2e/app.test.mjs` |

Logic that `app.js` needs belongs in `app/lib/` as a plain function, which a unit test reaches directly. `app.js` keeps only the DOM wiring, which the browser tests drive. When the logic for a change sits inside `app.js`, move it out to that **seam** first and test it there.

## Writer steps

1. **Map the change.** Read the diff and list every behaviour it adds or changes, including each branch and error path. Done when each item names its file and the result a user or caller observes.
2. **Find the seam.** Give each behaviour a row of the table above. Logic found inside `app.js` moves to `app/lib/`, with `app.js` calling it and behaving exactly as before. Done when every behaviour has a test file.
3. **Write the tests** to the conventions below, one `test()` per behaviour, each named as a plain sentence about what the user or caller gets.
4. **See each test go red.** Break the behaviour on purpose (invert a condition, return early), run that one test with `node --test --test-name-pattern "<name>" <file>`, watch it fail for the right reason, then restore the code exactly. Done when every new test has been red and `git diff` shows only the intended change.
5. **Run the gate.** Run `make format` so Biome lays out the new tests, then `make check`. Done when `make check` passes, the coverage report shows no new uncovered lines in the files you touched, and `make test` still finishes in a few seconds.

## Reviewer steps

1. **Read the tests cold**, before the code, and note what each one claims. Then read the code and list every behaviour that no test claims.
2. **Red check.** For at least the three riskiest behaviours, break the code and confirm a test goes red. Save `git diff -- <file>` before each break and compare it afterwards, so the file ends exactly as you found it. A test that stays green is a finding.
3. **Check the conventions** below, then run `make check`.
4. **Report** each finding with its file, line and the failure it lets through. Done when every behaviour in the change is either covered or listed as a finding.

## Conventions

- Fixtures come from `tests/helpers/fixtures.mjs`. `single()` and `multi()` return questions that pass every validation rule, so a test varies one field and the failure points at that field. `tempExam()` makes a throwaway edition, and `EXAM_DIR` points a script at it. `CCARF_DIST_DIR` and `MINDMAP_SOURCE` likewise point the build, the server and the mind map script at temporary folders, so no test writes into `dist/` or `docs/`.
- Fakes stay small, live in the test file that uses them, and model only what the code touches, as the storage and Claude host fakes in `tests/store.test.mjs` do.
- Time is controlled rather than waited for. Unit tests use `t.mock.timers`, and browser tests move a saved deadline and reload instead of sleeping out a timer.
- Randomness is seeded with `seeded(n)` from `app/lib/random.js`, so every draw repeats.
- Browser tests act through the `__t` helpers installed in the page (`click`, `set`, `key`, and `reply` for dialogs) and end with `assert.deepEqual(page.errors, [])`, so any error the page logs fails the test.
- Where the wording is the product (validator messages, export columns, labels), assert the exact text, so a wording change is a deliberate edit to its test.
- Tests read `exam/` and never write to it, `dist/` or the network. Builds go to a temporary folder through `buildSite({ out })`.

## Coverage

`make coverage` runs both suites with Node's built-in coverage and fails when lines, branches or functions fall under 90% (`COVERAGE_MIN` sets the bar). Chrome's coverage of `app.js` joins the same report through `saveCoverage()` in `tests/e2e/chrome.mjs`, which merges the browser's snapshots block by block before Node reads them, and `tests/coverage-merge.test.mjs` keeps that merge honest. Treat an uncovered line as a question about what a user would see if it broke, and answer it with a test of that behaviour.
