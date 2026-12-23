import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAttempt, firstIndex, gridState, keyToOption, matchesReview, REVIEW_FILTERS, restoreState, reviewStatus } from '../app/lib/session.js';
import { multi, single } from './helpers/fixtures.mjs';

const s = single();
const m = multi();

test('the navigator marks answered, partial and blank items while feedback is hidden', () => {
  assert.equal(gridState(s, { choice: 2 }, false), 'answered');
  assert.equal(gridState(m, { choice: [0] }, false), 'partial');
  assert.equal(gridState(m, { choice: [0, 4] }, false), 'answered');
  assert.equal(gridState(s, { choice: null }, false), '');
});

test('the navigator marks right and wrong items once feedback shows', () => {
  assert.equal(gridState(s, { choice: 0 }, true), 'right');
  assert.equal(gridState(s, { choice: 1 }, true), 'wrong');
  assert.equal(gridState(m, { choice: [0] }, true), 'wrong');
  assert.equal(gridState(s, { choice: null }, true), '');
});

test('the answer review labels each item', () => {
  assert.equal(reviewStatus(s, { choice: null, correct: false }), 'unanswered');
  assert.equal(reviewStatus(m, { choice: [2], correct: false }), 'incomplete');
  assert.equal(reviewStatus(s, { choice: 0, correct: true }), 'correct');
  assert.equal(reviewStatus(s, { choice: 3, correct: false }), 'incorrect');
});

test('review filters pick the matching items', () => {
  assert.deepEqual(REVIEW_FILTERS, ['all', 'incorrect', 'flagged', 'unanswered']);
  const wrongFlagged = { choice: 1, correct: false, flagged: true };
  const right = { choice: 0, correct: true };
  const blank = { choice: null, correct: false };
  assert.equal(matchesReview('all', right, s), true);
  assert.equal(matchesReview('incorrect', wrongFlagged, s), true);
  assert.equal(matchesReview('incorrect', right, s), false);
  assert.equal(matchesReview('flagged', wrongFlagged, s), true);
  assert.equal(matchesReview('flagged', right, s), false);
  assert.equal(matchesReview('unanswered', blank, s), true);
  assert.equal(matchesReview('unanswered', right, s), false);
});

test('jumping to the first flagged or unanswered item', () => {
  const byId = new Map([s, m].map((q) => [q.id, q]));
  const items = [
    { id: s.id, choice: 0 },
    { id: m.id, choice: [1], flagged: true },
    { id: s.id, choice: null },
  ];
  assert.equal(firstIndex(items, 'flagged', byId), 1);
  assert.equal(firstIndex(items, 'unanswered', byId), 1, 'one pick of two is not an answer');
  assert.equal(firstIndex(items.slice(0, 1), 'flagged', byId), -1);
  assert.equal(firstIndex(items.slice(0, 1), 'unanswered', byId), -1);
});

test('number and letter keys choose an option the item has', () => {
  assert.equal(keyToOption('1', 4), 0);
  assert.equal(keyToOption('B', 4), 1);
  assert.equal(keyToOption('d', 4), 3);
  assert.equal(keyToOption('e', 4), -1);
  assert.equal(keyToOption('5', 5), 4);
  assert.equal(keyToOption('f', 4), -1);
  assert.equal(keyToOption('ArrowRight', 4), -1);
});

test('a saved attempt keeps only what history needs and caps time at the limit', () => {
  const session = {
    id: 'a1',
    mode: 'exam',
    startedAt: 1_000,
    limitMs: 120 * 60_000,
    scenarios: [1, 2, 3, 4],
    settings: { label: 'Mock exam', feedback: 'end' },
  };
  const graded = {
    items: [
      { id: 'q1', order: [0, 1, 2, 3], choice: 0, flagged: true, checked: true, correct: true },
      { id: 'q2', order: [3, 2, 1, 0], choice: undefined, correct: false },
    ],
    correct: 1,
    total: 2,
    unanswered: 1,
    scaled: 550,
    passed: false,
    byDomain: { 1: { correct: 1, total: 2 } },
    byTask: {},
    byScenario: {},
  };
  const late = buildAttempt(session, graded, { edition: '2026', now: 1_000 + 3 * 3_600_000, timedOut: true });
  assert.equal(late.durationMs, 120 * 60_000);
  assert.equal(late.timedOut, true);
  assert.equal(late.edition, '2026');
  assert.equal(late.label, 'Mock exam');
  assert.deepEqual(late.items, [
    { id: 'q1', order: [0, 1, 2, 3], choice: 0, flagged: true, correct: true },
    { id: 'q2', order: [3, 2, 1, 0], choice: null, flagged: false, correct: false },
  ]);
  assert.equal(late.scaled, 550);
  assert.deepEqual(late.byDomain, graded.byDomain);

  const untimed = buildAttempt({ ...session, limitMs: null }, graded, { edition: '2026', now: 61_000 });
  assert.equal(untimed.durationMs, 60_000);
  assert.equal(untimed.timedOut, false);
  assert.ok(buildAttempt(session, graded, { edition: '2026' }).finishedAt >= 1_000);
});

test('a saved session resumes, expires or is dropped', () => {
  const byId = new Map([[s.id, s]]);
  const saved = { items: [{ id: s.id }], deadline: 5_000 };
  assert.equal(restoreState(saved, byId, 4_999), 'resume');
  assert.equal(restoreState(saved, byId, 5_000), 'expired');
  assert.equal(restoreState({ items: [{ id: s.id }], deadline: null }, byId, 9e12), 'resume');
  assert.equal(restoreState({ items: [{ id: 'gone' }] }, byId), null);
  assert.equal(restoreState({ items: [] }, byId), null);
  assert.equal(restoreState(null, byId), null);
  assert.equal(restoreState({ items: [{ id: s.id }], deadline: Date.now() + 60_000 }, byId), 'resume');
});
