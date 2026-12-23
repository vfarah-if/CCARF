// Shared helpers for reading and writing an exam edition on disk.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// The tests set EXAM_DIR to a temporary folder of fixture editions; everyone else uses exam/.
export const EXAM_DIR = process.env.EXAM_DIR ? resolve(process.env.EXAM_DIR) : join(ROOT, 'exam');
// The built site, which build.mjs writes and serve.mjs serves; the tests point CCARF_DIST_DIR at a temporary folder.
// The name carries the project's prefix because build.mjs empties this folder first, and a DIST_DIR
// exported for some other project's tools must not lead a build here to delete that project's files.
export const DIST_DIR = process.env.CCARF_DIST_DIR ? resolve(process.env.CCARF_DIST_DIR) : join(ROOT, 'dist');

export function editions() {
  return readdirSync(EXAM_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(EXAM_DIR, d.name, 'exam.json')))
    .map((d) => d.name)
    .sort();
}

export function resolveEdition(arg = process.env.EDITION) {
  const all = editions();
  if (!all.length) throw new Error('No editions found under exam/');
  const ed = arg || all[all.length - 1];
  if (!all.includes(ed)) throw new Error(`Unknown edition "${ed}". Available: ${all.join(', ')}`);
  return ed;
}

export const editionDir = (ed) => join(EXAM_DIR, ed);
export const questionsDir = (ed) => join(editionDir(ed), 'questions');

export function loadBlueprint(ed) {
  return JSON.parse(readFileSync(join(editionDir(ed), 'exam.json'), 'utf8'));
}

// Questions live one file per task: questions/<task>.json, each a JSON array.
export function loadQuestionFiles(ed) {
  const dir = questionsDir(ed);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((f) => {
      const path = join(dir, f);
      let questions;
      try {
        questions = JSON.parse(readFileSync(path, 'utf8'));
      } catch (e) {
        throw new Error(`${f}: invalid JSON (${e.message})`);
      }
      if (!Array.isArray(questions)) throw new Error(`${f}: expected a JSON array`);
      return { file: f, path, questions };
    });
}

export function loadQuestions(ed) {
  return loadQuestionFiles(ed).flatMap(({ file, questions }) => questions.map((q) => ({ ...q, _file: file })));
}

export function writeTaskFile(ed, task, questions) {
  const path = join(questionsDir(ed), `${task}.json`);
  writeFileSync(path, `${JSON.stringify(questions, null, 2)}\n`);
  return path;
}

export const normalise = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function shingles(s, n = 3) {
  const w = normalise(s).split(' ');
  const out = new Set();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' '));
  return out;
}

export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
