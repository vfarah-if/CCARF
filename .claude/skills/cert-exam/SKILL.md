---
name: cert-exam
description: Run a CCAR-F practice exam in the terminal, one question at a time, with a scaled score at the end. Use when someone asks to practise, quiz themselves or sit a mock exam without opening the web app.
context: fork
allowed-tools: Bash(node scripts/pick.mjs:*), AskUserQuestion
argument-hint: "[number of questions, e.g. /cert-exam 20; defaults to 20]"
---

# Terminal practice exam

Questions come from the edition's bank through `scripts/pick.mjs`, which shuffles options exactly as the web app does and returns the letters already mapped to the order shown. Use its output as the single source for every question, answer and explanation.

## Step 1: Configure

Ask once with AskUserQuestion, three questions in one call:

1. **Count** (header "Questions"): "10 questions", "20 questions (Recommended)", "60 questions, full mock". An argument such as `/cert-exam 30` sets the count and skips this question.
2. **Domain** (header "Domain"): "All domains (Recommended)", "D1 Agentic architecture", "D2 Tool design and MCP", "D3 Claude Code configuration". D4 (prompting and structured output) and D5 (context and reliability) can be typed as Other.
3. **Feedback** (header "Feedback"): "After each question (Recommended)", "Only at the end, like the real exam".

Done when you have a count, a domain filter (or none) and a feedback mode.

## Step 2: Draw

Run one of these from the repository root:

- Full mock: `node scripts/pick.mjs --exam`
- Otherwise: `node scripts/pick.mjs --count <n>` plus `--domain <1-5>` when a domain was chosen

The JSON holds `exam` (pass mark and scale), `domains`, and `questions`. Each question has `type` (`single` or `multi`), `select` (how many options to pick, 1 or 2), `stem`, `options` keyed by letter (A to D, or A to E for a multiple-response item), `answer` (a list of letters), `explanation` and `whyWrong` (keyed by letter). Done when the questions array is in hand; if the command fails, report its message and stop.

## Step 3: Ask

For each question in order:

1. Print `**Question <n> of <total>**` and, when feedback is on, the running score.
2. For a `single` item, ask with AskUserQuestion: `header` "Q<n>", `question` set to the full stem, `multiSelect` false, and four options with `label` "A" to "D" and `description` holding that option's full text.
3. For a `multi` item, end the `question` with "Select two." as the real exam does, and set `multiSelect` true. AskUserQuestion takes at most four options, so list A to D as options and append option E's full text to the `question`, with the instruction to choose Other and type E when picking it. Accept exactly `select` letters; if the candidate gives a different number, ask that question again.
4. Record the letters chosen.
5. A question is correct only when the letters chosen match `answer` exactly, so a multiple-response item with one right letter scores nothing. With feedback after each question, print "Correct." or "Incorrect. The answer is <letters>.", then the `explanation`, then the `whyWrong` entry for each wrong letter chosen. With feedback at the end, move straight on.

Keep the answer hidden until the candidate has chosen. Done when every question has a recorded choice of the right size.

## Step 4: Score

Scaled score is `round(scaleMin + (scaleMax - scaleMin) × correct / total)` using `exam` from the JSON; pass when it reaches `passScaled`. Print:

```
Raw score:     <correct> / <total> (<percent>%)
Scaled score:  <scaled> / 1000 (an approximation of the real scoring)
Result:        PASS or NOT YET
```

Then a table of correct over total per domain, using the domain names from the JSON. With feedback at the end, list every missed question as `Q<n>: answer <letters>. <explanation>`. Close with one line naming the weakest domain and suggesting `make serve` for the full app, which tracks history and a missed-questions deck.
