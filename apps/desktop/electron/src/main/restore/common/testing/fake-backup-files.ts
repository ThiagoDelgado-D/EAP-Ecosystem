import type { BackupFiles } from "../backup-files.port.js";

export interface FakeBackup {
  envelope?: string;
  wrappedKey?: string;
}

export class FakeBackupFiles implements BackupFiles {
  constructor(private readonly backups: Record<string, FakeBackup> = {}) {}

  readEnvelope(backup: string): string | undefined {
    return this.backups[backup]?.envelope;
  }

  readWrappedKey(backup: string): string | undefined {
    return this.backups[backup]?.wrappedKey;
  }
}
