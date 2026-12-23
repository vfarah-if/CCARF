import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerList, chosenList, countWord, isAnswered, isCorrect, selectCount, toggleChoice } from '../app/lib/question.js';
import { optionOrder, seeded, shuffle } from '../app/lib/random.js';
import { displayLetter, LETTERS, RAW_LETTER_REF, relabel } from '../app/lib/text.js';
import { multi, single } from './helpers/fixtures.mjs';

test('choices and answers read as lists whatever their shape', () => {
  assert.deepEqual(chosenList(undefined), []);
  assert.deepEqual(chosenList(null), []);
  assert.deepEqual(chosenList(0), [0]);
  assert.deepEqual(chosenList([1, 3]), [1, 3]);
  assert.deepEqual(answerList(single()), [0]);
  assert.deepEqual(answerList(multi()), [0, 2]);
  assert.equal(selectCount(single()), 1);
  assert.equal(selectCount(multi()), 2);
});

test('selection counts are spelt out up to five', () => {
  assert.equal(countWord(2), 'two');
  assert.equal(countWord(5), 'five');
  assert.equal(countWord(7), '7');
});

test('a missing question is never correct, and a single answer needs exactly one pick', () => {
  assert.equal(isCorrect(undefined, 0), false);
  assert.equal(isCorrect(null, [0, 2]), false);
  assert.equal(isAnswered(single(), [0, 1]), false);
  assert.equal(isCorrect(single(), 0), true);
});

test('toggling a single-answer item replaces nothing and refuses a second pick', () => {
  const q = single();
  assert.deepEqual(toggleChoice(q, null, 2), { choice: [2], refused: false });
  assert.equal(toggleChoice(q, [2], 1).refused, true);
});

test('letters fall back to the stored order when no shuffle is known', () => {
  assert.equal(LETTERS, 'ABCDEFGH');
  assert.equal(displayLetter(1), 'B');
  assert.equal(displayLetter(3, [2, 0, 1]), 'D', 'an index missing from the order keeps its own letter');
  assert.equal(relabel('See {B} and {E}.'), 'See B and E.');
  assert.equal(relabel(null), '');
  assert.equal(relabel(undefined, [1, 0]), '');
});

test('raw letter references are caught but placeholders and words are not', () => {
  for (const bad of ['Option B is wrong', 'Options C and D', 'as in (A).', 'see (E)']) assert.match(bad, RAW_LETTER_REF, bad);
  for (const fine of ['Option {B} is wrong', 'the (API) call', 'Optional Behaviour', '(Day one)']) assert.doesNotMatch(fine, RAW_LETTER_REF, fine);
});

test('the seeded source is repeatable and stays in [0, 1)', () => {
  const a = seeded(9);
  const b = seeded(9);
  const xs = Array.from({ length: 200 }, () => a());
  assert.deepEqual(
    xs.slice(0, 5),
    Array.from({ length: 5 }, () => b()),
  );
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('shuffles keep every element, with or without a seed', () => {
  const list = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual([...shuffle(list)].sort(), list);
  assert.deepEqual(list, ['a', 'b', 'c', 'd', 'e'], 'the input is not changed');
  assert.deepEqual([...optionOrder(5)].sort(), [0, 1, 2, 3, 4]);
  assert.deepEqual(shuffle([]), []);
});
