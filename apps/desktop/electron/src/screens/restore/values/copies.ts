export type CopyBlock =
  "made-by-newer-cauce" | "unknown-version" | "another-profile";

export type BackupCopyRow =
  | {
      copy: string;
      readable: true;
      profileId: string;
      takenAt: string;
      reason: "daily" | "before-migrating" | "new-recovery-key" | "by-hand";
      blockedBy: CopyBlock | null;
    }
  | { copy: string; readable: false };

export type CopiesInFolder =
  | { listed: true; folder: string; copies: BackupCopyRow[] }
  | { listed: false; problem: "restore-unavailable" };
