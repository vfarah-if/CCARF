#!/usr/bin/env node

// Draws questions for the terminal exam skill, shuffled exactly as the web app does,
// and prints them as JSON with letters already mapped to the displayed order.
//
//   node scripts/pick.mjs                     20 random questions from every domain
//   node scripts/pick.mjs --count 10 --domain 2,4
//   node scripts/pick.mjs --task 1.5 --scenario 6
//   node scripts/pick.mjs --exam              a full mock (60 questions, 4 scenarios)
//   node scripts/pick.mjs --kind multi        only multiple-response items (or single)
//   node scripts/pick.mjs --seed 42           repeatable draw

import { answerList, isMulti } from '../app/lib/question.js';
import { seeded } from '../app/lib/random.js';
import { buildExam, buildPractice } from '../app/lib/select.js';
import { LETTERS, relabel } from '../app/lib/text.js';
import { loadBlueprint, loadQuestions } from './lib/bank.mjs';
import { editionOrExit } from './lib/cli.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const list = (name, cast = String) => (value(name) || '').split(',').filter(Boolean).map(cast);

const edition = editionOrExit(value('edition'));
const bp = loadBlueprint(edition);
const bank = loadQuestions(edition);
const byId = new Map(bank.map((q) => [q.id, q]));
const seed = value('seed');
const rng = seed ? seeded(Number(seed)) : Math.random;

const { items } = flag('exam')
  ? buildExam(bank, bp, { rng })
  : buildPractice(bank, {
      rng,
      count: Number(value('count') || 20),
      domains: list('domain', Number),
      tasks: list('task'),
      scenarios: list('scenario', Number),
      kind: value('kind') || 'all',
    });

if (!items.length) {
  console.error('No questions match those filters.');
  process.exit(1);
}

const scenarioName = new Map(bp.scenarios.map((s) => [s.id, s.name]));
const questions = items.map((item, i) => {
  const q = byId.get(item.id);
  const shown = item.order.map((canonical) => q.options[canonical]);
  return {
    n: i + 1,
    id: q.id,
    domain: q.domain,
    task: q.task,
    scenario: scenarioName.get(q.scenario),
    type: isMulti(q) ? 'multi' : 'single',
    select: answerList(q).length,
    stem: q.stem,
    options: Object.fromEntries(shown.map((text, pos) => [LETTERS[pos], text])),
    answer: answerList(q)
      .map((ci) => LETTERS[item.order.indexOf(ci)])
      .sort(),
    explanation: relabel(q.explanation, item.order),
    whyWrong: Object.fromEntries(
      item.order.map((canonical, pos) => [LETTERS[pos], relabel(q.rationale?.[canonical] || '', item.order)]).filter(([, text]) => text),
    ),
  };
});

console.log(
  JSON.stringify(
    {
      edition,
      exam: bp.exam,
      domains: bp.domains.map((d) => ({ id: d.id, name: d.name, weight: d.weight })),
      scenarios: flag('exam') ? [...new Set(items.map((it) => byId.get(it.id).scenario))].map((id) => bp.scenarios.find((s) => s.id === id)) : undefined,
      questions,
    },
    null,
    1,
  ),
);
