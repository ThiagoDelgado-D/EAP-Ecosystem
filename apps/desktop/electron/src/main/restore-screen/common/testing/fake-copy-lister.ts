import type { BackupCopy } from "../../../restore/index.js";
import type { CopyLister } from "../copy-lister.port.js";

export class FakeCopyLister implements CopyLister {
  constructor(
    private readonly folders: Record<string, readonly BackupCopy[]> = {},
    private readonly restoreAvailable = true,
  ) {}

  copiesIn(folder: string): readonly BackupCopy[] | undefined {
    if (!this.restoreAvailable) return undefined;
    return this.folders[folder] ?? [];
  }
}
