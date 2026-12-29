import type { BackupCopyRow } from "../values/copies.js";

export const COPIES_SHOWN_AT_FIRST = 5;

type ReadableRow = Extract<BackupCopyRow, { readable: true }>;

export interface CopyList {
  ownProfile: readonly BackupCopyRow[];
  otherProfiles: readonly BackupCopyRow[];
  preselected: string | null;
  allMadeByNewerCauce: boolean;
}

const isReadable = (row: BackupCopyRow): row is ReadableRow => row.readable;

const isUsable = (row: BackupCopyRow): boolean =>
  isReadable(row) && row.blockedBy === null;

export const copyListOf = (rows: readonly BackupCopyRow[]): CopyList => {
  const readable = rows.filter(isReadable);
  const unreadable = rows.filter((row) => !row.readable);
  const listedProfile = (
    readable.find((row) => row.blockedBy !== "another-profile") ?? readable[0]
  )?.profileId;

  const ownReadable = readable.filter((row) => row.profileId === listedProfile);
  const otherProfiles = readable.filter(
    (row) => row.profileId !== listedProfile,
  );
  const ownProfile = [...ownReadable, ...unreadable];

  const firstUsable = ownProfile.find(isUsable);
  const allMadeByNewerCauce =
    readable.length > 0 &&
    readable.every((row) => row.blockedBy === "made-by-newer-cauce");

  return {
    ownProfile,
    otherProfiles,
    preselected: firstUsable ? firstUsable.copy : null,
    allMadeByNewerCauce,
  };
};

export const shownAtFirst = (
  rows: readonly BackupCopyRow[],
): { shown: readonly BackupCopyRow[]; older: number } => ({
  shown: rows.slice(0, COPIES_SHOWN_AT_FIRST),
  older: Math.max(rows.length - COPIES_SHOWN_AT_FIRST, 0),
});
