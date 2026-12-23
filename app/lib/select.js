// Question selection for exam and practice sessions.

import { isMulti } from './question.js';
import { optionOrder, shuffle } from './random.js';

// Largest-remainder split of n questions across domains by weight.
export function domainTargets(blueprint, n) {
  const total = blueprint.domains.reduce((s, d) => s + d.weight, 0);
  const raw = blueprint.domains.map((d) => ({ id: d.id, exact: (n * d.weight) / total }));
  const out = Object.fromEntries(raw.map((r) => [r.id, Math.floor(r.exact)]));
  let left = n - Object.values(out).reduce((s, v) => s + v, 0);
  for (const r of [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    if (left-- <= 0) break;
    out[r.id]++;
  }
  return out;
}

function groupBy(list, key) {
  const m = new Map();
  for (const x of list) {
    if (!m.has(x[key])) m.set(x[key], []);
    m.get(x[key]).push(x);
  }
  return m;
}

const toItem = (q, rng) => ({ id: q.id, order: optionOrder(q.options.length, rng), choice: null, flagged: false });

// The scenarios a mock exam may draw: every one with enough questions for its
// share, or the k largest when fewer than k have enough.
function scenarioPool(blueprint, byScenario) {
  const { scenariosPerExam: k, questionsPerScenario: per } = blueprint.exam;
  const size = (id) => (byScenario.get(id) || []).length;
  const ids = blueprint.scenarios.map((s) => s.id);
  const full = ids.filter((id) => size(id) >= per);
  return full.length >= k ? full : ids.sort((a, b) => size(b) - size(a)).slice(0, k);
}

// The unused question that does most to close the gap to the domain targets,
// preferring one not yet seen; the small random term breaks ties.
function bestQuestion(questions, { used, seen, targets, counts, rng }) {
  let best = null;
  let bestScore = -Infinity;
  for (const q of questions) {
    if (used.has(q.id)) continue;
    const deficit = (targets[q.domain] ?? 0) - (counts[q.domain] ?? 0);
    const score = deficit * 10 + (seen.has(q.id) ? 0 : 25) + rng() * 5;
    if (score > bestScore) [best, bestScore] = [q, score];
  }
  return best;
}

// A mock exam: k scenarios drawn at random, `per` questions from each, picked
// to approach the domain weights and to prefer questions not yet seen.
export function buildExam(bank, blueprint, { rng = Math.random, seen = new Set(), scenarios } = {}) {
  const { scenariosPerExam: k, questionsPerScenario: per } = blueprint.exam;
  const byScenario = groupBy(bank, 'scenario');
  const chosen = (scenarios || shuffle(scenarioPool(blueprint, byScenario), rng).slice(0, k)).slice().sort((a, b) => a - b);
  const draw = {
    used: new Set(),
    seen,
    rng,
    targets: domainTargets(blueprint, chosen.length * per),
    counts: Object.fromEntries(blueprint.domains.map((d) => [d.id, 0])),
  };
  const picked = new Map(chosen.map((s) => [s, []]));

  // Each round gives every scenario one more question, visiting them in a new
  // random order so that no scenario always chooses first.
  for (let round = 0; round < per; round++) {
    for (const s of shuffle(chosen, rng)) {
      const best = bestQuestion(byScenario.get(s) || [], draw);
      if (!best) continue;
      picked.get(s).push(best);
      draw.used.add(best.id);
      draw.counts[best.domain] = (draw.counts[best.domain] ?? 0) + 1;
    }
  }

  const items = chosen.flatMap((s) => shuffle(picked.get(s), rng).map((q) => toItem(q, rng)));
  return { scenarios: chosen, items };
}

// A practice set. Filters are arrays; an empty array means "all".
// prefer: 'mixed' (missed, then unseen, then the rest), 'unseen' or 'missed' (missed only).
// kind: 'all', 'single' (one answer) or 'multi' (multiple response).
export function buildPractice(
  bank,
  { rng = Math.random, seen = new Set(), missed = new Set(), domains = [], tasks = [], scenarios = [], count = 20, prefer = 'mixed', kind = 'all' } = {},
) {
  const has = (list, v) => !list.length || list.includes(v);
  const ofKind = (q) => kind === 'all' || (kind === 'multi') === isMulti(q);
  let pool = bank.filter((q) => has(domains, q.domain) && has(tasks, q.task) && has(scenarios, q.scenario) && ofKind(q));
  if (prefer === 'missed') pool = pool.filter((q) => missed.has(q.id));
  const weight = (q) => (prefer !== 'unseen' && missed.has(q.id) ? 50 : 0) + (seen.has(q.id) ? 0 : 20) + rng() * 10;
  const ranked = pool
    .map((q) => [q, weight(q)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([q]) => q);
  return { items: shuffle(ranked, rng).map((q) => toItem(q, rng)) };
}

// The question bank page. Each filter is a string from a select box, empty for
// "all"; `query` keeps questions whose id, stem, options or explanation contain
// every word, ignoring case.
export function searchBank(questions, { domain = '', task = '', scenario = '', source = '', kind = '', query = '' } = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  // Each filter applies only when its value is set.
  const filters = [
    [domain, (q) => q.domain === Number(domain)],
    [task, (q) => q.task === task],
    [scenario, (q) => q.scenario === Number(scenario)],
    [source, (q) => q.source === source],
    [kind, (q) => (kind === 'multi') === isMulti(q)],
    [words.length, (q) => hasEveryWord(q, words)],
  ];
  const checks = filters.filter(([value]) => value).map(([, check]) => check);
  return questions.filter((q) => checks.every((check) => check(q)));
}

function hasEveryWord(q, words) {
  const hay = `${q.id} ${q.stem} ${q.options.join(' ')} ${q.explanation}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}
