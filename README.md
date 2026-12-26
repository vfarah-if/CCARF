# CCAR-F practice exam

[![Live demo](https://img.shields.io/badge/live%20demo-open%20the%20app-2ea44f)](https://vfarah-if.github.io/CCARF/)
[![Deploy to GitHub Pages](https://github.com/vfarah-if/CCARF/actions/workflows/pages.yml/badge.svg)](https://github.com/vfarah-if/CCARF/actions/workflows/pages.yml)
[![Tests](https://github.com/vfarah-if/CCARF/actions/workflows/test.yml/badge.svg)](https://github.com/vfarah-if/CCARF/actions/workflows/test.yml)

You can **[try the app in your browser](https://vfarah-if.github.io/CCARF/)** without installing anything, and your history stays in your own browser. The demo is rebuilt and republished automatically whenever a change reaches the `main` branch and passes its tests.

An unofficial practice kit for the **Claude Certified Architect (Foundations)** certification. It recreates the exam as closely as public information allows, with a large bank of scenario-based questions, full explanations for every answer, a study guide, and everything needed to refresh the bank when the exam guide changes.

> The 77 original questions are by [Olivier Legris](https://www.alterhq.com), Claude Ambassador and co-founder of [Alter](https://www.alterhq.com), published as a community practice exam ([docs/Claude Certification Exam.md](docs/Claude%20Certification%20Exam.md), kept unchanged in this repo). The remaining questions were written and independently reviewed with Claude. This project is not affiliated with or endorsed by Anthropic, and it is not part of the Claude Ambassador programme.

## Start practising

The quickest way to start is the [live demo](https://vfarah-if.github.io/CCARF/), which is the same app as the local version. To run it on your own machine instead, you need [Node.js](https://nodejs.org) 22.8 or later, and there is nothing else to install to run, build or test it. Running the browser tests also needs Google Chrome. The linter and formatter, Biome, is the one development dependency, and the first `make lint`, `make format` or `make check` installs it from the lockfile.

```bash
make serve
```

Then open http://localhost:8080. If that port is busy, run `make serve PORT=8091`. Your history is kept in the browser, so it survives a reload.

Run `make` on its own to see every command.

### On Windows

Windows does not normally include `make`, so the repository also provides `make.ps1`, a PowerShell script with exactly the same commands. It runs in Windows PowerShell 5.1, which comes with Windows, and in PowerShell 7. Open PowerShell in the repository folder and start the app with the following command.

```powershell
.\make.ps1 serve
```

Then open http://localhost:8080 as above. Run `.\make.ps1` on its own to list every command, and press Tab after `.\make.ps1 ` to cycle through them. Wherever this README says `make <command>`, use `.\make.ps1 <command>` instead, and pass the variables as parameters.

| macOS and Linux | Windows (PowerShell) |
|---|---|
| `make` | `.\make.ps1` |
| `make serve PORT=8091` | `.\make.ps1 serve -Port 8091` |
| `make check` | `.\make.ps1 check` |
| `make lint` | `.\make.ps1 lint` |
| `make test-e2e` | `.\make.ps1 test-e2e` |
| `make coverage COVERAGE_MIN=95` | `.\make.ps1 coverage -CoverageMin 95` |
| `make gaps` | `.\make.ps1 gaps` |
| `make build EDITION=2026` | `.\make.ps1 build -Edition 2026` |
| `make new-edition YEAR=2027` | `.\make.ps1 new-edition -Year 2027` |

If PowerShell reports that running scripts is disabled on this system, you can allow scripts for your own account once with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or run a single command without changing any settings with `powershell -ExecutionPolicy Bypass -File .\make.ps1 serve`. If you downloaded the repository as a ZIP file rather than cloning it, Windows marks the script as coming from the internet, so run `Unblock-File .\make.ps1` once before using it.

If you work in WSL, the Makefile runs there exactly as it does on Linux.

## What the app does

- **Mock exam.** 60 questions in 120 minutes, drawn from 4 of the 6 scenarios with 15 questions each and balanced to the domain weights. You can flag questions, jump between them and review before submitting, and it submits itself when time runs out. Nothing is marked until the end, as in the real exam.
- **Results and answer review.** An approximate scaled score against the 720 pass mark, accuracy by domain, scenario and task, then every question with your choice, the correct answer, why it is right and why your choice was wrong.
- **Practice.** Choose domains, tasks or scenarios, the number of questions, and whether to see the answer straight away. New questions are preferred, and a missed-questions deck brings back anything you got wrong until you answer it correctly twice in a row.
- **Question bank.** Browse and search every question with its answer and reasoning, filtered by domain, task, scenario and source. On wide screens the filters stay in view in a sidebar as you scroll.
- **History and readiness.** Every session is saved, with a checklist that tells you when you are ready to book (three mocks in a row at 800 or more, every domain at 70% or more, missed deck cleared).
- **Study guide.** A four-week plan, a domain cheat sheet and an exam-day checklist, also available as [STUDY-GUIDE.md](STUDY-GUIDE.md).

Options are shuffled on every attempt, so you learn the concept and not the position of the answer.

The app follows your system's light or dark setting until you choose otherwise with the sun and moon button in the header, which remembers your choice in this browser.

Every question has one correct answer from four options, which matches the scenario-based multiple-choice format in version 1.2 of the exam guide. Earlier versions of the guide also listed multiple-response items, but the bank no longer contains any. A past session that included them keeps its original score, and its answer review says how many questions it can no longer show.

### In the terminal

From Claude Code in this folder, run `/cert-exam` (or `/cert-exam 30`) for a quick session that asks each question in turn and scores you at the end.

## Reference documents and study material

The `docs/` folder holds the reference documents and study material that sit alongside the app, with the hands-on labs material and the mind map each kept together in a subfolder of their own.

- **Official exam guide.** [docs/exam guides/Exam Guide v1.2.pdf](docs/exam%20guides/Exam%20Guide%20v1.2.pdf) is version 1.2 of the Claude Certified Architect (Foundations) exam guide, effective December 2026, which is the source the blueprint and every question are checked against. [Exam Guide v1.2 (changes highlighted).pdf](docs/exam%20guides/Exam%20Guide%20v1.2%20%28changes%20highlighted%29.pdf) is a copy with an added summary page and everything that is new since version 1.1 highlighted, for anyone who has already studied the earlier version. The link to download the latest version is in [exam/2026/sources/README.md](exam/2026/sources/README.md).
- **Original practice exam.** [docs/Claude Certification Exam.md](docs/Claude%20Certification%20Exam.md) is Olivier Legris's 77-question practice exam, kept unchanged, and is where the `legris` questions in the bank come from.
- **Original terminal command.** [docs/cert-exam.md](docs/cert-exam.md) is an earlier, standalone version of the `/cert-exam` command that quizzes you on the original practice exam alone. It is kept for reference, and the `/cert-exam` skill in `.claude/skills/` is the one to use, because it draws its questions from the full bank.
- **Hands-on labs.** [docs/LABS-01/LABS-01.md](docs/LABS-01/LABS-01.md) explains how to set up the five labs from the [claude-architect-labs](https://github.com/sverma24/claude-architect-labs) repository, which between them cover all six exam scenarios. It lists the prerequisites, shows which labs practise each domain and adds further exercises. The labs need to be cloned into `labs/`, which git ignores, so your work in them stays out of this repository.
- **Course summary deck.** [docs/LABS-01/CCAR-F Course Summary LABS-01.pptx](docs/LABS-01/CCAR-F%20Course%20Summary%20LABS-01.pptx), which sits beside the labs guide, is a 50-slide PowerPoint summary of what Saurav Verma's video course, [Claude Certified Architect (Foundations) Full Course 2026](https://www.youtube.com/watch?v=Fr9Lxc8cotc), teaches. It runs from the foundations through all 30 task statements, with speaker notes on every slide, and leaves out the course's practice questions and lab walkthroughs so that it works as a quick refresher before the exam.
- **Mind map.** [docs/mindmap/ccar-f-mindmap.svg](docs/mindmap/ccar-f-mindmap.svg) puts the whole exam on one page, and opens in any browser, where you can zoom into it. The right-hand side holds the five domains, with a condensed version of every task's knowledge and skills from the exam guide. The left-hand side holds the exam format, the six scenarios with the lab that practises each one, the tips for choosing between plausible answers, the points where the guide and current products differ, the exam's scope and this kit.
- **Architecture diagram.** [docs/architecture/ccarf-container.svg](docs/architecture/ccarf-container.svg) shows how the exam bank, build, hosting and web app fit together, and what the app stores in the browser. Its source is [ccarf-container.puml](docs/architecture/ccarf-container.puml), and its header gives the command that regenerates the SVG.

To extend the mind map, edit its source, [docs/mindmap/ccar-f-mindmap.puml](docs/mindmap/ccar-f-mindmap.puml), whose header explains the syntax, and then run `plantuml -tsvg docs/mindmap/ccar-f-mindmap.puml` to regenerate the SVG, which needs [PlantUML](https://plantuml.com) installed. The PNG copy is regenerated with `PLANTUML_LIMIT_SIZE=8192 plantuml -tpng docs/mindmap/ccar-f-mindmap.puml`, where the higher limit stops PlantUML from cutting the image off at 4,096 pixels.

The labs and the video course are the work of Saurav Verma, and like this kit they are independent of Anthropic.

## The exam at a glance

| Domain | Weight |
|---|---|
| 1. Agentic architecture and orchestration | 27% |
| 2. Tool design and MCP integration | 18% |
| 3. Claude Code configuration and workflows | 20% |
| 4. Prompt engineering and structured output | 20% |
| 5. Context management and reliability | 15% |

The six scenarios are a customer support resolution agent, code generation with Claude Code, a multi-agent research system, developer productivity with Claude, Claude Code in continuous integration, and structured data extraction. The study guide sets out the format, scoring and booking details with their sources, and marks which facts are official and which come from third parties.

## Keeping it current

Each exam guide edition lives in its own folder, `exam/<year>/`, so earlier editions keep working.

1. Put the new official exam guide in `exam/<year>/sources/`.
2. Run `make new-edition YEAR=<year>`. This copies the latest blueprint and carries every question forward, marked for review.
3. In Claude Code, ask it to "run the new-exam-edition skill for <year>". It updates the blueprint from the guide, retires questions for removed tasks, re-verifies the rest, writes questions for new tasks and refreshes the study guide. If any tasks have changed, update their branches in `docs/mindmap/ccar-f-mindmap.puml` and regenerate the images as described under "Reference documents and study material".
4. Run `make check` and `make serve`, then take a short mock to confirm everything works.

To add questions at any time, run `make gaps` to see where the bank is short, then ask Claude Code to use the generate-questions skill for those tasks. `make validate` checks the format, flags near-duplicates and warns when the correct answer is conspicuously the longest option.

## How it is tested and reviewed

The project doubles as a worked example of testing, linting and reviewing a small web app. The tests need nothing installed, using only Node's built-in test runner and the Chrome already on most machines. Every behaviour has a test that was seen to fail when the behaviour was broken, and the coverage gate keeps it that way.

| Command | What it runs |
|---|---|
| `make test` | Unit tests in Node for the app's logic, its storage and theme, and every script, from the build and the validator to the importer, in about a second |
| `make test-e2e` | Browser tests that build the app into a temporary folder and use it in headless Chrome as a candidate would, through practice, a timed mock exam that resumes after a reload and runs out of time, the question bank, the history, running inside Claude and failed loads |
| `make test-all` | Both suites |
| `make coverage` | Both suites with one coverage report, failing if lines, branches or functions fall under 90% |
| `make lint` | Biome's linter and format check over the code, changing nothing and failing on any problem |
| `make format` | Biome's formatting and safe fixes, applied to the code |
| `make check` | `make lint`, then `make coverage`, then strict validation of the question bank, the gate before anything is merged or published |

A few ideas in the suite are worth borrowing for your own projects.

- **Logic lives behind a seam.** Decisions such as scoring, the bank search and when a saved session can resume are plain functions in `app/lib/`, so unit tests call them directly. The page script, `app/app.js`, only wires them to the DOM, and the browser tests cover that wiring.
- **Fakes model only what the code touches.** The storage tests give `app/store.js` an in-memory `localStorage` and a small fake of the Claude host, and use Node's mock timers for its delayed saves, so cloud sync is tested without a network.
- **Browser tests need no packages.** `tests/e2e/chrome.mjs` drives Chrome through the DevTools Protocol over Node's built-in WebSocket, gives each test a fresh browser context, and fails a test on any error the page logs.
- **Coverage includes the page.** Chrome's coverage of `app/app.js` is merged block by block and written where Node's coverage report collects its data, so the 90% gate measures the whole app rather than only the parts Node can load.
- **Scripts run against fixtures.** Setting `EXAM_DIR` points every script at a temporary exam folder, and `CCARF_DIST_DIR` points the build and the server at a temporary site, so the command-line tests exercise the real scripts without touching the real bank or `dist/`.

The pipeline runs the same gate. [.github/workflows/test.yml](.github/workflows/test.yml) runs `make check` on Node 22 and Node 26 for every pull request, shows any lint problem as an annotation on the changed line, and adds the coverage report to the run's summary. The Pages deployment calls it before building, so the demo only changes when the code is clean and every test passes.

### Linting and formatting

[Biome](https://biomejs.dev) lints and formats the JavaScript and lints the CSS, as one tool with one pinned version. Its settings live in [biome.jsonc](biome.jsonc), where each departure from the recommended rules carries a comment giving its reason, and the few lines that break a rule on purpose say why in a `biome-ignore` comment beside them. `make lint` uses `biome ci`, which changes nothing, so the same command serves a laptop and the pipeline, while `make format` is the one that rewrites files. Packages are installed with `npm ci --ignore-scripts`, so the exact versions in `package-lock.json` arrive and no package can run code as it installs.

### Code review

A change is reviewed in two passes. The machines go first, because Biome, the tests and the validator already catch formatting, broken behaviour and bad questions. A reader then checks what they cannot judge, following the steps in the [review-code skill](.claude/skills/review-code/SKILL.md) and the rules in [REVIEW.md](REVIEW.md), which cover where code lives, escaping before `innerHTML`, relative paths, `make.ps1` parity, wording and accessibility. The [code-reviewer](.claude/agents/code-reviewer.md) subagent takes that role as a fresh agent that did not write the change.

To start a review, type `/review-all` in Claude Code. The [command](.claude/skills/review-all/SKILL.md) gathers everything not yet on `main`, meaning commits not yet pushed and work not yet committed, and briefs the code-reviewer agent with only that scope and its intent. When tests changed, it briefs the test-reviewer agent once the code-reviewer has reported, because the test-reviewer breaks code on purpose to prove each test fails, and that would upset a check running at the same time. It then merges their reports and changes nothing until you say which findings to fix. Give it a pull request number or a base branch to review those instead, as in `/review-all 42`. It runs only when typed, because it starts agents that use tokens.

Claude Code's built-in `/code-review` command follows [REVIEW.md](REVIEW.md) as well, so both kinds of review apply the same rules. It reads the copy on the default branch of `origin`, as of your last fetch, so a changed rule takes effect there once it is merged and fetched. The [documentation](https://code.claude.com/docs/en/code-review-customize) describes what else the file can hold.

### Dependencies and security

[Dependabot](.github/dependabot.yml) watches the npm lockfile and the GitHub Actions the workflows use. Security updates open a pull request as soon as an advisory affects either, and version updates arrive weekly, grouped into one pull request per ecosystem and held back until a release is seven days old, so a compromised release that is withdrawn quickly is unlikely to reach the project. Each of those pull requests runs the full gate. The workflows pin every action to a full commit SHA, so a moved tag cannot change what runs, and each job is given only the permissions it uses, with publishing to Pages limited to the deploy job. Secret scanning and push protection are switched on for the repository, and [SECURITY.md](SECURITY.md) explains how to report a vulnerability privately and what is in scope.

### The Claude Code configuration

The set-up is also an example of the Claude Code configuration the exam covers.

| Piece | What it shows | Exam task |
|---|---|---|
| [write-tests](.claude/skills/write-tests/SKILL.md) and [review-code](.claude/skills/review-code/SKILL.md) skills | Conventions and steps, each step ending on a check that says when it is done | 3.2 |
| The [/review-all](.claude/skills/review-all/SKILL.md) command | A slash command that only a person can start, taking an argument, which briefs each reviewer in turn and merges their reports | 3.2, 1.2, 1.3 |
| [test-writer](.claude/agents/test-writer.md), [test-reviewer](.claude/agents/test-reviewer.md) and [code-reviewer](.claude/agents/code-reviewer.md) subagents | Writing kept apart from independent review, each agent briefed with only what it needs | 1.2, 4.6 |
| The reviewers' tool lists | The code-reviewer has no edit tools, so it reports and the author fixes; the test-reviewer can edit only to break code for its red check, and restores each file afterwards | 2.3 |
| [REVIEW.md](REVIEW.md) | Instructions for code review only, saying what to flag, what to skip and how to rank it, kept out of everyday sessions. Its explicit criteria, and its rule that every finding carries evidence, keep false positives out of a review | 3.6, 4.1 |
| [.claude/CLAUDE.md](.claude/CLAUDE.md) | Points every future session at the commands, rules, skills and agents | 3.1 |
| [.github/workflows/test.yml](.github/workflows/test.yml) | The same gate in CI on every pull request | 3.6, and the Claude Code for Continuous Integration scenario |

To try the testing pair, ask Claude Code to use the test-writer agent for a change, then the test-reviewer agent to check its work.

## Hosting

The app is published in two places, and both are built from the same `dist/` folder that `make build` produces.

The public demo at https://vfarah-if.github.io/CCARF/ is hosted on GitHub Pages. On every push to `main`, the workflow in [.github/workflows/pages.yml](.github/workflows/pages.yml) runs the Tests workflow, then `make build`, and publishes `dist/` only when both succeed, so a change that fails the linter, breaks a test, drops coverage under 90% or fails the bank's validation never reaches the site. You can also run the workflow by hand from the repository's Actions tab. Anyone with the link can use the demo, and each visitor's history is saved in their own browser's local storage, so nothing is shared between visitors.

The second copy is a private Claude artifact, which can be installed as a desktop app from Claude and which saves your history to your Claude account as well as to the browser. It is republished from Claude Code (run `make publish`, which runs `make check` first and then shows the steps). Because the artifact is private to its owner, the links in this README point to the GitHub Pages demo.

## Repository layout

| Path | Contents |
|---|---|
| `exam/<year>/` | Blueprint (`exam.json`), questions per task, sources and change log |
| `app/` | The web app (plain HTML, CSS and JavaScript, no build tools) |
| `.github/workflows/` | The GitHub Actions workflows, one running the lint and tests on every pull request and one that tests, builds and publishes the live demo to GitHub Pages |
| `.github/dependabot.yml` | Dependabot's weekly updates for the npm lockfile and the pinned actions |
| `package.json`, `package-lock.json`, `biome.jsonc` | Biome, the linter and formatter, pinned as the one development dependency, and its settings |
| `Makefile`, `make.ps1` | The commands, as a Makefile for macOS and Linux and a PowerShell script for Windows |
| `scripts/` | Build, validation, statistics, import, picker and new-edition scripts |
| `tests/` | Unit tests, with shared fixtures in `tests/helpers/` and the browser tests and their DevTools Protocol client in `tests/e2e/` |
| `STUDY-GUIDE.md` | The study guide, also shown in the app |
| `REVIEW.md` | The rules for code reviews, read by the review-code skill and by Claude Code's `/code-review` command |
| `SECURITY.md` | The security policy, covering what is supported and in scope and how to report a vulnerability privately |
| `docs/exam guides/` | The official exam guide, version 1.2, and a copy with the changes since version 1.1 highlighted |
| `docs/Claude Certification Exam.md` | Olivier Legris's original practice exam |
| `docs/cert-exam.md` | The earlier standalone terminal command for the original practice exam, kept for reference |
| `docs/LABS-01/` | The hands-on labs guide (`LABS-01.md`), with prerequisites, a map of labs to domains and extra exercises, and the PowerPoint summary of the video course that accompanies the labs |
| `docs/mindmap/` | The mind map, with its PlantUML source (`ccar-f-mindmap.puml`) and the rendered SVG and PNG |
| `docs/architecture/` | The container diagram, with its PlantUML source (`ccarf-container.puml`) and the rendered SVG |
| `labs/` | The lab repositories you clone and work in, which git ignores |
| `.claude/skills/` | Claude Code skills for the terminal exam, writing questions, writing tests, reviewing code (with the `/review-all` command) and the yearly refresh |
| `.claude/agents/` | Claude Code subagents that write tests, independently review them, and review a change before it merges |

## Disclaimer

This is an unofficial community resource, not affiliated with or endorsed by Anthropic. Scaled scores are an approximation of the real exam's scoring, and questions are practice material written from public information, not real exam content. The certification itself is administered separately by Anthropic and its testing partner.
