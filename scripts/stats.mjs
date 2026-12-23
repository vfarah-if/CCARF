#!/usr/bin/env node
// Coverage report for an edition. --gaps lists what is still needed per task
// and scenario (the work list for writing new questions); --json prints it as JSON.
import { plural } from '../app/lib/format.js';
import { loadBlueprint, loadQuestions } from './lib/bank.mjs';
import { editionOrExit, isMain } from './lib/cli.mjs';

const isMulti = (q) => Array.isArray(q.answer);

// Slots are handed out one at a time, round-robin across tasks, so scenario
// totals stay balanced. Each slot goes to the scenario with the largest
// deficit, nudged towards the task's preferred (earlier listed) scenarios and
// away from scenarios the task has already been given, so each task stays varied.
// Task targets count single-answer questions; multiple-response ones have their own `multiTarget`.
export function gaps(bp, bank) {
  const count = (pred) => bank.filter(pred).length;
  const countSingle = (pred) => bank.filter((q) => !isMulti(q) && pred(q)).length;
  const targetPerScenario = bp.bank.targetPerScenario;
  const scen = Object.fromEntries(bp.scenarios.map((s) => [s.id, count((q) => q.scenario === s.id)]));
  const out = Object.fromEntries(
    bp.tasks.map((t) => {
      const have = Object.fromEntries(t.scenarios.map((s) => [s, count((q) => q.task === t.id && q.scenario === s)]));
      return [t.id, { need: Math.max(0, t.target - countSingle((q) => q.task === t.id)), left: 0, have, byScenario: {} }];
    }),
  );
  for (const o of Object.values(out)) o.left = o.need;
  while (Object.values(out).some((o) => o.left > 0)) {
    for (const t of bp.tasks) {
      const o = out[t.id];
      if (o.left <= 0) continue;
      const score = (s, i) => targetPerScenario - scen[s] - 3 * (o.have[s] + (o.byScenario[s] || 0)) + 2 * (t.scenarios.length - i);
      const [s] = t.scenarios.map((s, i) => [s, score(s, i)]).sort((a, b) => b[1] - a[1])[0];
      o.byScenario[s] = (o.byScenario[s] || 0) + 1;
      scen[s]++;
      o.left--;
    }
  }
  return Object.fromEntries(
    bp.tasks.map((t) => [
      t.id,
      {
        need: out[t.id].need,
        byScenario: out[t.id].byScenario,
        multiNeed: Math.max(0, (t.multiTarget || 0) - count((q) => isMulti(q) && q.task === t.id)),
      },
    ]),
  );
}

const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);

function printGaps(bp, bank, edition, json) {
  const g = gaps(bp, bank);
  if (json) {
    console.log(JSON.stringify(g, null, 2));
    return;
  }
  console.log(`Questions still needed in exam/${edition} (task: total, then by scenario)\n`);
  let sum = 0;
  for (const t of bp.tasks) {
    const { need, byScenario } = g[t.id];
    sum += need;
    if (need)
      console.log(
        `  ${t.id}  ${lpad(need, 3)}   ${Object.entries(byScenario)
          .map(([s, n]) => `S${s}×${n}`)
          .join('  ')}   ${t.title}`,
      );
  }
  console.log(`\n  ${sum} in total`);
  const multi = bp.tasks.filter((t) => g[t.id].multiNeed);
  if (multi.length) {
    const { options, select } = bp.exam.multiResponse || { options: 5, select: 2 };
    console.log(`\nMultiple-response questions still needed (${options} options, select ${select}; any listed scenario)\n`);
    for (const t of multi) console.log(`  ${t.id}  ${lpad(g[t.id].multiNeed, 3)}   S${t.scenarios.join('/S')}   ${t.title}`);
    console.log(`\n  ${multi.reduce((s, t) => s + g[t.id].multiNeed, 0)} in total`);
  }
}

function printStats(bp, bank, edition) {
  const count = (pred) => bank.filter(pred).length;
  const per = bp.exam.questionsPerScenario;
  console.log(`exam/${edition}: ${plural(bank.length, 'question')} (${bp.title})\n`);

  console.log('Domain                                    have  target  share  weight');
  for (const d of bp.domains) {
    const have = count((q) => q.domain === d.id);
    const target = bp.tasks.filter((t) => t.domain === d.id).reduce((s, t) => s + t.target, 0);
    console.log(
      `  ${pad(`D${d.id} ${d.name}`, 40)}${lpad(have, 4)}${lpad(target, 8)}${lpad(`${Math.round((100 * have) / bank.length || 0)}%`, 7)}${lpad(`${d.weight}%`, 8)}`,
    );
  }

  console.log('\nScenario                                  have  target  15-question blocks');
  let blocks = 0;
  for (const s of bp.scenarios) {
    const have = count((q) => q.scenario === s.id);
    blocks += Math.floor(have / per);
    console.log(`  ${pad(`S${s.id} ${s.name}`, 40)}${lpad(have, 4)}${lpad(bp.bank.targetPerScenario, 8)}${lpad(Math.floor(have / per), 8)}`);
  }

  console.log('\nTask   have  target   by scenario');
  for (const t of bp.tasks) {
    const have = count((q) => q.task === t.id);
    const by = t.scenarios.map((s) => `S${s}:${count((q) => q.task === t.id && q.scenario === s)}`).join(' ');
    console.log(`  ${t.id}${lpad(have, 6)}${lpad(t.target, 8)}   ${by}`);
  }

  const sources = [...new Set(bank.map((q) => q.source))].map((s) => `${s} ${count((q) => q.source === s)}`).join(', ');
  const reviewed = count((q) => q.reviewed);
  console.log(`\nSources: ${sources}. Reviewed: ${reviewed}/${bank.length}.`);
  console.log(
    `Unique full mocks without repeating a question: about ${Math.floor(blocks / bp.exam.scenariosPerExam)} ` +
      `(${blocks} blocks of ${per}, ${bp.exam.scenariosPerExam} per mock).`,
  );
}

function main() {
  const args = process.argv.slice(2);
  const edition = editionOrExit(args.find((a) => /^\d{4}$/.test(a)));
  const bp = loadBlueprint(edition);
  const bank = loadQuestions(edition);
  if (args.includes('--gaps')) printGaps(bp, bank, edition, args.includes('--json'));
  else printStats(bp, bank, edition);
}

if (isMain(import.meta.url)) main();
