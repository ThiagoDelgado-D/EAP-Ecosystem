import type {
  BackupCopyRow,
  CopyBlock,
} from "../../../screens/restore/values/copies.js";
import type { BackupCopy, ReadableBackupCopy } from "../../restore/index.js";

const blockOf = (
  copy: ReadableBackupCopy,
  profileId: string | null,
): CopyBlock | null => {
  if (copy.schema === "newer") return "made-by-newer-cauce";
  if (copy.schema === "unknown") return "unknown-version";
  if (profileId !== null && copy.profileId !== profileId) {
    return "another-profile";
  }
  return null;
};

export const copyRowOf = (
  copy: BackupCopy,
  profileId: string | null,
): BackupCopyRow => {
  if (!copy.readable) return { copy: copy.backup, readable: false };

  return {
    copy: copy.backup,
    readable: true,
    profileId: copy.profileId,
    takenAt: copy.takenAt,
    reason: copy.reason.type,
    blockedBy: blockOf(copy, profileId),
  };
};
