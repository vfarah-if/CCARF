// One test per validation rule. Each starts from a question that passes,
// changes one field, and checks that exactly the expected message appears.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadQuestions } from '../scripts/lib/bank.mjs';
import { validateBank } from '../scripts/validate.mjs';
import { blueprint, multi, single } from './helpers/fixtures.mjs';

const bp = blueprint();
const run = (...bank) => validateBank(bp, bank);
// Messages without the "<file> <id>: " prefix.
const strip = (list) => list.map((m) => m.slice(m.indexOf(': ') + 2));
const errorsOf = (...bank) => strip(run(...bank).errors);
const warningsOf = (...bank) => strip(run(...bank).warnings);

test('well-formed single-answer and multiple-response questions pass cleanly', () => {
  assert.deepEqual(run(single(), multi()), { errors: [], warnings: [], singles: 1, longestRate: 0 });
});

test('the multiple-response format falls back to five options, select two', () => {
  const { multiResponse, ...exam } = bp.exam;
  assert.deepEqual(validateBank({ ...bp, exam }, [multi()]).errors, []);
});

test('ids must be present and unique', () => {
  assert.deepEqual(run(single({ id: '' })).errors, ['1.1.json : missing id']);
  assert.deepEqual(run(single({ id: undefined })).errors, ['1.1.json (no id): missing id']);
  assert.deepEqual(errorsOf(single(), multi({ id: single().id })), ['duplicate id (also in 1.1.json)']);
});

test('task, domain, file and scenario must agree with the blueprint', () => {
  assert.deepEqual(errorsOf(single({ task: '9.9' })), ['unknown task "9.9"']);
  assert.deepEqual(errorsOf(single({ domain: 2 })), ['domain 2 does not match task 1.1 (domain 1)']);
  assert.deepEqual(errorsOf(single({ _file: '1.2.json' })), ['belongs in 1.1.json']);
  assert.deepEqual(warningsOf(single({ scenario: 2 })), ['scenario 2 is not listed for task 1.1']);
  assert.deepEqual(errorsOf(single({ scenario: 9 })), ['unknown scenario "9"']);
});

test('source and stem are required', () => {
  assert.deepEqual(errorsOf(single({ source: 'web' })), ['source must be one of legris, claude']);
  assert.deepEqual(errorsOf(single({ stem: '   ' })), ['missing stem']);
});

test('the option count is checked first and stops the other option checks', () => {
  assert.deepEqual(errorsOf(single({ options: ['a', 'b', 'c'], explanation: '' })), ['needs exactly 4 non-empty options']);
  assert.deepEqual(errorsOf(single({ options: ['a', 'b', 'c', ''] })), ['needs exactly 4 non-empty options']);
  assert.deepEqual(errorsOf(multi({ options: single().options })), ['needs exactly 5 non-empty options (multiple-response)']);
  assert.deepEqual(errorsOf(single({ options: 'abcd' })), ['needs exactly 4 non-empty options']);
});

test('options must differ once case and punctuation are ignored', () => {
  const options = ['Use a hook.', 'use a hook', 'Use a skill', 'Use a rule'];
  assert.deepEqual(errorsOf(single({ options })), ['options are not distinct']);
});

// An imported question may leave rationale empty, which keeps these errors on their own.
const imported = { source: 'legris', rationale: ['', '', '', ''] };
const importedMulti = { source: 'legris', rationale: ['', '', '', '', ''] };

test('a single answer is an option index', () => {
  for (const answer of [4, -1, 1.5, '0']) assert.deepEqual(errorsOf(single({ answer, ...imported })), ['answer must be an option index'], String(answer));
});

test('an invalid answer also flags the options left without a reason', () => {
  assert.deepEqual(errorsOf(single({ answer: 4 })), ['answer must be an option index', 'every wrong option needs a rationale']);
});

test('a multiple-response answer lists two distinct indices in order, and the app states the count', () => {
  assert.deepEqual(errorsOf(multi({ answer: [0, 0], ...importedMulti })), ['answer must be distinct option indices']);
  assert.deepEqual(errorsOf(multi({ answer: [0, 7], ...importedMulti })), ['answer must be distinct option indices']);
  assert.deepEqual(errorsOf(multi({ answer: [0, 2, 3], rationale: ['', 'x', '', '', 'y'] })), ['multiple-response answer must list exactly 2 indices']);
  assert.deepEqual(errorsOf(multi({ answer: [2, 0] })), ['multiple-response answer must be sorted ascending']);
  assert.deepEqual(errorsOf(multi({ stem: 'Which changes keep findings? Select two.' })), [
    'stem states the selection count; the app adds "Select two." itself',
  ]);
});

