import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildAttempt,
  checksEach,
  feedback,
  firstIndex,
  gridLabel,
  gridState,
  keyAction,
  keysHint,
  keyToOption,
  matchesReview,
  optionNote,
  optionsLabel,
  optionView,
  questionView,
  REVIEW_FILTERS,
  restoredNote,
  restoreSession,
  reviewNote,
  reviewStatus,
} from '../app/lib/session.js';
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

// Shown in reverse, so a letter on screen differs from the letter the question was written with.
const reversed = (q) => [...q.options.keys()].reverse();

test('only practice set to check each answer checks as it goes', () => {
  assert.equal(checksEach({ mode: 'practice', settings: { feedback: 'each' } }), true);
  assert.equal(checksEach({ mode: 'practice', settings: { feedback: 'end' } }), false);
  assert.equal(checksEach({ mode: 'exam', settings: { feedback: 'each' } }), false);
});

test('the question screen asks for a check until a practice answer is checked, then shows feedback', () => {
  const practice = { mode: 'practice', settings: { feedback: 'each' }, index: 0, items: [{}, {}, {}] };
  assert.deepEqual(questionView(practice, s, { choice: null }), { reveal: false, checkDue: true, canCheck: false, first: true, last: false });
  assert.deepEqual(questionView({ ...practice, index: 1 }, s, { choice: 2 }), { reveal: false, checkDue: true, canCheck: true, first: false, last: false });
  assert.deepEqual(questionView({ ...practice, index: 2 }, s, { choice: 2, checked: true }), {
    reveal: true,
    checkDue: false,
    canCheck: true,
    first: false,
    last: true,
  });
  const exam = { ...practice, mode: 'exam' };
  assert.deepEqual(questionView(exam, s, { choice: 2, checked: true }), { reveal: false, checkDue: false, canCheck: true, first: true, last: false });
  assert.equal(questionView(exam, s, { choice: null }).checkDue, false, 'an exam never asks for a check');
});

test('an option is marked only once feedback shows, and a wrong one gives its rationale in the letters shown', () => {
  const q = single({ rationale: ['Hidden, because this option is right.', '{A} beats {B}.', 'Retrying repeats the same failure.', ''] });
  const item = { order: reversed(q), choice: 1 };
  const view = (reveal) => item.order.map((_, pos) => optionView(q, item, pos, reveal));
  const opt = (letter, ci, chosen, mark, yours, why, verdict = '') => ({ letter, text: q.options[ci], chosen, mark, yours, why, verdict });
  assert.deepEqual(view(true), [
    opt('A', 3, false, '', false, ''),
    opt('B', 2, false, '', false, 'Retrying repeats the same failure.'),
    opt('C', 1, true, 'wrong', true, 'D beats C.', 'Your answer, incorrect'),
    opt('D', 0, false, 'right', false, '', 'Correct answer'),
  ]);
  assert.deepEqual(view(false), [
    opt('A', 3, false, '', false, ''),
    opt('B', 2, false, '', false, ''),
    opt('C', 1, true, '', false, ''),
    opt('D', 0, false, '', false, ''),
  ]);
});

test("a multiple-response option picked rightly is marked right and tagged as the candidate's", () => {
  const item = { order: [...m.options.keys()], choice: [2, 3] };
  const marks = item.order.map((_, pos) => optionView(m, item, pos, true)).map((o) => [o.mark, o.yours]);
  assert.deepEqual(marks, [
    ['right', false],
    ['', false],
    ['right', true],
    ['wrong', true],
    ['', false],
  ]);
});

test('each revealed option says in words whether it is correct and whether the candidate picked it', () => {
  const item = { order: [...m.options.keys()], choice: [2, 3] };
  const verdicts = (reveal) => item.order.map((_, pos) => optionView(m, item, pos, reveal).verdict);
  assert.deepEqual(verdicts(true), ['Correct answer', '', 'Your answer, correct', 'Your answer, incorrect', '']);
  assert.deepEqual(verdicts(false), ['', '', '', '', '']);
});

test('the navigator names each question with its state in words', () => {
  assert.equal(gridLabel({}, 1, 'right'), 'Question 1, answered, correct');
  assert.equal(gridLabel({ flagged: true }, 2, 'wrong'), 'Question 2, answered, incorrect, flagged');
  assert.equal(gridLabel({}, 3, 'answered'), 'Question 3, answered');
  assert.equal(gridLabel({}, 4, 'partial'), 'Question 4, incomplete');
  assert.equal(gridLabel({}, 5, ''), 'Question 5, unanswered');
});

test('the options say how many answers to choose', () => {
  assert.equal(optionsLabel(s), 'Choose one answer');
  assert.equal(optionsLabel(m), 'Choose two answers');
});

