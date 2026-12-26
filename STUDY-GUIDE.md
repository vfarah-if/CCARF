# CCAR-F study guide

A practical plan for passing the Claude Certified Architect (Foundations) exam, written for anyone preparing for it, whether on your own or as a team. It pairs the official exam guide with the practice app in this repository and is labelled throughout so you can tell what Anthropic has published from what candidates and third parties report.

This guide is unofficial and is not affiliated with or endorsed by Anthropic. The exam format and task content were last checked on 26 December 2026 against exam guide version 1.2 (effective December 2026), and the remaining facts on 20 December 2026. Before you book, confirm the details on the official pages listed under [Resources](#resources), because the programme has changed several times since launch.

## How the exam works

| Item | Detail | Source |
|---|---|---|
| Credential and code | Claude Certified Architect (Foundations), exam code CCAR-F. Community material often says CCA-F; it is the same exam | Official exam guide v1.2 |
| Length | 60 items in 120 minutes, about two minutes per item | Official exam guide v1.2 |
| Structure | 4 scenarios picked at random from a bank of 6. One candidate reports four blocks of 15, one per scenario | Official exam guide v1.2; candidate report (third-party) |
| Item format | Scenario-based multiple-choice items. All 12 official sample questions have four options and one correct answer. Versions 1.0 and 1.1 of the guide also listed multiple-response items, which version 1.2 removed | Official exam guide v1.2 |
| Pass mark | Scaled score of 720 on a range of 100 to 1,000, set by a standard-setting study against a fixed standard, not a curve | Official exam guide v1.2 |
| Score report | Pass or fail, the scaled score, and percent correct per domain. Domain percentages do not decide the result | Official exam guide v1.2 |
| Delivery | Proctored by Pearson VUE, either online through OnVUE or at a test centre, with a government photo ID whose name matches your registration exactly | Official exam guide v1.2; Pearson VUE programme page |
| Eligibility | Open to people at Claude Partner Network organisations, registering with a company email address. Adding a missing company domain takes about 7 to 10 days | Pearson VUE programme page (official); Partner Academy FAQ (official, read via search summary) |
| Fee | $125 per attempt (it was $99 before 30 June 2026). Partner discounts apply automatically at checkout | Official exam guide v1.2 |
| Retakes | Wait 14 days after a first fail, 30 after a second and 90 after a third, with at most four attempts in any 12 months | Official exam guide v1.2 |
| Validity | 12 months from the award date, renewed by a free, open-book assessment that is not proctored. A lapsed credential means sitting the full exam again | Official exam guide v1.2 |
| Language | English and Japanese, with no translation tools allowed | Partner Academy FAQ (official, read via search summary) |
| Practice exam | The official practice exam was retired in the move to Pearson. The 12 sample questions in the exam guide are the only official practice items | Partner Academy FAQ (official, read via search summary) |

**What changed in version 1.2 (December 2026).** The item format is now scenario-based multiple choice only, so this kit no longer includes questions that ask for two answers. The number of items, time limit, pass mark, domains, weights, scenarios and 30 task titles are unchanged. Three tasks gained new knowledge and skills, listed under [New in version 1.2](#new-in-version-12).

**Not confirmed by any official source.** Whether there is a scheduled break (plan for none, because unscheduled breaks are misconduct under the exam policy), the total seat time including check-in, whether any of the 60 items are unscored, and how long the post-exam security review takes before a pass becomes final and the Credly badge is issued.

## Your readiness target

Book the exam, or sit it if already booked, once all three of these hold. The app's Study and History tabs track them from your saved sessions.

- [ ] Your last three full mock exams, each on questions you had not seen before, scored 800 or more.
- [ ] Every domain reached 70% or more across those three mocks.
- [ ] Your missed-questions deck is empty.

The bar is deliberately higher than 720 for two reasons. Anthropic publishes no conversion from raw marks to the scaled score, so the app's score (a straight line from 100 to 1,000) is only an approximation, and on that line 720 means 42 of 60 correct, while 800 means about 47. Candidates who passed also report that the real exam felt harder than their practice scores suggested, and that reused practice questions and encouraging AI tutors gave them false confidence. Fresh questions are therefore the honest measure, which is why the mock exam prefers questions you have not seen.

## How to practise with this app

Run `make serve` in the repository and open http://localhost:8080, or open the published version in Claude.

- **Mock exam.** 60 questions in 120 minutes from four scenarios, balanced to the domain weights and answered without feedback until the end. Sit it as you would the real exam, in one sitting, with no notes and no breaks.
- **Answer review.** After every session, read the explanation for every question you missed, then the reason given for each wrong option, including the ones you did not pick. Understanding why the plausible options are wrong is the skill the exam rewards most.
- **Practice.** Filter by domain, task or scenario and choose immediate feedback while learning a topic. The **missed deck** brings back every question you got wrong until you answer it correctly twice in a row.
- **Question bank.** Browse every question with its answer and reasoning, filtered by task. Use it when studying a task for the first time, then test yourself on unseen questions.
- **Terminal.** In Claude Code, `/cert-exam 20` runs a quick session one question at a time.

**Pacing.** Two minutes per item is tight with dense scenarios. Answer what you can, flag anything that needs a second look, and keep 15 to 20 minutes at the end for flagged items. Every item should have an answer before you submit, since the guide describes no penalty for a wrong answer and an unanswered item cannot score.

**Daily rhythm.** On study days, spend most of your time on the week's topics and hands-on work, then do 20 practice questions on those tasks with immediate feedback and clear the missed deck. Take one full mock each week under exam conditions.

## Four-week plan

The plan assumes about an hour a day on weekdays and a longer session at weekends. Candidates who passed commonly cite 30 to 40 hours of focused study, and every first-hand account says building things mattered more than reading. Allow more time if you have not yet built with the Agent SDK.

### Before you start

1. Read the official exam guide in full, especially each task's "Knowledge of" and "Skills in" lists, because the exam is written against them.
2. Answer the guide's 12 sample questions without looking at the answers, then read every explanation. Ten of the twelve keys are A, which is a quirk of the samples and not a pattern to learn; the app shuffles options for this reason.
3. Take a baseline mock exam in the app and note your weakest domains.
4. Check your eligibility (company email address and partner organisation) and book a date about four weeks out, which gives the plan a deadline.

### Week 1: agentic architecture (domain 1, 27%)

Build the agent from preparation exercise 1 in the guide as you work through the tasks: a loop with three or four tools, structured errors, a hook that enforces a business rule, and escalation.

| Task | Learn | Build |
|---|---|---|
| 1.1 Agentic loops | [Handling stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [How tool use works](https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works), [Agent SDK loop](https://code.claude.com/docs/en/agent-sdk/agent-loop) | A loop that continues while `stop_reason` is `"tool_use"`, returns a `tool_result` for every `tool_use`, and stops on `"end_turn"` rather than on text or an iteration cap |
| 1.2 Coordinator and subagents | [Agent SDK subagents](https://code.claude.com/docs/en/agent-sdk/subagents), course [Introduction to subagents](https://academy.claude.com/courses/introduction-to-subagents) | A coordinator that chooses which subagents to call, splits research scope so they do not overlap, and re-delegates when synthesis shows gaps |
| 1.3 Invocation and context passing | [Agent SDK subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [Agent SDK sessions](https://code.claude.com/docs/en/agent-sdk/sessions) | Pass prior findings into a subagent's prompt as structured data with source metadata, and spawn two subagents in one response |
| 1.4 Enforcement and handoff | [Agent SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [Agent SDK permissions](https://code.claude.com/docs/en/agent-sdk/permissions) | Block `process_refund` until `get_customer` has returned a verified customer, and write a structured handoff summary for a human agent |
| 1.5 Hooks | [Agent SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks) | A `PostToolUse` hook that normalises timestamps from different tools, and an interception hook that blocks refunds above $500 and redirects to escalation |
| 1.6 Task decomposition | Course [Building with the Claude API](https://academy.claude.com/courses/building-with-the-claude-api) (agents and workflows section) | A per-file review pass plus a cross-file integration pass, and an adaptive plan for "add tests to a legacy codebase" |
| 1.7 Sessions, resumption and forking | [Agent SDK sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [CLI reference](https://code.claude.com/docs/en/cli-reference) | Resume a named session, fork it to compare two approaches, and start fresh with a summary after files have changed |

End the week with a full mock and clear the missed deck.

### Week 2: tools, MCP and Claude Code (domains 2 and 3, 38%)

Work through preparation exercise 2 on a real repository, ideally one you use at work.

| Task | Learn | Build |
|---|---|---|
| 2.1 Tool interfaces | [Defining tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools), [Writing tools for agents](https://www.anthropic.com/research/writing-tools-for-agents) | Two deliberately similar tools, then descriptions that separate them by input format, example queries and boundaries, tested with ambiguous requests |
| 2.2 Structured MCP errors | [MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [Handling tool calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls) | Errors returned with `isError`, an `errorCategory` (transient, validation, permission), `isRetryable` and a readable message, and an empty result kept distinct from a failure |
| 2.3 Tool distribution and tool choice | [Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview), [Defining tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools) | Four or five tools per subagent, a scoped cross-role tool for a frequent need, and `tool_choice` set to `"auto"`, `"any"` and a forced tool to see the difference |
| 2.4 MCP servers | [Claude Code MCP](https://code.claude.com/docs/en/mcp), course [Introduction to Model Context Protocol](https://academy.claude.com/courses/introduction-to-model-context-protocol) | A shared server in `.mcp.json` using `${GITHUB_TOKEN}`, a personal one in `~/.claude.json`, and a resource that exposes a catalogue |
| 2.5 Built-in tools | [Tools reference](https://code.claude.com/docs/en/tools-reference) | Grep for every caller of a function, Glob for `**/*.test.tsx`, Edit for a unique change and Read plus Write when the anchor text is not unique |
| 3.1 CLAUDE.md hierarchy | [Memory](https://code.claude.com/docs/en/memory), [Permissions](https://code.claude.com/docs/en/permissions), [Hooks guide](https://code.claude.com/docs/en/hooks-guide), course [Claude Code in action](https://academy.claude.com/courses/claude-code-in-action) | User, project and subdirectory files, `@` imports per package, a split into `.claude/rules/`, `/memory` to see what loaded, and one requirement each placed in `CLAUDE.md`, a `deny` permission rule and a hook |
| 3.2 Commands and skills | [Skills](https://code.claude.com/docs/en/skills), [Commands](https://code.claude.com/docs/en/commands), course [Introduction to agent skills](https://academy.claude.com/courses/introduction-to-agent-skills) | A project command in `.claude/commands/`, and a skill using `context: fork`, `allowed-tools` and `argument-hint` |
| 3.3 Path-specific rules | [Path-specific rules](https://code.claude.com/docs/en/memory#path-specific-rules) | A rule file with `paths: ["**/*.test.*"]`, confirmed to load only for matching files |
| 3.4 Plan mode or direct execution | [Permission modes](https://code.claude.com/docs/en/permission-modes), [Common workflows](https://code.claude.com/docs/en/common-workflows), [Subagents](https://code.claude.com/docs/en/sub-agents) | The same three tasks as exercise 2 (a one-file fix, a multi-file migration, a feature with several designs), noting where plan mode and the Explore subagent help |
| 3.5 Iterative refinement | [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices), [Common workflows](https://code.claude.com/docs/en/common-workflows) | Two or three input and output examples for a transformation, tests written first with failures shared back, and the interview pattern before an unfamiliar design |
| 3.6 CI/CD | [Headless mode](https://code.claude.com/docs/en/headless), [GitHub Actions](https://code.claude.com/docs/en/github-actions), [CLI reference](https://code.claude.com/docs/en/cli-reference), [Customising code review](https://code.claude.com/docs/en/code-review-customize) | A CI job running `claude -p` with `--output-format json`, `--json-schema`, `--max-turns` and `--max-budget-usd`, a `REVIEW.md` that tunes what review flags, and the output reviewed by an instance separate from the one that wrote the code |

Candidates most often name Claude Code configuration and CI/CD as their weakest areas, usually because of features they rarely use day to day. Try every frontmatter field and flag above at least once. End the week with a full mock.

### Week 3: prompting, structured output and reliability (domains 4 and 5, 35%)

Work through preparation exercises 3 (extraction pipeline) and 4 (research pipeline).

| Task | Learn | Build |
|---|---|---|
| 4.1 Explicit criteria | [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices), [Define success criteria and tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests) | Rewrite a vague review prompt into explicit report and skip criteria with a code example per severity level |
| 4.2 Few-shot prompting | [Use examples effectively](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#use-examples-effectively) | Two to four examples for ambiguous cases that explain why one action beats the plausible alternatives |
| 4.3 Structured output | [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use) | An extraction tool with nullable fields, an enum with `"other"` plus a detail field and an `"unclear"` value, checked for null rather than invented values |
| 4.4 Validation and retry | [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) | A retry that resends the document, the failed extraction and the specific error, plus `calculated_total` next to `stated_total`, noting which errors a retry cannot fix |
| 4.5 Batch processing | [Message Batches](https://platform.claude.com/docs/en/build-with-claude/batch-processing) | A batch of 100 documents keyed by `custom_id`, failures resubmitted with chunking, and the submission window worked out for an SLA |
| 4.6 Multi-pass review | [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) | An independent reviewer instance, per-file and integration passes, and a confidence value on every finding |
| 5.1 Long conversations | [Long context prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#long-context-prompting), [Context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows), course [Claude Platform 101](https://academy.claude.com/courses/claude-platform-101) | A "case facts" block kept outside summarised history, tool output trimmed to the fields that matter, a sliding window that keeps those facts, and a comparison of token use with and without unused tool definitions |
| 5.2 Escalation and ambiguity | Official sample question 3 and task statement 5.2 in the exam guide | Escalation criteria with few-shot examples, immediate handover when a customer asks for a human, and a request for more identifiers when a lookup returns several matches |
| 5.3 Error propagation | [Agent SDK subagents](https://code.claude.com/docs/en/agent-sdk/subagents) | A simulated subagent timeout that returns the failure type, the attempted query and partial results, and a report annotated with coverage gaps |
| 5.4 Large codebases | [Subagents](https://code.claude.com/docs/en/sub-agents), [Common workflows](https://code.claude.com/docs/en/common-workflows) | A scratchpad file of findings, the Explore subagent for discovery, `/compact` in a long session, and a state manifest for crash recovery |
| 5.5 Human review and calibration | [Define success criteria and tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests) | Field-level confidence calibrated on a labelled set, accuracy by document type and field, and stratified sampling of high-confidence output |
| 5.6 Provenance and uncertainty | [Long context prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices#long-context-prompting) | Claim-source mappings preserved through synthesis, conflicting statistics kept with their sources, and publication dates on every finding |

End the week with a full mock and review every domain below 70%.

### Week 4: mocks and review

1. Take a full mock every other day on unseen questions, and spend the days between reviewing every miss and practising your weakest tasks.
2. Reread the cheat sheet below and the "Knowledge of" lists in the exam guide for any task under 70%. The mind map in the repository's `docs/mindmap/` folder sets out all 30 tasks, the six scenarios and the answering tips on a single page, which makes it a good final read-through in the days before the exam.
3. Check the readiness target. If it is not met, move the exam date rather than hoping, since a fail costs the fee and a waiting period.
4. Run the OnVUE system test, or plan the journey to the test centre, two or three days before.

## Domain cheat sheet

### How to choose between plausible answers

The official sample explanations follow a consistent logic, and candidates who passed describe the same patterns.

- **Deterministic beats probabilistic when the stakes are high.** Hooks and programmatic gates enforce rules; prompts and few-shot examples only make compliance likely.
- **Fix the root cause with the most proportionate change first.** Better tool descriptions come before routing layers, and explicit criteria come before classifiers.
- **Distrust over-engineering.** Separate classifier models, keyword routers, bigger models and extra infrastructure are usually distractors when a simpler fix addresses the cause.
- **Self-reported confidence and sentiment are unreliable proxies** for how hard a case is.
- **Larger context windows do not fix attention dilution.** Split the work into focused passes instead.
- **Options naming features that do not exist are wrong**, for example a `CLAUDE_HEADLESS` variable, a `--batch` flag or `.claude/config.json`.
- **Consensus voting across runs suppresses real findings** that only some runs catch.
- **Answer as the exam guide teaches**, even where the product has moved on (see the next section).

### Domain 1: agentic architecture and orchestration

- The loop is driven by `stop_reason`, continuing on `"tool_use"` and ending on `"end_turn"`. Parsing text for "done" or relying on an iteration cap as the main stop are anti-patterns.
- A hub-and-spoke coordinator routes all communication, handles errors and decides which subagents a query needs. Narrow decomposition by the coordinator causes missing coverage.
- Subagents start with isolated context, so pass complete prior findings, with source metadata, in their prompt. Spawn in parallel by emitting several Task calls in one response.
- Prompts give subagents goals and quality criteria, not step-by-step scripts.
- Use programmatic prerequisites (for example no refund before a verified customer) when compliance must be guaranteed; prompt instructions have a non-zero failure rate.
- `PostToolUse` hooks transform results before the model sees them; interception hooks block policy violations and redirect, for example to escalation.
- Prompt chaining suits predictable reviews; dynamic decomposition suits open-ended investigation.
- Resume a session when its context is still valid and tell it which files changed; start fresh with a structured summary when tool results are stale; fork to explore alternatives from a shared baseline.

### Domain 2: tool design and MCP integration

- Tool descriptions are the main way the model picks a tool, so include inputs, example queries, edge cases and when to use a similar tool instead. Rename or split overlapping tools.
- Check system prompts for keywords that pull the model towards the wrong tool.
- Return MCP failures with `isError` plus an error category, a retryable flag and a readable message. A valid empty result is not an error.
- Recover from transient errors locally and propagate only what cannot be resolved, with partial results.
- Give each agent four or five tools for its role (18 tools degrades selection), with scoped cross-role tools for frequent needs.
- `tool_choice` set to `"auto"` may return text, `"any"` must call some tool, and a forced tool must call that tool.
- Shared servers go in project-scoped `.mcp.json` with `${VAR}` expansion for secrets; personal servers go in `~/.claude.json`. Prefer community servers for standard integrations, and expose catalogues as MCP resources.
- Grep searches file contents, Glob matches paths, Edit needs unique anchor text, and Read plus Write is the fallback.

### Domain 3: Claude Code configuration and workflows

- User-level `~/.claude/CLAUDE.md` is not shared with the team; project-level `CLAUDE.md` is. Use `@` imports and `.claude/rules/` to keep instructions modular, and `/memory` to check what loaded.
- Choose the mechanism by the kind of requirement. A preference goes in `CLAUDE.md`, a prohibition in a `deny` permission rule, and an action that must run every time in a hook.
- Rules with `paths:` glob patterns load only for matching files, which suits conventions spread across directories, such as test files.
- Project commands live in `.claude/commands/`, personal ones in `~/.claude/commands/`. Skills in `.claude/skills/` support `context: fork` (isolates verbose output), `allowed-tools` and `argument-hint`. CLAUDE.md is always loaded; skills load on demand.
- Plan mode suits large, multi-file or architectural changes with several valid approaches; direct execution suits small, well-scoped changes. The Explore subagent keeps verbose discovery out of the main context.
- Concrete input and output examples beat prose when results are inconsistent; write tests first and share failures; give interacting issues in one message and independent ones one at a time.
- In CI use `-p`, `--output-format json` and `--json-schema`, give project context through CLAUDE.md, review with an instance separate from the generator, and pass prior findings so re-runs report only new issues.
- Cap unattended runs with `--max-turns` and `--max-budget-usd`. Use `--append-system-prompt` to extend the default system prompt and `--system-prompt` to replace it. Put instructions for code review only in `REVIEW.md`.

### Domain 4: prompt engineering and structured output

- Explicit categorical criteria beat instructions such as "be conservative". Temporarily disable categories with many false positives to protect trust.
- Two to four targeted few-shot examples, with the reasoning behind each choice, are the most effective way to get consistent output and to handle ambiguous cases.
- Tool use with a JSON schema guarantees valid syntax but not correct values. Make fields nullable when the source may lack them, and add `"other"` plus detail and `"unclear"` values.
- Retry with the specific validation error appended; retries cannot recover information the document does not contain.
- Message Batches cost 50% less, take up to 24 hours with no latency guarantee, use `custom_id` to match results, and cannot run a multi-turn tool loop within one request. They suit overnight work, not blocking pre-merge checks.
- A model reviewing its own output in the same session is less critical than an independent instance. Split large reviews into per-file and integration passes.

### Domain 5: context management and reliability

- Summaries lose numbers, dates and customer expectations, so keep transactional facts in a separate block that is never summarised.
- Information in the middle of long inputs is easily missed. Put key findings first and use clear section headers.
- Trim verbose tool output to the relevant fields before it accumulates.
- A sliding window drops old content by age, so keep essential facts outside it. Tool definitions also use context on every request, so remove tools an agent does not need.
- Escalate when a customer asks for a human, when policy is silent or ambiguous, or when no progress is possible. Ask for more identifiers when a lookup finds several matches.
- Errors passed to a coordinator carry the failure type, what was tried, partial results and alternatives. Returning empty results as success, or failing the whole workflow on one error, are both wrong.
- In long explorations use scratchpad files, subagents for verbose work, phase summaries and `/compact`.
- An overall accuracy figure can hide weak document types or fields, so validate by segment, calibrate confidence on labelled data and keep sampling high-confidence output.
- Keep claim-source mappings through synthesis, annotate conflicting figures with their sources, and record dates so differences over time are not mistaken for contradictions.

## New in version 1.2

Version 1.2 of the exam guide added the points below, so older courses, videos and practice sets are unlikely to cover them.

| Task | What was added | What to remember |
|---|---|---|
| 3.1 | Permission rules and hooks as enforced configuration | Put a preference in `CLAUDE.md`, a prohibition in a `deny` permission rule, and an action that must run every time in a hook |
| 3.6 | `--max-turns` and `--max-budget-usd` | They cap the agentic turns and the estimated spend of a non-interactive run, so Claude Code itself stops it. Neither applies to interactive sessions |
| 3.6 | `--system-prompt` and `--append-system-prompt` | The first replaces the whole default system prompt, including its tool guidance. The second keeps the default and adds to it, which suits most coding jobs |
| 3.6 | `REVIEW.md` | It holds repository instructions for code review only, such as what to flag and what to skip. General project context stays in `CLAUDE.md` |
| 5.1 | Sliding windows over history and retrieved results | A window drops the oldest content whatever its importance, so hold key facts and findings in a block outside it |
| 5.1 | The context that tool definitions use | Every definition counts on every request, even when the tool is not called, so give each agent only the tools it needs. Current Agent SDK releases defer definitions through tool search by default |

## Where the guide and current products differ

The products have moved on from the exam guide in places, and version 1.2 left the points below as they were. The exam marks answers as the guide teaches them, so learn the guide's version for the exam and the current behaviour for real work. The questions in this app follow the guide and mention the current behaviour in their explanations.

| The guide teaches | Current documentation says | Source |
|---|---|---|
| Subagents are spawned with the Task tool, which must be in `allowedTools` | The tool is now called Agent (Task still works as an alias), and tools that need no approval run whether or not they are listed | [Subagents](https://code.claude.com/docs/en/sub-agents), [SDK permissions](https://code.claude.com/docs/en/agent-sdk/permissions) |
| Subagents never inherit the parent's context | Ordinary subagents still start fresh, but a fork subagent type inherits the conversation and subagents can spawn their own, up to three levels | [SDK subagents](https://code.claude.com/docs/en/agent-sdk/subagents) |
| `tool_choice` `"any"` or a forced tool guarantees a tool call | Forced tool use returns an error on Fable 5.1 and 5.2, Mythos 5.1 and 5.2, Opus 5.5 and Sonnet 5.5, and with manual extended thinking, where the docs recommend strict tool use or structured outputs | [Defining tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools) |
| The batch API cannot run multi-turn tool calling within a request | Batches accept tool use and multi-turn conversations, though your code still has to send each tool result in a new request | [Message Batches](https://platform.claude.com/docs/en/build-with-claude/batch-processing) |
| Project commands live in `.claude/commands/` | Commands have been merged into skills; command files still work | [Skills](https://code.claude.com/docs/en/skills) |
| Grep and Glob are standard built-in tools | Current Claude Code leaves them out of the default set on macOS, Linux and WSL unless named, and searches through Bash | [Tools reference](https://code.claude.com/docs/en/tools-reference) |
| Structured output through `tool_use` with JSON schemas | The API also offers native JSON outputs and strict tool use | [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) |

## Exam-day checklist

### The week before

- [ ] The name on your registration matches your photo ID exactly (you can change it yourself once; test-centre changes need 24 hours to sync).
- [ ] For online exams, the OnVUE system test passes on the same computer and network you will use, with one display, a webcam, microphone and speaker, and no VPN, corporate network or virtual machine.
- [ ] You know the cancellation deadline (1 hour before for online, 48 hours for test centres).
- [ ] Your readiness target is met.

### On the day

- [ ] Start check-in 30 minutes early with your ID, ready for photos and a room scan if online.
- [ ] Clear the desk entirely. Phones, watches, headphones, notes and second screens are not allowed, and online exams provide a digital whiteboard only.
- [ ] Use the toilet and have water in an unmarked container before you start, and plan for no break.
- [ ] Expect to accept a confidentiality agreement before the exam begins.

### During the exam

- [ ] Read the scenario before its questions, then read every option before choosing.
- [ ] Select the single best answer for each item, and read any on-screen instruction in case it asks for something different.
- [ ] Spend no more than about two minutes on an item at first. Flag it and move on.
- [ ] Keep 15 to 20 minutes to review flagged items, and make sure every item has an answer.

### Afterwards

Your scaled score appears on screen at the end, with a copy in your Pearson account. A pass becomes final after a security review, and the Credly badge follows. If you do not pass, the domain percentages on the report show where to focus, and the retake waits are 14, 30 and 90 days.

## Resources

### Official

- [Exam guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf), the authoritative reference, with the blueprint, scenarios, preparation exercises and 12 sample questions.
- [Pearson VUE programme page](https://www.pearsonvue.com/us/en/anthropic.html) and [OnVUE requirements](https://www.pearsonvue.com/us/en/anthropic/onvue.html) for registration, scheduling and online testing.
- Partner Academy [certification page](https://anthropic-partners.skilljar.com/claude-certified-architect-foundations-certification), [prep courses](https://anthropic-partners.skilljar.com/page/claude-certified-architect-foundations-prep-courses) and [FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) (sign-in required). The listed prep courses are AI Fluency, Claude 101, Building with the Claude API, Claude with Amazon Bedrock, Claude on Google Cloud, Introduction to Model Context Protocol and Claude Code in Action.
- [Anthropic Academy course catalogue](https://academy.claude.com/courses). The most relevant courses are Building with the Claude API (about 9 hours), Claude Code in action, Introduction to subagents, Introduction to agent skills, Introduction to Model Context Protocol and Tool use with the Messages API. No course covers Message Batches, Agent SDK hooks or session forking, so use the documentation for those.
- Documentation for [Claude Code](https://code.claude.com/docs/en/overview), the [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview), the [Claude API](https://platform.claude.com/docs) and the [MCP specification](https://modelcontextprotocol.io/specification). The table in each week of the plan links the best page for each task.

### Community (third-party, not reviewed by Anthropic)

- The community practice exam by [Olivier Legris](https://www.alterhq.com), whose 77 questions are included in this app with credit.
- Write-ups from candidates who passed, which are useful for pacing and traps: [Very Good Ventures](https://verygood.ventures/blog/passing-the-claude-certified-architect-exam/), [Udacity](https://www.udacity.com/blog/the-claude-certified-architect-exam-explained-by-someone-who-passed-it/) and [Learning Tree](https://www.learningtree.com/blog/my-journey-claude-certified-architect-foundations-certification/). Some promote their authors' own courses.
- Two videos shared while this guide was written, listed by title and channel only because their content has not been reviewed: [Claude Certified Architect - Foundations Full Course 2026](https://www.youtube.com/watch?v=Fr9Lxc8cotc) by Saurav Verma, and [Zero to Claude Certified Architect - Complete Beginner's Guide, Part 1, Exam Blueprint and Study Plan](https://www.youtube.com/watch?v=QvUzlql-v9I) by The AI Frontier.
- Paid practice sets exist from several providers. Check that any you use follows the v1.2 guide, including its multiple-choice format, and avoid anything claiming to contain real exam questions, since using them is misconduct under the exam policy and can void a result.

## Using and extending this kit

The repository README explains how to run the app, and `make` lists every command. To keep the kit current:

- **New exam guide.** Put it in `exam/<year>/sources/`, run `make new-edition YEAR=<year>`, and ask Claude Code to run the new-exam-edition skill. Earlier editions keep working.
- **More questions.** Run `make gaps` to see which tasks and scenarios are short, then ask Claude Code to use the generate-questions skill for them. A separate reviewer checks every new question against the guide and current documentation before it counts as reviewed.
- **Corrections.** Edit the question in `exam/<year>/questions/<task>.json`, run `make validate`, and record the change in that edition's `CHANGES.md`.
- **Mind map.** Edit `docs/mindmap/ccar-f-mindmap.puml`, which is the only source for the map, then run `plantuml -tsvg docs/mindmap/ccar-f-mindmap.puml` to regenerate the SVG. The README gives the matching command for the PNG. When a new exam guide changes a task, update that task's branch as part of the refresh.
