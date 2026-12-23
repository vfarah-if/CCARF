// The browser tests merge Chrome's coverage snapshots before Node reads them.
// A merge that over-counts would make the coverage gate meaningless, so these
// tests pin down that it never reports a block as run unless a run reached it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeScripts } from './e2e/chrome.mjs';

// A function over offsets 0-100 holding two blocks: 10-20 and 30-40.
const fn = (count, blocks = [], isBlockCoverage = true) => ({
  functionName: 'f',
  isBlockCoverage,
  ranges: [{ startOffset: 0, endOffset: 100, count }, ...blocks.map(([startOffset, endOffset, c]) => ({ startOffset, endOffset, count: c }))],
});
const script = (url, ...functions) => ({ scriptId: '1', url, functions });
const merged = (...snapshots) => mergeScripts(snapshots)[0].functions[0].ranges;

test('a block one run skipped and another ran counts as run', () => {
  // The first run skipped block 10-20; the second ran it (so V8 does not list it) but skipped 30-40.
  const ranges = merged(script('a.js', fn(1, [[10, 20, 0]])), script('a.js', fn(1, [[30, 40, 0]])));
  assert.deepEqual(ranges, [
    { startOffset: 0, endOffset: 100, count: 2 },
    { startOffset: 10, endOffset: 20, count: 1 },
    { startOffset: 30, endOffset: 40, count: 1 },
  ]);
});

test('a block no run reached stays uncovered', () => {
  const ranges = merged(script('a.js', fn(3, [[10, 20, 0]])), script('a.js', fn(0)), script('a.js', fn(2, [[10, 20, 0]])));
  assert.deepEqual(ranges, [
    { startOffset: 0, endOffset: 100, count: 5 },
    { startOffset: 10, endOffset: 20, count: 0 },
  ]);
});

test('a run without block detail cannot mark a block as run', () => {
  const ranges = merged(script('a.js', fn(1, [[10, 20, 0]])), script('a.js', fn(5, [], false)));
  assert.deepEqual(ranges, [
    { startOffset: 0, endOffset: 100, count: 1 },
    { startOffset: 10, endOffset: 20, count: 0 },
  ]);
});

test('runs that all lack block detail add up their call counts', () => {
  assert.deepEqual(merged(script('a.js', fn(2, [], false)), script('a.js', fn(3, [], false))), [{ startOffset: 0, endOffset: 100, count: 5 }]);
});

test('neighbouring pieces with the same count join, and blocks matching the function are dropped', () => {
  const ranges = merged(
    script(
      'a.js',
      fn(4, [
        [10, 20, 0],
        [20, 30, 0],
        [50, 60, 4],
      ]),
    ),
  );
  assert.deepEqual(ranges, [
    { startOffset: 0, endOffset: 100, count: 4 },
    { startOffset: 10, endOffset: 30, count: 0 },
  ]);
});

test('scripts stay apart and functions are listed outer first', () => {
  const inner = { functionName: 'g', isBlockCoverage: true, ranges: [{ startOffset: 50, endOffset: 60, count: 1 }] };
  const result = mergeScripts([script('a.js', inner, fn(1)), script('b.js', fn(7))]);
  assert.deepEqual(
    result.map((s) => s.url),
    ['a.js', 'b.js'],
  );
  assert.deepEqual(
    result[0].functions.map((f) => f.functionName),
    ['f', 'g'],
  );
  assert.equal(result[1].functions[0].ranges[0].count, 7);
});
