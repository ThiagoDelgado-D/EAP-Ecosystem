import { inMemoryLocalStorage } from '@features/pomodoro/application/mocks/mock-local-storage';
import { readMovedItem, type ItemStorage } from './moved-storage-item';

const KEY = 'cauce-theme';
const PREVIOUS_KEY = 'eap-theme';
const SAVED_BEFORE_THE_UPDATE = 'paper';
const SAVED_AFTER_THE_UPDATE = 'ink';

describe('readMovedItem', () => {
  let storage: ItemStorage;

  beforeEach(() => {
    storage = inMemoryLocalStorage();
  });

  test('moves a value saved only under the previous key', () => {
    storage.setItem(PREVIOUS_KEY, SAVED_BEFORE_THE_UPDATE);

    expect(readMovedItem(storage, KEY, PREVIOUS_KEY)).toBe(SAVED_BEFORE_THE_UPDATE);
    expect(storage.getItem(KEY)).toBe(SAVED_BEFORE_THE_UPDATE);
    expect(storage.getItem(PREVIOUS_KEY)).toBeNull();
  });

  test('keeps the value under the new key when both keys hold one', () => {
    storage.setItem(KEY, SAVED_AFTER_THE_UPDATE);
    storage.setItem(PREVIOUS_KEY, SAVED_BEFORE_THE_UPDATE);

    expect(readMovedItem(storage, KEY, PREVIOUS_KEY)).toBe(SAVED_AFTER_THE_UPDATE);
    expect(storage.getItem(KEY)).toBe(SAVED_AFTER_THE_UPDATE);
    expect(storage.getItem(PREVIOUS_KEY)).toBeNull();
  });

  test('reads the new key as it is when nothing was saved under the previous one', () => {
    storage.setItem(KEY, SAVED_AFTER_THE_UPDATE);

    expect(readMovedItem(storage, KEY, PREVIOUS_KEY)).toBe(SAVED_AFTER_THE_UPDATE);
  });

  test('reads nothing when neither key holds a value', () => {
    expect(readMovedItem(storage, KEY, PREVIOUS_KEY)).toBeNull();
    expect(storage.getItem(KEY)).toBeNull();
  });
});
