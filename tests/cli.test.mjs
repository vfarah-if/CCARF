// The command-line scripts, run as `node scripts/<name>` would run them. Fixture
// editions live in a temporary folder that EXAM_DIR points at, so nothing under
// exam/ is read or changed unless a test says so.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { RAW_LETTER_REF } from '../app/lib/text.js';
import { loadQuestions } from '../scripts/lib/bank.mjs';
import { multi, runScript, single, tempExam } from './helpers/fixtures.mjs';

const fixture = (t, questions) => {
  const ex = tempExam({ questions });
  t.after(ex.cleanup);
  return { EXAM_DIR: ex.dir, dir: ex.dir };
};

test('validate passes a clean bank and names the edition', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': [single(), multi()] });
  const r = runScript('validate.mjs', ['2026'], { EXAM_DIR });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /✓ exam\/2026: 2 questions, 0 error\(s\), 0 warning\(s\) \(1 multiple-response\); correct option longest in 0%/);
});

test('validate fails on errors, and on warnings only with --strict', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': [single({ scenario: 2 }), single({ id: 'claude-1.1-003', stem: 'Another stem entirely', domain: 4 })] });
  const r = runScript('validate.mjs', [], { EXAM_DIR });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^! 1\.1\.json claude-1\.1-001: scenario 2 is not listed for task 1\.1$/m);
  assert.match(r.stdout, /^✗ 1\.1\.json claude-1\.1-003: domain 4 does not match task 1\.1 \(domain 1\)$/m);

  const warnOnly = fixture(t, { '1.1': [single({ scenario: 2 })] });
  assert.equal(runScript('validate.mjs', [], warnOnly).status, 0);
  const strict = runScript('validate.mjs', ['--strict'], warnOnly);
  assert.equal(strict.status, 1);
  assert.match(strict.stdout, /✗ exam\/2026: 1 questions, 0 error\(s\), 1 warning\(s\)/);
});

test('validate reports a broken file and stops', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': '[{ broken' });
  const r = runScript('validate.mjs', [], { EXAM_DIR });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /✗ 1\.1\.json: invalid JSON/);
});

test('scripts explain an unknown edition or an empty exam folder', (t) => {
  const { EXAM_DIR } = fixture(t, {});
  assert.match(runScript('validate.mjs', [], { EXAM_DIR, EDITION: '1999' }).stderr, /Unknown edition "1999"\. Available: 2026/);
  const empty = mkdtempSync(join(tmpdir(), 'ccarf-empty-'));
  t.after(() => rmSync(empty, { recursive: true, force: true }));
  assert.match(runScript('stats.mjs', [], { EXAM_DIR: empty }).stderr, /No editions found under exam\//);
});

test('stats prints coverage by domain, scenario and task', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': [single(), multi({ reviewed: '2026-12-01' })] });
  const r = runScript('stats.mjs', [], { EXAM_DIR });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^exam\/2026: 2 questions/);
  assert.match(r.stdout, /D1 Agentic Architecture & Orchestration\s+2\s+\d+\s+100%\s+27%/);
  assert.match(r.stdout, /Sources: claude 2\. Reviewed: 1\/2\./);
  assert.match(r.stdout, /Unique full mocks without repeating a question: about 0/);
});

test('gaps lists what each task still needs, as text or JSON', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': [single()] });
  const text = runScript('stats.mjs', ['--gaps'], { EXAM_DIR });
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stdout, /^ {2}1\.1 {3}17 {3}S\d×\d+/m);
  assert.match(text.stdout, /Multiple-response questions still needed \(5 options, select 2; any listed scenario\)/);
  const json = JSON.parse(runScript('stats.mjs', ['--gaps', '--json'], { EXAM_DIR }).stdout);
  assert.equal(json['1.1'].need, 17);
  assert.equal(json['1.1'].multiNeed, 2);
});

test('pick shuffles questions and maps every letter to the order shown', () => {
  const r = runScript('pick.mjs', ['--seed', '7', '--count', '12']);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  const byId = new Map(loadQuestions(out.edition).map((q) => [q.id, q]));
  assert.equal(out.questions.length, 12);
  for (const p of out.questions) {
    const q = byId.get(p.id);
    const correct = new Set((Array.isArray(q.answer) ? q.answer : [q.answer]).map((i) => q.options[i]));
    assert.deepEqual(new Set(p.answer.map((l) => p.options[l])), correct, `${p.id}: the letters point at the right options`);
    assert.equal(p.select, correct.size);
    assert.doesNotMatch(p.explanation, /\{[A-H]\}/, 'placeholders are replaced');
    for (const l of Object.keys(p.whyWrong)) assert.ok(!p.answer.includes(l), `${p.id}: no "why wrong" for a right answer`);
  }
  assert.deepEqual(runScript('pick.mjs', ['--seed', '7', '--count', '12']).stdout, r.stdout, 'the same seed draws the same questions');
});

test('pick builds a full mock exam with its scenarios', () => {
  const out = JSON.parse(runScript('pick.mjs', ['--exam', '--seed', '3']).stdout);
  assert.equal(out.questions.length, 60);
  assert.equal(out.scenarios.length, 4);
  assert.ok(out.scenarios.every((s) => s.name && s.text));
});

