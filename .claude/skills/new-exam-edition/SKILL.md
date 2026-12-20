---
name: new-exam-edition
description: Refresh the practice exam for a new year or a revised exam guide. Use when a new CCAR-F exam guide is published, when someone asks to update the bank for <year>, or when the exam format, domains, weights, tasks or scenarios change.
---

# New exam edition

Each edition is a folder `exam/<year>/` with its own blueprint, bank, sources and change log, so earlier editions keep working. `make` targets act on the newest folder unless `EDITION=<year>` is set.

The official exam guide in `exam/<year>/sources/` is the authority on format, domains, weights, task statements, scenarios and terminology. Third-party material (community practice exams, videos, blog posts) informs questions and the study guide but never overrides the guide.

## Steps

1. **Scaffold.** Run `make new-edition YEAR=<year>`. It copies the newest blueprint, carries every question forward with `reviewed` cleared and `carriedFrom` set, and creates `sources/` and `CHANGES.md`. Done when `exam/<year>/` exists and `make stats EDITION=<year>` prints the carried bank.

2. **Collect sources.** Confirm the new exam guide is in `exam/<year>/sources/`; if it is missing, ask the person for it (a PDF or the page URL) and stop until it arrives, because every later step depends on it. Done when the guide is readable and its version or date is known.

3. **Update the blueprint** `exam/<year>/exam.json` from the guide: `guideVersion`, the `exam` block (question count, minutes, scenarios per exam, questions per scenario, options, scale, pass mark), domains and weights, every task's id, title and domain, and each scenario's name and text. Keep `facts` entries in step, each with its basis and URL. Recompute task `target` values so they sum to roughly 75 per scenario times the number of scenarios, split by domain weight, and set each task's allowed `scenarios` from the guide. Done when every task and scenario in the guide appears in the blueprint with the guide's wording, and `make validate EDITION=<year>` shows no schema errors from the blueprint.

4. **Diff tasks** against the previous edition and write the result at the top of `CHANGES.md` under three headings: removed, renamed or reworded, and new. Done when every task id in either edition is accounted for under one heading or listed as unchanged.

5. **Retire** questions whose task was removed: delete the task file, or move individual questions whose decision no longer fits. Move questions for a renumbered task into the new task file, updating `task` and `domain`. Log each retirement or move in `CHANGES.md`. Done when no question references a task the blueprint lacks (`make validate` passes).

6. **Re-verify** carried questions with the generate-questions skill's reviewer role, one fresh reviewer agent per domain. Reviewers check each question against the new guide and current product documentation, fix or delete, log changes and stamp `reviewed`. Done when every carried question has this edition's `reviewed` date or has been deleted.

7. **Fill gaps** with the generate-questions skill's writer role, driven by `make gaps EDITION=<year>`: new tasks first, then tasks short after deletions. Review new questions with fresh reviewers as in step 6. Done when `make gaps` reports zero and `make check` passes.

8. **Refresh the study guide** `STUDY-GUIDE.md`: exam facts with sources, the task-by-task plan for new or changed tasks, the cheat sheet, and resource links (check each still resolves). Done when every fact in its "How the exam works" section matches the new blueprint and cites a source.

9. **Ship.** Run `make test`, `make check` and `make serve`, then take a full mock with `?minutes=2` to confirm the timer, the review screen and results. Publish `dist/` to the artifact recorded in `.claude/CLAUDE.md` and update the edition mentioned there and in `README.md`. Done when the published app's footer shows the new edition and question count.
