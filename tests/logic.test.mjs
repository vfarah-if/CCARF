import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isAnswered, isCorrect, isMulti, selectLabel, toggleChoice } from '../app/lib/question.js';
import { optionOrder, seeded } from '../app/lib/random.js';
import { grade, missedDeck, readiness, scaledScore, seenSet } from '../app/lib/score.js';
import { buildExam, buildPractice, domainTargets } from '../app/lib/select.js';
import { displayLetter, relabel } from '../app/lib/text.js';
import { loadQuestions, resolveEdition } from '../scripts/lib/bank.mjs';

const bp = JSON.parse(readFileSync(new URL('../exam/2026/exam.json', import.meta.url)));

// Every scenario holds every domain, 6 questions each: 180 questions.
function syntheticBank() {
  const bank = [];
  for (const s of bp.scenarios)
    for (const d of bp.domains) {
      const task = bp.tasks.find((t) => t.domain === d.id).id;
      for (let i = 0; i < 6; i++) bank.push({ id: `s${s.id}-d${d.id}-${i}`, scenario: s.id, domain: d.id, task, options: ['a', 'b', 'c', 'd'], answer: i % 4 });
    }
  return bank;
}
const isPermutation = (order, n) => [...order].sort().join() === [...Array(n).keys()].join();

test('domain targets follow the weights and sum to the exam length', () => {
  const t = domainTargets(bp, 60);
  assert.deepEqual(t, { 1: 16, 2: 11, 3: 12, 4: 12, 5: 9 });
  assert.equal(
    Object.values(domainTargets(bp, 37)).reduce((s, v) => s + v, 0),
    37,
  );
});

test('a mock exam has 60 unique questions from 4 scenarios, 15 each, near the domain weights', () => {
  const bank = syntheticBank();
  const { scenarios, items } = buildExam(bank, bp, { rng: seeded(1) });
  assert.equal(items.length, 60);
  assert.equal(new Set(scenarios).size, 4);
  assert.equal(new Set(items.map((i) => i.id)).size, 60);
  const byId = new Map(bank.map((q) => [q.id, q]));
  for (const s of scenarios) assert.equal(items.filter((i) => byId.get(i.id).scenario === s).length, 15);
  const targets = domainTargets(bp, 60);
  for (const d of bp.domains) {
    const n = items.filter((i) => byId.get(i.id).domain === d.id).length;
    assert.ok(Math.abs(n - targets[d.id]) <= 2, `domain ${d.id}: ${n} vs target ${targets[d.id]}`);
  }
  for (const i of items) assert.ok(isPermutation(i.order, 4));
});

test('questions stay grouped by scenario, in scenario order', () => {
  const bank = syntheticBank();
  const byId = new Map(bank.map((q) => [q.id, q]));
  const { scenarios, items } = buildExam(bank, bp, { rng: seeded(7) });
  const seq = items.map((i) => byId.get(i.id).scenario);
  assert.deepEqual([...new Set(seq)], scenarios);
});

test('a mock exam prefers questions not seen before', () => {
  const bank = syntheticBank();
  const seen = new Set(bank.filter((q) => Number(q.id.split('-')[2]) < 3).map((q) => q.id));
  const { items } = buildExam(bank, bp, { rng: seeded(3), seen });
  const repeats = items.filter((i) => seen.has(i.id)).length;
  assert.ok(repeats <= 6, `${repeats} repeats`);
});

test('the same seed gives the same exam, and named scenarios are respected', () => {
  const bank = syntheticBank();
  const a = buildExam(bank, bp, { rng: seeded(42) });
  const b = buildExam(bank, bp, { rng: seeded(42) });
  assert.deepEqual(a, b);
  assert.deepEqual(buildExam(bank, bp, { rng: seeded(1), scenarios: [6, 2, 4, 1] }).scenarios, [1, 2, 4, 6]);
});

test('practice filters by domain and serves missed questions first', () => {
  const bank = syntheticBank();
  const d2 = buildPractice(bank, { rng: seeded(5), domains: [2], count: 10 });
  assert.equal(d2.items.length, 10);
  assert.ok(d2.items.every((i) => i.id.includes('-d2-')));
  const missed = new Set(['s1-d1-0', 's2-d3-1', 's4-d5-2']);
  const mixed = buildPractice(bank, { rng: seeded(5), missed, count: 5 });
  for (const id of missed) assert.ok(mixed.items.some((i) => i.id === id));
  const only = buildPractice(bank, { rng: seeded(5), missed, prefer: 'missed', count: 20 });
  assert.deepEqual(new Set(only.items.map((i) => i.id)), missed);
});

test('grading maps shuffled choices back to the canonical answer', () => {
  const bank = syntheticBank().slice(0, 4);
  const byId = new Map(bank.map((q) => [q.id, q]));
  const items = bank.map((q, n) => ({ id: q.id, order: optionOrder(4, seeded(n)), choice: n < 3 ? q.answer : null }));
  items[2].choice = (bank[2].answer + 1) % 4;
  const g = grade(items, byId, bp);
  assert.equal(g.correct, 2);
  assert.equal(g.unanswered, 1);
  assert.deepEqual(
    g.items.map((i) => i.correct),
    [true, true, false, false],
  );
  assert.equal(g.byDomain[1].total, 4);
});

// A multiple-response item: five options, select two.
const multiQ = { id: 'm1', scenario: 1, domain: 1, task: '1.1', options: ['a', 'b', 'c', 'd', 'e'], answer: [1, 3] };

