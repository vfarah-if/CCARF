# Hands-on labs

Practice questions test whether you recognise the right design, and the labs test whether you can build it. This page records the labs used alongside the practice exam and how to set each one up.

All lab work happens in the `labs/` folder. That folder is listed in `.gitignore`, so anything cloned or changed inside it stays out of this repository. Each cloned lab keeps its own git history, which means you can commit your progress inside the lab itself, or fork the lab first if you want your work backed up somewhere other than this machine. I practised using https://www.youtube.com/watch?v=Fr9Lxc8cotc, so go and like and subscribe to give the author the full recognition for his hard work. So when you're getting closer to the exam, then just go through the labs 01 just to get a gist of the outline and the PowerPoint content associated to labs 01. To refresh the knowledge in your head. 

It makes sense to practice the labs and go through it, especially if you don't do this on a daily basis. It will give you experience from first principles and make it easier to stay in your head. If you're just doing it to pass the exam then I suggest reading the information and just practicing as many questions as possible.

## Prerequisites

Each lab is designed to be worked through with Claude Code in the terminal, and the whole setup takes about 10 minutes. Please make sure you have each of the following before you clone anything.

1. A Claude subscription on the Pro or Max plan, which Claude Code uses when you sign in.
2. Claude Code, installed in the terminal and signed in to that account.
3. Python 3.11 or later.
4. uv, a small Python tool that starts the lab servers.
5. git, which you use to clone the labs.

The lab repository's README carries the same install commands, so it is worth checking there in case anything has changed since this page was written.

### Check what is already installed

Each of these commands prints a version number when the tool is installed, so running them from any folder shows what you still need.

```console
$ claude --version
$ python3 --version
$ uv --version
$ git --version
```

### Install anything that is missing

Install Claude Code with the native installer and then open a new terminal window so that the `claude` command is on your path. If you prefer Homebrew, `brew install --cask claude-code` installs the same tool. Once it is installed, run `claude` and follow the prompts to sign in with your Claude account, and run `claude doctor` if anything about the installation looks wrong.

```console
$ curl -fsSL https://claude.ai/install.sh | bash
```

Install uv with its own installer, again opening a new terminal window afterwards so that the `uv` command is found.

```console
$ curl -LsSf https://astral.sh/uv/install.sh | sh
```

If `python3 --version` reports a version older than 3.11, install a newer one from python.org or let uv manage one for you with `uv python install 3.11`. On macOS, running `xcode-select --install` provides git if it is missing.

## Claude architect labs

