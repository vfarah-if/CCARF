#!/usr/bin/env node
// Checks an edition's question bank. Errors fail the run; warnings are advice
// (pass --strict to fail on them too). validateBank() holds every rule so the
// tests can check each one without touching the real bank.
import { pathToFileURL } from 'node:url';
import { resolveEdition, loadBlueprint, loadQuestions, normalise, shingles, jaccard } from './lib/bank.mjs';
import { RAW_LETTER_REF } from '../app/lib/text.js';
import { isMulti, answerList } from '../app/lib/question.js';

// Multiple-response items: the exam guide says each states how many to select; the option count is our convention.
const SELECT_IN_STEM = /\b(select|choose|pick)\s+(two|three|2|3)\b/i;
const SOURCES = new Set(['legris', 'claude']);
const isText = (s) => typeof s === 'string' && s.trim().length > 0;
const RAW_ANSWER_REF = /\b(?:answer|choice)\s+(?:is\s+)?[A-H]\b/;

// Takes the bank as loadQuestions returns it, each question with its _file,
// and returns { errors, warnings, singles, longestRate }.
export function validateBank(bp, bank) {
  const errors = [];
  const warnings = [];
  const tasks = new Map(bp.tasks.map((t) => [t.id, t]));
  const scenarios = new Set(bp.scenarios.map((s) => s.id));
  const nSingle = bp.exam.options;
  const multi = bp.exam.multiResponse || { options: 5, select: 2 };

  const ids = new Map();
  const stems = new Map();
  let longest = 0;
  let singles = 0;

  for (const q of bank) {
    const at = `${q._file} ${q.id ?? '(no id)'}`;
    const err = (m) => errors.push(`${at}: ${m}`);
    const warn = (m) => warnings.push(`${at}: ${m}`);

    if (!isText(q.id)) err('missing id');
    else if (ids.has(q.id)) err(`duplicate id (also in ${ids.get(q.id)})`);
    else ids.set(q.id, q._file);

    const t = tasks.get(q.task);
    if (!t) err(`unknown task "${q.task}"`);
    else {
      if (q.domain !== t.domain) err(`domain ${q.domain} does not match task ${q.task} (domain ${t.domain})`);
      if (q._file !== `${q.task}.json`) err(`belongs in ${q.task}.json`);
      if (!t.scenarios.includes(q.scenario)) warn(`scenario ${q.scenario} is not listed for task ${q.task}`);
    }
    if (!scenarios.has(q.scenario)) err(`unknown scenario "${q.scenario}"`);
    if (!SOURCES.has(q.source)) err(`source must be one of ${[...SOURCES].join(', ')}`);
    if (!isText(q.stem)) err('missing stem');

    const many = isMulti(q);
    const nOpt = many ? multi.options : nSingle;
    if (!Array.isArray(q.options) || q.options.length !== nOpt || !q.options.every(isText)) {
      err(`needs exactly ${nOpt} non-empty options${many ? ' (multiple-response)' : ''}`);
      continue;
    }
    if (new Set(q.options.map(normalise)).size !== nOpt) err('options are not distinct');
    if (many) {
      const a = q.answer;
      if (!a.every((i) => Number.isInteger(i) && i >= 0 && i < nOpt) || new Set(a).size !== a.length)
        err('answer must be distinct option indices');
      else if (a.length !== multi.select) err(`multiple-response answer must list exactly ${multi.select} indices`);
      else if (a.some((v, i) => i && v <= a[i - 1])) err('multiple-response answer must be sorted ascending');
      if (SELECT_IN_STEM.test(q.stem || '')) err('stem states the selection count; the app adds "Select two." itself');
    } else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= nOpt) err('answer must be an option index');
    const correctSet = new Set(answerList(q));

    if (!isText(q.explanation)) err('missing explanation');
    const rationale = Array.isArray(q.rationale) ? q.rationale : null;
    if (!rationale || rationale.length !== nOpt) err(`rationale must be an array of ${nOpt} strings`);
    else {
      if ([...correctSet].some((i) => isText(rationale[i]))) err('rationale for a correct option must be empty (use explanation)');
      if (q.source === 'claude' && rationale.some((r, i) => !correctSet.has(i) && !isText(r)))
        err('every wrong option needs a rationale');
    }

    for (const [field, text] of [['explanation', q.explanation], ...(rationale || []).map((r, i) => [`rationale[${i}]`, r])]) {
      if (RAW_LETTER_REF.test(text || '') || RAW_ANSWER_REF.test(text || ''))
        err(`${field} names an option by letter; options are shuffled, so use {A}-style placeholders or no letters`);
      for (const [, l] of String(text || '').matchAll(/\{([A-H])\}/g))
        if ('ABCDEFGH'.indexOf(l) >= nOpt) err(`${field} has placeholder {${l}} beyond ${nOpt} options`);
    }
    if (RAW_LETTER_REF.test(q.stem || '')) warn('stem refers to an option by letter');

    const key = normalise(q.stem || '');
    if (stems.has(key)) err(`same stem as ${stems.get(key)}`);
    else stems.set(key, q.id);

    const lens = q.options.map((o) => o.length);
    const max = Math.max(...lens);
    if (many) {
      const mean = (xs) => xs.reduce((s, l) => s + l, 0) / xs.length;
      const right = mean(lens.filter((_, i) => correctSet.has(i)));
      const wrong = mean(lens.filter((_, i) => !correctSet.has(i)));
      const topTwo = [...lens.keys()].sort((x, y) => lens[y] - lens[x]).slice(0, correctSet.size);
      if (topTwo.every((i) => correctSet.has(i)) && right > wrong * 1.25)
        warn(`correct options are conspicuously the longest (mean ${Math.round(right)} vs ${Math.round(wrong)} chars)`);
      continue;
    }
    singles++;
    if (lens[q.answer] === max && lens.filter((l) => l === max).length === 1) {
      longest++;
      const others = lens.filter((_, i) => i !== q.answer);
      const mean = others.reduce((s, l) => s + l, 0) / others.length;
      if (lens[q.answer] > mean * 1.4) warn(`correct option is conspicuously the longest (${lens[q.answer]} vs mean ${Math.round(mean)} chars)`);
    }
  }

  // Near-duplicate stems within a task.
  for (const t of bp.tasks) {
    const qs = bank.filter((q) => q.task === t.id).map((q) => ({ id: q.id, sh: shingles(q.stem || '') }));
    for (let i = 0; i < qs.length; i++)
      for (let j = i + 1; j < qs.length; j++) {
        const sim = jaccard(qs[i].sh, qs[j].sh);
        if (sim >= 0.55) warnings.push(`${t.id}: ${qs[i].id} and ${qs[j].id} look alike (similarity ${sim.toFixed(2)})`);
      }
  }

  const longestRate = singles ? longest / singles : 0;
  if (longestRate > 0.35)
    warnings.push(`correct option is the longest in ${Math.round(100 * longestRate)}% of questions (aim for 35% or less; chance is 25%)`);

  return { errors, warnings, singles, longestRate };
}

function main() {
  const strict = process.argv.includes('--strict');
  const edition = resolveEdition(process.argv.slice(2).find((a) => /^\d{4}$/.test(a)));
  const bp = loadBlueprint(edition);
  let bank;
  try {
    bank = loadQuestions(edition);
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }
  const { errors, warnings, singles, longestRate } = validateBank(bp, bank);
  for (const w of warnings) console.log(`! ${w}`);
  for (const e of errors) console.log(`✗ ${e}`);
  const fail = errors.length || (strict && warnings.length);
  console.log(
    `\n${fail ? '✗' : '✓'} exam/${edition}: ${bank.length} questions, ${errors.length} error(s), ${warnings.length} warning(s)` +
      ` (${bank.length - singles} multiple-response); correct option longest in ${Math.round(100 * longestRate)}% of single-answer questions`,
  );
  process.exit(fail ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
