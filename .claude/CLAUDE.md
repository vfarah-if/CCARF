# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An unofficial practice kit for the Claude Certified Architect (Foundations) exam (exam code CCAR-F, often called CCA-F). A JSON question bank per exam edition feeds a static web app that recreates the exam (60 questions, 120 minutes, 4 of 6 scenarios, answers revealed at the end), plus practice modes, history and a study guide. It runs locally with `make serve`, is published as a public demo on GitHub Pages (https://vfarah-if.github.io/CCARF/, linked at the top of the README), and is also published as a private Claude artifact that installs as a desktop app.

## Commands

Run `make` to list every target. Node 22.8 or later is the only requirement, plus Google Chrome for the browser tests. Serving, building and testing install nothing; Biome, the linter and formatter, is the one dev dependency, pinned in `package-lock.json`, and `make lint`, `make format` and `make check` install it with `npm ci --ignore-scripts` when the lockfile changes.

On Windows, `.\make.ps1 <target>` runs the same targets, with `-Port`, `-Edition`, `-Year` and `-CoverageMin` in place of the make variables (the README's "On Windows" section documents it). When a Makefile target is added or changed, make the same change in `make.ps1`, keeping it ASCII-only so Windows PowerShell 5.1 reads it correctly.

- `make serve` builds and serves `dist/` on port 8080 (`make serve PORT=8091` if that port is taken). Append `?minutes=2` to the URL to test the timer and auto-submit.
- `make test` runs the unit tests in `tests/` (no browser); a single test is `node --test --test-name-pattern "missed deck" tests/logic.test.mjs`. `make test-e2e` runs the browser tests in `tests/e2e/` against a temporary build in headless Chrome (set `CHROME_PATH` if it is not found), and `make test-all` runs both.
- `make coverage` runs both suites with one coverage report and fails when lines, branches or functions fall under 90% (`COVERAGE_MIN` sets the bar).
- `make lint` runs `biome ci` (lint and format check, changes nothing); `make format` applies the formatting and safe fixes. Settings and the reason for each exception are in `biome.jsonc`; a deliberate exception on one line gets a `biome-ignore` comment giving its reason. The CSS is linted but not formatted, so keep its one-rule-per-line layout by hand.
- `make validate` checks the bank (errors fail, warnings advise); `make check` runs `make lint`, `make coverage` and strict validation, and must pass before publishing.
- `make gaps` lists questions still needed per task and scenario; `make stats` prints coverage.
- `node scripts/pick.mjs --count 10 --domain 2` draws questions as JSON for the terminal skill.

## How the pieces fit

- **Editions.** `exam/<year>/` holds `exam.json` (format, domains, weights, 30 tasks with targets and allowed scenarios, 6 scenarios, sourced facts), `questions/<task>.json`, `sources/` and `CHANGES.md`. Scripts use the newest folder unless `EDITION` is set. The official exam guide in `sources/` outranks every other source.
- **Build.** `scripts/build.mjs` copies `app/` into `dist/` and writes `dist/data/` (blueprint, merged questions, the rendered `STUDY-GUIDE.md`, build info). The app fetches those files by relative path, so `dist/` works both locally and as a multi-file artifact.
- **Shared logic.** `app/lib/` (selection and bank search, scoring, seeded shuffling, letter relabelling, formatting, and the session and results decisions in `session.js`) is plain ES modules imported by the browser, by `scripts/pick.mjs` and by `tests/`. Change behaviour there, never in `app.js`, so unit tests cover it; `app.js` keeps the DOM wiring, which the browser tests drive.
- **Tests.** Tests follow `.claude/skills/write-tests/SKILL.md`, which says where each kind of test goes, which fixtures and fakes to use, and how to see a test go red. The `test-writer` and `test-reviewer` subagents in `.claude/agents/` take its writer and reviewer roles; a writer never reviews its own tests. Scripts read editions from `exam/` unless `EXAM_DIR` points elsewhere, which is how the tests run them against temporary fixture editions; `CCARF_DIST_DIR` does the same for the folder that `build.mjs` writes and `serve.mjs` serves.
- **Review.** Before a commit or pull request, review the change with `.claude/skills/review-code/SKILL.md`, which runs `make lint` and `make check` first and then applies a checklist of this repository's standards. The `code-reviewer` subagent takes the reviewer role with no edit tools, using Bash only for `git`, `gh` and `make`; the author of a change never reviews it. The user starts a full review with `/review-all` (`.claude/skills/review-all/SKILL.md`), which briefs `code-reviewer` on everything not yet on `origin/main`, then `test-reviewer` once it has reported when tests changed (its red check breaks code in the working tree), and merges their reports.
- **Option shuffling.** Each attempt stores `order[displayPosition] = canonicalIndex`. Explanations and rationale refer to options as `{A}` to `{D}`, or `{E}` on a five-option item (canonical), and `relabel()` rewrites them to the letters the candidate saw. That is why question text must never name an option by a bare letter; `validate.mjs` rejects it.
- **Question types.** `answer` is an index for a single-answer item and a sorted array for a multiple-response item (5 options, select 2, all or nothing). Exam guide v1.2 has single-answer items only, so the 2026 bank holds no multiple-response items; the support remains for editions whose blueprint sets `exam.multiResponse` and `multiTarget`. Attempts store question ids and not the questions, so retiring one removes it from past answer reviews (the score stays) and `restoreSession()` leaves it out of an unfinished session. Helpers in `app/lib/question.js` decide answered and correct for both, so check types through them rather than comparing `choice` to `answer`.
- **Storage.** `app/store.js` saves attempts to localStorage and, inside Claude, to the artifact database under the viewer's private path (`data/users/<uid>/profile/attempts/<id>`), uploading local attempts once connected. Outside Claude, `window.claude` is absent and only localStorage is used.

## Rules for content

- Questions follow `.claude/skills/generate-questions/SKILL.md` (schema, style, writer and reviewer roles). A writer never reviews its own questions; reviewers log changes in the edition's `CHANGES.md` and stamp `reviewed`.
- Questions keep the exam guide's terminology, and explanations name the current product term where it differs (Claude Code's `Task` tool is now `Agent`).
- UK English throughout. The app is labelled as unofficial practice with no Anthropic or Pearson branding, and the 77 imported questions (`source: "legris"`) stay credited to Olivier Legris.
- Yearly refresh follows `.claude/skills/new-exam-edition/SKILL.md`; terminal practice uses the `/cert-exam` skill in `.claude/skills/cert-exam/`. `docs/cert-exam.md` is an earlier standalone version that reads only the original Legris markdown, kept for reference.
- `docs/` holds the reference documents (the official exam guide PDF and the original Legris exam markdown) and the lab material in `docs/LABS-01/` (labs guide and course summary deck). The README's "Reference documents and study material" section describes each file, so keep it current when `docs/` changes.
- `labs/` holds third-party lab repositories the user clones and works in; it is gitignored and is not part of the build. `docs/LABS-01/LABS-01.md` records each lab and its set-up.
- Documents are referenced by path in `scripts/import-markdown.mjs`, `exam/<year>/sources/README.md`, `README.md` and the labs guide's links into `labs/`, so after moving or renaming one, grep the repository for the old path and update every hit.

