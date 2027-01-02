export type ItemStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// Keys written before ADR-0028's 2027-01-01 revision. The fallback can go once
// no supported version still writes them.
export function readMovedItem(
  storage: ItemStorage,
  key: string,
  previousKey: string,
): string | null {
  const current = storage.getItem(key);
  const previous = storage.getItem(previousKey);
  if (previous === null) return current;
  storage.removeItem(previousKey);
  if (current !== null) return current;
  storage.setItem(key, previous);
  return previous;
}
