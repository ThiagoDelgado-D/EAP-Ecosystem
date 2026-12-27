export interface BackupChecksum {
  ofDatabase(backup: string): Promise<string | undefined>;
}
