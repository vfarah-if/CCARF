import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seeded } from '../app/lib/random.js';
import { buildExam, buildPractice, searchBank } from '../app/lib/select.js';
import { blueprint, multi, single } from './helpers/fixtures.mjs';

const bp = blueprint();
const bank = [
  single({ id: 'q1', source: 'legris', stem: 'Hooks run on PostToolUse events.', explanation: 'A hook is deterministic.' }),
  single({ id: 'q2', domain: 3, task: '3.1', scenario: 2, stem: 'Where does CLAUDE.md load from?', explanation: 'Project memory.' }),
  multi({ id: 'q3', stem: 'Which options keep findings?', explanation: 'Shared state.' }),
];
const ids = (list) => list.map((q) => q.id);

test('the bank search with no filters returns everything', () => {
  assert.deepEqual(ids(searchBank(bank)), ['q1', 'q2', 'q3']);
  assert.deepEqual(ids(searchBank(bank, { domain: '', query: '  ' })), ['q1', 'q2', 'q3']);
});

test('the bank search filters by domain, task, scenario, source and type', () => {
  assert.deepEqual(ids(searchBank(bank, { domain: '3' })), ['q2']);
  assert.deepEqual(ids(searchBank(bank, { task: '1.1' })), ['q1', 'q3']);
  assert.deepEqual(ids(searchBank(bank, { scenario: '2' })), ['q2']);
  assert.deepEqual(ids(searchBank(bank, { source: 'legris' })), ['q1']);
  assert.deepEqual(ids(searchBank(bank, { kind: 'multi' })), ['q3']);
  assert.deepEqual(ids(searchBank(bank, { kind: 'single' })), ['q1', 'q2']);
});

test('the bank search needs every word, in any field, ignoring case', () => {
  assert.deepEqual(ids(searchBank(bank, { query: 'posttooluse DETERMINISTIC' })), ['q1']);
  assert.deepEqual(ids(searchBank(bank, { query: 'q2' })), ['q2']);
  assert.deepEqual(ids(searchBank(bank, { query: 'scratchpad' })), ['q3'], 'option text is searched');
  assert.deepEqual(ids(searchBank(bank, { query: 'hooks memory' })), []);
  assert.deepEqual(ids(searchBank(bank, { domain: '1', query: 'memory' })), []);
});

test('a bank too small for a full mock still gives an exam from its largest scenarios', () => {
  // Scenario 1 has 3 questions, scenario 2 has 2, the rest none.
  const small = [1, 2, 3]
    .map((n) => single({ id: `a${n}`, scenario: 1, stem: `a${n}` }))
    .concat([1, 2].map((n) => single({ id: `b${n}`, scenario: 2, stem: `b${n}` })));
  const { scenarios, items } = buildExam(small, bp, { rng: seeded(4) });
  assert.equal(scenarios.length, bp.exam.scenariosPerExam);
  assert.ok(scenarios.includes(1) && scenarios.includes(2));
  assert.deepEqual(new Set(items.map((i) => i.id)), new Set(['a1', 'a2', 'a3', 'b1', 'b2']));
});

test('a mock exam runs with the default random source', () => {
  const big = bp.scenarios.flatMap((s) => Array.from({ length: 15 }, (_, i) => single({ id: `s${s.id}-${i}`, scenario: s.id, stem: `s${s.id}-${i}` })));
  assert.equal(buildExam(big, bp).items.length, 60);
});

test('practice filters by task and scenario, and "unseen" does not push missed questions first', () => {
  assert.deepEqual(ids(buildPractice(bank, { tasks: ['3.1'], rng: seeded(1) }).items), ['q2']);
  assert.deepEqual(ids(buildPractice(bank, { scenarios: [3], rng: seeded(1) }).items), ['q3']);
  // q1 is missed but seen; q2 and q3 are unseen. With prefer 'unseen' and a count of two, q1 is left out.
  const seen = new Set(['q1']);
  const missed = new Set(['q1']);
  const unseenFirst = buildPractice(bank, { seen, missed, prefer: 'unseen', count: 2, rng: seeded(2) });
  assert.deepEqual(new Set(ids(unseenFirst.items)), new Set(['q2', 'q3']));
  const missedFirst = buildPractice(bank, { seen, missed, prefer: 'mixed', count: 1, rng: seeded(2) });
  assert.deepEqual(ids(missedFirst.items), ['q1']);
  assert.equal(buildPractice(bank).items.length, 3, 'defaults draw up to 20 from everything');
});
