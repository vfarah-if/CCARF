#!/usr/bin/env node
// One-off import of the Legris practice exam (Claude Certification Exam.md)
// into per-task JSON files. Existing entries are kept, so reviewer fixes
// survive a re-run; pass --force to overwrite imported questions.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBlueprint, questionsDir, ROOT, writeTaskFile } from './lib/bank.mjs';
import { editionOrExit } from './lib/cli.mjs';

const SOURCE = join(ROOT, 'docs', 'Claude Certification Exam.md');
const force = process.argv.includes('--force');
const edition = editionOrExit(process.argv.find((a) => /^\d{4}$/.test(a)));
const blueprint = loadBlueprint(edition);

// Scenario for each source question, assigned by reading its stem.
const SCENARIO = {
  1: [1, 2, 3, 13, 21, 22, 23, 24, 30, 31, 32, 34, 36, 69, 71],
  2: [4, 5, 6, 28, 29, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 52, 54, 66],
  3: [7, 8, 9, 15, 16, 17, 18, 19, 20, 33, 35, 70, 72, 77],
  4: [14, 25, 27, 37, 38, 39, 40, 73, 74],
  5: [10, 11, 12, 26, 50, 53, 55, 56, 57, 58, 64, 68],
  6: [59, 60, 61, 62, 63, 65, 67, 75, 76],
};
const scenarioOf = new Map(Object.entries(SCENARIO).flatMap(([s, qs]) => qs.map((q) => [q, Number(s)])));

// "Option B", "Options B and C", "(A)" become "Option {B}", "Options {B} and {C}", "({A})".
function placeholderise(text) {
  return text
    .replace(
      /\b(Options?)\s+([A-D](?:(?:\s*,\s*(?:and\s+|or\s+)?|\s+and\s+|\s+or\s+)[A-D]\b)*)/g,
      (_, word, list) => `${word} ${list.replace(/\b([A-D])\b/g, '{$1}')}`,
    )
    .replace(/\(([A-D])\)(?!\w)/g, '({$1})');
}

const md = readFileSync(SOURCE, 'utf8').split('\n');

// Task assignment comes from the Domain-Task Index tables, which are more
// deliberate than the body headings (Q1 sits under 1.1 but is indexed as 1.4).
const taskOf = new Map();
let inIndex = false;
for (const line of md) {
  if (line.startsWith('## Domain-Task Index')) inIndex = true;
  else if (line.startsWith('## ') && inIndex) inIndex = false;
  const m = inIndex && line.match(/^\|\s*(\d\.\d)\s*\|.*\|\s*((?:Q\d+,?\s*)+)\|\s*$/);
  if (m) for (const q of m[2].match(/\d+/g)) taskOf.set(Number(q), m[1]);
}

const parsed = [];
let heading = null;
for (let i = 0; i < md.length; i++) {
  const h = md[i].match(/^### Task (\d\.\d):/);
  if (h) heading = h[1];
  const start = md[i].match(/^\*\*Q(\d+)\.\*\*\s*(.*)$/);
  if (!start) continue;
  const num = Number(start[1]);
  const stem = [start[2]];
  const options = [];
  let answer = null;
  const expl = [];
  let j = i + 1;
  for (; j < md.length && !/^[A-D]\)\s/.test(md[j]); j++) stem.push(md[j]);
  for (; j < md.length && /^[A-D]\)\s/.test(md[j]); j++) options.push(md[j].replace(/^[A-D]\)\s*/, '').trim());
  for (; j < md.length; j++) {
    const a = md[j].match(/^\*\*Correct Answer:\s*([A-D])\*\*/);
    if (a) {
      answer = 'ABCD'.indexOf(a[1]);
      continue;
    }
    if (/^---\s*$/.test(md[j]) || /^#{2,3} /.test(md[j])) break;
    if (answer !== null) expl.push(md[j]);
  }
  i = j - 1;
  const task = taskOf.get(num) || heading;
  const t = blueprint.tasks.find((x) => x.id === task);
  if (!t) throw new Error(`Q${num}: unknown task ${task}`);
  if (options.length !== 4 || answer === null) throw new Error(`Q${num}: expected 4 options and an answer`);
  parsed.push({
    id: `legris-${String(num).padStart(3, '0')}`,
    domain: t.domain,
    task,
    scenario: scenarioOf.get(num),
    stem: stem
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    options,
    answer,
    explanation: placeholderise(expl.join(' ').replace(/\s+/g, ' ').trim()),
    rationale: ['', '', '', ''],
    source: 'legris',
    sourceRef: `Q${num}`,
    reviewed: null,
  });
}

if (parsed.length !== 77) throw new Error(`Expected 77 questions, parsed ${parsed.length}`);
const missingScenario = parsed.filter((q) => !q.scenario).map((q) => q.sourceRef);
if (missingScenario.length) throw new Error(`No scenario for ${missingScenario.join(', ')}`);

let added = 0;
let kept = 0;
for (const t of blueprint.tasks) {
  const path = join(questionsDir(edition), `${t.id}.json`);
  const existing = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
  const incoming = parsed.filter((q) => q.task === t.id);
  const byId = new Map(existing.map((q) => [q.id, q]));
  for (const q of incoming) {
    if (byId.has(q.id) && !force) {
      kept++;
      continue;
    }
    byId.set(q.id, q);
    added++;
  }
  const merged = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  writeTaskFile(edition, t.id, merged);
}
console.log(`Imported ${added} question(s), kept ${kept} existing, into exam/${edition}/questions/`);
