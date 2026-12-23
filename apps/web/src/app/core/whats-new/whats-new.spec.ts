import {
  FIRST_RELEASE,
  INSTALLED_RELEASE,
  PUBLISHED_NOTES,
  SKIPPED_RELEASE,
} from './whats-new.fixtures';
import { compareVersions, notesInRange } from './whats-new';

describe('compareVersions', () => {
  test('orders each part as a number, not as text', () => {
    expect(compareVersions('1.10.0', '1.9.4')).toBe(1);
    expect(compareVersions('2.0.0', '10.0.0')).toBe(-1);
  });

  test('puts a release candidate before its release', () => {
    expect(compareVersions('1.1.0-rc.2', '1.1.0')).toBe(-1);
    expect(compareVersions('1.1.0', '1.0.9')).toBe(1);
  });

  test('orders release candidates by their number', () => {
    expect(compareVersions('1.1.0-rc.10', '1.1.0-rc.2')).toBe(1);
  });

  test('finds the same version equal', () => {
    expect(compareVersions('3.4.5', '3.4.5')).toBe(0);
  });
});

describe('notesInRange', () => {
  test('lists every release up to the installed one, newest first, when nothing was seen', () => {
    const notes = notesInRange(PUBLISHED_NOTES, { after: null, upTo: INSTALLED_RELEASE.version });

    expect(notes).toEqual([INSTALLED_RELEASE, SKIPPED_RELEASE, FIRST_RELEASE]);
  });

  test('includes a skipped release after the last one seen', () => {
    const notes = notesInRange(PUBLISHED_NOTES, {
      after: FIRST_RELEASE.version,
      upTo: INSTALLED_RELEASE.version,
    });

    expect(notes).toEqual([INSTALLED_RELEASE, SKIPPED_RELEASE]);
  });

  test('leaves out notes written for a release not installed yet', () => {
    const notes = notesInRange(PUBLISHED_NOTES, {
      after: SKIPPED_RELEASE.version,
      upTo: INSTALLED_RELEASE.version,
    });

    expect(notes).toEqual([INSTALLED_RELEASE]);
  });

  test('finds nothing new when the installed release was already seen', () => {
    const notes = notesInRange(PUBLISHED_NOTES, {
      after: INSTALLED_RELEASE.version,
      upTo: INSTALLED_RELEASE.version,
    });

    expect(notes).toEqual([]);
  });

  test('finds nothing new after going back to an older release', () => {
    const notes = notesInRange(PUBLISHED_NOTES, {
      after: INSTALLED_RELEASE.version,
      upTo: FIRST_RELEASE.version,
    });

    expect(notes).toEqual([]);
  });
});
