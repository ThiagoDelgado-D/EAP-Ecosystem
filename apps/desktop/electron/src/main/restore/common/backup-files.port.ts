export interface BackupFiles {
  readEnvelope(backup: string): string | undefined;
  readWrappedKey(backup: string): string | undefined;
}
