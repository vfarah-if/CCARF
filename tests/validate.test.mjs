// One test per validation rule. Each starts from a question that passes,
// changes one field, and checks that exactly the expected message appears.
// Further tests pin what the blueprint decides and the order messages come
// out in, so the output stays the same however the rules are arranged.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadQuestions } from '../scripts/lib/bank.mjs';
import { validateBank } from '../scripts/validate.mjs';
import { blueprint, multi, multiBlueprint, single } from './helpers/fixtures.mjs';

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
  const { multiResponse, ...exam } = multiBlueprint().exam;
  assert.deepEqual(validateBank({ ...bp, exam }, [multi()]).errors, []);
});

test('the blueprint sets how many options each kind of question has, and how many answers to select', () => {
  const wider = { ...bp, exam: { ...bp.exam, options: 5, multiResponse: { options: 6, select: 3 } } };
  assert.deepEqual(strip(validateBank(wider, [single(), multi()]).errors), [
    'needs exactly 5 non-empty options',
    'needs exactly 6 non-empty options (multiple-response)',
  ]);
  const selectThree = { ...bp, exam: { ...bp.exam, multiResponse: { options: 5, select: 3 } } };
  assert.deepEqual(strip(validateBank(selectThree, [multi()]).errors), ['multiple-response answer must list exactly 3 indices']);
});

test('ids must be present and unique', () => {
  assert.deepEqual(run(single({ id: '' })).errors, ['1.1.json : missing id']);
  assert.deepEqual(run(single({ id: undefined })).errors, ['1.1.json (no id): missing id']);
  assert.deepEqual(errorsOf(single(), multi({ id: single().id })), ['duplicate id (also in 1.1.json)']);
});

test('every repeat of an id names the file of the first question that used it', () => {
  const first = single({ id: 'claude-x' });
  const second = single({ id: 'claude-x', task: '1.2', _file: '1.2.json', stem: 'A second stem about tools.' });
  const third = single({ id: 'claude-x', task: '1.3', _file: '1.3.json', stem: 'A third stem about prompts.' });
  assert.deepEqual(run(first, second, third).errors, [
    '1.2.json claude-x: duplicate id (also in 1.1.json)',
    '1.3.json claude-x: duplicate id (also in 1.1.json)',
  ]);
});

test('task, domain, file and scenario must agree with the blueprint', () => {
  assert.deepEqual(errorsOf(single({ task: '9.9' })), ['unknown task "9.9"']);
  assert.deepEqual(errorsOf(single({ domain: 2 })), ['domain 2 does not match task 1.1 (domain 1)']);
  assert.deepEqual(errorsOf(single({ _file: '1.2.json' })), ['belongs in 1.1.json']);
  assert.deepEqual(warningsOf(single({ scenario: 2 })), ['scenario 2 is not listed for task 1.1']);
  assert.deepEqual(errorsOf(single({ scenario: 9 })), ['unknown scenario "9"']);
});

