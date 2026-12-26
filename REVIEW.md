# Review instructions

These rules apply to code reviews only. General project context is in `.claude/CLAUDE.md`.

## Severity

- **Important** is wrong behaviour, a security hole or lost data that the change introduces or makes worse.
- **Nit** is everything else, meaning a broken rule under "Always check" that causes none of those, or a suggestion for a clearer or simpler form.

Report every broken rule, and at most five suggestions, choosing the most useful.

## Evidence

Give each finding its file and line, and the evidence that proves it, which is the line itself, a command whose output shows it, or a concrete input and the wrong result it produces. Leave out a suspicion that has no evidence, or put it as a question.

## Do not report

- Lint, formatting, coverage and question schema problems, which `make check` already reports in CI.
- Rendered diagrams (`docs/**/*.svg` and `docs/**/*.png`), whose source is the `.puml` file beside them.
- Version and hash changes inside `package-lock.json`. A new package is still reported, from `package.json`.
- The wording of `docs/Claude Certification Exam.md` and `docs/cert-exam.md`, which are kept as they were for reference.

## Always check

Apply each section whose paths the change touches.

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
