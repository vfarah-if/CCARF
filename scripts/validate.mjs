#!/usr/bin/env node
// Checks an edition's question bank. Errors fail the run; warnings are advice
// (pass --strict to fail on them too). validateBank() runs every rule, each a
// small function below, so the tests can check each one without touching the real bank.
import { plural } from '../app/lib/format.js';
import { answerList, isMulti } from '../app/lib/question.js';
import { LETTERS, RAW_LETTER_REF } from '../app/lib/text.js';
import { jaccard, loadBlueprint, loadQuestions, normalise, shingles } from './lib/bank.mjs';
import { editionOrExit, isMain } from './lib/cli.mjs';

// Multiple-response items: dropped from the exam in guide v1.2, but still checked for editions whose blueprint includes them.
const SELECT_IN_STEM = /\b(select|choose|pick)\s+(two|three|2|3)\b/i;
const SOURCES = new Set(['legris', 'claude']);
const isText = (s) => typeof s === 'string' && s.trim().length > 0;
const RAW_ANSWER_REF = /\b(?:answer|choice)\s+(?:is\s+)?[A-H]\b/;
const PLACEHOLDER = /\{([A-H])\}/g;
const mean = (xs) => xs.reduce((s, l) => s + l, 0) / xs.length;

// Takes the bank as loadQuestions returns it, each question with its _file,
// and returns { errors, warnings, singles, longestRate }.
export function validateBank(bp, bank) {
  const errors = [];
  const warnings = [];
  const rules = bankRules(bp);
  // What earlier questions leave behind: ids and stems for the duplicate checks, and the counts behind longestRate.
  const tally = { ids: new Map(), stems: new Map(), singles: 0, longest: 0 };

  for (const q of bank) {
    const at = `${q._file} ${q.id ?? '(no id)'}`;
    const report = { err: (m) => errors.push(`${at}: ${m}`), warn: (m) => warnings.push(`${at}: ${m}`) };
    checkQuestion(q, rules, tally, report);
  }
  warnings.push(...nearDuplicateStems(bp.tasks, bank));

  const { singles, longest } = tally;
  const longestRate = singles ? longest / singles : 0;
  if (longestRate > 0.35) warnings.push(`correct option is the longest in ${Math.round(100 * longestRate)}% of questions (aim for 35% or less; chance is 25%)`);

  return { errors, warnings, singles, longestRate };
}

// The blueprint's tasks, scenarios and option counts, looked up once for the whole bank.
function bankRules(bp) {
  return {
    tasks: new Map(bp.tasks.map((t) => [t.id, t])),
    scenarios: new Set(bp.scenarios.map((s) => s.id)),
    nSingle: bp.exam.options,
    multi: bp.exam.multiResponse || { options: 5, select: 2 },
  };
}

// Runs the rules on one question in a fixed order, so its messages always come out the same way.
// A question without a usable set of options stops there, because the later rules index into them.
function checkQuestion(q, rules, tally, report) {
  const many = isMulti(q);
  const nOpt = many ? rules.multi.options : rules.nSingle;
  checkId(q, tally.ids, report);
  checkPlacement(q, rules, report);
  checkSourceAndStem(q, report);
  if (!checkOptions(q, nOpt, many, report)) return;

  if (many) checkMultiAnswer(q, nOpt, rules.multi.select, report);
  else checkSingleAnswer(q, nOpt, report);
  const correct = new Set(answerList(q));
  checkRationale(q, nOpt, correct, report);
  checkLetterRefs(q, nOpt, report);
  checkStem(q, tally.stems, report);

  if (many) checkMultiLengths(q, correct, report);
  else {
    tally.singles++;
    if (correctIsLongest(q, report)) tally.longest++;
  }
}

function checkId(q, ids, report) {
  if (!isText(q.id)) report.err('missing id');
  else if (ids.has(q.id)) report.err(`duplicate id (also in ${ids.get(q.id)})`);
  else ids.set(q.id, q._file);
}

// The task decides the domain and the file a question belongs in, and which scenarios suit it.
function checkPlacement(q, rules, report) {
  const t = rules.tasks.get(q.task);
  if (!t) report.err(`unknown task "${q.task}"`);
  else {
    if (q.domain !== t.domain) report.err(`domain ${q.domain} does not match task ${q.task} (domain ${t.domain})`);
    if (q._file !== `${q.task}.json`) report.err(`belongs in ${q.task}.json`);
    if (!t.scenarios.includes(q.scenario)) report.warn(`scenario ${q.scenario} is not listed for task ${q.task}`);
  }
  if (!rules.scenarios.has(q.scenario)) report.err(`unknown scenario "${q.scenario}"`);
}

function checkSourceAndStem(q, report) {
  if (!SOURCES.has(q.source)) report.err(`source must be one of ${[...SOURCES].join(', ')}`);
  if (!isText(q.stem)) report.err('missing stem');
}

// Returns false when the options are missing, the wrong number or blank, so the caller stops checking the question.
function checkOptions(q, nOpt, many, report) {
  if (!Array.isArray(q.options) || q.options.length !== nOpt || !q.options.every(isText)) {
    report.err(`needs exactly ${nOpt} non-empty options${many ? ' (multiple-response)' : ''}`);
    return false;
  }
  if (new Set(q.options.map(normalise)).size !== nOpt) report.err('options are not distinct');
  return true;
}

