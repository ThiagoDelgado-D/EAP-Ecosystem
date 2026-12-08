/**
 * Lowercases a value the way PostgreSQL's `lower()` does on a UTF-8 database,
 * accented and non-Latin letters included.
 *
 * @param value - The SQL value to lowercase.
 * @returns The lowercased text, or `null` for a SQL `NULL`.
 */
export const unicodeLower = (value: unknown): string | null =>
  value === null || value === undefined ? null : String(value).toLowerCase();
