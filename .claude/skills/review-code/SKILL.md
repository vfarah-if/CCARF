---
name: review-code
description: Review a change to this repository against its standards (correctness, security, where code lives, tests, paths, wording and accessibility) and report findings with evidence. Use before a commit or pull request, when a pull request needs review, or when asked to review a diff or branch.
---

# Review a change

A review here has two passes. The **machines** go first, because Biome, the tests, the coverage gate and the bank validator already catch formatting, unused code, broken behaviour and bad questions, and they never tire. The **reader** goes second and spends attention only on what the machines cannot judge, which is the checklist below.

The **author** of a change never reviews it. The `code-reviewer` subagent in `.claude/agents/` takes the reviewer role as a fresh agent with no edit tools, using Bash only for `git`, `gh` and `make`, so its report rests on what it reads and runs, never on memory of writing the code. The author then fixes what it reports.

## Steps

1. **Fix the scope.** Find the change and its intent. A pull request is `gh pr diff <number>` with `gh pr view <number>`; a branch is `git diff origin/main...HEAD` with `git log origin/main..HEAD`; work not yet committed is `git diff HEAD` plus `git status --short` for new files. Done when you hold the list of changed files and one sentence saying what the change is for.
2. **Run the machines.** Run `make lint`, then `make check`. A failure is a **blocking** finding; quote its first error. Done when both results are recorded.
3. **Read the change.** Read each changed file in full, not only its hunks, and apply every checklist section whose paths it touches. Done when every changed file has been read and every applicable rule applied.
4. **Ground each finding.** Give each one **evidence**: the line that proves it, a command whose output shows it, or a concrete input and the wrong result it produces. Drop a suspicion you cannot ground, or report it under questions. Done when every finding carries evidence.
5. **Report.** Rank findings as **blocking** (wrong behaviour, a security hole, lost data, a failing gate), **should fix** (a standard below is broken) or **consider** (a clearer or simpler form). Give each its file and line, who sees the failure and when, and a one-line fix. Close with the results of `make lint` and `make check`, and anything you could not review. Done when the report stands on its own for someone who has not seen the diff.

## Checklist

### Correctness (any code)

- The change does what its intent says, including on an empty bank, a five-option multiple-response item, and a session restored after its deadline.
- Answers are judged through `isAnswered()` and `isCorrect()` in `app/lib/question.js`, which handle an index and a sorted array alike, rather than by comparing `choice` to `answer`.
- Text that names an option uses the `{A}` to `{E}` placeholders and reaches the screen through `relabel()`, because each attempt shuffles the options.

### Where code lives (`app/`, `scripts/`)

- Behaviour sits in `app/lib/` as plain functions, and `app.js` keeps only the DOM wiring that calls them, so unit tests reach the logic directly.
- A script exports its work as functions and runs `main()` behind the entry-point guard, so tests import it.
- The app and scripts use only Node and browser built-ins. A new package is a design decision for the pull request description; Biome stays the one dev dependency.

### Security

- Every value placed in `innerHTML` is a constant or passes through `esc()` or `rich()` from `app/lib/format.js`. Check each `${...}` inside an HTML template string.
- Links built from content allow only `https:` and in-page anchors, and a link opening a new tab carries `rel="noopener"`, as `scripts/lib/markdown.mjs` does.
- `scripts/serve.mjs` answers only for files inside its root folder.
- Attempts stay under the viewer's private path `data/users/<uid>/` in the artifact database.
- Code, fixtures, test output and logs hold no tokens, keys or personal details.
- A workflow pins each action to a full commit SHA with its version in a comment, grants each job only the permissions it uses, and runs pull request code only under `pull_request`.

### Tests (`tests/`, and any change to behaviour)

- Each new or changed behaviour has a test that goes red when it breaks, written to `.claude/skills/write-tests/SKILL.md`, and the coverage gate stays at 90% or more.
- New tests were reviewed by an agent other than their writer.

### Paths, commands and documents

- Paths in `app/` are relative, because GitHub Pages serves the site under `/CCARF/`.
- A Makefile target added or changed has the same change in `make.ps1`, which stays ASCII-only.
- A moved or renamed document has every reference to its old path updated; `git grep` the old path to confirm.
- `README.md` and `.claude/CLAUDE.md` still describe the commands, layout and behaviour the change touches.

### Content and wording (`exam/`, labels, documents)

- UK English throughout, and the app reads as unofficial practice with no Anthropic or Pearson branding.
- Questions follow `.claude/skills/generate-questions/SKILL.md`, keep the exam guide's terms, and each edit is logged in the edition's `CHANGES.md`. The imported questions keep their credit to Olivier Legris.

### Accessibility (`app/`)

- Every control is a native button, link or input with a visible label or an accessible name, and it works from the keyboard.
- Right and wrong are shown in words or icons as well as colour.
- A new view moves focus to its content, and the dialog keeps its `role="dialog"`, `aria-modal` and label.