test('pick filters by domain, task, scenario and question type', () => {
  const byDomain = JSON.parse(runScript('pick.mjs', ['--domain', '2,4', '--count', '30', '--seed', '1']).stdout);
  assert.ok(byDomain.questions.every((q) => [2, 4].includes(q.domain)));
  assert.equal(byDomain.scenarios, undefined);
  const multiOnly = JSON.parse(runScript('pick.mjs', ['--kind', 'multi', '--count', '5', '--task', '1.1', '--edition', '2026']).stdout);
  assert.ok(multiOnly.questions.every((q) => q.type === 'multi' && q.select === 2 && q.task === '1.1'));
  const oneScenario = JSON.parse(runScript('pick.mjs', ['--scenario', '6', '--count', '3']).stdout);
  assert.ok(oneScenario.questions.every((q) => q.scenario === 'Structured Data Extraction'));
  const none = runScript('pick.mjs', ['--task', '9.9']);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /No questions match those filters/);
});

test('pick lists the letters of a multiple-response answer in alphabetical order, as shown after the shuffle', () => {
  // The /cert-exam skill marks a reply correct only when its letters match this list exactly.
  const out = JSON.parse(runScript('pick.mjs', ['--kind', 'multi', '--count', '10', '--seed', '1']).stdout);
  const byId = new Map(loadQuestions(out.edition).map((q) => [q.id, q]));
  assert.equal(out.questions.length, 10);
  for (const p of out.questions) {
    assert.deepEqual(p.answer, [...p.answer].sort(), `${p.id}: letters in order`);
    const q = byId.get(p.id);
    assert.deepEqual(new Set(p.answer.map((l) => p.options[l])), new Set(q.answer.map((i) => q.options[i])), `${p.id}: the letters point at the right options`);
  }
});

test('a new edition carries every question forward, marked for review', (t) => {
  const { EXAM_DIR, dir } = fixture(t, { '1.1': [single({ reviewed: '2026-11-01' }), multi()] });
  const r = runScript('new-edition.mjs', ['2027'], { EXAM_DIR });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Created exam\/2027 from 2026: 2 questions carried forward/);
  const examText = readFileSync(join(dir, '2027', 'exam.json'), 'utf8');
  assert.equal(examText.slice(-2), '}\n', 'exam.json ends with a newline');
  const bp = JSON.parse(examText);
  assert.equal(bp.edition, '2027');
  assert.match(bp.guideVersion, /^UPDATE ME from the 2027 exam guide \(copied from 2026\)$/);
  const carriedText = readFileSync(join(dir, '2027', 'questions', '1.1.json'), 'utf8');
  assert.equal(carriedText.slice(-2), ']\n', 'each question file ends with a newline');
  const carried = JSON.parse(carriedText);
  assert.deepEqual(
    carried.map((q) => [q.reviewed, q.carriedFrom]),
    [
      [null, '2026'],
      [null, '2026'],
    ],
  );
  assert.match(readFileSync(join(dir, '2027', 'CHANGES.md'), 'utf8'), /Carried forward 2 questions from 2026/);
  assert.ok(existsSync(join(dir, '2027', 'sources', 'README.md')));

  const again = runScript('new-edition.mjs', ['2027'], { EXAM_DIR });
  assert.equal(again.status, 1);
  assert.match(again.stderr, /exam\/2027 already exists/);
});

test('a new edition needs a four-digit year', () => {
  for (const args of [[], ['27']]) {
    const r = runScript('new-edition.mjs', args, { EXAM_DIR: '/nonexistent' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Usage: node scripts\/new-edition\.mjs <year>/);
  }
});

test('the importer reads all 77 original questions and keeps edited ones on a re-run', (t) => {
  const { EXAM_DIR, dir } = fixture(t, {});
  const first = runScript('import-markdown.mjs', [], { EXAM_DIR });
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Imported 77 question\(s\), kept 0 existing/);

  const file = join(dir, '2026', 'questions', '1.4.json');
  const imported = JSON.parse(readFileSync(file, 'utf8'));
  const q1 = imported.find((q) => q.id === 'legris-001');
  assert.equal(q1.task, '1.4', 'the index table outranks the heading');
  assert.equal(q1.sourceRef, 'Q1');
  assert.equal(q1.options.length, 4);
  assert.doesNotMatch(q1.explanation, /\bOptions?\s+[A-D]\b/, 'letters become placeholders');
  // "Option B" and "(A)" alike become placeholders in every explanation, so relabel() can follow the shuffle.
  const importedDir = join(dir, '2026', 'questions');
  const all = readdirSync(importedDir).flatMap((f) => JSON.parse(readFileSync(join(importedDir, f), 'utf8')));
  assert.equal(all.length, 77);
  for (const q of all) assert.doesNotMatch(q.explanation, RAW_LETTER_REF, `${q.id}: no option named by a bare letter`);
  // A letter in brackets keeps its brackets, so the relabelled text reads "Few-shot examples (C) add".
  assert.match(all.find((q) => q.id === 'legris-002').explanation, /Few-shot examples \(\{A\}\) add/);

  writeFileSync(file, JSON.stringify(imported.map((q) => (q.id === 'legris-001' ? { ...q, stem: 'Edited by a reviewer' } : q))));
  assert.match(runScript('import-markdown.mjs', [], { EXAM_DIR }).stdout, /Imported 0 question\(s\), kept 77 existing/);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).find((q) => q.id === 'legris-001').stem, 'Edited by a reviewer');

  assert.match(runScript('import-markdown.mjs', ['--force'], { EXAM_DIR }).stdout, /Imported 77 question\(s\), kept 0 existing/);
  assert.notEqual(JSON.parse(readFileSync(file, 'utf8')).find((q) => q.id === 'legris-001').stem, 'Edited by a reviewer');
});
