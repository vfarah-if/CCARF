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