test('explanations and rationale follow the shape rules', () => {
  assert.deepEqual(errorsOf(single({ explanation: '' })), ['missing explanation']);
  assert.deepEqual(errorsOf(single({ rationale: ['', 'x', 'y'] })), ['rationale must be an array of 4 strings']);
  assert.deepEqual(errorsOf(single({ rationale: null })), ['rationale must be an array of 4 strings']);
  assert.deepEqual(errorsOf(single({ rationale: ['Right because', 'x', 'y', 'z'] })), ['rationale for a correct option must be empty (use explanation)']);
  assert.deepEqual(errorsOf(single({ rationale: ['', 'x', '', 'z'] })), ['every wrong option needs a rationale']);
  assert.deepEqual(errorsOf(single({ source: 'legris', rationale: ['', '', '', ''] })), [], 'imported questions may leave rationale empty');
});

test('options are never named by a bare letter, because they are shuffled', () => {
  const letter = 'explanation names an option by letter; options are shuffled, so use {A}-style placeholders or no letters';
  assert.deepEqual(errorsOf(single({ explanation: 'Option B fails here.' })), [letter]);
  assert.deepEqual(errorsOf(single({ explanation: 'The answer is C.' })), [letter]);
  assert.deepEqual(errorsOf(single({ rationale: ['', 'Worse than (C).', 'y', 'z'] })), [letter.replace('explanation', 'rationale[1]')]);
  assert.deepEqual(errorsOf(single({ explanation: 'Unlike {B}, this works.' })), []);
});

test('placeholders cannot point past the last option', () => {
  assert.deepEqual(errorsOf(single({ explanation: 'Unlike {E}, this works.' })), ['explanation has placeholder {E} beyond 4 options']);
  assert.deepEqual(errorsOf(multi({ explanation: 'Unlike {E}, these work.' })), []);
});

test('a stem that names an option by letter is a warning', () => {
  assert.deepEqual(warningsOf(single({ stem: 'Why is Option A tempting here?' })), ['stem refers to an option by letter']);
});

test('two questions cannot share a stem', () => {
  assert.deepEqual(errorsOf(single(), single({ id: 'claude-1.1-009', stem: single().stem.toUpperCase() })), ['same stem as claude-1.1-001']);
});

test('a correct option that is conspicuously the longest is flagged', () => {
  const options = [
    'Return the error to the model as a tool result so it can see what failed and adapt',
    'Raise the token budget',
    'Retry the same call',
    'Restart the agent',
  ];
  const w = run(single({ options })).warnings;
  assert.equal(w[0], '1.1.json claude-1.1-001: correct option is conspicuously the longest (82 vs mean 19 chars)');
  assert.equal(w[1], 'correct option is the longest in 100% of questions (aim for 35% or less; chance is 25%)');
  // Longest but not by much, so it counts towards the rate without a warning of its own.
  const mild = run(
    single({
      options: [
        'Return the error as a tool result now',
        'Raise the token budget for the run',
        'Retry the same call without change',
        'Ask the user to restart the agent',
      ],
    }),
  );
  assert.equal(mild.longestRate, 1);
  assert.equal(mild.warnings.length, 1);
});

test('correct multiple-response options that are both the longest are flagged', () => {
  const options = [
    'Pass every prior finding in each subagent prompt',
    'Lower temperature',
    'Store findings in a shared scratchpad file',
    'Rename subagents',
    'Run them in order',
  ];
  assert.match(warningsOf(multi({ options }))[0], /^correct options are conspicuously the longest/);
});

test('near-duplicate stems within a task are flagged', () => {
  const a = single({ id: 'claude-1.1-001', stem: 'An agent keeps calling a tool that fails with the same error every single time it runs today' });
  const b = single({ id: 'claude-1.1-002', stem: 'An agent keeps calling a tool that fails with the same error every single time it runs now' });
  assert.deepEqual(run(a, b).warnings, ['1.1: claude-1.1-001 and claude-1.1-002 look alike (similarity 0.88)']);
});

test('the real question bank has no errors', () => {
  assert.deepEqual(validateBank(bp, loadQuestions('2026')).errors, []);
});
