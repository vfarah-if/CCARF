// The command-line scripts, run as `node scripts/<name>` would run them. Fixture
// editions live in a temporary folder that EXAM_DIR points at, so nothing under
// exam/ is read or changed unless a test says so. In the same way CCARF_DIST_DIR points
// the build and the server at a temporary site, and MINDMAP_SOURCE points the mind
// map script at a copy of its source, so no test writes into dist/ or docs/.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { RAW_LETTER_REF } from '../app/lib/text.js';
import { loadQuestions } from '../scripts/lib/bank.mjs';
import { isMain } from '../scripts/lib/cli.mjs';
import { SOURCE, toMermaid } from '../scripts/mindmap.mjs';
import { multi, ROOT, runScript, single, tempExam } from './helpers/fixtures.mjs';

const fixture = (t, questions) => {
  const ex = tempExam({ questions });
  t.after(ex.cleanup);
  return { EXAM_DIR: ex.dir, dir: ex.dir };
};

// An empty folder that is removed when the test ends.
const tempDir = (t, prefix) => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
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
  assert.match(strict.stdout, /✗ exam\/2026: 1 question, 0 error\(s\), 1 warning\(s\)/);
});

test('validate reports a broken file and stops', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': '[{ broken' });
  const r = runScript('validate.mjs', [], { EXAM_DIR });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /✗ 1\.1\.json: invalid JSON/);
});

test('scripts explain an unknown edition or an empty exam folder in one line, with no stack trace', (t) => {
  const { EXAM_DIR } = fixture(t, {});
  const CCARF_DIST_DIR = tempDir(t, 'ccarf-dist-');
  for (const script of ['validate.mjs', 'stats.mjs', 'build.mjs', 'pick.mjs', 'import-markdown.mjs']) {
    const r = runScript(script, [], { EXAM_DIR, CCARF_DIST_DIR, EDITION: '1999' });
    assert.deepEqual([r.status, r.stderr], [1, 'Unknown edition "1999". Available: 2026\n'], script);
  }
  const empty = tempDir(t, 'ccarf-empty-');
  const r = runScript('stats.mjs', [], { EXAM_DIR: empty });
  assert.deepEqual([r.status, r.stderr], [1, 'No editions found under exam/\n']);
  const scaffold = runScript('new-edition.mjs', ['2027'], { EXAM_DIR: empty });
  assert.deepEqual([scaffold.status, scaffold.stderr], [1, 'No editions found under exam/ to copy from.\n']);
  assert.deepEqual(readdirSync(empty), [], 'nothing is created when there is nothing to copy');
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

test('build writes the site for the newest edition, or for the one named', (t) => {
  const { EXAM_DIR, dir } = fixture(t, { '1.1': [single(), multi()] });
  cpSync(join(dir, '2026'), join(dir, '2025'), { recursive: true });
  writeFileSync(join(dir, '2025', 'questions', '1.1.json'), JSON.stringify([single()].map(({ _file, ...q }) => q)));
  const CCARF_DIST_DIR = tempDir(t, 'ccarf-dist-');
  // The build empties its folder first, so a DIST_DIR set for another project's tools must be left alone.
  const DIST_DIR = tempDir(t, 'ccarf-other-');
  writeFileSync(join(DIST_DIR, 'keep.txt'), 'another project');

  const newest = runScript('build.mjs', [], { EXAM_DIR, CCARF_DIST_DIR, DIST_DIR });
  assert.deepEqual([newest.status, newest.stdout], [0, 'Built dist/ for edition 2026: 2 questions, study guide included.\n']);
  assert.ok(existsSync(join(CCARF_DIST_DIR, 'index.html')), 'the app is copied in');
  assert.equal(JSON.parse(readFileSync(join(CCARF_DIST_DIR, 'data', 'build.json'), 'utf8')).edition, '2026');
  assert.deepEqual(readdirSync(DIST_DIR), ['keep.txt'], 'a plain DIST_DIR is not the build folder');

  assert.equal(runScript('build.mjs', ['2025'], { EXAM_DIR, CCARF_DIST_DIR }).stdout, 'Built dist/ for edition 2025: 1 question, study guide included.\n');
  const unknown = runScript('build.mjs', ['1999'], { EXAM_DIR, CCARF_DIST_DIR });
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /Unknown edition "1999"\. Available: 2025, 2026/);
});

test('serve explains a missing build, and a port already in use whether given as an argument or as PORT', async (t) => {
  const CCARF_DIST_DIR = tempDir(t, 'ccarf-dist-');
  const missing = runScript('serve.mjs', ['0'], { CCARF_DIST_DIR });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /^dist\/index\.html not found\. Run ".*build" first\.\n$/);

  writeFileSync(join(CCARF_DIST_DIR, 'index.html'), '<title>built</title>');
  const busy = async () => {
    const server = createServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => server.close());
    return String(server.address().port);
  };
  const [taken, alsoTaken] = [await busy(), await busy()];
  const inUse = (port) => new RegExp(`^Port ${port} is in use\\. Try ".*serve.*"\\.\\n$`);
  for (const [args, env, port] of [
    [[taken], {}, taken],
    [[], { PORT: taken }, taken],
    [[taken], { PORT: alsoTaken }, taken],
  ]) {
    const r = runScript('serve.mjs', args, { CCARF_DIST_DIR, ...env });
    assert.equal(r.status, 1);
    assert.match(r.stderr, inUse(port), `${JSON.stringify(args)} with PORT=${env.PORT}`);
  }
});

