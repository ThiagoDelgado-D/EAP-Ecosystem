import type { BackupCopy } from "../../restore/index.js";

export interface CopyLister {
  copiesIn(folder: string): readonly BackupCopy[] | undefined;
}