test('a multiple-response item notes a refusal just made on it, otherwise how many are selected', () => {
  const refusal = { id: m.id, text: 'You can select two.' };
  assert.equal(optionNote(m, { id: m.id, choice: [0] }, null), '1 of 2 selected.');
  assert.equal(optionNote(m, { id: m.id, choice: [0, 2] }, refusal), 'You can select two.');
  assert.equal(optionNote(m, { id: m.id, choice: null }, { ...refusal, id: 'another' }), '0 of 2 selected.');
  assert.equal(optionNote(s, { id: s.id, choice: 1 }, null), '');
});

test('feedback on a checked answer names the right letters as the candidate saw them', () => {
  const q = single({ explanation: '{A} is right, not {B}.' });
  const item = (choice) => ({ order: reversed(q), choice });
  assert.deepEqual(feedback(q, item(0)), { ok: true, heading: 'Correct.', explanation: 'D is right, not C.' });
  assert.deepEqual(feedback(q, item(1)), { ok: false, heading: 'Not quite. The answer is D.', explanation: 'D is right, not C.' });
  assert.equal(feedback(m, { order: reversed(m), choice: [0] }).heading, 'Not quite. The answers are C and E.');
});

test('the keyboard hint follows the number of options and the question type', () => {
  assert.equal(keysHint(s, { order: reversed(s) }), 'Keys: 1 to 4 or A to D choose, arrows move, F flags.');
  assert.equal(keysHint(m, { order: reversed(m) }), 'Keys: 1 to 5 or A to E select or clear an option, arrows move, F flags.');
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

test('a key chooses an option, flags, or moves, and arrows on an option are left to the browser', () => {
  assert.deepEqual(keyAction('2', 4, false), { act: 'choose', pos: 1 });
  assert.deepEqual(keyAction('D', 4, true), { act: 'choose', pos: 3 });
  assert.equal(keyAction('e', 4, false), null, 'no fifth option to choose');
  assert.deepEqual(keyAction('F', 4, false), { act: 'flag' });
  assert.deepEqual(keyAction('f', 4, true), { act: 'flag' }, 'F still flags once an answer has focus, as it does after a click');
  assert.deepEqual(keyAction('ArrowRight', 4, false), { act: 'move', delta: 1 });
  assert.deepEqual(keyAction('ArrowLeft', 4, false), { act: 'move', delta: -1 });
  assert.equal(keyAction('ArrowRight', 4, true), null);
  assert.equal(keyAction('ArrowUp', 4, false), null);
  assert.equal(keyAction('x', 4, false), null);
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
  const saved = { id: 'x', items: [{ id: s.id, choice: 1 }], index: 0, deadline: 5_000 };
  assert.deepEqual(restoreSession(saved, byId, 4_999), { session: saved, retired: 0, expired: false });
  assert.equal(restoreSession(saved, byId, 5_000).expired, true);
  assert.equal(restoreSession({ ...saved, deadline: null }, byId, 9e12).expired, false);
  assert.equal(restoreSession({ ...saved, deadline: Date.now() + 60_000 }, byId).expired, false);
  assert.deepEqual(restoreSession({ ...saved, items: [{ id: 'gone' }] }, byId, 4_999), { session: null, retired: 1, expired: false });
  assert.equal(restoreSession({ ...saved, items: [] }, byId), null);
  assert.equal(restoreSession(null, byId), null);
});

test('a restored session leaves out retired questions and keeps the candidate in place', () => {
  const byId = new Map(['a', 'b', 'c'].map((id) => [id, single({ id })]));
  const items = ['gone-1', 'a', 'gone-2', 'b', 'c', 'gone-3'].map((id) => ({ id, choice: null }));
  const at = (index) => {
    const { session, retired } = restoreSession({ items, index }, byId);
    assert.deepEqual([session.items.map((it) => it.id), retired], [['a', 'b', 'c'], 3]);
    return session.items[session.index].id;
  };
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(at), ['a', 'a', 'b', 'b', 'c', 'c']);
  assert.equal(items.length, 6, 'the saved session itself is not changed');
});

test('the notes about retired questions count them, and are empty when there are none', () => {
  const practice = { mode: 'practice' };
  assert.equal(restoredNote({ session: practice, retired: 0 }), '');
  assert.equal(
    restoredNote({ session: practice, retired: 1 }),
    '1 question has left the question bank since this session started, so the session and its score no longer include it.',
  );
  const two = '2 questions have left the question bank since this session started, so the session and its score no longer include them.';
  assert.equal(restoredNote({ session: practice, retired: 2 }), two);
  assert.equal(restoredNote({ session: { mode: 'exam' }, retired: 2 }), `${two} A shortened mock exam does not count towards your readiness.`);
  assert.equal(restoredNote({ session: { mode: 'exam' }, retired: 0 }), '');
  assert.equal(
    restoredNote({ session: null, retired: 2 }),
    'Its questions have all left the question bank since it started, so it cannot be resumed or scored.',
  );
  assert.equal(reviewNote(0), '');
  assert.equal(reviewNote(1), '1 question from this session has since left the question bank, so the review cannot show it. The score above is unchanged.');
  assert.equal(reviewNote(2), '2 questions from this session have since left the question bank, so the review cannot show them. The score above is unchanged.');
});