test('serve serves the build on the port it was given', async (t) => {
  const CCARF_DIST_DIR = tempDir(t, 'ccarf-dist-');
  writeFileSync(join(CCARF_DIST_DIR, 'index.html'), '<title>built</title>');
  // A SIGTERM handler lets the server exit normally when the test stops it, so its coverage is written.
  const stopCleanly = 'data:text/javascript,process.once("SIGTERM",()=>process.exit())';
  const child = spawn(process.execPath, ['--import', stopCleanly, join(ROOT, 'scripts', 'serve.mjs'), '0'], { env: { ...process.env, CCARF_DIST_DIR } });
  const exited = once(child, 'exit');
  t.after(() => child.kill());
  const [first] = await Promise.race([once(child.stdout, 'data'), exited.then(() => [''])]);
  const served = String(first).match(/^Serving dist\/ at http:\/\/localhost:(\d+) {2}\(Ctrl\+C to stop\)\n$/);
  assert.ok(served, `the server says where it is: ${first}`);
  assert.equal(await (await fetch(`http://127.0.0.1:${served[1]}/`)).text(), '<title>built</title>');
  child.kill('SIGTERM');
  await exited;
});

// The folders on PATH, less any that hold PlantUML.
function pathWithoutPlantuml() {
  const names = ['plantuml', 'plantuml.exe', 'plantuml.bat', 'plantuml.cmd'];
  return process.env.PATH.split(delimiter).filter((d) => !names.some((n) => existsSync(join(d, n))));
}

// Runs the mind map script on a copy of its source with PlantUML missing from
// PATH, or, given a status, with a stand-in for PlantUML that records its
// arguments and exits with that status ('signal' makes it kill itself).
function runMindmap(t, status) {
  const dir = tempDir(t, 'ccarf-mindmap-');
  const source = join(dir, 'ccar-f-mindmap.puml');
  cpSync(SOURCE, source);
  const path = pathWithoutPlantuml();
  const env = { MINDMAP_SOURCE: source, PATH: path.join(delimiter) };
  if (status !== undefined) {
    const standIn = '#!/bin/sh\necho "$@" > "$(dirname "$0")/args.txt"\n[ "$PLANTUML_STATUS" = signal ] && kill -9 $$\nexit "$PLANTUML_STATUS"\n';
    writeFileSync(join(dir, 'plantuml'), standIn, { mode: 0o755 });
    Object.assign(env, { PATH: [dir, ...path].join(delimiter), PLANTUML_STATUS: status });
  }
  return { dir, source, ...runScript('mindmap.mjs', [], env) };
}

test('mindmap writes the Mermaid copy, and says PlantUML is needed to redraw the SVG', (t) => {
  const r = runMindmap(t);
  assert.equal(r.status, 0);
  const lines = r.stdout.trimEnd().split('\n');
  assert.match(lines[0], /^Wrote .*ccar-f-mindmap\.mmd$/);
  assert.equal(lines[1], 'PlantUML was not found, so the SVG was left as it was. Install PlantUML from https://plantuml.com to regenerate it.');
  assert.equal(lines.length, 2);
  assert.equal(readFileSync(join(r.dir, 'ccar-f-mindmap.mmd'), 'utf8'), toMermaid(readFileSync(SOURCE, 'utf8')));
});

const standInSkip = process.platform === 'win32' ? 'the PlantUML stand-in is a shell script' : false;

