// Explanations name options with placeholders such as {B}, meaning the option
// stored at canonical index 1. Options are shuffled per attempt, so a
// placeholder is rewritten to the letter the candidate actually saw.

export const LETTERS = 'ABCDEFGH';

export function displayLetter(canonicalIndex, order) {
  const pos = order ? order.indexOf(canonicalIndex) : canonicalIndex;
  return LETTERS[pos < 0 ? canonicalIndex : pos];
}

export function relabel(text, order) {
  return String(text ?? '').replace(/\{([A-H])\}/g, (_, l) => displayLetter(LETTERS.indexOf(l), order));
}

// Raw letter references that would be wrong once options are shuffled.
export const RAW_LETTER_REF = /\bOptions?\s+[A-H]\b|\(([A-H])\)(?!\w)/;
