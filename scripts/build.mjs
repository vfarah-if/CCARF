#!/usr/bin/env node

// Assembles dist/: the static app, the edition's merged question bank, its
// blueprint and the rendered study guide. dist/ is what `make serve` serves and
// what gets published as the Claude artifact. buildSite() takes the output
// folder so the tests can build into a temporary one.

import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { plural } from '../app/lib/format.js';
import { DIST_DIR, editionDir, loadQuestions, ROOT, resolveEdition } from './lib/bank.mjs';
import { editionOrExit, isMain } from './lib/cli.mjs';
import { renderMarkdown } from './lib/markdown.mjs';

export const DIST = DIST_DIR;

export function buildSite({ edition = resolveEdition(), out = DIST, guidePath = join(ROOT, 'STUDY-GUIDE.md') } = {}) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'data'), { recursive: true });

  cpSync(join(ROOT, 'app'), out, { recursive: true });
  cpSync(join(editionDir(edition), 'exam.json'), join(out, 'data', 'exam.json'));

  const bank = loadQuestions(edition)
    .map(({ _file, ...q }) => q)
    .sort((a, b) => a.task.localeCompare(b.task, 'en', { numeric: true }) || a.id.localeCompare(b.id, 'en', { numeric: true }));
  // One record per line, as the artifact host recommends for large JSON.
  writeFileSync(join(out, 'data', 'questions.json'), `[\n${bank.map((q) => JSON.stringify(q)).join(',\n')}\n]\n`);

  const hasGuide = existsSync(guidePath);
  const guide = hasGuide ? renderMarkdown(readFileSync(guidePath, 'utf8')) : { html: '<p>The study guide has not been written yet.</p>', toc: [] };
  writeFileSync(join(out, 'data', 'guide.json'), JSON.stringify(guide));

  let commit = null;
  try {
    commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {}
  writeFileSync(join(out, 'data', 'build.json'), JSON.stringify({ edition, questions: bank.length, builtAt: new Date().toISOString(), commit }, null, 2));
  return { edition, questions: bank.length, guide: hasGuide };
}

function main() {
  const edition = editionOrExit(process.argv.slice(2).find((a) => /^\d{4}$/.test(a)));
  const built = buildSite({ edition });
  console.log(`Built dist/ for edition ${built.edition}: ${plural(built.questions, 'question')}, study guide ${built.guide ? 'included' : 'missing'}.`);
}

if (isMain(import.meta.url)) main();