test('a multiple-response item counts as answered only with exactly two picks', () => {
  assert.equal(isMulti(multiQ), true);
  assert.equal(selectLabel(multiQ), 'Select two.');
  assert.equal(isAnswered(multiQ, null), false);
  assert.equal(isAnswered(multiQ, [1]), false);
  assert.equal(isAnswered(multiQ, [1, 3]), true);
  assert.equal(isAnswered({ answer: 2 }, 2), true);
  assert.equal(isAnswered({ answer: 2 }, 0), true);
});

test('multiple-response scoring is all or nothing', () => {
  assert.equal(isCorrect(multiQ, [1, 3]), true);
  assert.equal(isCorrect(multiQ, [3, 1]), true);
  assert.equal(isCorrect(multiQ, [1, 2]), false);
  assert.equal(isCorrect(multiQ, [1]), false);
  assert.equal(isCorrect(multiQ, null), false);
});

test('toggling never selects more options than the item asks for', () => {
  let t = toggleChoice(multiQ, null, 3);
  assert.deepEqual(t, { choice: [3], refused: false });
  t = toggleChoice(multiQ, t.choice, 0);
  assert.deepEqual(t, { choice: [0, 3], refused: false });
  const full = toggleChoice(multiQ, t.choice, 4);
  assert.equal(full.refused, true);
  assert.deepEqual(full.choice, [0, 3]);
  assert.deepEqual(toggleChoice(multiQ, [0, 3], 0).choice, [3]);
  assert.equal(toggleChoice(multiQ, [3], 3).choice, null);
});

test('grading mixes single-answer and multiple-response items', () => {
  const single = syntheticBank()[0];
  const byId = new Map([single, multiQ].map((q) => [q.id, q]));
  const items = [
    { id: single.id, order: [0, 1, 2, 3], choice: single.answer },
    { id: multiQ.id, order: [4, 3, 2, 1, 0], choice: [1] },
  ];
  let g = grade(items, byId, bp);
  assert.equal(g.correct, 1);
  assert.equal(g.unanswered, 1);
  items[1].choice = [1, 3];
  g = grade(items, byId, bp);
  assert.equal(g.correct, 2);
  assert.equal(g.unanswered, 0);
});

test('practice can draw one question type only', () => {
  const bank = [...syntheticBank(), multiQ];
  assert.deepEqual(
    buildPractice(bank, { kind: 'multi', count: 50, rng: seeded(3) }).items.map((i) => i.id),
    ['m1'],
  );
  const single = buildPractice(bank, { kind: 'single', count: 500, rng: seeded(3) }).items;
  assert.equal(single.length, bank.length - 1);
  assert.equal(buildPractice(bank, { count: 500, rng: seeded(3) }).items.length, bank.length);
  assert.equal(buildPractice(bank, { kind: 'multi', count: 5 }).items[0].order.length, 5);
});

test('scaled score puts the pass mark at about 69%', () => {
  const ex = bp.exam;
  assert.equal(scaledScore(0, 60, ex), 100);
  assert.equal(scaledScore(60, 60, ex), 1000);
  assert.equal(scaledScore(41, 60, ex), 715);
  assert.equal(scaledScore(42, 60, ex), 730);
});

test('placeholders are relabelled to the letters the candidate saw', () => {
  const order = [2, 0, 3, 1]; // shown A = canonical C, B = canonical A, ...
  assert.equal(displayLetter(0, order), 'B');
  assert.equal(relabel('Option {A} is wrong; options {C} and {D} too.', order), 'Option B is wrong; options A and C too.');
  assert.equal(relabel('No letters here.', order), 'No letters here.');
});

test('the missed deck keeps a question until two correct answers follow a miss', () => {
  const at = (t, results) => ({ finishedAt: t, items: Object.entries(results).map(([id, correct]) => ({ id, correct })) });
  const attempts = [at(1, { a: false, b: false, c: true }), at(2, { a: true, b: true }), at(3, { a: true })];
  assert.deepEqual(missedDeck(attempts), new Set(['b']));
  assert.deepEqual(seenSet(attempts), new Set(['a', 'b', 'c']));
});

test('readiness needs three recent mocks at 800+ with every domain at 70%+', () => {
  const mock = (t, scaled, pct) => ({
    mode: 'exam',
    finishedAt: t,
    scaled,
    items: Array(60).fill({}),
    byDomain: Object.fromEntries(bp.domains.map((d) => [d.id, { correct: pct, total: 100 }])),
  });
  assert.equal(readiness([mock(1, 850, 80), mock(2, 820, 75), mock(3, 900, 90)], bp).ready, true);
  assert.equal(readiness([mock(1, 850, 80), mock(2, 790, 75), mock(3, 900, 90)], bp).ready, false);
  // Domains are judged across the three mocks combined: (55 + 70 + 75) / 300 is under 70%.
  assert.equal(readiness([mock(1, 850, 55), mock(2, 820, 70), mock(3, 900, 75)], bp).ready, false);
  assert.equal(readiness([mock(1, 850, 80), mock(2, 820, 75)], bp).ready, false);
});

test('the real bank builds a valid exam', () => {
  const bank = loadQuestions(resolveEdition());
  const { items } = buildExam(bank, bp, { rng: seeded(9) });
  assert.ok(items.length > 0 && items.length <= 60);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
});