test('an unknown task does not hide an unknown scenario', () => {
  assert.deepEqual(errorsOf(single({ task: '9.9', scenario: 9 })), ['unknown task "9.9"', 'unknown scenario "9"']);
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

test('a question with unusable options is left out of the duplicate-stem check and the longest-option rate', () => {
  // The second question repeats the first one's stem, which is not reported because the first was set aside.
  const r = run(single({ options: ['a', 'b', 'c'] }), single({ id: 'claude-1.1-002' }));
  assert.deepEqual(r.errors, ['1.1.json claude-1.1-001: needs exactly 4 non-empty options']);
  assert.equal(r.singles, 1);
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

test('a missing explanation is reported even when the rationale is also malformed', () => {
  assert.deepEqual(errorsOf(single({ explanation: '', rationale: null })), ['missing explanation', 'rationale must be an array of 4 strings']);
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

test('a rationale of the wrong length still has its letters checked', () => {
  assert.deepEqual(errorsOf(single({ rationale: ['', 'Option B is worse.', 'y'] })), [
    'rationale must be an array of 4 strings',
    'rationale[1] names an option by letter; options are shuffled, so use {A}-style placeholders or no letters',
  ]);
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

test('a correct option counts as the longest only when it is longer than every other option', () => {
  // The correct option ties with a wrong one at 33 characters.
  const tie = ['Return the error as a tool result', 'Raise the token budgets for a run', 'Retry the call', 'Restart the agent'];
  assert.deepEqual(run(single({ options: tie })), { errors: [], warnings: [], singles: 1, longestRate: 0 });
  // A wrong option is the single longest.
  const wrongLongest = ['Return the error as a tool result', 'Raise the token budget for every single run', 'Retry the call', 'Restart the agent'];
  assert.deepEqual(run(single({ options: wrongLongest })), { errors: [], warnings: [], singles: 1, longestRate: 0 });
});

test('correct multiple-response options that are both the longest are flagged', () => {
  const options = [
    'Pass every prior finding in each subagent prompt',
    'Lower temperature',
    'Store findings in a shared scratchpad file',
    'Rename subagents',
    'Run them in order',
  ];
  assert.deepEqual(warningsOf(multi({ options })), ['correct options are conspicuously the longest (mean 45 vs 17 chars)']);
});

test('correct multiple-response options that are the longest by less than a quarter are not flagged', () => {
  // The correct options average 33 characters and the wrong ones 28, so they are longer by under 25%.
  const options = [
    'Pass prior findings in each prompt',
    'Lower the temperature on runs',
    'Store findings in one scratchpad',
    'Give each subagent a new tag',
    'Run every subagent in order',
  ];
  assert.deepEqual(warningsOf(multi({ options })), []);
});

test('near-duplicate stems within a task are flagged', () => {
  const a = single({ id: 'claude-1.1-001', stem: 'An agent keeps calling a tool that fails with the same error every single time it runs today' });
  const b = single({ id: 'claude-1.1-002', stem: 'An agent keeps calling a tool that fails with the same error every single time it runs now' });
  assert.deepEqual(run(a, b).warnings, ['1.1: claude-1.1-001 and claude-1.1-002 look alike (similarity 0.88)']);
});

test('a question that breaks several rules lists its messages in rule order', () => {
  const stem = 'Why is Option A tempting when the tool keeps failing?';
  const earlier = single({ id: 'claude-1.1-009', stem });
  const broken = single({ domain: 2, scenario: 2, source: 'web', explanation: 'Option B fails here.', rationale: ['Right because', 'x', 'y', 'z'], stem });
  const r = run(earlier, broken);
  assert.deepEqual(strip(r.errors), [
    'domain 2 does not match task 1.1 (domain 1)',
    'source must be one of legris, claude',
    'rationale for a correct option must be empty (use explanation)',
    'explanation names an option by letter; options are shuffled, so use {A}-style placeholders or no letters',
    'same stem as claude-1.1-009',
  ]);
  assert.deepEqual(r.warnings, [
    '1.1.json claude-1.1-009: stem refers to an option by letter',
    '1.1.json claude-1.1-001: scenario 2 is not listed for task 1.1',
    '1.1.json claude-1.1-001: stem refers to an option by letter',
    '1.1: claude-1.1-009 and claude-1.1-001 look alike (similarity 1.00)',
  ]);
});

test('identity, placement, source, stem, options and answer messages come out in that order', () => {
  const earlier = single({ stem: 'A different question about tools.' });
  // Repeats the earlier id, and also has the wrong domain and source, a blank stem, repeated options and an answer past the end.
  const broken = single({ domain: 2, source: 'web', stem: '   ', options: ['Use a hook.', 'use a hook', 'Use a skill', 'Use a rule'], answer: 4 });
  assert.deepEqual(errorsOf(earlier, broken), [
    'duplicate id (also in 1.1.json)',
    'domain 2 does not match task 1.1 (domain 1)',
    'source must be one of legris, claude',
    'missing stem',
    'options are not distinct',
    'answer must be an option index',
  ]);
});

test('warnings about single questions come first, then near-duplicate stems, then the longest-option rate', () => {
  const options = [
    'Return the error to the model as a tool result so it can see what failed and adapt',
    'Raise the token budget',
    'Retry the same call',
    'Restart the agent',
  ];
  const a = single({ id: 'claude-1.1-001', options, stem: 'An agent keeps calling a tool that fails with the same error every single time it runs today' });
  const b = single({ id: 'claude-1.1-002', stem: 'An agent keeps calling a tool that fails with the same error every single time it runs now' });
  assert.deepEqual(run(a, b).warnings, [
    '1.1.json claude-1.1-001: correct option is conspicuously the longest (82 vs mean 19 chars)',
    '1.1: claude-1.1-001 and claude-1.1-002 look alike (similarity 0.88)',
    'correct option is the longest in 50% of questions (aim for 35% or less; chance is 25%)',
  ]);
});

test('the real question bank has no errors', () => {
  assert.deepEqual(validateBank(bp, loadQuestions('2026')).errors, []);
});

test('the 2026 edition is single-answer only, as guide v1.2 sets out', () => {
  const multiIds = loadQuestions('2026')
    .filter((q) => Array.isArray(q.answer))
    .map((q) => q.id);
  assert.deepEqual(multiIds, []);
  assert.equal(bp.exam.multiResponse, undefined);
  assert.deepEqual(
    bp.tasks.filter((t) => t.multiTarget).map((t) => t.id),
    [],
  );
});
