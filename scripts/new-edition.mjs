#!/usr/bin/env node
// Scaffolds exam/<year>/ from the newest edition. Questions are carried
// forward with their review stamp cleared, so each one is re-checked against
// the new exam guide before it counts as current.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { plural } from '../app/lib/format.js';
import { EXAM_DIR, editions, loadBlueprint, loadQuestionFiles } from './lib/bank.mjs';

const year = process.argv[2];
if (!/^\d{4}$/.test(year || '')) {
  console.error('Usage: node scripts/new-edition.mjs <year>');
  process.exit(1);
}
const dir = join(EXAM_DIR, year);
if (existsSync(dir)) {
  console.error(`exam/${year} already exists.`);
  process.exit(1);
}
const prev = editions().at(-1);
if (!prev) {
  console.error('No editions found under exam/ to copy from.');
  process.exit(1);
}
const bp = loadBlueprint(prev);
mkdirSync(join(dir, 'questions'), { recursive: true });
mkdirSync(join(dir, 'sources'), { recursive: true });

writeFileSync(
  join(dir, 'exam.json'),
  `${JSON.stringify({ ...bp, edition: year, guideVersion: `UPDATE ME from the ${year} exam guide (copied from ${prev})` }, null, 2)}\n`,
);

let carried = 0;
for (const { file, questions } of loadQuestionFiles(prev)) {
  const next = questions.map((q) => ({ ...q, reviewed: null, carriedFrom: prev }));
  carried += next.length;
  writeFileSync(join(dir, 'questions', file), `${JSON.stringify(next, null, 2)}\n`);
}

writeFileSync(
  join(dir, 'sources', 'README.md'),
  `# Sources for the ${year} edition\n\nPut the official exam guide PDF here, plus any notes or transcripts you want the study guide and questions to follow.\nThe official guide outranks every other source on task scope and terminology.\n`,
);
writeFileSync(join(dir, 'CHANGES.md'), `# Changes in the ${year} edition\n\nCarried forward ${plural(carried, 'question')} from ${prev}.\n`);

console.log(`Created exam/${year} from ${prev}: ${plural(carried, 'question')} carried forward with "reviewed" cleared.

Next steps (or ask Claude Code to "run the new-exam-edition skill for ${year}"):
  1. Put the ${year} exam guide in exam/${year}/sources/
  2. Update exam/${year}/exam.json: format, domains, weights, tasks, scenarios
  3. Retire questions for removed tasks; review the rest; write questions for new tasks (make gaps)
  4. make validate && make test && make serve
  5. Publish dist/ from Claude Code`);
