export interface BackupFiles {
  backupsIn(folder: string): readonly string[];
  readEnvelope(backup: string): string | undefined;
  readWrappedKey(backup: string): string | undefined;
}
