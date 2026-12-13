const WORD = /[\p{L}\p{N}]+/gu;
const COMBINING_MARK = /\p{M}/gu;

/**
 * Lowercases a value the way PostgreSQL's `lower()` does on a UTF-8 database,
 * accented and non-Latin letters included.
 *
 * @param value - The SQL value to lowercase.
 * @returns The lowercased text, or `null` for a SQL `NULL`.
 */
export const unicodeLower = (value: unknown): string | null =>
  value === null || value === undefined ? null : String(value).toLowerCase();

/**
 * Removes the accents from a value the way PostgreSQL's `unaccent()` does for
 * letters that decompose into a base letter and combining marks.
 *
 * @param value - The SQL value to strip accents from.
 * @returns The text without accents, or `null` for a SQL `NULL`.
 */
export const stripAccents = (value: unknown): string | null =>
  value === null || value === undefined
    ? null
    : String(value).normalize("NFD").replace(COMBINING_MARK, "").normalize("NFC");

const trigramsOf = (text: string): Set<string> => {
  const trigrams = new Set<string>();
  for (const word of text.toLowerCase().match(WORD) ?? []) {
    const padded = [..."  ", ...word, " "];
    for (let start = 0; start + 3 <= padded.length; start++) {
      trigrams.add(padded.slice(start, start + 3).join(""));
    }
  }
  return trigrams;
};

/**
 * Computes the trigram similarity of two texts, matching PostgreSQL's
 * `pg_trgm` `similarity()`.
 *
 * Each word, a run of letters and digits, is lowercased and padded with two
 * spaces before and one after; the result is the number of trigrams both texts
 * share divided by the number of distinct trigrams across both.
 *
 * @param left - The first SQL value.
 * @param right - The second SQL value.
 * @returns A score from `0` (nothing in common) to `1` (the same trigrams), `0`
 * when neither has a word, or `null` when either is a SQL `NULL`.
 */
export const trigramSimilarity = (left: unknown, right: unknown): number | null => {
  if (left === null || left === undefined || right === null || right === undefined) {
    return null;
  }
  const leftTrigrams = trigramsOf(String(left));
  const rightTrigrams = trigramsOf(String(right));
  let shared = 0;
  for (const trigram of leftTrigrams) {
    if (rightTrigrams.has(trigram)) shared++;
  }
  const distinct = leftTrigrams.size + rightTrigrams.size - shared;
  return distinct === 0 ? 0 : shared / distinct;
};
