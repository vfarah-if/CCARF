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

// A mock exam: k scenarios drawn at random, `per` questions from each, picked
// to approach the domain weights and to prefer questions not yet seen.
export function buildExam(bank, blueprint, { rng = Math.random, seen = new Set(), scenarios } = {}) {
  const { scenariosPerExam: k, questionsPerScenario: per } = blueprint.exam;
  const byScenario = groupBy(bank, 'scenario');
  const size = (id) => (byScenario.get(id) || []).length;
  let pool = blueprint.scenarios.map((s) => s.id).filter((id) => size(id) >= per);
  if (pool.length < k)
    pool = blueprint.scenarios
      .map((s) => s.id)
      .sort((a, b) => size(b) - size(a))
      .slice(0, k);
  const chosen = (scenarios || shuffle(pool, rng).slice(0, k)).slice().sort((a, b) => a - b);

  const targets = domainTargets(blueprint, chosen.length * per);
  const counts = Object.fromEntries(blueprint.domains.map((d) => [d.id, 0]));
  const picked = new Map(chosen.map((s) => [s, []]));
  const used = new Set();

  for (let round = 0; round < per; round++) {
    for (const s of shuffle(chosen, rng)) {
      let best = null;
      let bestScore = -Infinity;
      for (const q of byScenario.get(s) || []) {
        if (used.has(q.id)) continue;
        const deficit = (targets[q.domain] ?? 0) - (counts[q.domain] ?? 0);
        const score = deficit * 10 + (seen.has(q.id) ? 0 : 25) + rng() * 5;
        if (score > bestScore) [best, bestScore] = [q, score];
      }
      if (!best) continue;
      picked.get(s).push(best);
      used.add(best.id);
      counts[best.domain] = (counts[best.domain] ?? 0) + 1;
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
  return questions.filter((q) => {
    if (domain && q.domain !== Number(domain)) return false;
    if (task && q.task !== task) return false;
    if (scenario && q.scenario !== Number(scenario)) return false;
    if (source && q.source !== source) return false;
    if (kind && (kind === 'multi') !== isMulti(q)) return false;
    if (!words.length) return true;
    const hay = `${q.id} ${q.stem} ${q.options.join(' ')} ${q.explanation}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
