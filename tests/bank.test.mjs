import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import {
  EXAM_DIR,
  editions,
  jaccard,
  loadBlueprint,
  loadQuestionFiles,
  loadQuestions,
  normalise,
  resolveEdition,
  shingles,
  writeTaskFile,
} from '../scripts/lib/bank.mjs';
import { single, tempExam } from './helpers/fixtures.mjs';

// The loaders join an edition name onto EXAM_DIR, so a relative path reaches a temporary edition.
const editionIn = (dir) => relative(EXAM_DIR, join(dir, '2026'));

test('editions are the folders with an exam.json, newest last', () => {
  assert.ok(editions().includes('2026'));
  assert.deepEqual(editions(), [...editions()].sort());
  assert.equal(resolveEdition(), editions().at(-1));
  assert.equal(resolveEdition('2026'), '2026');
  assert.throws(() => resolveEdition('1999'), /Unknown edition "1999". Available: .*2026/);
});

test('question files load in task order and carry their file name', (t) => {
  const ex = tempExam({ questions: { '1.10': [single({ id: 'b' })], '1.2': [single({ id: 'a' })] } });
  t.after(ex.cleanup);
  writeFileSync(join(ex.dir, '2026', 'questions', 'notes.txt'), 'ignored');
  const ed = editionIn(ex.dir);
  assert.deepEqual(
    loadQuestionFiles(ed).map((f) => f.file),
    ['1.2.json', '1.10.json'],
  );
  assert.deepEqual(
    loadQuestions(ed).map((q) => [q.id, q._file]),
    [
      ['a', '1.2.json'],
      ['b', '1.10.json'],
    ],
  );
  assert.equal(loadBlueprint(ed).edition, '2026');
});

test('a broken question file names itself', (t) => {
  const ex = tempExam({ questions: { '1.1': '{ not json' } });
  t.after(ex.cleanup);
  assert.throws(() => loadQuestionFiles(editionIn(ex.dir)), /^Error: 1\.1\.json: invalid JSON/);
  writeFileSync(join(ex.dir, '2026', 'questions', '1.1.json'), '{"id": "x"}');
  assert.throws(() => loadQuestionFiles(editionIn(ex.dir)), /1\.1\.json: expected a JSON array/);
});

test('an edition without a questions folder has no questions', (t) => {
  const ex = tempExam();
  t.after(ex.cleanup);
  const bare = join(ex.dir, 'bare');
  mkdirSync(bare);
  assert.deepEqual(loadQuestionFiles(relative(EXAM_DIR, bare)), []);
});

test('task files are written as indented JSON with a final newline', (t) => {
  const ex = tempExam();
  t.after(ex.cleanup);
  const path = writeTaskFile(editionIn(ex.dir), '2.3', [{ id: 'x' }]);
  assert.equal(path, join(ex.dir, '2026', 'questions', '2.3.json'));
  assert.equal(readFileSync(path, 'utf8'), '[\n  {\n    "id": "x"\n  }\n]\n');
});

test('text is normalised before comparing', () => {
  assert.equal(normalise('  Hello,   World! It’s 2026. '), 'hello world it s 2026');
  assert.equal(normalise(42), '42');
});

test('shingles and Jaccard similarity spot near-duplicate stems', () => {
  assert.deepEqual(shingles('one two three four'), new Set(['one two three', 'two three four']));
  assert.equal(shingles('too short').size, 0);
  const a = shingles('the agent calls a tool and reads the result');
  assert.equal(jaccard(a, a), 1);
  assert.equal(jaccard(a, new Set()), 0);
  assert.equal(jaccard(new Set(), new Set()), 0);
  const b = shingles('the agent calls a tool and ignores the result');
  assert.ok(jaccard(a, b) > 0 && jaccard(a, b) < 1);
});
