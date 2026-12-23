import assert from 'node:assert/strict';
import { test } from 'node:test';
import { domainAccuracy, grade, missedDeck, percent, questionHistory, readiness, scaledScore, weakestDomain } from '../app/lib/score.js';
import { blueprint, single } from './helpers/fixtures.mjs';

const bp = blueprint();

test('percentages and scaled scores handle an empty session', () => {
  assert.equal(percent(0, 0), 0);
  assert.equal(percent(1, 3), 33);
  assert.equal(scaledScore(0, 0, bp.exam), bp.exam.scaleMin);
});

test('an item whose question left the bank scores as wrong and unanswered without breaking the tallies', () => {
  const q = single();
  const g = grade(
    [
      { id: 'gone', order: [0, 1, 2, 3], choice: 1 },
      { id: q.id, order: [0, 1, 2, 3], choice: 0 },
    ],
    new Map([[q.id, q]]),
    bp,
  );
  assert.equal(g.correct, 1);
  assert.equal(g.total, 2);
  assert.deepEqual(
    g.items.map((i) => i.correct),
    [false, true],
  );
  assert.equal(g.byDomain[1].total, 1, 'the missing question is not tallied');
  assert.equal(g.passed, false);
});

test('history orders attempts by finish time and copes with missing fields', () => {
  const hist = questionHistory([{ finishedAt: 5, items: [{ id: 'a', correct: true }] }, { items: [{ id: 'a', correct: false }] }, { finishedAt: 2 }]);
  assert.deepEqual(hist.get('a'), [false, true]);
  // Two rights after a miss clear it; one right is not enough.
  assert.deepEqual(
    missedDeck([
      { finishedAt: 1, items: [{ id: 'x', correct: false }] },
      { finishedAt: 2, items: [{ id: 'x', correct: true }] },
    ]),
    new Set(['x']),
  );
});

test('readiness ignores practice sessions, short mocks and unknown domains', () => {
  const mock = (t, extra = {}) => ({ mode: 'exam', finishedAt: t, scaled: 900, items: Array(60).fill({}), ...extra });
  const domains = Object.fromEntries(bp.domains.map((d) => [d.id, { correct: 9, total: 10 }]));
  const ok = [mock(1, { byDomain: domains }), mock(2, { byDomain: { ...domains, 99: { correct: 0, total: 5 } } }), mock(3, { byDomain: domains })];
  assert.equal(readiness(ok, bp).ready, true);
  assert.equal(readiness([...ok, { mode: 'practice', finishedAt: 9, scaled: 100, items: [] }], bp).ready, true);
  assert.equal(readiness([...ok, mock(4, { items: Array(20).fill({}), scaled: 100 })], bp).ready, true, 'a later short mock does not break the streak');
  assert.equal(readiness([...ok.slice(0, 2), mock(4, { items: Array(20).fill({}), scaled: 900 })], bp).ready, false, 'nor does it count towards it');
  assert.equal(readiness([mock(1), mock(2), mock(3)], bp).ready, false, 'no domain results means not ready');
  assert.equal(readiness([mock(1), mock(2), mock(3, { byDomain: domains })], bp, { streak: 1 }).ready, true);
  assert.equal(readiness([], bp).mocks.length, 0);
});

test('domain accuracy adds up across attempts and skips unknown domains', () => {
  const acc = domainAccuracy(
    [
      { byDomain: { 1: { correct: 2, total: 4 }, 99: { correct: 1, total: 1 } } },
      { byDomain: { 1: { correct: 3, total: 4 }, 2: { correct: 1, total: 2 } } },
      {},
    ],
    bp,
  );
  assert.deepEqual(acc[1], { correct: 5, total: 8 });
  assert.deepEqual(acc[2], { correct: 1, total: 2 });
  assert.equal(acc[99], undefined);
});

test('the weakest domain needs enough answers and prefers the earlier domain on a tie', () => {
  const acc = domainAccuracy([], bp);
  assert.equal(weakestDomain(acc, bp), undefined);
  acc[2] = { correct: 3, total: 5 };
  acc[4] = { correct: 3, total: 5 };
  acc[5] = { correct: 4, total: 5 };
  acc[1] = { correct: 0, total: 4 };
  assert.equal(weakestDomain(acc, bp).id, 2);
  assert.equal(weakestDomain(acc, bp, 4).id, 1);
});
