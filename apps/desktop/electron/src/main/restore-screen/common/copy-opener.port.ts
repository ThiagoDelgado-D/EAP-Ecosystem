import type { BackupDetails } from "backup-envelope";
import type { RecoveryKey } from "../../recovery-key/index.js";
import type { RecoveredBackup } from "../../restore/index.js";

export type CopyOpening =
  | { opened: true; details: BackupDetails; recovered: RecoveredBackup }
  | { opened: false; problem: "words-rejected" | "copy-damaged" };

export interface CopyOpener {
  open(copy: string, recoveryKey: RecoveryKey): CopyOpening;
}
