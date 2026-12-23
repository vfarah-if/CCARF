// Decisions the page makes during a session and on the results screen, kept
// free of the DOM so the tests cover them. app.js renders what these return.
import { answerLetters } from './format.js';
import { answerList, chosenList, countWord, isAnswered, isCorrect, isMulti, selectCount } from './question.js';
import { LETTERS, relabel } from './text.js';

// Whether a session checks each answer as it goes, which only practice does.
export const checksEach = (session) => session.mode === 'practice' && session.settings.feedback === 'each';

// What the question screen offers for the item shown. Feedback shows once a
// practice answer is checked; until then a Check answer button waits for an
// answer, and Next is the quieter choice.
export function questionView(session, q, item) {
  const each = checksEach(session);
  return {
    reveal: each && !!item.checked,
    checkDue: each && !item.checked,
    canCheck: isAnswered(q, item.choice),
    first: session.index === 0,
    last: session.index === session.items.length - 1,
  };
}

// How the option in screen position `pos` shows. Before feedback only whether
// it is chosen; with feedback it is marked right, or wrong when chosen, the
// candidate's own picks are tagged, and each wrong option gives its rationale.
export function optionView(q, item, pos, reveal) {
  const ci = item.order[pos];
  const right = answerList(q).includes(ci);
  const chosen = chosenList(item.choice).includes(ci);
  const mark = right ? 'right' : chosen ? 'wrong' : '';
  const why = reveal && !right && q.rationale?.[ci];
  return {
    letter: LETTERS[pos],
    text: q.options[ci],
    chosen,
    mark: reveal ? mark : '',
    yours: reveal && chosen,
    why: why ? relabel(why, item.order) : '',
  };
}

// The label read out for the group of options.
export const optionsLabel = (q) => (isMulti(q) ? `Choose ${countWord(selectCount(q))} answers` : 'Choose one answer');

// The note under a multiple-response item's options: a refusal just made on
// this item, otherwise how many options are selected. Empty for a single answer.
export function optionNote(q, item, refusal) {
  if (refusal?.id === item.id) return refusal.text;
  return isMulti(q) ? `${chosenList(item.choice).length} of ${selectCount(q)} selected.` : '';
}

// The feedback on a checked practice answer, with letters as the candidate saw them.
export function feedback(q, item) {
  const ok = isCorrect(q, item.choice);
  const answers = `The ${isMulti(q) ? 'answers are' : 'answer is'} ${answerLetters(q, item.order)}.`;
  return { ok, heading: ok ? 'Correct.' : `Not quite. ${answers}`, explanation: relabel(q.explanation, item.order) };
}

// The keyboard hint under a question.
export function keysHint(q, item) {
  const n = item.order.length;
  return `Keys: 1 to ${n} or A to ${LETTERS[n - 1]} ${isMulti(q) ? 'select or clear an option' : 'choose'}, arrows move, F flags.`;
}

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

// What a key does on a question: choose the option shown in that position, flag
// the question, or move to the next or previous one. Arrows are left alone while
// an option has focus, because there they move between the options. Null for any other key.
export function keyAction(key, count, onOption) {
  const k = String(key).toLowerCase();
  const pos = keyToOption(k, count);
  if (pos >= 0) return { act: 'choose', pos };
  if (k === 'f') return { act: 'flag' };
  if (onOption || (k !== 'arrowright' && k !== 'arrowleft')) return null;
  return { act: 'move', delta: k === 'arrowright' ? 1 : -1 };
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
