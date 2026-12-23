// Builds the site into a temporary folder and checks what the app will fetch.
// Also guards the rule that keeps GitHub Pages working, that every path in app/
// is relative, because the demo is served under /CCARF/ rather than at the root.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { buildSite } from '../scripts/build.mjs';
import { loadBlueprint, loadQuestions } from '../scripts/lib/bank.mjs';
import { ROOT } from './helpers/fixtures.mjs';

let out;
let built;
const read = (p) => readFileSync(join(out, p), 'utf8');

before(() => {
  out = mkdtempSync(join(tmpdir(), 'ccarf-build-'));
  writeFileSync(join(out, 'stale.txt'), 'left over from an earlier build');
  built = buildSite({ edition: '2026', out });
});
after(() => rmSync(out, { recursive: true, force: true }));

test('the build copies the app and clears what was there before', () => {
  for (const f of readdirSync(join(ROOT, 'app'), { recursive: true })) assert.ok(existsSync(join(out, f)), f);
  assert.equal(existsSync(join(out, 'stale.txt')), false);
});

test('the build writes the blueprint, the bank, the study guide and build details', () => {
  assert.deepEqual(JSON.parse(read('data/exam.json')), loadBlueprint('2026'));
  const questions = JSON.parse(read('data/questions.json'));
  assert.equal(questions.length, loadQuestions('2026').length);
  assert.equal(built.questions, questions.length);
  assert.ok(
    questions.every((q) => !('_file' in q)),
    'the file name is internal',
  );
  const keys = questions.map((q) => [q.task, q.id]);
  const sorted = [...keys].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || a[1].localeCompare(b[1], 'en', { numeric: true }));
  assert.deepEqual(keys, sorted, 'ordered by task, then id');
  assert.equal(read('data/questions.json').split('\n').length, questions.length + 3, 'one question per line');

  const guide = JSON.parse(read('data/guide.json'));
  assert.ok(guide.html.startsWith('<h1'));
  assert.ok(guide.toc.length > 3);

  const info = JSON.parse(read('data/build.json'));
  assert.equal(info.edition, '2026');
  assert.equal(info.questions, questions.length);
  assert.ok(!Number.isNaN(Date.parse(info.builtAt)));
  assert.ok(info.commit === null || /^[0-9a-f]{4,}$/.test(info.commit));
});

test('a missing study guide is reported, not fatal', (t) => {
  const bare = mkdtempSync(join(tmpdir(), 'ccarf-build-'));
  t.after(() => rmSync(bare, { recursive: true, force: true }));
  const result = buildSite({ edition: '2026', out: bare, guidePath: join(bare, 'none.md') });
  assert.equal(result.guide, false);
  assert.deepEqual(JSON.parse(readFileSync(join(bare, 'data', 'guide.json'), 'utf8')), { html: '<p>The study guide has not been written yet.</p>', toc: [] });
});

test('every file the page loads is in the build', () => {
  const html = read('index.html');
  const local = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
  assert.ok(local.includes('app.js') && local.includes('styles.css') && local.includes('theme.js'));
  for (const path of local) assert.ok(existsSync(join(out, path)), path);
  for (const [, path] of read('app.js').matchAll(/load\('([^']+)'\)/g)) assert.ok(existsSync(join(out, path)), path);
});

test('every path in app/ is relative, so the site works under a sub-path', () => {
  const absolute = [/\b(?:src|href)="\/(?!\/)/, /\bfrom\s+'\/(?!\/)/, /\bimport\s*\(\s*'\//, /\bfetch\(\s*'\//, /\bload\('\//, /url\(\s*['"]?\/(?!\/)/];
  for (const f of readdirSync(join(ROOT, 'app'), { recursive: true }).filter((f) => ['.html', '.js', '.css'].includes(extname(f)))) {
    const text = readFileSync(join(ROOT, 'app', f), 'utf8');
    for (const re of absolute) assert.doesNotMatch(text, re, `${f} has a root-absolute path`);
  }
});
