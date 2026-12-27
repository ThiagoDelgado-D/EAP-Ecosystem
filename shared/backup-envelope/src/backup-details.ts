export interface BackupDetails {
  appVersion: string;
  operatingSystem: string;
  computerName: string | null;
  resources: number;
  focusSessions: number;
  learningPaths: number;
  lastActivityAt: string | null;
}

export const BACKUP_DETAILS_CIPHER = "aes-256-gcm";
export const BACKUP_DETAILS_KEY_LABEL = "cauce/desktop/backup-details/v1";

export const backupDetailsAssociatedData = (profileId: string): string =>
  JSON.stringify({ label: BACKUP_DETAILS_KEY_LABEL, profileId });

export class BackupDetailsUnreadableError extends Error {
  constructor() {
    super("Cauce couldn't read the details of this backup.");
    this.name = "BackupDetailsUnreadableError";
  }
}
