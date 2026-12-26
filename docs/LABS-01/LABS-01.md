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

Run these commands from the top folder of this repository.

```console
$ cd labs
$ git clone https://github.com/sverma24/claude-architect-labs
Cloning into 'claude-architect-labs'...
$ cd claude-architect-labs/refund-desk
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

### What the labs do not cover

The labs were last updated in October 2026, before version 1.2 of the exam guide took effect in December 2026. The six scenarios and the 30 task titles are unchanged, so every lab is still worth doing, but version 1.2 added the points below and the labs cover them only in part. The [study guide](../../STUDY-GUIDE.md#new-in-version-12) explains each one.

| Task | Added in version 1.2 | What the labs show |
|---|---|---|
| 3.1 | Choosing between CLAUDE.md, a permission rule and a hook | The refund-desk lab uses all three. Its `.claude/settings.json` denies tools such as Bash and Write, and its hooks enforce the refund rules. |
| 3.6 | `--max-turns` and `--max-budget-usd`, which cap an unattended run | Not covered. The `claude -p` call in the pr-reviewer lab's `review.sh` is a good place to try them. |
| 3.6 | `--system-prompt` and `--append-system-prompt`, which replace or extend the default system prompt | Not covered. |
| 3.6 | `REVIEW.md`, which holds instructions for code review only | Not covered. The pr-reviewer lab keeps its criteria in `prompts/` instead. This repository's own [REVIEW.md](../../REVIEW.md) is a working example. |
| 5.1 | Sliding windows, and the context that tool definitions use | Not covered directly, although the case facts block in refund-desk shows how to keep key facts safe. |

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

The lab's own [EXERCISES.md](../../labs/claude-architect-labs/refund-desk/EXERCISES.md) takes this further with five exercises, each of which changes one part of the bot and asks you to predict the result before you run it. Run `./reset.sh` before each exercise so that you start from a clean state. The link only works once you have cloned the lab, because the `labs/` folder is not part of this repository.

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

The lab's own [EXERCISES.md](../../labs/claude-architect-labs/research-crew/EXERCISES.md) has three exercises, each of which uses the same `/research` command as above. As with refund-desk, the link only works once you have cloned the lab.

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

#### More exercises

The lab's own [EXERCISES.md](../../labs/claude-architect-labs/team-repo/EXERCISES.md) has three exercises. As with the other labs, the link only works once you have cloned the lab.

| Exercise | What it shows |
|---|---|
| 1. Add a rule to your own `~/.claude/CLAUDE.md`, run `/memory`, then move the rule into the project's `CLAUDE.md` and run `/memory` again | Only the project file reaches your teammates when they clone the repository (Domain 3). |
| 2. Create `.claude/rules/migrations.md` with a `paths` pattern of `shop/migrations/**`, ask Claude to add a migration and then ask it to edit a file elsewhere | The rule loads only for files that match its pattern (Domain 3). |
| 3. Unset `TICKETS_TOKEN`, start Claude Code and ask for the open tickets | The server should return a clear permission error rather than an empty list (Domain 2). |

The second exercise suggests editing `shop/cart.py`, which the lab does not include, so use an existing file such as `shop/api/orders.py` instead. Running `./reset.sh` restores the `shop/` folder only, so afterwards you will also need to delete `.claude/rules/migrations.md`, run `git checkout -- CLAUDE.md` from the lab folder and remove the test rule from your own `~/.claude/CLAUDE.md` if it is still there.

### pr-reviewer

This lab covers the Claude Code for Continuous Integration scenario, in which Claude Code reviews a pull request inside a pipeline with nobody watching. The `base/` folder stands in for the main branch and `pr/` holds the pull request, a small inventory service in which five problems have been planted alongside some style bait that a good reviewer should leave alone. There is no MCP server or hook in this lab, because the whole review runs through `claude -p` from a shell script, so you run that script from the terminal rather than starting an interactive session.

```console
$ cd ../pr-reviewer
$ ./review.sh
```

A full run takes about 45 seconds and writes the merged findings to `out/findings.json`, which the lab's own `.gitignore` keeps out of its history. The script is written for zsh, which is the default shell on macOS, so on another system you will need zsh installed before it will run.

#### What the script does

The script follows the same fixed chain that a real CI job would, and each step maps onto a task in the exam guide.

| Step | What happens | Exam task |
|---|---|---|
| 1. Per-file passes | Each changed file is reviewed in its own `claude -p` session, which sees only that file's diff and its full new version, against the explicit criteria in `prompts/file_review.md`. | 1.6, 4.6 |
| 2. Integration pass | One more session reads every changed file together, along with the per-file findings it is told not to repeat, and looks only for problems that cross files, using `prompts/integration_review.md`. | 1.6, 4.6 |
| 3. Merge | A short Python step combines the findings, sorts them by severity and writes them to `out/findings.json`, ready to be posted as comments on the right lines of the pull request. | 3.6 |

Every call to Claude Code uses the same few flags, and each one answers a question that the exam asks about running Claude Code in a pipeline (Task 3.6).

| Flag | Why it is there |
|---|---|
| `-p` | Print mode takes one prompt, does the work, prints the answer and exits, so an unattended job never hangs waiting for a reply. |
| `--output-format json` with `--json-schema` | The findings arrive in the `structured_output` field in the shape that `findings.schema.json` defines, so the script can read them without parsing prose. |
| `--tools ""` | The reviewer has no file or shell access, because its only job is to read the code it is given and report on it. |

The schema is worth reading closely, because its design choices appear in Domain 4 questions. The `severity` and `category` fields are enums, so the model cannot invent a new level or category, and every finding must carry a `detected_pattern` and a `confidence` score. The pattern name lets a team track which kinds of finding developers keep dismissing, so that a noisy category can be switched off while its prompt is fixed without losing trust in the others, and the confidence score is a useful hint for routing findings, although it remains uncalibrated until it has been checked against real outcomes (Tasks 4.3, 4.4 and 4.6).

#### The planted problems

The table below lists the five planted problems and the pass that should find each one. The last row is the bait, made up of style choices and deliberate patterns that the explicit criteria tell the reviewer to skip.

| File | Problem | Found by |
|---|---|---|
| `db.py` | `search_items` builds its SQL with an f-string from the search term, which allows SQL injection. | Per-file pass |
| `stock.py` | `<` has become `<=` in `reserve`, so an order for exactly the remaining stock is rejected. | Per-file pass |
| `stock.py` | The docstring on `release` promises a 500 unit shelf cap that the code never enforces. | Per-file pass |
| `orders.py` and `pricing.py` | `price_for` has been renamed to `unit_price`, but `orders.py` still imports the old name. | Integration pass only |
| `orders.py` | `place_order` accepts a `currency` argument and returns it, but never uses it when working out the price. | Integration pass |
| `pricing.py` and `report.py` | camelCase names, a TODO and a best-effort `except` around metrics logging. | Should be skipped |

The renamed function is the one to watch, because neither file looks wrong on its own. A reviewer that sees only `orders.py` has no reason to doubt an existing import, and one that sees only `pricing.py` sees a tidy rename, so the break only appears when both files are read together, which is the reason the integration pass exists (Task 1.6). In the course's run, the explicit criteria found all five problems, including that cross-file break, and skipped every piece of style bait.

Each pass is also a fresh session that never saw the code being written, and that independence matters as much as the split itself. A session reviewing its own work still holds its earlier reasoning in context and tends to agree with itself, and asking it to review more carefully or to think for longer leaves that bias in place (Task 4.6). In the exam, the right response to a model reviewing its own output is a separate, independent instance, and the course adds that CLAUDE.md is read in CI as well, so a team's review criteria and testing standards belong there.

#### More exercises

The lab's own [EXERCISES.md](../../labs/claude-architect-labs/pr-reviewer/EXERCISES.md) has two exercises, each of which reruns `review.sh` with a different flag. As with the other labs, the link only works once you have cloned the lab.

| Exercise | What it shows |
|---|---|
| 1. Fix the import in `pr/inventory/orders.py` so that it uses `unit_price`, then run `./review.sh --rerun` | The script passes the findings already posted on the pull request into every pass and asks only for issues that are new or still open, so the fixed import is not reported again (Domain 3). |
| 2. Run `./review.sh --vague` and compare `out/pass/vague.json` with `out/findings.json` | A single pass told to review carefully and be conservative, with no criteria, misses the ignored currency that could charge customers the wrong amount, and the comparison lets you count the style comments it adds in its place (Domain 4). |

Run the normal review at least once before the first exercise, because `--rerun` reads the earlier findings from `out/findings.json` and behaves like a normal review if that file is missing. There is no `reset.sh` in this lab, so once you have finished the first exercise, run `git checkout -- pr/inventory/orders.py` from the lab folder to put the planted bug back before you try the second.

In the exam, an option that tells the reviewer to be careful, be conservative or report only high-confidence issues is the one to rule out when a review misses bugs or raises false positives, because explicit report and skip criteria, with each severity defined by an example, fix the actual cause (Task 4.1).

### invoice-extractor

This lab covers the Structured Data Extraction scenario, in which Claude turns messy invoices and receipts into records that another program can rely on. The `docs/` folder holds eight short documents, each written to test one part of the design, and `labels.json` holds the correct answer for each of them so that the run can score itself. Like pr-reviewer, the lab runs through `claude -p` from a script rather than an interactive session, so move into its folder and start the extractor with uv.

```console
$ cd ../invoice-extractor
$ uv run extract.py
```

On the first run uv installs Pydantic, which is the script's only dependency, and the extraction then takes about 30 seconds for all eight documents, which are processed four at a time. The script prints a verdict for each document followed by its accuracy scores, and it writes the full results to `out/results.json` and the documents that need a person to `out/review_queue.json`, both of which the lab's own `.gitignore` keeps out of its history. You can pass part of a file name, as in `uv run extract.py inv-04`, to process only the matching documents, although the accuracy scores are printed only on a full run.

#### What the script does

Each document goes through the first four steps below, and the fifth scores the run as a whole. Every step maps onto a task in the exam guide.

| Step | What happens | Exam task |
|---|---|---|
| 1. Extract | One `claude -p` call with `--json-schema` and the rules in `prompts/extract.md`, so the output always arrives in the shape that `invoice.schema.json` defines. | 4.2, 4.3 |
| 2. Validate | Pydantic checks what a schema cannot, namely that the line items add up to `calculated_total`, that a stated total which differs sets `conflict_detected`, that `other` and `unclear` come with a detail, that the due date is not before the issue date, and that a document mentioning a PO yields a `po_number`. | 4.4 |
| 3. Retry once | A failed extraction is sent back with the document, the failed JSON and the exact errors, and Claude is told to keep a field null when the document does not support a value. | 4.4 |
| 4. Route | A field with confidence below 0.7, a totals conflict or an error that survived the retry sends the document to the review queue, and anything else is approved automatically. | 5.5 |
| 5. Score | Seven fields are compared with `labels.json`, and accuracy is printed overall, by document type and by field. | 5.5 |

The schema is the part of this lab that Domain 4 questions return to most often. Every field that a document might not contain, such as `due_date`, `invoice_number` and `po_number`, allows null, which gives the model a legitimate answer when the information is absent instead of pushing it to invent one. The `category` enum includes two honest exits, `other` for something outside the list and `unclear` for a genuinely mixed invoice, and `currency` has an `other` value of its own. Each exit is paired with a detail field that the validator insists on, so the model cannot retreat into a catch-all without explaining itself, and the schema keeps `stated_total` and `calculated_total` side by side so that a disagreement between them is reported rather than quietly corrected (Task 4.3). A schema guarantees shape and never truth, because line items that do not add up, or an issue date placed in the due date field, pass the schema perfectly, which is why the semantic checks in step 2 exist (Task 4.4).

The prompt in `prompts/extract.md` adds normalisation rules for European dates and number formats, together with a single worked example of a narrative document. That example is a photo studio's invoice written as a sentence, and it shows that the date of the session is not the date of the invoice, so `issue_date` stays null. The course's point is that fields missed when the data sits in a paragraph rather than a table call for a few examples of that format, not for making the fields required (Task 4.2).

#### The test documents

The table below lists the eight documents and the part of the design that each one tests.

| Document | What it tests |
|---|---|
| `inv-01-table.txt` | A clean tabular invoice with every field printed, which serves as the baseline. |
| `inv-02-email.txt` | An invoice written as an email, with its amounts spelt out in words and payment due within 30 days of the date it was sent. |
| `inv-03-eur.txt` | A German invoice with a European date and number format and VAT on its own line, which the normalisation rules have to handle. |
| `inv-04-mismatch.txt` | The line items add up to $660 but the printed total is $690, so both figures are kept, `conflict_detected` is set and the invoice goes to review. |
| `inv-05-no-due.txt` | The payment terms sit in a master services agreement that is not supplied, so the due date should be null rather than invented. |
| `inv-06-po-ref.txt` | The PO number appears only on an attachment that is not supplied, so the retry cannot find it and the invoice goes to a person. |
| `inv-07-receipt.txt` | An airline e-ticket receipt rather than an invoice, with the fare and taxes listed separately, which should land in the travel category. |
| `inv-08-mixed.txt` | Device setup, a software licence and a support visit on one invoice, which tests whether the model uses `unclear` with a detail when no single category fits. |

In the course's run, `inv-04` was routed to review because of its conflicting totals, and `inv-06` was flagged "retry did NOT fix it" and sent to a person, because a retry cannot invent a PO number that exists only on a missing attachment. To see the opposite case, run the extractor with its demonstration flag, which deliberately adds 100 to the first pass's `calculated_total` so that you can watch the validator catch the mismatch and the retry put it right.

```console
$ uv run extract.py inv-01 --simulate-slip
```

Taken together, the two cases carry the lesson of Task 4.4. A retry that includes the exact errors fixes format mistakes and slips, but it cannot create information that the source does not contain, so retrying in that situation only spends money, and the right move is to return null and send the document to a person.

The routing step treats confidence as a hint rather than a verdict. The 0.7 floor in `extract.py` is a starting point, and the course's advice is to calibrate it against a labelled set such as `labels.json`, so that if results scored at 0.9 turn out to be right only 70% of the time, the threshold moves. Before reducing human review on the strength of a good average, break that average down by document type and by field, and keep sampling some high-confidence results from every type, rare ones included, so that a weakness in one type has nowhere to hide (Task 5.5).

#### The batch walkthrough

The file `batch_walkthrough.py` shows the same extraction written as a Message Batches job on the API, as it might run overnight. The lab does not run it, because the Batches API needs an Anthropic API key whereas the rest of the labs run on a Claude subscription, so it is best read as a worked example for Task 4.5.

| Point | What the walkthrough shows |
|---|---|
| Cost and speed | A batch costs 50% less than the normal API, but results can take up to 24 hours and there is no latency guarantee. |
| `custom_id` | Every request carries one, because results come back in any order and this is how each result finds its document again. |
| One turn per request | Each batch request gets a single response, so there is no multi-turn tool calling inside it. |
| Failures | Only the requests that errored or expired are resubmitted, once the cause has been fixed. |

In the exam, a check that someone is waiting on, such as one that blocks a merge, stays on the normal API, whereas a nightly invoice run or a weekly audit belongs in a batch. Watch for the arithmetic as well, because a 30 hour turnaround promise with up to 24 hours of processing means submitting a batch at least every 6 hours.

#### More exercises

The lab's own [EXERCISES.md](../../labs/claude-architect-labs/invoice-extractor/EXERCISES.md) has three exercises. As with the other labs, the link only works once you have cloned the lab.

| Exercise | What it shows |
|---|---|
| 1. Change `due_date` in `invoice.schema.json` to `{"type": "string"}`, run the extractor and open the result for `inv-05-no-due.txt` | With null no longer allowed the model has to put something in the field, and it produces a due date that is not in the document, which is why a field that may be missing must be nullable (Domain 4). |
| 2. Add an invoice that refers to an attached purchase order for its PO number but has no attachment, then run the extractor | The retry correctly fails and the invoice goes to review, because a retry cannot create information that the document does not contain (Domain 4). |
| 3. Break the accuracy scores down by document type and compare them with the overall figure | A good overall average can hide one document type that is much worse, which is why the average should be broken down before human review is reduced (Domain 5). |

There is no `reset.sh` in this lab either, so once you have finished the first exercise, run `git checkout -- invoice.schema.json` from the lab folder to put the null back. For the second exercise, give the new document a name such as `inv-09-po.txt` and run `uv run extract.py inv-09`, because a full run scores every document against `labels.json` and ends with an error on any document that has no label, and delete the file afterwards so that later full runs still score cleanly. For the third, the closing summary of a full run already prints accuracy by document type and by field, using the three types in `labels.json`, which are table, narrative and receipt.

In the exam, an option that makes a field required so that it is always filled, or that keeps retrying an extraction whose information is not in the source, is the one to rule out, because the first pushes the model to invent values and the second spends money with no chance of success. The better answers are a nullable field, a semantic check that catches values which do not add up, and a route to a person when the information is genuinely missing (Tasks 4.3 and 4.4).
