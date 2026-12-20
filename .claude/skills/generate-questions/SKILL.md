---
name: generate-questions
description: Write new practice questions for an exam edition's bank, or independently review existing ones. Use when `make gaps` shows tasks short of target, when a task needs fresh questions, or when questions need fact-checking after a product or exam guide change.
---

# Generate and review exam questions

The bank lives in `exam/<edition>/questions/<task>.json`, one JSON array per exam task. The blueprint `exam/<edition>/exam.json` holds the task titles, scenario texts, targets and exam format. The newest edition folder is the default.

Two roles share this skill. A **writer** adds questions for assigned tasks. A **reviewer** is a fresh agent who did not write the questions it checks. Run them as separate agents so the review is independent.

## Writer steps

1. **Brief.** Read `exam/<edition>/exam.json`, run `make gaps` for the per-scenario counts your tasks need, read every existing question in your task files, and read anything in `exam/<edition>/sources/` (an official exam guide there outranks every other source on task scope and terminology). Done when you can name four to six distinct decisions per task that an architect makes in practice.
2. **Plan.** Map each new question to one decision and one scenario, matching the counts from `make gaps`. Each question turns on a different decision or a different scenario context from every other question in the task file.
3. **Write** each question to the schema and style below.
4. **Save.** Append to `exam/<edition>/questions/<task>.json`, keeping existing entries byte-for-byte; the file stays one JSON array. Write only the task files you were assigned.
5. **Check.** Run `node scripts/validate.mjs`. Done when it reports zero errors, none of your ids appear in its warnings, and `make gaps` shows your tasks at zero. A parse error in a file you do not own means another agent is mid-write: wait briefly and re-run.

## Schema

```json
{
  "id": "claude-2.2-004",
  "domain": 2,
  "task": "2.2",
  "scenario": 3,
  "stem": "Concrete situation in two to four sentences.\n\nWhich change most directly lets the coordinator recover?",
  "options": ["…", "…", "…", "…"],
  "answer": 2,
  "explanation": "Why the correct option is right, in two to four sentences.",
  "rationale": ["Why this option is wrong.", "Why this option is wrong.", "", "Why this option is wrong."],
  "source": "claude",
  "reviewed": null
}
```

- `id`: `claude-<task>-<NNN>`, continuing from the highest number already in that file.
- `domain` matches the task's domain; `scenario` is one of the task's listed scenarios.
- `answer` is the index of the correct option. Spread answers across all four indices.
- `rationale` has one entry per option: a sentence on why that option is wrong, and an empty string at the answer index.

### Multiple-response items

The exam guide says items may be multiple-response and that each states how many responses to select. `make gaps` lists how many each task needs (`multiTarget` in the blueprint). They differ from the schema above in four ways:

- `options` holds exactly `exam.multiResponse.options` entries (5) and `answer` is a sorted array of exactly `exam.multiResponse.select` indices (2), for example `"answer": [1, 4]`.
- The stem ends with its question ("Which two changes…?", "Which two statements are true?") and never states the count itself; the app adds "Select two." from the answer.
- Each correct option must be right on its own, so a candidate cannot score by spotting one answer and guessing the pair. Distractors follow the same rules as single-answer ones, and no option is half-right.
- `rationale` is empty at both answer indices; the explanation says why each correct option is right, naming them by content.

Ids follow the same sequence as the task's other `claude` questions. Write a multiple-response item where the decision genuinely has two independent parts (two required configuration steps, two valid triggers, two causes), never by bolting a second answer onto a single-answer question.

## Style: the exam's voice

- **Stem.** A specific situation inside the assigned scenario: real tool names, numbers, log excerpts, symptoms, constraints. It ends with one question such as "What is the most effective next step?", "Which approach…?" or "What is the most likely cause?". It stands alone, with everything needed to decide.
- **One defensible answer**, correct under current Anthropic documentation and the exam guide's framing.
- **Distractors** a capable practitioner might pick: a real feature misapplied, a prompt-only fix where deterministic enforcement is needed, over-engineering, a fix for the symptom rather than the cause, a step in the wrong order. At most one distractor per question relies on a feature that does not exist.
- **Parity.** Options share one grammatical form and sit within about 20% of each other's length. The correct option is the longest in at most a third of your questions.
- **Explanation and rationale** name options by content, never by letter, because the app shuffles option order on every attempt.
- **Terminology** follows the exam guide. Where the product has since renamed something (Claude Code's `Task` tool is now the `Agent` tool), the question keeps the guide's term and the explanation names the current one.
- **When the guide and current docs disagree** on behaviour, the exam marks what the guide teaches, so the correct answer is the guide's. Prefer a question that does not hinge on the disputed point; when it does, keep the guide's answer and add one sentence to the explanation on how current releases behave. Known cases in guide v1.1: `allowedTools` must include `"Task"` to spawn subagents; skill `allowed-tools` restricts tools; commands live in `.claude/commands/`; `/memory` shows loaded memory files; path-scoped rules load "when editing" matching files; `fork_session`; the Message Batches API cannot run multi-turn tool calling within one request; `tool_choice` `"any"` and forced selection guarantee a tool call.
- UK English. Code identifiers, flags and file paths in backticks, spelled exactly as the product spells them.

## Reviewer steps

1. **Scope.** The task files (or ids) you were given. Every question in scope gets checked, including `legris` ones imported from the community practice exam.
2. **Verify facts** against current documentation, fetching pages where your tools allow:
   - Claude Code: https://code.claude.com/docs/en/overview
   - Agent SDK: https://code.claude.com/docs/en/agent-sdk/overview
   - Tool use and `tool_choice`: https://docs.claude.com/en/docs/agents-and-tools/tool-use/overview
   - Message Batches: https://docs.claude.com/en/docs/build-with-claude/batch-processing
   - MCP specification: https://modelcontextprotocol.io/specification
3. **Judge** each question: exactly one option is defensible, each distractor is wrong for a reason a candidate can learn, the stem holds enough detail to decide, and option lengths are comparable.
4. **Fix in place** (stem, options, answer, explanation, rationale), or delete a question that cannot be made sound. For `legris` questions, move the per-option sentences out of `explanation` into `rationale` (no letters), and tighten an obviously longer correct option or enrich its distractors without changing what is being tested.
5. **Record** every substantive change as one line in `exam/<edition>/CHANGES.md` under a heading for your scope: `- <id>: what changed and why (doc URL if a fact changed)`.
6. **Stamp** `"reviewed": "YYYY-MM-DD"` (today's date) on every question you checked.
7. **Check.** Done when every question in scope carries today's `reviewed` date, `node scripts/validate.mjs` reports zero errors, and none of your scope's ids appear in its warnings. Report how many you fixed, deleted and passed unchanged, and anything you could not verify.

## Running it in parallel

`make gaps` splits naturally by task. Give each writer three consecutive tasks with their per-scenario counts, run writers in waves of about five, then one reviewer per domain. Deleted questions reappear in `make gaps`; a short top-up round of writing and review closes them.
