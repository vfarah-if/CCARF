# Security policy

This repository holds an unofficial practice app for the Claude Certified Architect (Foundations) exam. It is published as a public demo on GitHub Pages and as a private Claude artifact. The app has no accounts, no server of its own and no runtime packages, but security reports are welcome and are handled privately.

## Supported versions

Only the latest commit on `main` is supported. That commit is what the [live demo](https://vfarah-if.github.io/CCARF/) serves, and every fix is released by merging it to `main`, so there are no older versions to patch.

## In scope

- The web app in `app/`, for example a way to run script through question text, the study guide or a crafted link.
- How the app keeps history, in the browser's local storage and, inside Claude, under each viewer's private path in the artifact database, for example a way for one viewer to read or change another viewer's attempts.
- The scripts in `scripts/`, including the local server that `make serve` runs.
- The GitHub Actions workflows and the Dependabot configuration in `.github/`, for example a way for a pull request to run code with write access to the repository.
- Biome, the one development dependency, where a flaw in it affects this project.

## Out of scope

- Weaknesses in GitHub Pages, Claude or the artifact platform themselves, which should go to the security team of that platform.
- Mistakes in the practice questions or their explanations, which belong in an ordinary issue.
- Findings from automated scanners that show no effect on this project.

## Reporting a vulnerability

Please report a vulnerability privately, through the **Security** tab of this repository and its **Report a vulnerability** button, rather than in a public issue or pull request. Please include what is affected, the steps to reproduce it, and what an attacker could achieve with it.

## What to expect

The project is maintained on a best-effort basis by its owner.

- An acknowledgement of your report within seven days.
- An assessment of the report, with updates in the private advisory as it progresses.
- When the report is accepted, a fix released to `main` and the live demo, then a published advisory that credits you unless you would rather stay anonymous.
- When the report is declined, an explanation of why.

Vulnerabilities in the project's dependencies are also watched automatically, because Dependabot alerts and security updates are switched on for the repository.