test('mindmap asks PlantUML for the SVG, and fails with PlantUML when it fails', { skip: standInSkip }, (t) => {
  const ok = runMindmap(t, '0');
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /^Wrote .*ccar-f-mindmap\.mmd\nWrote .*ccar-f-mindmap\.svg\n$/);
  assert.equal(readFileSync(join(ok.dir, 'args.txt'), 'utf8'), `-tsvg ${ok.source}\n`);

  for (const [status, exit] of [
    ['3', 3],
    ['signal', 1],
  ]) {
    const failed = runMindmap(t, status);
    assert.equal(failed.status, exit, `PlantUML exiting with ${status}`);
    assert.match(failed.stdout, /^Wrote .*ccar-f-mindmap\.mmd\n$/);
    assert.equal(failed.stderr, 'PlantUML could not render the mind map; see its message above.\n');
  }
});

test('a count of one question reads in the singular', (t) => {
  const { EXAM_DIR, dir } = fixture(t, { '1.1': [single()] });
  assert.match(runScript('validate.mjs', [], { EXAM_DIR }).stdout, /exam\/2026: 1 question, 0 error\(s\)/);
  assert.match(runScript('stats.mjs', [], { EXAM_DIR }).stdout, /^exam\/2026: 1 question \(/);
  assert.match(runScript('new-edition.mjs', ['2027'], { EXAM_DIR }).stdout, /^Created exam\/2027 from 2026: 1 question carried forward/);
  assert.match(readFileSync(join(dir, '2027', 'CHANGES.md'), 'utf8'), /Carried forward 1 question from 2026\./);
});

// Node runs a script from its real path, so a script reached through a symbolic link
// must still see that it was started directly; imported, it must not run at all.
test('a script started through a symbolic link runs, and one imported does not', (t) => {
  const { EXAM_DIR } = fixture(t, { '1.1': [single(), multi()] });
  const dir = mkdtempSync(join(tmpdir(), 'ccarf-link-'));
  const link = join(dir, 'repo');
  symlinkSync(ROOT, link, 'junction');
  // The link is removed on its own before its folder, so the clean-up can never reach the repository through it.
  t.after(() => {
    unlinkSync(link);
    rmSync(dir, { recursive: true, force: true });
  });
  const source = join(dir, 'ccar-f-mindmap.puml');
  cpSync(SOURCE, source);
  const env = { ...process.env, EDITION: '', EXAM_DIR, CCARF_DIST_DIR: join(dir, 'site'), MINDMAP_SOURCE: source, PATH: pathWithoutPlantuml().join(delimiter) };
  // The server is given a site that was never built, so it stops at once whatever has run before it.
  const unbuilt = { CCARF_DIST_DIR: join(dir, 'unbuilt') };
  const node = (args, extra = {}) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env: { ...env, ...extra }, timeout: 60_000 });
  for (const [script, flags, stream, said, extra] of [
    ['validate.mjs', [], 'stdout', /✓ exam\/2026: 2 questions/],
    ['stats.mjs', [], 'stdout', /^exam\/2026: 2 questions/],
    ['build.mjs', [], 'stdout', /^Built dist\/ for edition 2026/],
    ['serve.mjs', [], 'stderr', /^dist\/index\.html not found/, unbuilt],
    ['mindmap.mjs', [], 'stdout', /^Wrote .*ccar-f-mindmap\.mmd/],
    ['validate.mjs', ['--preserve-symlinks-main'], 'stdout', /✓ exam\/2026: 2 questions/],
  ]) {
    assert.match(node([...flags, join(link, 'scripts', script)], extra)[stream], said, `${script} ${flags.join(' ')}`);
  }

  const validate = pathToFileURL(join(ROOT, 'scripts', 'validate.mjs')).href;
  assert.equal(isMain(validate, join(link, 'scripts', 'validate.mjs')), true);
  assert.equal(isMain(validate, join(dir, 'no-such-script.mjs')), false, 'a path that does not exist is not the script');
  // Every script that guards its entry point does nothing when imported: any that ran would print, write or start serving.
  const guarded = ['validate.mjs', 'stats.mjs', 'build.mjs', 'serve.mjs', 'mindmap.mjs'];
  const importAll = `for (const s of ${JSON.stringify(guarded)}) console.log(s, Object.keys(await import('./scripts/' + s)).length > 0);`;
  const imported = node(['--input-type=module', '-e', importAll], unbuilt);
  assert.deepEqual([imported.status, imported.stdout, imported.stderr], [0, guarded.map((s) => `${s} true\n`).join(''), '']);
  assert.equal(existsSync(join(dir, 'unbuilt')), false, 'importing build.mjs builds nothing');
});
