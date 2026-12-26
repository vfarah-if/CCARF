# Sources for the 2026 edition

The official exam guide outranks every other source on format, task scope and terminology.

| Source | Status | Where |
|---|---|---|
| Claude Certified Architect (Foundations) exam guide, version 1.2, effective December 2026, exam code CCAR-F | Official. Domains, weights, the 30 task titles and the 6 scenarios are unchanged since version 1.0 of July 2026. Version 1.2 made every item multiple choice and added knowledge and skills to tasks 3.1, 3.6 and 5.1 | https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf |
| Pearson VUE programme page for Anthropic (registration, OnVUE, retakes) | Official | https://www.pearsonvue.com/us/en/anthropic.html |
| `research-2026-12-20.md` | Research notes with a source and an official or third-party label on every fact, used for the study guide | This folder |
| Community practice exam by Olivier Legris | Third-party, imported as the `legris` questions | `../../../docs/Claude Certification Exam.md` |
| Exam Practice Questions Set 1, Patterns and Tricks Explained, a video by Peace Of Code (November 2026) | Third-party. Used only as a source of ideas for claude-1.1-018, claude-1.4-017, claude-1.4-018 and claude-2.1-017, which were written afresh; no wording, options or answers were copied. Its answer to question 1 conflicts with the guide's rule that the loop ends on `end_turn`, so it was not followed | https://www.youtube.com/watch?v=wSBrOlFyWQ0 |

`exam-guide-v1.2.txt` is a local text copy of the guide for Claude Code to read when writing or reviewing questions. It is gitignored so the repository does not redistribute Anthropic's document; download the guide from the link above to recreate it (`pdftotext -layout` gives the same layout).
