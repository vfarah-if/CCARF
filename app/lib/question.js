// Single-answer and multiple-response items share one shape. A single-answer
// question stores `answer` as an option index; a multiple-response question
// stores a sorted array of indices and states how many to select. A choice is
// an index (single), an array of indices (multiple) or null.

export const isMulti = (q) => Array.isArray(q?.answer);

export const answerList = (q) => (isMulti(q) ? q.answer : [q.answer]);

export const selectCount = (q) => answerList(q).length;

export const chosenList = (choice) => (choice === null || choice === undefined ? [] : Array.isArray(choice) ? choice : [choice]);

// A multiple-response item counts as answered only when exactly the stated
// number of options is selected, as the real exam asks.
export function isAnswered(q, choice) {
  const picked = chosenList(choice);
  return isMulti(q) ? picked.length === selectCount(q) : picked.length === 1;
}

// All or nothing: every correct option and no other.
export function isCorrect(q, choice) {
  if (!q || !isAnswered(q, choice)) return false;
  const picked = new Set(chosenList(choice));
  const want = answerList(q);
  return picked.size === want.length && want.every((i) => picked.has(i));
}

// Toggle an option in a multiple-response choice, never exceeding the count.
// Returns the new choice (null when empty) and whether the click was refused.
export function toggleChoice(q, choice, index) {
  const picked = chosenList(choice);
  if (picked.includes(index)) {
    const next = picked.filter((i) => i !== index);
    return { choice: next.length ? next : null, refused: false };
  }
  if (picked.length >= selectCount(q)) return { choice, refused: true };
  return { choice: [...picked, index].sort((a, b) => a - b), refused: false };
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five'];
export const countWord = (n) => WORDS[n] ?? String(n);
export const selectLabel = (q) => `Select ${countWord(selectCount(q))}.`;
