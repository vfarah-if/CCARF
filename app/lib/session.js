// Decisions the page makes during a session and on the results screen, kept
// free of the DOM so the tests cover them. app.js renders what these return.
import { answerLetters, plural } from './format.js';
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

function optionVerdict(right, chosen) {
  if (chosen) return right ? 'Your answer, correct' : 'Your answer, incorrect';
  return right ? 'Correct answer' : '';
}

// How the option in screen position `pos` shows. Before feedback only whether
// it is chosen; with feedback it is marked right, or wrong when chosen, the
// candidate's own picks are tagged, and each wrong option gives its rationale.
// The verdict says the same in words, so nobody has to tell the colours apart.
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
    verdict: reveal ? optionVerdict(right, chosen) : '',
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

// The name read out for one item in the question navigator, given its state.
export function gridLabel(item, number, state) {
  const words = { right: 'answered, correct', wrong: 'answered, incorrect', answered: 'answered', partial: 'incomplete' }[state] ?? 'unanswered';
  return `Question ${number}, ${words}${item.flagged ? ', flagged' : ''}`;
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

// A saved session made ready to pick up again, or null when there is none. Questions
// retired since it was saved are left out, as they can be neither shown nor scored,
// and `retired` counts them; `session` is null when that leaves nothing. The candidate
// stays on the same question, or moves to the next one kept when that question has
// gone. `expired` tells whether the deadline has passed.
export function restoreSession(saved, byId, now = Date.now()) {
  if (!saved?.items?.length) return null;
  const inBank = (it) => byId.has(it.id);
  const items = saved.items.filter(inBank);
  const index = Math.min(saved.items.slice(0, saved.index).filter(inBank).length, items.length - 1);
  return {
    session: items.length ? { ...saved, items, index } : null,
    retired: saved.items.length - items.length,
    expired: !!saved.deadline && now >= saved.deadline,
  };
}

// Tells the candidate what retired questions did to a session restoreSession() returned.
// Empty when nothing was left out. readiness() counts only full mock exams, so a shortened one says so.
export function restoredNote({ session, retired }) {
  if (!retired) return '';
  if (!session) return 'Its questions have all left the question bank since it started, so it cannot be resumed or scored.';
  const short = `${plural(retired, 'question')} ${retired === 1 ? 'has' : 'have'} left the question bank since this session started, so the session and its score no longer include ${retired === 1 ? 'it' : 'them'}.`;
  return session.mode === 'exam' ? `${short} A shortened mock exam does not count towards your readiness.` : short;
}

// Tells the candidate why the answer review shows fewer questions than were scored. Empty when it shows them all.
export function reviewNote(retired) {
  if (!retired) return '';
  return `${plural(retired, 'question')} from this session ${retired === 1 ? 'has' : 'have'} since left the question bank, so the review cannot show ${retired === 1 ? 'it' : 'them'}. The score above is unchanged.`;
}