The [claude-architect-labs](https://github.com/sverma24/claude-architect-labs) repository holds five labs, which between them cover all six scenarios in the exam guide. The team-repo lab covers two of the scenarios on its own, and cloning the repository once brings down every lab.

| Lab | Exam scenario | What it practises |
|---|---|---|
| refund-desk | Customer Support Resolution Agent | MCP tools, structured errors, PreToolUse and PostToolUse hooks, and escalation rules |
| team-repo | Code Generation with Claude Code, and Developer Productivity with Claude | The CLAUDE.md hierarchy, path rules, commands, skills, MCP resources, plan mode and sessions |
| research-crew | Multi-Agent Research System | A coordinator with subagents, parallel delegation, error propagation and sources that disagree |
| pr-reviewer | Claude Code for Continuous Integration | `claude -p` with a JSON schema, per-file and integration passes, and explicit review criteria |
| invoice-extractor | Structured Data Extraction | Schema design, validation with retry, confidence routing and a walkthrough of the Batches API |

Run these commands from the `labs/` folder.

```console
cd labs
$ git clone https://github.com/sverma24/claude-architect-labs
Cloning into 'claude-architect-labs'...
$ cd labs/claude-architect-labs/refund-desk
$ ls
CLAUDE.md   EXERCISES.md   README.md   data   reset.sh   server.py
```

### Which labs cover which domain

Each of the five exam domains is practised in two of the labs, so if your practice exam results show one domain needing more work, the table below tells you which labs to spend that time on. The weights are the share of the exam that each domain carries.

| Domain | Weight | Labs |
|---|---|---|
| 1. Agentic Architecture & Orchestration | **27%** | *refund-desk, research-crew* |
| 2. Tool Design & MCP Integration | 18% | *refund-desk, team-repo* |
| 3. Claude Code Configuration & Workflows | **20%** | *team-repo, pr-reviewer* |
| 4. Prompt Engineering & Structured Output | **20%** | *invoice-extractor, pr-reviewer* |
| 5. Context Management & Reliability | 15% | *research-crew, refund-desk* |

### refund-desk

From inside the `refund-desk` folder, which holds the customer support bot that this lab is built around, start Claude Code by typing `claude`.

```console
$ claude
```

The first time you do this, Claude Code asks whether you trust the folder, and that question is worth understanding before you answer it. A project folder can contain hooks and servers, which are real programs that run on your computer, so Claude Code will not run any of them until you confirm that the folder is safe. If you skip this step, the hooks and permissions are quietly ignored and the lab will not behave as the exercises describe.

Once the folder is trusted, try a first refund request by typing the message below at the Claude Code prompt, written as if you were a fictional customer of the shop.

```text
> I'm Priya Shah, priya.shah@example.com. My headphones ORD-5001 arrived broken, refund please.
● refund-desk - get_customer (MCP)(email: "priya.shah@example.com")
```

The second line is Claude Code's response rather than something you type. Before it does anything about the refund, it calls the `get_customer` tool on the lab's `refund-desk` MCP server to look the customer up by the email address given in the message.

#### More exercises

The lab's own [EXERCISES.md](labs/claude-architect-labs/refund-desk/EXERCISES.md) takes this further with five exercises, each of which changes one part of the bot and asks you to predict the result before you run it. Run `./reset.sh` before each exercise so that you start from a clean state. The link only works once you have cloned the lab, because the `labs/` folder is not part of this repository.

| Exercise | What it shows |
|---|---|
| 1. Change the refund limit to $300 | The limit lives in a hook, so a larger refund is blocked even though CLAUDE.md has not changed. |
| 2. Run the bot with its hooks switched off | Instructions in CLAUDE.md make a rule likely to be followed, whereas a hook enforces it every time. |
| 3. Make the `get_customer` description vague | Tool descriptions steer which tool the bot chooses (Domain 2). |
| 4. Turn a business error into a generic one | Error categories decide whether the bot retries a call or explains the outcome (Domain 2). |
| 5. Remove the case facts step | Amounts and dates drift over a long conversation without a case facts block (Domain 5). |

### research-crew

This lab builds the Multi-Agent Research System scenario entirely from Claude Code configuration, with no API key needed. A coordinator plans the work and hands it to four subagents, each of which is defined in its own file inside the lab's `.claude` folder.

| File | Role |
|---|---|
| `.claude/commands/research.md` | The coordinator, which plans, delegates and checks the work but never searches or reads sources itself |
| `.claude/agents/searcher.md` | Looks things up on the web, with one searcher for each subtopic |
| `.claude/agents/analyst.md` | Reads our own documents in `docs/` and searches a local news archive |
| `.claude/agents/synthesizer.md` | Combines every agent's findings into one sourced synthesis |
| `.claude/agents/reporter.md` | Writes the final cited report into `reports/` |

Move from the refund-desk folder into its neighbour and start Claude Code, trusting the folder when asked for the same reasons as before.

```console
$ cd ../research-crew
$ claude
```

The coordinator is a custom slash command, so you start a research job by typing `/research` followed by a topic at the Claude Code prompt.

```text
> /research how companies use AI coding assistants in 2026
```

The coordinator first lists the facets of the topic and then chooses between three and five subtopics that cover it without overlapping. In the course's run of this command it chose the five subtopics below, although yours may differ, and it started one searcher for each of them and one analyst for our own documents, all in parallel.

| # | Subtopic | Agent |
|---|---|---|
| 1 | Adoption | searcher |
| 2 | Agentic workflows | searcher |
| 3 | Productivity and cost | searcher |
| 4 | Security and governance | searcher |
| 5 | Workforce | searcher |
| + | Our own documents | analyst |

When every agent has reported back, the coordinator passes all of their findings to the synthesizer, sends one more targeted searcher if a subtopic comes back missing or thin, and then has the reporter write the cited report to `reports/`. A full run uses about 15 minutes of your subscription's usage, so it is worth planning one run per sitting.

#### More exercises

The lab's own [EXERCISES.md](labs/claude-architect-labs/research-crew/EXERCISES.md) has three exercises, each of which uses the same `/research` command as above. As with refund-desk, the link only works once you have cloned the lab.

| Exercise | What it shows |
|---|---|
| 1. Delete the coordinator's planning step | Without listing the facets first, the report covers less of the topic and its coverage section does not mention what is missing (Domain 1). |
| 2. Run with the archive switched off by starting Claude Code with `ARCHIVE_DOWN=1 claude` | The analyst returns an error object listing the queries it tried, and the report says which part is missing instead of treating the archive as empty (Domain 5). |
| 3. Find the conflict between the two documents in `docs/` | One source gives 62% for 2025 and the other 81% for 2026, and the report should keep both figures with their dates and sources rather than choosing one (Domain 5). |

### team-repo

This lab is a small Python shop backend with the Claude Code configuration that a whole team would share, and it covers the Code Generation with Claude Code and Developer Productivity scenarios. Its ticket tracker is a local MCP server that expects a token in your environment, in the same way that a real Jira or Linear server would, so export the demo token before you start Claude Code and trust the folder when asked for the same reasons as before.

```console
$ cd ../team-repo
$ export TICKETS_TOKEN=demo-token
$ claude
```

#### Start narrow when exploring code

When Claude Code has to understand code it has not seen before, the exam expects it to build that understanding incrementally, starting with Grep to find the entry point, reading that file and then following its imports, rather than reading every file before it begins (Task 2.5 in Domain 2). Everything Claude reads stays in its context window for the rest of the session, much like papers spread across a desk, so reading every file first fills the desk with material that is mostly irrelevant and leaves less room and attention for the code that matters.

| Approach | What happens |
|---|---|
| Start narrow | Grep for the entry point, read it and follow the imports, so the context window holds only the files on the path to the answer. |
| Read every file first | The context window fills up, and most of what it holds has nothing to do with the task. |

The SHOP-12 ticket is a good one to trace, because it reports that a receipt crashes when an order has no payment date. Type the request below at the Claude Code prompt and watch the tool calls that appear beneath it.

```text
> Find the cause of SHOP-12 without changing any code.
```

The table below shows the narrow route through the code, and although your run may order its steps differently, a narrow run reads only the two files on this route.

| Step | Tool | What it finds |
|---|---|---|
| 1 | `get_ticket` on the `tickets` MCP server | The ticket names `make_invoice` as the function that fails, with an `AttributeError` raised inside `format_day`. |
| 2 | Grep for `make_invoice` | The entry point is defined in `shop/billing/invoices.py`, and nothing else in `shop/` calls it. |
| 3 | Read `shop/billing/invoices.py` | `make_invoice` passes `paid_at`, which defaults to `None`, straight to `format_day`, which it imports from `shop.utils.dates`. |
| 4 | Read `shop/utils/dates.py`, following that import | `format_day` calls `strftime` on its argument, which raises the `AttributeError` when the argument is `None`. |

That route reads two of the eleven Python files in `shop/`, and files such as `shop/api/orders.py` and `shop/api/users.py` never reach the context window because nothing on the route imports them. To see the other side of the comparison, run `/context` to note how much of the context window the narrow run used, then run `/clear`, ask Claude to read every file in the lab before it looks at SHOP-12, and run `/context` again. The difference is modest in a lab this small, but in a production codebase with thousands of files it can decide whether any room is left for the work itself.

The lab's `codebase-map` skill turns the same habit into something every teammate can run. Its instructions tell Claude to list the folder's files with Glob, to Grep for the public functions and for whatever calls them, and to read only the files needed to follow the main flow. Because the skill runs with `context: fork`, all of that reading happens in a separate context and only a summary of no more than 15 lines comes back to your conversation (Tasks 3.2 and 5.4).

```text
> /codebase-map shop/billing
```

In the exam, an option that has Claude read the whole codebase upfront so that it has complete context is the one to rule out, because it spends the context window on irrelevant code without improving the answer.
