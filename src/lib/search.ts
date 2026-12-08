/** Helpers for turning user input into safe, bounded regular expressions. */

const MAX_SEARCH_LENGTH = 100;

/** Escape every regex metacharacter so user input is matched literally. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Build a case-insensitive, length-capped regex from a search term, or `null`
 * when the trimmed term is empty. Never pass raw user input as a `$regex`
 * string; always use the returned `RegExp` as a value.
 */
export function searchRegex(term: string): RegExp | null {
  const trimmed = term.trim().slice(0, MAX_SEARCH_LENGTH);
  if (!trimmed) return null;
  return new RegExp(escapeRegex(trimmed), "i");
}

export { MAX_SEARCH_LENGTH };
