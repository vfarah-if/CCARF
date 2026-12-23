// Decisions the page makes during a session and on the results screen, kept
// free of the DOM so the tests cover them. app.js renders what these return.
import { chosenList, isAnswered, isCorrect } from './question.js';

// What the question navigator shows for one item. With feedback showing it is
// right or wrong; otherwise answered, partial (a multiple-response item with
// too few options picked) or blank.
export function gridState(q, item, reveal) {
  const started = chosenList(item.choice).length > 0;
  if (reveal) return isCorrect(q, item.choice) ? 'right' : started ? 'wrong' : '';
  return isAnswered(q, item.choice) ? 'answered' : started ? 'partial' : '';
}

// The label on a graded item in the answer review.
export function reviewStatus(q, item) {
  if (!chosenList(item.choice).length) return 'unanswered';
  if (!isAnswered(q, item.choice)) return 'incomplete';
  return item.correct ? 'correct' : 'incorrect';
}

export const REVIEW_FILTERS = ['all', 'incorrect', 'flagged', 'unanswered'];

// Whether a graded item belongs under a review filter.
export function matchesReview(filter, item, q) {
  if (filter === 'incorrect') return !item.correct;
  if (filter === 'flagged') return !!item.flagged;
  if (filter === 'unanswered') return !isAnswered(q, item.choice);
  return true;
}

// The first flagged item, or with any other kind the first one not answered; -1 when there is none.
export function firstIndex(items, kind, byId) {
  return items.findIndex((it) => (kind === 'flagged' ? it.flagged : !isAnswered(byId.get(it.id), it.choice)));
}

// Keys 1 to 5 and A to E pick the option shown in that position. Returns -1 for
// any other key, and for a position the current item does not have.
export function keyToOption(key, count) {
  const k = String(key).toLowerCase();
  const pos = k.length === 1 ? Math.max('12345'.indexOf(k), 'abcde'.indexOf(k)) : -1;
  return pos < count ? pos : -1;
}

// The record saved for a finished session. Time used never exceeds the limit,
// so an exam that ran out while the page was closed shows the full time.
export function buildAttempt(session, graded, { edition, now = Date.now(), timedOut = false }) {
  const used = now - session.startedAt;
  return {
    id: session.id,
    mode: session.mode,
    edition,
    label: session.settings.label,
    startedAt: session.startedAt,
    finishedAt: now,
    durationMs: session.limitMs ? Math.min(used, session.limitMs) : used,
    limitMs: session.limitMs,
    timedOut,
    scenarios: session.scenarios,
    settings: session.settings,
    items: graded.items.map(({ id, order, choice, flagged, correct }) => ({ id, order, choice: choice ?? null, flagged: !!flagged, correct })),
    correct: graded.correct,
    total: graded.total,
    unanswered: graded.unanswered,
    scaled: graded.scaled,
    passed: graded.passed,
    byDomain: graded.byDomain,
    byTask: graded.byTask,
    byScenario: graded.byScenario,
  };
}

// Whether a saved session can be picked up again. It needs its first question
// to still be in the bank. Returns null when it cannot, 'expired' when its
// deadline has passed, and 'resume' otherwise.
export function restoreState(saved, byId, now = Date.now()) {
  if (!saved?.items?.length || !byId.has(saved.items[0].id)) return null;
  return saved.deadline && now >= saved.deadline ? 'expired' : 'resume';
}
