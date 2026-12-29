import type { BackupFiles } from "../backup-files.port.js";

export interface FakeBackup {
  envelope?: string;
  wrappedKey?: string;
}

export class FakeBackupFiles implements BackupFiles {
  constructor(
    private readonly backups: Record<string, FakeBackup> = {},
    private readonly folders: Record<string, readonly string[]> = {},
  ) {}

  backupsIn(folder: string): readonly string[] {
    return this.folders[folder] ?? [];
  }

  readEnvelope(backup: string): string | undefined {
    return this.backups[backup]?.envelope;
  }

  readWrappedKey(backup: string): string | undefined {
    return this.backups[backup]?.wrappedKey;
  }
}
