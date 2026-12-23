import { RELEASE_NOTES } from './release-notes';
import { compareVersions } from './whats-new';

const SEMANTIC_VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

describe('RELEASE_NOTES', () => {
  test('names each release by a version the API accepts', () => {
    for (const release of RELEASE_NOTES) {
      expect(release.version).toMatch(SEMANTIC_VERSION);
    }
  });

  test('lists each release once', () => {
    const versions = RELEASE_NOTES.map((release) => release.version);

    expect(new Set(versions).size).toBe(versions.length);
  });

  test('gives each release a title and one to five points', () => {
    for (const release of RELEASE_NOTES) {
      expect(release.title.trim()).not.toBe('');
      expect(release.points.length).toBeGreaterThanOrEqual(1);
      expect(release.points.length).toBeLessThanOrEqual(5);
    }
  });

  test('keeps the newest release first', () => {
    const versions = RELEASE_NOTES.map((release) => release.version);
    const newestFirst = [...versions].sort((newer, older) => compareVersions(older, newer));

    expect(versions).toEqual(newestFirst);
  });
});
