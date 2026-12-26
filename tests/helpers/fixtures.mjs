// Shared test fixtures, namely the real blueprint, well-formed questions to vary
// one field at a time, a throwaway exam folder for the scripts, and a way to run
// a script as the command line does.

import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export const blueprint = () => JSON.parse(readFileSync(join(ROOT, 'exam', '2026', 'exam.json'), 'utf8'));

// The same blueprint for an edition whose exam includes multiple-response items.
export function multiBlueprint() {
  const bp = blueprint();
  bp.exam.multiResponse = { options: 5, select: 2 };
  for (const t of bp.tasks) t.multiTarget = 2;
  return bp;
}

// A single-answer question for task 1.1 that passes every validation rule.
// The options are close in length so no "longest option" warning fires.
export function single(over = {}) {
  return {
    id: 'claude-1.1-001',
    domain: 1,
    task: '1.1',
    scenario: 1,
    source: 'claude',
    stem: 'An agent keeps calling a tool that fails with the same error.\n\nWhich change stops the loop?',
    options: [
      'Return the error as a tool result',
      'Raise the token budget for the run',
      'Retry the same call without change',
      'Ask the user to restart the agent',
    ],
    answer: 0,
    explanation: 'Returning the error lets the model see it and change course.',
    rationale: ['', 'A bigger budget lets the loop run longer.', 'Retrying repeats the same failure.', 'Restarting loses the work done so far.'],
    reviewed: null,
    _file: '1.1.json',
    ...over,
  };
}

// A multiple-response question (five options, select two) that passes every rule.
export function multi(over = {}) {
  return {
    id: 'claude-1.1-002',
    domain: 1,
    task: '1.1',
    scenario: 3,
    source: 'claude',
    stem: 'A research coordinator loses findings between subagent calls.\n\nWhich changes keep the findings?',
    options: [
      'Pass prior findings in each prompt',
      'Lower the temperature on each call',
      'Store findings in a shared scratchpad',
      'Give every subagent the same name',
      'Run every subagent one after another',
    ],
    answer: [0, 2],
    explanation: 'Subagents share no memory, so findings must be passed in or stored where each can read them.',
    rationale: ['', 'Temperature does not carry state.', '', 'Names do not carry state.', 'Order does not carry state.'],
    reviewed: null,
    _file: '1.1.json',
    ...over,
  };
}

// A temporary exam folder holding one edition with the real blueprint and the
// given questions ({ '1.1': [...] }). Point EXAM_DIR at `dir` to use it.
export function tempExam({ edition = '2026', questions = {}, blueprint: bp } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ccarf-exam-'));
  mkdirSync(join(dir, edition, 'questions'), { recursive: true });
  if (bp) writeFileSync(join(dir, edition, 'exam.json'), JSON.stringify(bp));
  else cpSync(join(ROOT, 'exam', '2026', 'exam.json'), join(dir, edition, 'exam.json'));
  for (const [task, list] of Object.entries(questions)) {
    writeFileSync(join(dir, edition, 'questions', `${task}.json`), typeof list === 'string' ? list : JSON.stringify(list.map(({ _file, ...q }) => q)));
  }
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

// Runs a script under scripts/ as `node scripts/<name>` would, with extra environment variables.
// A script that has not finished after a minute is stopped, so a test fails rather than hangs.
export function runScript(name, args = [], env = {}) {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', name), ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, EDITION: '', ...env },
    timeout: 60_000,
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}
