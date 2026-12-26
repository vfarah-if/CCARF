# Changes in the 2026 edition

Imported 77 questions from the community practice exam by Olivier Legris (`Claude Certification Exam.md`) with `make import`, keeping their wording and answers. Letter references in explanations were converted to placeholders so they follow the shuffled option order. Questions written with Claude carry `source: "claude"`.

Reviewers append one section per scope below, one line per substantive change.

## Review: tasks 1.4 to 1.7 (2026-12-20)

- legris-001: moved the per-option reasons from the explanation into rationale, rewrote the explanation without letters, trimmed the correct option and used UK spelling.
- legris-021: moved per-option reasons into rationale, shortened the correct option (138 to 123 characters), reworded the prompt-only distractor to comparable length and used UK spelling.
- legris-022: moved per-option reasons into rationale, rewrote the explanation without letters and used UK spelling.
- claude-1.4-010: reworded the correct option to "compared by hash" for clarity.
- legris-023: moved per-option reasons into rationale, shortened the correct option (182 to 129 characters), enriched the distractors and named `updatedToolOutput` as the current mechanism (https://code.claude.com/docs/en/agent-sdk/hooks).
- legris-024: moved per-option reasons into rationale, shortened the correct option (193 to 134 characters), tightened the stronger-wording distractor and named a `PreToolUse` deny as the interception mechanism.
- legris-025: moved per-option reasons into rationale, shortened the correct option (147 to 117 characters), enriched the distractors and named `updatedToolOutput` for replacing the result (https://code.claude.com/docs/en/agent-sdk/hooks).
- claude-1.5-002: explanation now names Python's `on_failure="block"` to match the stem's try/except, with `onFailure` for TypeScript, and states the documented rule that a callback which catches its own error and returns `{}` is not failing (https://code.claude.com/docs/en/agent-sdk/hooks).
- claude-1.5-008: explanation now derives the "original input" point from the documented parallel execution and most-restrictive-decision rule instead of presenting it as a separate documented fact (https://code.claude.com/docs/en/agent-sdk/hooks).
- legris-026: reworded the options without label colons, replaced the isolated-agents distractor (near-equivalent to the answer) with three agents each reviewing every aspect, and moved per-option reasons into rationale.
- legris-027: moved per-option reasons into rationale, shortened the correct option (192 to 135 characters) and brought the distractors to comparable length.
- legris-028: moved per-option reasons into rationale, shortened the correct option (196 to 117 characters), used `--fork-session` for this Claude Code setting, and replaced the unsupported claim that the agent cannot detect changed files on resume with the point that the resumed context still holds the old reads and nothing guarantees a re-read (https://code.claude.com/docs/en/cli-reference).
- legris-029: the option now uses `--fork-session` or `/branch` to fit the Claude Code setting, the explanation maps the guide's `fork_session` to the SDK option and the CLI flag, and the parallel-resume rationale cites the documented missing-messages warning (https://code.claude.com/docs/en/sessions).
- claude-1.7-003: corrected the idle-expiry rationale, since transcripts are kept for 30 days by default.
- claude-1.7-004: explanation names `fork_session` (Python) and `forkSession` (TypeScript) (https://code.claude.com/docs/en/agent-sdk/sessions).
- claude-1.7-009: stem now includes a tracked `tsconfig.json` edit and a resume, because the code restore options appear only when a checkpoint has tracked changes, and the explanation says so (https://code.claude.com/docs/en/checkpointing).
- claude-1.7-010: corrected the committed-transcript rationale, since `--resume` accepts a transcript path, so the flaw is that nothing loads it automatically and it carries raw output rather than a handover (https://code.claude.com/docs/en/cli-reference).
- claude-1.7-011: spelt the fork option `forkSession: true` to match the stem's TypeScript `continue: true` (https://code.claude.com/docs/en/agent-sdk/sessions).

## Review: tasks 1.1 to 1.3 (2026-12-20)

- legris-013: moved the per-option reasoning out of the explanation into rationale.
- legris-014: tightened the correct option and lengthened one distractor so the answer is no longer conspicuously the longest; moved per-option reasoning into rationale; UK spelling.
- legris-015: the stem now says every tool returns text, so the binary-data option is no longer half-defensible; rebalanced option lengths; moved per-option reasoning into rationale.
- claude-1.1-012: the stem names Claude Sonnet 4.6, and the explanation adds that Opus 5.5, Sonnet 5.5, Fable 5.1 and 5.2 and Mythos 5.1 and 5.2 reject forced `tool_choice` with a 400 error (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#forcing-tool-use); reworded the phrase-matching rationale, which overstated that the phrase could never appear.
- legris-007: added a rationale for each distractor.
- legris-016: shortened the correct option to the distractors' length; moved per-option reasoning into rationale.
- legris-017: tightened the correct option; moved per-option reasoning into rationale; UK spelling.
- claude-1.2-011: the explanation notes that a fork is the one kind of subagent that copies the parent conversation (https://code.claude.com/docs/en/agent-sdk/subagents#what-subagents-inherit).
- legris-018: the stem refers to the coordinator's configuration, because `AgentDefinition` has no `allowedTools` field; kept the guide's answer and added a sentence that current releases name the tool `Agent`, that `allowedTools` only pre-approves tools and that the agent's tool set decides whether it can spawn subagents (https://code.claude.com/docs/en/agent-sdk/agent-loop#tool-permissions, https://code.claude.com/docs/en/tools-reference#agent-tool-behavior); moved per-option reasoning into rationale.
- legris-019: tightened the correct option and lengthened the shortest distractor; moved per-option reasoning into rationale.
- legris-020: the explanation names the `Agent` tool and notes that subagents run in the background by default (https://code.claude.com/docs/en/agent-sdk/subagents#choose-whether-claude-waits-for-subagents); rewrote the per-option reasoning as rationale, correcting the original, which attached the dependency point to the wrong option; UK spelling.
- claude-1.3-001: replaced an unverified rationale claim that a subagent's `name` need not match its filename.
- claude-1.3-011: the explanation notes that subagents now run in the background by default, so the serial behaviour comes from the coordinator's own prompt (https://code.claude.com/docs/en/sub-agents).
- claude-1.3-013: the explanation says the coordinator's own messages carry `null` in `parent_tool_use_id`, as documented, instead of saying they lack the field (https://code.claude.com/docs/en/headless#follow-subagent-messages).
- claude-1.3-014: the stem asked for a cause while the options were fixes; it now asks for the best fix, with two options reworded to match; individual `mcp__<server>__<tool>` names in a subagent's `tools` field confirmed (https://code.claude.com/docs/en/mcp#plugin-provided-mcp-servers).

## Review: tasks 2.1 to 2.5 (2026-12-20)

- legris-002: moved the per-option reasons into rationale, rewrote the explanation without letters and tightened the correct option (159 to 128 characters).
- legris-030: moved per-option reasons into rationale, shortened the correct option (148 to 134 characters), lengthened the distractors and noted the optional `input_examples` field in the explanation (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools).
- legris-031: moved per-option reasons into rationale, shortened the correct option (175 to 145 characters), replaced the "randomise which tool" distractor with calling all three tools and merging, and gave the consolidation distractor a named tool.
- claude-2.1-009: explanation now reconciles the split with current guidance to group related operations behind an `action` parameter, since operations of different risk need per-tool permission rules and annotations such as `readOnlyHint` (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools, https://code.claude.com/docs/en/mcp).
- legris-008: moved per-option reasons into rationale and rewrote the explanation without letters, linking it to the guide's local recovery skill for transient failures.
- legris-032: moved per-option reasons into rationale, used UK spelling in the stem, shortened the correct option (190 to 149 characters) and lengthened the numeric-code distractor.
- legris-033: moved per-option reasons into rationale and shortened the correct option (213 to 136 characters).
- legris-034: moved per-option reasons into rationale, shortened the correct option (158 to 136 characters) and lengthened the `retry_after` distractor.
- legris-009: moved per-option reasons into rationale and shortened the correct option (169 to 150 characters).
- legris-035: moved per-option reasons into rationale, shortened the correct option (195 to 145 characters) and lengthened two distractors.
- legris-036: named Claude Haiku 4.5, scoped the forced call to the agent's final request (forcing one tool on every request would block its other tools), wrote the `tool_choice` values in the API's object form, corrected the remove-other-tools rationale (under `auto` a lone tool can still be skipped for text) and added that Opus 5.5, Sonnet 5.5, Fable 5.1 and 5.2 and Mythos 5.1 and 5.2 reject forced tool use with a 400 error and that it fails with manual extended thinking (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools).
- claude-2.3-004: explanation adds that Haiku 4.5 accepts `any` while Opus 5.5, Sonnet 5.5 and the newest Fable and Mythos models reject forced tool use (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools).
- claude-2.3-010: explanation adds the same current-model note for forced selection (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools).
- legris-037: moved per-option reasons into rationale and shortened the correct option (188 to 133 characters), keeping the guide's `${GITHUB_TOKEN}` example.
- legris-038: moved per-option reasons into rationale, shortened the correct option (152 to 131 characters), used UK "catalogue" and dropped the unsupported "at connection time" wording.
- claude-2.4-002: stem now says the server is remote and that it fails to connect with an authentication error (a 401 on a configured `Authorization` header is reported as a failed connection, not as failing tool calls), and the explanation states that the server still loads and sends the literal `${SENTRY_TOKEN}` text (https://code.claude.com/docs/en/mcp).
- claude-2.4-004: reworded the `autoApprove` rationale, since the docs do not describe that key at all, to say it is a convention of other MCP clients and that Claude Code approves MCP tools through permission rules (https://code.claude.com/docs/en/permissions).
- claude-2.4-007: explanation adds that current Claude Code on macOS, Linux and WSL searches with `grep` through Bash unless the Grep tool is enabled (https://code.claude.com/docs/en/tools-reference).
- claude-2.4-014: explanation now says the server must be defined inline in the subagent, since a string reference shares the parent session's connection (https://code.claude.com/docs/en/sub-agents).
- legris-039: stem now lists the agent's tools, per-option reasons moved into rationale, and the explanation adds that Grep and Glob are absent by default on macOS, Linux and WSL unless named in `--tools`, `--allowedTools` or the SDK equivalents (https://code.claude.com/docs/en/tools-reference).
- legris-040: moved per-option reasons into rationale, shortened the correct option (204 to 134 characters) and lengthened the `sed` distractor.
- claude-2.5-010: corrected the `cat` rationale, since Bash returns about 30,000 characters inline and saves the rest to a file rather than flooding context (https://code.claude.com/docs/en/tools-reference).
- claude-2.5-011: explanation adds that naming Grep and Glob in the Agent SDK tool options restores them on macOS, Linux and WSL (https://code.claude.com/docs/en/tools-reference).

## Follow-up: task 2.2 (2026-12-20)
- claude-2.2-009: explanation and rationale now cite MCP specification 2026-07-28 for the input-validation classification (https://modelcontextprotocol.io/specification/2026-07-28/server/tools).

## Review: tasks 3.1 to 3.3 (2026-12-20)
- legris-041: moved per-option sentences from the explanation into rationale, tightened the correct option and lengthened a distractor so it is no longer the longest, UK spelling.
- legris-042: stem now says Python and TypeScript share packages and tests sit beside code, so per-package `CLAUDE.md` is clearly inadequate; correct option tightened (was 1.48 times the distractor mean); `/memory` distractor rationale now says it opens files for editing; per-option sentences moved into rationale; UK spelling.
- legris-054: rationale for the `projects:` distractor corrected, since `paths` is the only field a rule reads and any other key is ignored, so the rules would load in every session (the old text called it a valid approach) (https://code.claude.com/docs/en/memory); correct option tightened; per-option sentences moved into rationale.
- claude-3.1-001: rationale for copying `CLAUDE.local.md` into every clone also notes it spreads the `checkout-web` staging URL to every repository.
- claude-3.1-008: rationale for the path-scoped rule distractor no longer asserts read-time loading as the guide's model; it now says current releases load on read.
- claude-3.1-010: stem now states the job logs show Claude reviewing the piped diff without opening any files, so on-demand loading of the subdirectory `CLAUDE.md` is decisive.
- legris-004: per-option sentences moved into rationale; explanation adds one sentence that current releases have merged commands into skills and `.claude/commands/` still works (https://code.claude.com/docs/en/skills); `CLAUDE.md` distractor lengthened for parity.
- legris-043: per-option sentences moved into rationale; `allowed-tools: []` rationale now gives the guide's reading (restriction) and one sentence on current behaviour (pre-approval) (https://code.claude.com/docs/en/skills); correct option tightened and that distractor enriched.
- claude-3.2-005: `allowed-tools` distractor rationale reworded so it holds under the guide's restriction model as well as current pre-approval.
- claude-3.2-010: stem adds the constraint that the checklist must not enter developers' everyday sessions, which rules out the copy-into-`CLAUDE.md` option.
- claude-3.2-013: `allowed-tools` distractor rationale reworded to say the field names tools, not files, without asserting the pre-approval model.
- legris-006: stem restores the guide's detail (React, API and database areas; `Button.test.tsx` beside `Button.tsx`); correct option tightened; per-option sentences moved into rationale.
- legris-044: correct option now uses `paths: ["infra/**/*.tf"]` and the stem notes `infra/` also holds Bash and YAML, because `infra/**/*` scoped no tighter than the `infra/CLAUDE.md` distractor; skill distractor path fixed to `.claude/skills/terraform/SKILL.md`; per-option sentences moved into rationale.
- claude-3.3-002: explanation adds a sentence linking the guide's "when editing" wording to edits made through Claude Code's file tools, so `sed -i` does not count (https://code.claude.com/docs/en/memory).
- claude-3.3-008: rationale for the path-rule distractor made neutral on read versus edit loading; the `Edit` deny rule claim is confirmed ("`Edit` rules apply to all built-in tools that edit files") (https://code.claude.com/docs/en/permissions).
- claude-3.3-011: deleted. Its answer rebutted the guide's statement that path-scoped rules load only when editing matching files, so under the guide the distractor was the marked answer and no rewrite could avoid that dispute.

## Review: tasks 3.4 to 3.6 (2026-12-20)

- legris-005: moved the per-option reasons into rationale and rewrote the explanation without letters.
- legris-045: moved per-option reasons into rationale, tightened the correct option (136 to 106 characters) so it is no longer the longest, reworded the post-execution plan-mode distractor to match the other options and used UK "behaviour".
- legris-046: moved per-option reasons into rationale, shortened the correct Explore subagent option (157 to 118 characters) and lengthened the three distractors.
- claude-3.4-001: replaced "server-sent events" with a managed third-party push service, since server-sent events are listed as out of scope in the exam guide appendix.
- claude-3.4-003: the stay-in-plan-mode rationale no longer says plan mode blocks all edits until a plan is approved, since file edits can also be approved one at a time (https://code.claude.com/docs/en/permission-modes#analyze-before-you-edit-with-plan-mode).
- claude-3.4-008: the correct option now uses the guide's term "Explore subagent", and the explanation says an Agent SDK app can define one with read-only tools such as `Read`, `Grep` and `Glob`, following Claude Code's built-in Explore (https://code.claude.com/docs/en/sub-agents, https://code.claude.com/docs/en/agent-sdk/subagents).
- claude-3.4-010: the local-fix distractor now applies the fix without mentioning the shared layer, so it is clearly wrong rather than a defensible reading of the request.
- legris-047: moved per-option reasons into rationale, shortened the correct option (150 to 117 characters), lengthened the distractors and removed a colon from the stem.
- legris-048: moved per-option reasons into rationale, shortened the correct interview-pattern option (140 to 107 characters), lengthened the distractors and used UK "trade-offs".
- legris-049: moved per-option reasons into rationale and reworded the stem and correct option without colons.
- legris-051: the stem counted "eight issues" for two bugs plus five names; it now says seven throughout. Replaced the naming-first distractor, which also batched the interacting bugs and so was defensible, with one that splits them; moved per-option reasons into rationale and shortened the correct option (197 to 106 characters).
- legris-052: the correct option asked Claude to question a developer about service internals the stem says they do not know; it now has Claude read the service first and then interview them about caching requirements, invalidation and failure modes. Moved per-option reasons into rationale and shortened the long options.
- claude-3.5-006: the correct option now gives three examples, in line with the guide's two or three, and the explanation no longer promises a one-round fix.
- legris-010: replaced the non-existent `--batch` flag with `--dangerously-skip-permissions`, since `claude "query"` still starts an interactive session, so only one distractor now relies on a feature that does not exist; moved per-option reasons into rationale and dropped the colons from the options (https://code.claude.com/docs/en/cli-reference).
- legris-050: the stem asked for "an approach in the CLAUDE.md configuration" while three options were not CLAUDE.md changes; it now asks for the most direct change. Rewrote the ungrammatical correct option to cover CLAUDE.md standards plus reading the existing tests, and moved per-option reasons into rationale.
- legris-053: the correct option now says to read the validated output, the explanation names the `structured_output` field, the long options were tightened (172 to 124 characters for the answer) and per-option reasons moved into rationale (https://code.claude.com/docs/en/headless#get-structured-output).
- claude-3.6-006: the stem no longer says early print-mode runs "stalled" on approvals, since `claude -p` denies a call that needs approval and matches no allow rule (https://code.claude.com/docs/en/permission-modes#tool-calls-denied-in-claude-p-and-agent-sdk-runs).
- claude-3.6-007: kept as in scope, because the Claude Code GitHub Actions guidance recommends `--max-turns` and workflow-level timeouts to cap each CI run and the question tests that rather than pricing, quotas or billing. The explanation now cites that guidance and describes `--max-budget-usd` as a cap on estimated spend that can be slightly exceeded (https://code.claude.com/docs/en/github-actions#manage-costs, https://code.claude.com/docs/en/cli-reference).
- claude-3.6-008: explanation adds that plain `claude -p` loads `CLAUDE.md` but the `--bare` mode current docs recommend for scripted runs skips it (https://code.claude.com/docs/en/headless#start-faster-with-bare-mode).
- claude-3.6-009: the `--bare` sentence now says the docs recommend it and plan to make it the default for `-p`, and that a job relying on `CLAUDE.md` should omit it or pass the file with `--append-system-prompt-file` (https://code.claude.com/docs/en/headless#start-faster-with-bare-mode).
- claude-3.6-012: removed the undocumented claim that a Bash `exit 1` cannot change Claude Code's exit status. The stem no longer implies Claude could change it, and the rationale now rests on the model choosing whether to act and on the Bash tool reporting a failing command back to Claude as a failed tool call (https://code.claude.com/docs/en/tools-reference).

## Review: tasks 5.1 to 5.6 (2026-12-20)

- legris-069: moved the per-option reasons into rationale, stated in the stem that older turns are condensed into a running summary so the cause is evident, shortened the correct option (188 to 113 characters), reworded the `/compact` and larger-window distractors so neither is defensible, and used UK spelling and dates.
- legris-070: moved the per-option reasons into rationale, shortened the correct option (267 to 127 characters) and lengthened the distractors; the context-exhaustion rationale now notes that six results of at most 1,200 tokens total under 10,000 tokens.
- claude-5.1-006: the stem no longer claims test output fills most of the context, and the explanation adds that current Claude Code passes a failing command's output inline only as a head-and-tail excerpt of about 10,000 characters (https://code.claude.com/docs/en/tools-reference).
- legris-003: moved the per-option reasons into rationale and rewrote the explanation without letters.
- legris-071: moved the per-option reasons into rationale, rewrote the explanation without a task reference, used UK spelling and shortened the correct option (139 to 113 characters).
- legris-072: moved the per-option reasons into rationale, recast every option as a diagnosis to match the stem's question and shortened the correct option (156 to 134 characters).
- legris-073: moved the per-option reasons into rationale, shortened the correct option (264 to 128 characters) and reworded the distractors to match.
- legris-074: moved the per-option reasons into rationale, shortened the correct option (188 to 123 characters) and replaced the "restart with a manual summary" distractor, which the original explanation called valid and which mirrors the guide's skill of injecting phase summaries, with retyping findings from memory, so only one option is defensible.
- claude-5.4-002: the stem now says Claude reads each run's full log in the main conversation, because current Claude Code returns about 30,000 characters of a successful command's output inline and saves the rest to a file, and the explanation notes this (https://code.claude.com/docs/en/tools-reference).
- claude-5.4-006: the explanation limits the fresh-context statement to subagents spawned through `Task` and adds that current releases also offer a fork subagent type that inherits the parent conversation (https://code.claude.com/docs/en/agent-sdk/subagents).
- claude-5.4-007: the explanation's paraphrase now matches the sessions page, which says session files are local to their host and offers passing captured results into a fresh session as an often more robust alternative to moving transcripts (https://code.claude.com/docs/en/agent-sdk/sessions).
- claude-5.4-009: the stem now describes a dozen broad searches whose matches are read rather than one 18,000-line grep filling the context, because Bash returns about 30,000 characters inline and saves the rest to a file, and the explanation and saved-file rationale match (https://code.claude.com/docs/en/tools-reference).
- legris-075: moved the per-option reasons into rationale and shortened the correct option (241 to 126 characters).
- legris-076: moved the per-option reasons into rationale, shortened the correct option (233 to 127 characters) and used UK "labelled".
- legris-077: moved the per-option reasons into rationale and shortened the correct option (245 to 125 characters).

## Review: tasks 4.1 to 4.3 (2026-12-20)

- legris-055: moved per-option reasons into rationale, shortened the correct option (195 to 140 characters) and lengthened the distractors; the confidence-threshold rationale now ties it to the high-confidence instruction that has already failed.
- legris-056: moved per-option reasons into rationale and shortened the correct option (227 to 133 characters), keeping the business-logic criterion and the HTTP status code and buffer size exclusions; UK spelling.
- legris-057: moved per-option reasons into rationale and shortened the correct option (223 to 134 characters).
- legris-058: the stem now says the prompt already names the four fields, so a written specification is the approach that has failed, as the guide's framing requires; replaced the format-specification distractor with an expanded description, moved per-option reasons into rationale, shortened the correct option (186 to 125 characters), and the `--output-format json` rationale now says the flag wraps the same free-text result (https://code.claude.com/docs/en/headless).
- legris-059: the stem asks for the most effective approach instead of a "few-shot prompting approach", since two options were not few-shot techniques, and states that each clause takes one category; moved per-option reasons into rationale, shortened the correct option (219 to 126 characters) and used UK spelling.
- legris-060: moved per-option reasons into rationale and shortened the correct option (167 to 126 characters) so that it is no longer the longest.
- legris-061: removed "truncated objects" from the stem, because a response cut off at `max_tokens` can leave an incomplete tool use block, so tool use does not fix truncation (https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons); moved per-option reasons into rationale; the explanation adds that `strict: true` is what guarantees schema-matching input in current releases (https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use).
- legris-062: the stem names Claude Haiku 4.5, because the answer depends on `any`, which Opus 5.5, Sonnet 5.5, Fable 5.1 and 5.2 and Mythos 5.1 and 5.2 reject with a 400 error and which fails on any model with manual extended thinking; the explanation adds that note and the documented pairing of `any` with `strict: true` (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#forcing-tool-use); the stem now covers receipts as well as invoices and writes `tool_choice` in the API's object form, per-option reasons moved into rationale, and the merged-tool rationale now says a single tool under `auto` can still be skipped instead of citing engineering effort.
- claude-4.3-003: replaced the hedge about API enum capitalisation with the documented Claude Code behaviour, which validates structured output against the schema and re-prompts on a mismatch, so an off-list or differently capitalised severity cannot arrive as valid output (https://code.claude.com/docs/en/agent-sdk/structured-outputs).
- claude-4.3-012: the current-model sentence now lists every model that rejects forced tool use (Opus 5.5, Sonnet 5.5, Fable 5.1 and 5.2, Mythos 5.1 and 5.2) and the manual extended thinking case, instead of "newer models such as", which could be read to include Haiku 5.5, a model that accepts it (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#forcing-tool-use).

## Review: tasks 4.4 to 4.6 (2026-12-20)

- legris-063: moved per-option reasons into rationale; the stem now says spot checks confirm the printed totals match the printed line items, so retry with feedback is clearly right rather than flagging a source conflict; shortened the correct option (195 to 149 characters) and lengthened the distractors.
- legris-064: moved per-option reasons into rationale and evened option lengths (correct option 126 to 108 characters).
- legris-067: moved per-option reasons into rationale and shortened the correct option (176 to 120 characters).
- claude-4.4-004: lengthened the correct option slightly, since the correct option was never the longest in this file.
- claude-4.4-011: lengthened the correct option slightly for the same reason.
- legris-011: moved per-option reasons into rationale, dropped a reason that quoted wording ("often faster") found in no option, added a reason for the timeout-fallback option and evened option lengths.
- legris-065: moved per-option reasons into rationale, used UK "analyses", shortened the correct option (171 to 130 characters) and named expired as well as errored results as resubmittable (https://platform.claude.com/docs/en/build-with-claude/batch-processing).
- claude-4.5-002: replaced in place; the old question tested `cache_control` placement and the 1-hour cache duration in batches, which the guide lists as out of scope (prompt caching implementation details), so it now tests refining a prompt on a sample before a large batch.
- claude-4.5-003: replaced in place; the old question hinged on Batches API usage not counting against Messages API rate limits, which the guide lists as out of scope, so it now tests that no submission interval can meet a deadline shorter than the 24-hour processing window.
- claude-4.5-006: the rationale for asking support to extend retention now says the documentation gives no way to extend the 29-day result window, instead of calling it fragile; lengthened the correct option slightly (https://platform.claude.com/docs/en/build-with-claude/batch-processing).
- claude-4.5-007: lengthened the correct option slightly so length gives no signal.
- legris-012: moved per-option reasons into rationale, used UK spelling, shortened the correct option (152 to 128 characters) and lengthened the distractors.
- legris-066: moved per-option reasons into rationale, shortened the correct option (213 to 126 characters) and replaced the weak model-tier distractor with extended thinking in the same session, which the guide names as less effective than an independent instance.
- legris-068: moved per-option reasons into rationale and shortened the correct option (207 to 119 characters), lengthening the model-tier distractor.
- claude-4.6-001: kept the guide's answer and added that current Claude Code can start a forked subagent that inherits the whole conversation, so the reviewer must be a fresh session or a custom subagent (https://code.claude.com/docs/en/sub-agents#fork-the-current-conversation); reworded one rationale.
- claude-4.6-002: the explanation now says custom subagents with their own system prompts, since a fork reuses the parent's prompt and history (https://code.claude.com/docs/en/sub-agents#fork-the-current-conversation).
- claude-4.6-004: kept the guide's "extended thinking with a large budget" and added that current models think adaptively, steered by `effort` rather than a thinking budget (https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost).
- claude-4.6-003: lengthened the correct option slightly so length gives no signal.
- claude-4.6-009: the correct option now also gives the verifier test results, matching its explanation.
- claude-4.6-012: lengthened the correct option slightly so length gives no signal.

## Review: multiple-response items, domains 3 to 5, and three new questions (2026-12-20)

- claude-3.1-013: stem reworded to "that engineers' Claude Code sessions and your boilerplate agent both load", since "both engineers'" read as two engineers. Both marked answers confirmed (`@` imports load alongside the importing file; rules without `paths` load at launch) (https://code.claude.com/docs/en/memory).
- claude-3.3-015: first review. Confirmed that a rule whose YAML frontmatter does not parse loads as if it had no `paths`, and that an unquoted `**/*.sql` entry fails as an alias (https://code.claude.com/docs/en/memory#rule-frontmatter-reference). Shortened the correct option (133 to 126 characters) so it is no longer the longest.
- claude-3.4-013: rationale for staying in plan mode no longer says plan mode cannot edit files. It now says plan mode blocks Claude's file edits until each is approved (https://code.claude.com/docs/en/permission-modes#analyze-before-you-edit-with-plan-mode).
- claude-3.6-013: explanation now names the `structured_output` field and notes that `--json-schema` works only in print mode (https://code.claude.com/docs/en/headless, https://code.claude.com/docs/en/cli-reference).
- claude-4.3-015: stem now says extended thinking is off, because forced `tool_choice` (`any` included) errors with manual extended thinking as well as on Fable 5.1 and 5.2, Mythos 5.1 and 5.2, Opus 5.5 and Sonnet 5.5. The explanation lists those models and gives the documented alternative of `auto` plus a check for a `tool_use` block (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#forcing-tool-use).
- claude-4.4-013: explanation no longer says strict tool use guarantees the whole schema. It now names parsing, required fields and types, and adds that string `enum` values should be compared case-insensitively because strict mode does not guarantee their capitalisation (https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting#an-enum-value-has-different-capitalization).
- claude-4.5-002: re-reviewed the earlier rewrite, which tests refining a prompt on a sample before a large batch (in scope for 4.5). The explanation said "monorepo", which the stem never mentions, so it now says "codebase". Trimmed the correct option (129 to 125 characters) so it is no longer the longest.
- claude-4.5-003: re-reviewed the earlier rewrite, which tests submission frequency against an SLA (in scope for 4.5). Fixed the correct option's doubled "since ... so" construction.
- claude-4.5-014: the current-behaviour sentence now says that tool use and multi-turn conversations are batchable but that a batch request still cannot pause for your own tool to run (https://platform.claude.com/docs/en/build-with-claude/batch-processing#what-can-be-batched).
- claude-4.5-015: explanation adds why the client-side `lookup_party` tool does not fit, keeping the guide's answer, plus one sentence on current batch support for tool use (https://platform.claude.com/docs/en/build-with-claude/batch-processing#what-can-be-batched).
- claude-5.5-010: stem now reads "when the model is confident about every field" instead of "when every field is confident".
- Passed unchanged after checking: claude-3.1-014, claude-3.2-014, claude-3.2-015, claude-3.3-014, claude-3.5-011, claude-3.6-014, claude-4.1-013, claude-4.2-013, claude-4.3-014, claude-4.4-014, claude-4.6-013, claude-5.1-011, claude-5.1-012, claude-5.2-011, claude-5.3-011, claude-5.4-010, claude-5.6-010.

## Follow-up: claude-3.3-015 (2026-12-20)
- claude-3.3-015: removed the stem's claim that `/context` lists the loaded rule, because the memory docs only document CLAUDE.md files under Memory files; the symptom is now described without it.

## Review: multiple-response items, domains 1 and 2 (2026-12-20)

- claude-1.2-016: changed the research topic from remote work and city centres to the economic impact of hosting the Olympic Games, and reworded the stem's line about synthesis, because the old stem and its refinement-loop answer echoed claude-1.2-008 (remote work, synthesis passed straight to the report subagent). The two answers are unchanged in substance (map the topic's dimensions first, then check the synthesis and re-delegate for gaps).
- claude-1.3-016: the explanation now says an ordinary subagent starts fresh, and adds that current releases also offer fork subagents that copy the conversation and a way to resume a finished subagent by its agent ID, neither of which a fresh invocation uses (https://code.claude.com/docs/en/agent-sdk/subagents#what-subagents-inherit, https://code.claude.com/docs/en/agent-sdk/subagents#resume-subagents). One rationale now says "each new invocation".
- claude-1.6-016: rewritten with fresh jobs in scenario 2 (was 5), because its chained security, style and performance checklist repeated legris-026 almost word for word and its flaky-test investigation mirrored legris-027. It still tests prompt chaining for predictable work and dynamic decomposition for open-ended exploration, now through adding a locale and tracing an order through an undocumented monolith, and the answer moved to the first two options.
- claude-1.7-016: rewritten in scenario 4 (was 2) with new sessions, because its correct `billing-map` option reused the rebase scenario of claude-1.7-007 (renamed core classes, 40 moved files) and its one-changed-file distractor mirrored claude-1.7-015. The stale sessions are now a test-suite analysis made before a Jest to Vitest rewrite and a dependency audit based on a lockfile that has since been regenerated.
- claude-2.2-014: the stem now states that the gateway's refund call is not idempotent, so the gateway timeout with an unknown outcome cannot be read as a safely retryable transient error, and the matching rationale says so.
- claude-2.3-014: the stem now says the call runs without extended thinking, and the explanation adds that Haiku 4.5 accepts both forced settings while Opus 5.5, Sonnet 5.5 and the newest Fable and Mythos models, and manual extended thinking on any model, return a 400 error (https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#forcing-tool-use).
- claude-2.4-015: rewritten, because its two answers (a committed `.mcp.json` and a `${VAR}` token) were the single answer of legris-037 split in two. It now pairs the shared `flags` server in a committed `.mcp.json` with `${FLAGS_API_TOKEN}` expansion against an experimental `notes` server at user scope, with a near-miss distractor for each. Expansion in `env`, the approval prompt for project-scoped servers and the scope table were confirmed (https://code.claude.com/docs/en/mcp#environment-variable-expansion-in-mcp-json, https://code.claude.com/docs/en/mcp#mcp-installation-scopes).
- Confirmed and passed unchanged: claude-1.3-017 (an explicit `tools` list grants only the tools it names, `description` drives delegation, and background subagents keep `Bash`; https://code.claude.com/docs/en/agent-sdk/subagents, https://code.claude.com/docs/en/sub-agents#available-tools), claude-1.5-015 (`PreToolUse` deny with `permissionDecisionReason`, and `PostToolUse` `updatedToolOutput` for built-in and MCP tools; https://code.claude.com/docs/en/agent-sdk/hooks), claude-2.5-014 (the Grep `glob` filter and the `files_with_matches` default; https://code.claude.com/docs/en/tools-reference#grep-tool-behavior).
- Passed unchanged after checking: claude-1.1-016, claude-1.1-017, claude-1.2-017, claude-1.4-015, claude-1.4-016, claude-1.5-016, claude-2.1-015, claude-2.1-016, claude-2.2-015, claude-2.3-015.

## Added: four questions prompted by a third-party video (2026-12-21)

The ideas came from "Exam Practice Questions Set 1, Patterns and Tricks Explained" by Peace Of Code (listed in `sources/README.md`). Twelve of its fifteen questions test decisions the bank already covered, so only these four were written, in new wording.

- claude-1.1-018: new. Judging a proposal to change loop termination when cases are closed on a reply that confirms a refund no tool call made. From the video's question 1, whose own answer conflicts with the guide's `end_turn` rule and was not used.
- claude-1.4-017: new. A `PreToolUse` gate on `close_case` that checks each listed refund ID against `process_refund` results. From the video's question 1; the support-scenario counterpart of claude-1.4-008.
- claude-1.4-018: new. A gate requiring an outcome for every recorded issue before the final reply. From the video's question 6; the support-scenario counterpart of claude-1.4-009.
- claude-2.1-017: new. Evaluating a keyword router in code against model-driven selection, with hooks for rules that must always hold. From the video's question 2; complements claude-2.1-001, which tests a keyword rule in the prompt.

## Review: claude-1.1-018, claude-1.4-017, claude-1.4-018, claude-2.1-017 (2026-12-21)

- claude-1.1-018: the stem now says Claude never requested `process_refund`, which rules out a loop that dropped a requested call, and the reply example is framed as one of several. The correct option starts "Reject it" to match the other options' form and now checks claimed actions against tool results before the reply is sent as well as before the case closes, since the original fix left the false confirmation reaching the customer. The explanation adds that `end_turn` means Claude finished its turn, not that the actions it describes happened (https://code.claude.com/docs/en/agent-sdk/agent-loop#handle-the-result, https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons). Two rationales were tightened, one covering ineligible and escalated refund requests and one no longer citing "the guide".
- claude-1.4-017: the stem now states that `close_case` sends the final message, which the explanation's "before anything reaches the customer" depends on. The explanation adds that both tools are custom MCP tools whose hook matchers use the full `mcp__<server>__<tool>` name, and says the agent issues the refund only if it is owed. `PreToolUse` deny with a reason Claude sees, MCP tool matching and `PostToolUse` access to `tool_response` were confirmed (https://code.claude.com/docs/en/agent-sdk/hooks#matchers, https://code.claude.com/docs/en/hooks#posttooluse-input).
- claude-2.1-017: replaced the strawman distractor ("always beats model-driven selection") with a tempting one that cites removing model variability from the most costly tool, and rewrote its rationale. The exact-phrase distractor's rationale now gives a message that still matches ("please don't refund my order yet"). The explanation no longer assumes weak descriptions caused the misroutes and points to reviewing the descriptions and any keyword rules in the system prompt (https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview).
- Passed unchanged after checking: claude-1.4-018 (decomposition with a coverage gate on the final reply tool; `PreToolUse` deny and reason confirmed at https://code.claude.com/docs/en/agent-sdk/hooks).

## Exam guide version 1.2 (2026-12-26)

Version 1.2 of the official guide, effective December 2026, was compared word by word with version 1.1. Domains, weights, scenarios, the 30 task titles, the 60 items, the time limit and the pass mark are unchanged.

- Item format: now "Scenario-based multiple-choice items", so `exam.multiResponse` and every `multiTarget` were removed from the blueprint, and all 45 multiple-response questions were retired. Their numbers are not reused, because past sessions still refer to them. Retired: claude-1.1-016, claude-1.1-017, claude-1.2-016, claude-1.2-017, claude-1.3-016, claude-1.3-017, claude-1.4-015, claude-1.4-016, claude-1.5-015, claude-1.5-016, claude-1.6-016, claude-1.7-016, claude-2.1-015, claude-2.1-016, claude-2.2-014, claude-2.2-015, claude-2.3-014, claude-2.3-015, claude-2.4-015, claude-2.5-014, claude-3.1-013, claude-3.1-014, claude-3.2-014, claude-3.2-015, claude-3.3-014, claude-3.4-013, claude-3.5-011, claude-3.6-013, claude-3.6-014, claude-4.1-013, claude-4.2-013, claude-4.3-014, claude-4.3-015, claude-4.4-013, claude-4.4-014, claude-4.5-014, claude-4.5-015, claude-4.6-013, claude-5.1-011, claude-5.1-012, claude-5.2-011, claude-5.3-011, claude-5.4-010, claude-5.5-010, claude-5.6-010.
- Task 3.1: added permission rules and hooks as enforced configuration, and choosing between them and `CLAUDE.md`. New: claude-3.1-015 to claude-3.1-017.
- Task 3.6: added `--max-turns`, `--max-budget-usd`, `--system-prompt`, `--append-system-prompt` and `REVIEW.md`. New: claude-3.6-015 to claude-3.6-019.
- Task 5.1: added sliding windows and the context that tool definitions consume. New: claude-5.1-013 to claude-5.1-016.

## Review: the questions for guide version 1.2 (2026-12-26)

- claude-3.1-015: the explanation says a `Read` deny rule covers Claude's file tools and recognised Bash file commands, and that sandboxing is needed to stop other commands (https://code.claude.com/docs/en/permissions).
- claude-3.6-009: the explanation adds that `REVIEW.md` applies to code review only, so ordinary local sessions would not load criteria kept there (https://code.claude.com/docs/en/code-review-customize).
- claude-3.6-016: the turn-limit distractor now adds `--max-turns 50` rather than raising a limit the job never set (https://code.claude.com/docs/en/cli-reference).
- claude-3.6-017: the stem names Claude's automated Code Review and a protected default branch, on which path exclusions and caps on minor findings depend (https://code.claude.com/docs/en/code-review-customize).
- claude-3.6-019: corrected the claim that `CLAUDE.md` reaches every CI run, since `--bare` skips it (https://code.claude.com/docs/en/headless).
- claude-5.1-015: the stem sets `ENABLE_TOOL_SEARCH=false`, because current Agent SDK releases defer tool definitions by default (https://code.claude.com/docs/en/agent-sdk/tool-search).
- claude-5.1-016: the stem describes a step that calls the Messages API directly, so every definition is sent with each request (https://platform.claude.com/docs/en/build-with-claude/context-windows).
- Passed unchanged after checking: claude-3.1-012, claude-3.1-016, claude-3.1-017, claude-3.6-007, claude-3.6-015, claude-3.6-018, claude-5.1-013, claude-5.1-014.
