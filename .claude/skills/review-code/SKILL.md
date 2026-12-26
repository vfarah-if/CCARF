---
name: review-code
description: Review a change to this repository against its standards (correctness, security, where code lives, tests, paths, wording and accessibility) and report findings with evidence. Use before a commit or pull request, when a pull request needs review, or when asked to review a diff or branch.
---

# Review a change

A review here has two passes. The **machines** go first, because Biome, the tests, the coverage gate and the bank validator already catch formatting, unused code, broken behaviour and bad questions, and they never tire. The **reader** goes second and spends attention only on what the machines cannot judge, which is the rules in `REVIEW.md` at the repository root. The built-in `/code-review` command reads the same file, so every kind of review applies one set of rules.

The **author** of a change never reviews it. The `code-reviewer` subagent in `.claude/agents/` takes the reviewer role as a fresh agent with no edit tools, using Bash only for `git`, `gh` and `make`, so its report rests on what it reads and runs, never on memory of writing the code. The author then fixes what it reports.

## Steps

1. **Fix the scope.** Find the change and its intent. A pull request is `gh pr diff <number>` with `gh pr view <number>`; a branch is `git diff origin/main...HEAD` with `git log origin/main..HEAD`; work not yet committed is `git diff HEAD` plus `git status --short` for new files. Done when you hold the list of changed files and one sentence saying what the change is for.
2. **Run the machines.** Run `make lint`, then `make check`. A failure is a **blocking** finding; quote its first error. Done when both results are recorded.
3. **Read the change.** Read each changed file in full, not only its hunks, and apply every section under "Always check" in `REVIEW.md` whose paths it touches. When the change edits `REVIEW.md` itself, review those edits too, and question any that loosen a rule. Done when every changed file has been read and every applicable rule applied.
4. **Ground each finding.** Give each one the **evidence** that `REVIEW.md` asks for, and leave out what it says not to report. A failure from step 2 is always reported. Done when every finding carries evidence.
5. **Report.** Rank findings as **blocking** (Important in `REVIEW.md`, or a failing gate), **should fix** (a broken rule that is a Nit there) or **consider** (a suggestion). Give each its file and line, who sees the failure and when, and a one-line fix. Close with the results of `make lint` and `make check`, and anything you could not review, including whether new tests were reviewed by an agent other than their writer when your brief does not say. Done when the report stands on its own for someone who has not seen the diff.
