import { isAnswered, isCorrect } from './question.js';

// Scoring. The real exam's scaling is not published; this linear mapping puts
// the 720 pass mark at about 69% correct, which matches the published guidance.

export function scaledScore(correct, total, exam) {
  if (!total) return exam.scaleMin;
  return Math.round(exam.scaleMin + ((exam.scaleMax - exam.scaleMin) * correct) / total);
}

export function percent(correct, total) {
  return total ? Math.round((100 * correct) / total) : 0;
}

// items: [{ id, order, choice }] where choice is a canonical option index, an
// array of indices for a multiple-response question, or null. Multiple-response
// items score all or nothing.
export function grade(items, byId, blueprint) {
  const tally = () => ({ correct: 0, total: 0 });
  const byDomain = Object.fromEntries(blueprint.domains.map((d) => [d.id, tally()]));
  const byTask = Object.fromEntries(blueprint.tasks.map((t) => [t.id, tally()]));
  const byScenario = Object.fromEntries(blueprint.scenarios.map((s) => [s.id, tally()]));
  let correct = 0;
  const graded = items.map((item) => {
    const q = byId.get(item.id);
    const ok = isCorrect(q, item.choice);
    if (ok) correct++;
    for (const [map, key] of [
      [byDomain, q?.domain],
      [byTask, q?.task],
      [byScenario, q?.scenario],
    ]) {
      if (map[key]) {
        map[key].total++;
        if (ok) map[key].correct++;
      }
    }
    return { ...item, correct: ok };
  });
  const total = items.length;
  const scaled = scaledScore(correct, total, blueprint.exam);
  return {
    items: graded,
    correct,
    total,
    unanswered: items.filter((i) => !isAnswered(byId.get(i.id), i.choice)).length,
    scaled,
    passed: scaled >= blueprint.exam.passScaled,
    byDomain,
    byTask,
    byScenario,
  };
}

// Correct and total answers per domain, summed across attempts.
export function domainAccuracy(attempts, blueprint) {
  const acc = Object.fromEntries(blueprint.domains.map((d) => [d.id, { correct: 0, total: 0 }]));
  for (const a of attempts)
    for (const [id, t] of Object.entries(a.byDomain || {}))
      if (acc[id]) {
        acc[id].correct += t.correct;
        acc[id].total += t.total;
      }
  return acc;
}

// The domain with the lowest accuracy among those with at least `min` answers,
// the earlier domain on a tie; undefined until one has enough answers.
export function weakestDomain(acc, blueprint, min = 5) {
  return blueprint.domains
    .filter((d) => acc[d.id].total >= min)
    .sort((a, b) => percent(acc[a.id].correct, acc[a.id].total) - percent(acc[b.id].correct, acc[b.id].total))[0];
}

// Per-question history across attempts, oldest first.
export function questionHistory(attempts) {
  const hist = new Map();
  const sorted = [...attempts].sort((a, b) => (a.finishedAt || 0) - (b.finishedAt || 0));
  for (const a of sorted) {
    for (const it of a.items || []) {
      if (!hist.has(it.id)) hist.set(it.id, []);
      hist.get(it.id).push(!!it.correct);
    }
  }
  return hist;
}

// A question joins the missed deck when answered wrongly and leaves it after
// two correct answers in a row since its last wrong answer. Given the bank (a
// Map or Set of ids), the deck leaves out questions no longer in it, which can
// never be practised again.
export function missedDeck(attempts, bank = null) {
  const missed = new Set();
  for (const [id, results] of questionHistory(attempts)) {
    let inDeck = false;
    let rights = 0;
    for (const ok of results) {
      if (!ok) {
        inDeck = true;
        rights = 0;
      } else if (inDeck && ++rights >= 2) {
        inDeck = false;
      }
    }
    if (inDeck && (!bank || bank.has(id))) missed.add(id);
  }
  return missed;
}

export function seenSet(attempts) {
  return new Set([...questionHistory(attempts).keys()]);
}

// Readiness: the last three full mocks all at or above `mockScaled`, and every
// domain at or above `domainPct` across those mocks.
export function readiness(attempts, blueprint, { mockScaled = 800, domainPct = 70, streak = 3 } = {}) {
  const mocks = attempts
    .filter((a) => a.mode === 'exam' && a.items?.length === blueprint.exam.questions)
    .sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0))
    .slice(0, streak);
  const domains = Object.fromEntries(blueprint.domains.map((d) => [d.id, { correct: 0, total: 0 }]));
  for (const m of mocks) {
    for (const [id, t] of Object.entries(m.byDomain || {})) {
      if (domains[id]) {
        domains[id].correct += t.correct;
        domains[id].total += t.total;
      }
    }
  }
  const mocksOk = mocks.length === streak && mocks.every((m) => m.scaled >= mockScaled);
  const domainsOk = Object.values(domains).every((d) => d.total > 0 && percent(d.correct, d.total) >= domainPct);
  return { ready: mocksOk && domainsOk, mocks, domains, mockScaled, domainPct, streak };
}
