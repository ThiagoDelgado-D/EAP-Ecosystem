import type { BackupChecksum } from "../backup-checksum.port.js";

export class FakeBackupChecksum implements BackupChecksum {
  constructor(private readonly checksums: Record<string, string> = {}) {}

  ofDatabase(backup: string): Promise<string | undefined> {
    return Promise.resolve(this.checksums[backup]);
  }
}