function checkSingleAnswer(q, nOpt, report) {
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= nOpt) report.err('answer must be an option index');
}

// A multiple-response answer lists distinct indices in ascending order, as many as the exam asks for,
// and the stem leaves the "Select two." to the app.
function checkMultiAnswer(q, nOpt, select, report) {
  const a = q.answer;
  if (!a.every((i) => Number.isInteger(i) && i >= 0 && i < nOpt) || new Set(a).size !== a.length) report.err('answer must be distinct option indices');
  else if (a.length !== select) report.err(`multiple-response answer must list exactly ${select} indices`);
  else if (a.some((v, i) => i && v <= a[i - 1])) report.err('multiple-response answer must be sorted ascending');
  if (SELECT_IN_STEM.test(q.stem || '')) report.err('stem states the selection count; the app adds "Select two." itself');
}

// The explanation covers the correct options, so their rationale stays empty, and a question
// written with Claude gives every wrong option a rationale.
function checkRationale(q, nOpt, correct, report) {
  if (!isText(q.explanation)) report.err('missing explanation');
  const rationale = q.rationale;
  if (!Array.isArray(rationale) || rationale.length !== nOpt) {
    report.err(`rationale must be an array of ${nOpt} strings`);
    return;
  }
  if ([...correct].some((i) => isText(rationale[i]))) report.err('rationale for a correct option must be empty (use explanation)');
  if (q.source === 'claude' && rationale.some((r, i) => !correct.has(i) && !isText(r))) report.err('every wrong option needs a rationale');
}

// Options are shuffled, so the explanation and rationale name them only through {A}-style
// placeholders, and only placeholders for options the question has.
function checkLetterRefs(q, nOpt, report) {
  checkLetters('explanation', q.explanation, nOpt, report);
  if (!Array.isArray(q.rationale)) return;
  for (const [i, r] of q.rationale.entries()) checkLetters(`rationale[${i}]`, r, nOpt, report);
}

function checkLetters(field, value, nOpt, report) {
  const text = String(value || '');
  if (RAW_LETTER_REF.test(text) || RAW_ANSWER_REF.test(text))
    report.err(`${field} names an option by letter; options are shuffled, so use {A}-style placeholders or no letters`);
  for (const [, l] of text.matchAll(PLACEHOLDER)) if (LETTERS.indexOf(l) >= nOpt) report.err(`${field} has placeholder {${l}} beyond ${nOpt} options`);
}

// Warns on a stem that names an option by letter, and rejects a stem another question already uses.
function checkStem(q, stems, report) {
  const stem = q.stem || '';
  if (RAW_LETTER_REF.test(stem)) report.warn('stem refers to an option by letter');
  const key = normalise(stem);
  if (stems.has(key)) report.err(`same stem as ${stems.get(key)}`);
  else stems.set(key, q.id);
}

// Warns when the correct options of a multiple-response item are also its longest, by a clear margin.
function checkMultiLengths(q, correct, report) {
  const lens = q.options.map((o) => o.length);
  const right = mean(lens.filter((_, i) => correct.has(i)));
  const wrong = mean(lens.filter((_, i) => !correct.has(i)));
  const longestFirst = [...lens.keys()].sort((x, y) => lens[y] - lens[x]).slice(0, correct.size);
  if (longestFirst.every((i) => correct.has(i)) && right > wrong * 1.25)
    report.warn(`correct options are conspicuously the longest (mean ${Math.round(right)} vs ${Math.round(wrong)} chars)`);
}

// Returns whether the correct option of a single-answer item is its one longest option,
// and warns when it is longer than the others by a clear margin.
function correctIsLongest(q, report) {
  const lens = q.options.map((o) => o.length);
  const max = Math.max(...lens);
  if (lens[q.answer] !== max || lens.filter((l) => l === max).length !== 1) return false;
  const others = mean(lens.filter((_, i) => i !== q.answer));
  if (lens[q.answer] > others * 1.4) report.warn(`correct option is conspicuously the longest (${lens[q.answer]} vs mean ${Math.round(others)} chars)`);
  return true;
}

// Within each task, the pairs of stems that share most of their wording.
function nearDuplicateStems(tasks, bank) {
  const found = [];
  for (const t of tasks) {
    const qs = bank.filter((q) => q.task === t.id).map((q) => ({ id: q.id, sh: shingles(q.stem || '') }));
    for (let i = 0; i < qs.length; i++)
      for (let j = i + 1; j < qs.length; j++) {
        const sim = jaccard(qs[i].sh, qs[j].sh);
        if (sim >= 0.55) found.push(`${t.id}: ${qs[i].id} and ${qs[j].id} look alike (similarity ${sim.toFixed(2)})`);
      }
  }
  return found;
}

function main() {
  const strict = process.argv.includes('--strict');
  const edition = editionOrExit(process.argv.slice(2).find((a) => /^\d{4}$/.test(a)));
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
    `\n${fail ? '✗' : '✓'} exam/${edition}: ${plural(bank.length, 'question')}, ${errors.length} error(s), ${warnings.length} warning(s)` +
      ` (${bank.length - singles} multiple-response); correct option longest in ${Math.round(100 * longestRate)}% of single-answer questions`,
  );
  process.exit(fail ? 1 : 0);
}

if (isMain(import.meta.url)) main();
