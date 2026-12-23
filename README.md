# CCAR-F practice exam

[![Live demo](https://img.shields.io/badge/live%20demo-open%20the%20app-2ea44f)](https://vfarah-if.github.io/CCARF/)
[![Deploy to GitHub Pages](https://github.com/vfarah-if/CCARF/actions/workflows/pages.yml/badge.svg)](https://github.com/vfarah-if/CCARF/actions/workflows/pages.yml)

You can **[try the app in your browser](https://vfarah-if.github.io/CCARF/)** without installing anything, and your history stays in your own browser. The demo is rebuilt and republished automatically whenever a change reaches the `main` branch and passes the checks.

An unofficial practice kit for the **Claude Certified Architect (Foundations)** certification. It recreates the exam as closely as public information allows, with a large bank of scenario-based questions, full explanations for every answer, a study guide, and everything needed to refresh the bank when the exam guide changes.

> The 77 original questions are by [Olivier Legris](https://www.alterhq.com), Claude Ambassador and co-founder of [Alter](https://www.alterhq.com), published as a community practice exam ([docs/Claude Certification Exam.md](docs/Claude%20Certification%20Exam.md), kept unchanged in this repo). The remaining questions were written and independently reviewed with Claude. This project is not affiliated with or endorsed by Anthropic, and it is not part of the Claude Ambassador programme.

## Start practising

The quickest way to start is the [live demo](https://vfarah-if.github.io/CCARF/), which is the same app as the local version. To run it on your own machine instead, you need [Node.js](https://nodejs.org) 22 or later, and there is nothing else to install.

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
| `make gaps` | `.\make.ps1 gaps` |
| `make build EDITION=2026` | `.\make.ps1 build -Edition 2026` |
| `make new-edition YEAR=2027` | `.\make.ps1 new-edition -Year 2027` |
| `make mindmap` | `.\make.ps1 mindmap` |

If PowerShell reports that running scripts is disabled on this system, you can allow scripts for your own account once with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or run a single command without changing any settings with `powershell -ExecutionPolicy Bypass -File .\make.ps1 serve`. If you downloaded the repository as a ZIP file rather than cloning it, Windows marks the script as coming from the internet, so run `Unblock-File .\make.ps1` once before using it.

If you work in WSL, the Makefile runs there exactly as it does on Linux.

## What the app does

- **Mock exam.** 60 questions in 120 minutes, drawn from 4 of the 6 scenarios with 15 questions each and balanced to the domain weights. You can flag questions, jump between them and review before submitting, and it submits itself when time runs out. Nothing is marked until the end, as in the real exam.
- **Results and answer review.** An approximate scaled score against the 720 pass mark, accuracy by domain, scenario and task, then every question with your choice, the correct answer, why it is right and why your choice was wrong.
- **Practice.** Choose domains, tasks or scenarios, the number of questions, and whether to see the answer straight away. New questions are preferred, and a missed-questions deck brings back anything you got wrong until you answer it correctly twice in a row.
- **Question bank.** Browse and search every question with its answer and reasoning, filtered by domain, task, scenario, source and question type. On wide screens the filters stay in view in a sidebar as you scroll.
- **History and readiness.** Every session is saved, with a checklist that tells you when you are ready to book (three mocks in a row at 800 or more, every domain at 70% or more, missed deck cleared).
- **Study guide.** A four-week plan, a domain cheat sheet and an exam-day checklist, also available as [STUDY-GUIDE.md](STUDY-GUIDE.md).

Options are shuffled on every attempt, so you learn the concept and not the position of the answer.

The app follows your system's light or dark setting until you choose otherwise with the sun and moon button in the header, which remembers your choice in this browser.

Most questions have one correct answer from four options. As the exam guide says the exam also uses multiple-response items, about one question in ten asks you to select two of five options, scored all or nothing, and the practice screen can drill either type on its own. The five-option, select-two format is this kit's assumption, because the guide does not publish the exact shape.

### In the terminal

From Claude Code in this folder, run `/cert-exam` (or `/cert-exam 30`) for a quick session that asks each question in turn and scores you at the end.

## Reference documents and study material

The `docs/` folder holds the reference documents and study material that sit alongside the app, with the hands-on labs material and the mind map each kept together in a subfolder of their own.

- **Official exam guide.** [docs/Exam Guide v1.1.pdf](docs/Exam%20Guide%20v1.1.pdf) is version 1.1 of the Claude Certified Architect (Foundations) exam guide, effective November 2026, which is the source the blueprint and every question are checked against. The link to download the latest version is in [exam/2026/sources/README.md](exam/2026/sources/README.md).
- **Original practice exam.** [docs/Claude Certification Exam.md](docs/Claude%20Certification%20Exam.md) is Olivier Legris's 77-question practice exam, kept unchanged, and is where the `legris` questions in the bank come from.
- **Original terminal command.** [docs/cert-exam.md](docs/cert-exam.md) is an earlier, standalone version of the `/cert-exam` command that quizzes you on the original practice exam alone. It is kept for reference, and the `/cert-exam` skill in `.claude/skills/` is the one to use, because it draws its questions from the full bank.
- **Hands-on labs.** [docs/LABS-01/LABS-01.md](docs/LABS-01/LABS-01.md) explains how to set up the five labs from the [claude-architect-labs](https://github.com/sverma24/claude-architect-labs) repository, which between them cover all six exam scenarios. It lists the prerequisites, shows which labs practise each domain and adds further exercises. The labs need to be cloned into `labs/`, which git ignores, so your work in them stays out of this repository.
- **Course summary deck.** [docs/LABS-01/CCAR-F Course Summary LABS-01.pptx](docs/LABS-01/CCAR-F%20Course%20Summary%20LABS-01.pptx), which sits beside the labs guide, is a 50-slide PowerPoint summary of what Saurav Verma's video course, [Claude Certified Architect (Foundations) Full Course 2026](https://www.youtube.com/watch?v=Fr9Lxc8cotc), teaches. It runs from the foundations through all 30 task statements, with speaker notes on every slide, and leaves out the course's practice questions and lab walkthroughs so that it works as a quick refresher before the exam.
- **Mind map.** [docs/mindmap/ccar-f-mindmap.svg](docs/mindmap/ccar-f-mindmap.svg) puts the whole exam on one page, and opens in any browser, where you can zoom into it. The right-hand side holds the five domains, with a condensed version of every task's knowledge and skills from the exam guide. The left-hand side holds the exam format, the six scenarios with the lab that practises each one, the tips for choosing between plausible answers, the points where the guide and current products differ, the exam's scope and this kit. [ccar-f-mindmap.mmd](docs/mindmap/ccar-f-mindmap.mmd) is the same map in Mermaid, for tools that render Mermaid but not PlantUML.

To extend the mind map, edit its source, [docs/mindmap/ccar-f-mindmap.puml](docs/mindmap/ccar-f-mindmap.puml), whose header explains the syntax, and then run `make mindmap` to regenerate the Mermaid copy and the SVG. Regenerating the SVG needs [PlantUML](https://plantuml.com) installed, and `make test` fails if the Mermaid copy no longer matches the source, so the two cannot drift apart.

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
3. In Claude Code, ask it to "run the new-exam-edition skill for <year>". It updates the blueprint from the guide, retires questions for removed tasks, re-verifies the rest, writes questions for new tasks and refreshes the study guide. If any tasks have changed, update their branches in `docs/mindmap/ccar-f-mindmap.puml` and run `make mindmap`.
4. Run `make check` and `make serve`, then take a short mock to confirm everything works.

To add questions at any time, run `make gaps` to see where the bank is short, then ask Claude Code to use the generate-questions skill for those tasks. `make validate` checks the format, flags near-duplicates and warns when the correct answer is conspicuously the longest option.

## Hosting

The app is published in two places, and both are built from the same `dist/` folder that `make build` produces.

The public demo at https://vfarah-if.github.io/CCARF/ is hosted on GitHub Pages. The workflow in [.github/workflows/pages.yml](.github/workflows/pages.yml) runs `make check` and `make build` on every push to `main`, and publishes `dist/` only when both succeed, so a change that breaks the tests or the bank's validation never reaches the site. You can also run the workflow by hand from the repository's Actions tab. Anyone with the link can use the demo, and each visitor's history is saved in their own browser's local storage, so nothing is shared between visitors.

The second copy is a private Claude artifact, which can be installed as a desktop app from Claude and which saves your history to your Claude account as well as to the browser. It is republished from Claude Code (run `make publish` for the steps). Because the artifact is private to its owner, the links in this README point to the GitHub Pages demo.

## Repository layout

| Path | Contents |
|---|---|
| `exam/<year>/` | Blueprint (`exam.json`), questions per task, sources and change log |
| `app/` | The web app (plain HTML, CSS and JavaScript, no build tools) |
| `.github/workflows/` | The GitHub Actions workflow that checks, builds and publishes the live demo to GitHub Pages |
| `Makefile`, `make.ps1` | The commands, as a Makefile for macOS and Linux and a PowerShell script for Windows |
| `scripts/` | Build, validation, statistics, import, picker and new-edition scripts |
| `tests/` | Unit tests for question selection, scoring and option shuffling |
| `STUDY-GUIDE.md` | The study guide, also shown in the app |
| `docs/Exam Guide v1.1.pdf` | The official exam guide, version 1.1 |
| `docs/Claude Certification Exam.md` | Olivier Legris's original practice exam |
| `docs/cert-exam.md` | The earlier standalone terminal command for the original practice exam, kept for reference |
| `docs/LABS-01/` | The hands-on labs guide (`LABS-01.md`), with prerequisites, a map of labs to domains and extra exercises, and the PowerPoint summary of the video course that accompanies the labs |
| `docs/mindmap/` | The mind map, with its PlantUML source (`ccar-f-mindmap.puml`), the rendered SVG and the generated Mermaid copy |
| `labs/` | The lab repositories you clone and work in, which git ignores |
| `.claude/skills/` | Claude Code skills for the terminal exam, writing questions and the yearly refresh |

## Disclaimer

This is an unofficial community resource, not affiliated with or endorsed by Anthropic. Scaled scores are an approximation of the real exam's scoring, and questions are practice material written from public information, not real exam content. The certification itself is administered separately by Anthropic and its testing partner.
