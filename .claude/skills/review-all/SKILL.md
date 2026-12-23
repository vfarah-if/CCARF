---
name: review-all
description: Review all work not yet on origin/main, meaning unpushed commits and uncommitted changes, by launching the code-reviewer agent (and the test-reviewer agent when tests changed) and merging their reports. Takes an optional pull request number or base branch.
disable-model-invocation: true
argument-hint: "[pull request number | base branch]"
---

# Review all pending work

You **coordinate** this review and the agents carry it out. You may have written part of this change in this session, so the judging goes to fresh agents that did not, and your job is to give them a clean scope and pass on what they find.

## Steps

1. **Fix the scope** from the arguments, `$ARGUMENTS`.
   - With a number, review that pull request. Check it is the branch checked out (`gh pr view <number> --json headRefName` against `git branch --show-current`), so `make check` tests its code, and if it is not, ask the user to run `gh pr checkout <number>` first. Its base is `git merge-base origin/<baseRefName> HEAD`.
   - With a branch name, the base is `git merge-base <branch> HEAD`.
   - With no argument, run `git fetch origin main --quiet`; the base is `git merge-base origin/main HEAD`, which covers commits not yet pushed and work not yet committed.

   List the changed files with `git diff --name-only <base>`, and add new files from `git status --short`. Take the intent from the commit messages, the pull request description or this conversation. Done when you hold the file list, the base and one sentence of intent; when the list is empty, say there is nothing to review and stop.
2. **Brief the code reviewer.** Launch the `code-reviewer` agent with the base, the file list and the intent. Give it the scope and the intent and leave your own view of the change out, so its reading is independent. Done when its report has come back.
3. **Brief the test reviewer** when any file under `tests/` changed, and only once the code reviewer has reported. Its red check breaks code on purpose in this working tree, so running it alongside the code reviewer's `make check` would show that reviewer failures that are not in the change. Launch the `test-reviewer` agent with the changed test files, the code they cover and the intent, again without your own view. Done when its report has come back, or when no test file changed.
4. **Merge the reports.** Combine the findings, keep one copy of any duplicate, and keep the ranking from `.claude/skills/review-code/SKILL.md` (blocking, should fix, consider) with each finding's evidence, file and line. Done when every finding from every report appears exactly once.
5. **Report and stop.** Give the merged findings, the `make lint` and `make check` results the agents recorded, and anything they could not review. Leave every file as it is, and ask the user which findings to fix.