## Publishing

The GitHub Pages demo publishes itself. On every push to `main`, `.github/workflows/pages.yml` first calls `.github/workflows/test.yml`, which runs `make check` on Node 22 and 26, then runs `make build` and deploys `dist/` only when the tests pass, so there is nothing to do by hand. The same Tests workflow runs on every pull request, shows lint problems as annotations and puts the coverage report in the run summary. Workflows pin each action to a full commit SHA with its version in a comment, and give each job only the permissions it uses. `.github/dependabot.yml` proposes weekly grouped updates for npm and the actions after a seven-day cooldown, and Dependabot security updates are switched on for the repository; each of its pull requests runs the same gate. If a run fails, check it with `gh run list --workflow pages.yml` or `gh run list --workflow test.yml`. Keep every path in `app/` relative, because the site is served under `/CCARF/` rather than at the root of a domain.

The Claude artifact is published by hand. Run `make check`, then publish every file in `dist/` with the claude-artifacts `publish_files` tool to the existing artifact (republish with its slug and current version; capabilities `db`, `user`, `desktop` and `ui` are already declared). Artifact slug: `cb561c6e-cef1-4550-aad1-fb87b97f5525` (https://claude.ai/artifact/S7K9P6tXFjic4TmjcpsGgL). Get the live version with `get_artifact` before republishing; the database uses default rules, so attempts under `data/users/<id>/` stay private to each viewer.
