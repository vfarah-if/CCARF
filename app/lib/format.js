// Text and HTML formatting for the page. Kept free of the DOM so the tests can
// check escaping, clocks and wording without a browser.
import { answerList, isMulti, selectLabel } from './question.js';
import { LETTERS } from './text.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Escapes text for HTML. Every value that comes from the bank or the history passes through here.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

// Escaped text with `backticks` shown as code.
export const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

// Paragraphs split on blank lines, with single line breaks kept.
export const paras = (s) =>
  String(s ?? '')
    .split(/\n{2,}/)
    .map((p) => `<p>${rich(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

const pad = (n) => String(n).padStart(2, '0');

// A countdown: 1:05:09 with hours, 4:07 without. Never negative.
export function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

// A duration in whole minutes, at least one: "12 min" or "1 h 5 min".
export function fmtDur(ms) {
  const m = Math.max(1, Math.round(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export const fmtDate = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// The word for a count of n, and the count with its word: "question" for one, "questions" for any other number.
export const noun = (n, w) => (n === 1 ? w : `${w}s`);
export const plural = (n, w) => `${n} ${noun(n, w)}`;

// "A", "A and B", "A, B and C".
export const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// Correct letters as the candidate saw them (order) or as stored (no order).
export const answerLetters = (q, order) =>
  joinAnd(
    answerList(q)
      .map((ci) => LETTERS[order ? order.indexOf(ci) : ci])
      .sort(),
  );

// The question stem, with "Select two." added to a multiple-response item.
export const stemHtml = (q) => `${paras(q.stem)}${isMulti(q) ? `<p class="select-n"><strong>${selectLabel(q)}</strong></p>` : ''}`;
