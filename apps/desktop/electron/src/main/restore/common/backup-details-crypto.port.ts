import type { SealedBackupDetails } from "backup-envelope";

export interface BackupDetailsCrypto {
  open(
    sealed: SealedBackupDetails,
    databaseKey: string,
    associatedData: string,
  ): string | undefined;
}
