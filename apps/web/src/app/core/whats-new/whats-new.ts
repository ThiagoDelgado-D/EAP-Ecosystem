export interface ReleaseNotes {
  version: string;
  title: string;
  points: readonly string[];
}

export interface NotesRange {
  after: string | null;
  upTo: string;
}

const NUMERIC = /^\d+$/;

const compareIdentifiers = (left: string, right: string): number => {
  const leftIsNumber = NUMERIC.test(left);
  const rightIsNumber = NUMERIC.test(right);
  if (leftIsNumber && rightIsNumber) return Number(left) - Number(right);
  if (leftIsNumber) return -1;
  if (rightIsNumber) return 1;
  if (left === right) return 0;
  return left < right ? -1 : 1;
};

const comparePreReleases = (left: string[], right: string[]): number => {
  if (left.length === 0 || right.length === 0) return right.length - left.length;
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const order = compareIdentifiers(left[index]!, right[index]!);
    if (order !== 0) return order;
  }
  return left.length - right.length;
};

const partsOf = (version: string) => {
  const [release, ...preRelease] = version.split('+')[0]!.split('-');
  return {
    release: release!.split('.').map(Number),
    preRelease: preRelease.length ? preRelease.join('-').split('.') : [],
  };
};

export const compareVersions = (left: string, right: string): number => {
  const leftParts = partsOf(left);
  const rightParts = partsOf(right);
  for (let index = 0; index < 3; index++) {
    const order = (leftParts.release[index] ?? 0) - (rightParts.release[index] ?? 0);
    if (order !== 0) return Math.sign(order);
  }
  return Math.sign(comparePreReleases(leftParts.preRelease, rightParts.preRelease));
};

export const notesInRange = (
  notes: readonly ReleaseNotes[],
  { after, upTo }: NotesRange,
): ReleaseNotes[] =>
  notes
    .filter((release) => compareVersions(release.version, upTo) <= 0)
    .filter((release) => after === null || compareVersions(release.version, after) > 0)
    .sort((newer, older) => compareVersions(older.version, newer.version));
