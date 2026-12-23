import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerLetters, esc, fmtClock, fmtDate, fmtDur, joinAnd, noun, paras, plural, rich, stemHtml } from '../app/lib/format.js';
import { multi, single } from './helpers/fixtures.mjs';

test('escaping covers every character that could open markup', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(42), '42');
});

test('backticks become code, and code is escaped too', () => {
  assert.equal(rich('Use `stop_reason` here'), 'Use <code>stop_reason</code> here');
  assert.equal(rich('`<b>`'), '<code>&lt;b&gt;</code>');
  assert.equal(rich('no code'), 'no code');
});

test('blank lines split paragraphs and single line breaks are kept', () => {
  assert.equal(paras('One\ntwo\n\nThree'), '<p>One<br>two</p><p>Three</p>');
  assert.equal(paras(null), '<p></p>');
});

test('the countdown shows minutes and seconds, adds hours when needed and never goes negative', () => {
  assert.equal(fmtClock(0), '0:00');
  assert.equal(fmtClock(-5000), '0:00');
  assert.equal(fmtClock(999), '0:01');
  assert.equal(fmtClock(61_000), '1:01');
  assert.equal(fmtClock(3_723_000), '1:02:03');
});

test('durations round to whole minutes, at least one', () => {
  assert.equal(fmtDur(0), '1 min');
  assert.equal(fmtDur(12 * 60_000), '12 min');
  assert.equal(fmtDur(65 * 60_000), '1 h 5 min');
});

test('dates read day, short month, year and time in UK style', () => {
  // Midday UTC stays on the 22nd, 23rd or 24th in every time zone.
  assert.match(fmtDate(Date.UTC(2026, 11, 23, 12)), /^2[234] Dec 2026, \d{2}:\d{2}$/);
});

test('plurals and lists read naturally', () => {
  assert.equal(plural(1, 'question'), '1 question');
  assert.equal(plural(0, 'question'), '0 questions');
  assert.equal(plural(2, 'matching question'), '2 matching questions');
  assert.deepEqual([noun(1, 'question'), noun(0, 'question'), noun(2, 'question')], ['question', 'questions', 'questions']);
  assert.equal(joinAnd([]), '');
  assert.equal(joinAnd(['A']), 'A');
  assert.equal(joinAnd(['A', 'B']), 'A and B');
  assert.equal(joinAnd(['A', 'B', 'C']), 'A, B and C');
});

test('answer letters follow the order the candidate saw', () => {
  assert.equal(answerLetters(single()), 'A');
  assert.equal(answerLetters(single(), [3, 2, 1, 0]), 'D');
  assert.equal(answerLetters(multi()), 'A and C');
  assert.equal(answerLetters(multi(), [4, 3, 2, 1, 0]), 'C and E');
});

test('a multiple-response stem says how many to select', () => {
  assert.equal(stemHtml(single({ stem: 'Why?' })), '<p>Why?</p>');
  assert.equal(stemHtml(multi({ stem: 'Why?' })), '<p>Why?</p><p class="select-n"><strong>Select two.</strong></p>');
});
