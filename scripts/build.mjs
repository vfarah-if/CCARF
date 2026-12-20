#!/usr/bin/env node
// Assembles dist/: the static app, the edition's merged question bank, its
// blueprint and the rendered study guide. dist/ is what `make serve` serves and
// what gets published as the Claude artifact.
import { rmSync, mkdirSync, cpSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { ROOT, resolveEdition, editionDir, loadQuestions } from './lib/bank.mjs';
import { renderMarkdown } from './lib/markdown.mjs';

const edition = resolveEdition(process.argv.slice(2).find((a) => /^\d{4}$/.test(a)));
const DIST = join(ROOT, 'dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'data'), { recursive: true });

cpSync(join(ROOT, 'app'), DIST, { recursive: true });
cpSync(join(editionDir(edition), 'exam.json'), join(DIST, 'data', 'exam.json'));

const bank = loadQuestions(edition)
  .map(({ _file, ...q }) => q)
  .sort((a, b) => a.task.localeCompare(b.task, 'en', { numeric: true }) || a.id.localeCompare(b.id, 'en', { numeric: true }));
// One record per line, as the artifact host recommends for large JSON.
writeFileSync(join(DIST, 'data', 'questions.json'), '[\n' + bank.map((q) => JSON.stringify(q)).join(',\n') + '\n]\n');

const guidePath = join(ROOT, 'STUDY-GUIDE.md');
const guide = existsSync(guidePath)
  ? renderMarkdown(readFileSync(guidePath, 'utf8'))
  : { html: '<p>The study guide has not been written yet.</p>', toc: [] };
writeFileSync(join(DIST, 'data', 'guide.json'), JSON.stringify(guide));

let commit = null;
try {
  commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch {}
writeFileSync(
  join(DIST, 'data', 'build.json'),
  JSON.stringify({ edition, questions: bank.length, builtAt: new Date().toISOString(), commit }, null, 2),
);

console.log(`Built dist/ for edition ${edition}: ${bank.length} questions, study guide ${existsSync(guidePath) ? 'included' : 'missing'}.`);
