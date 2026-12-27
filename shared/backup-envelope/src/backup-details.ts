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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const isDateOrNull = (value: unknown): value is string | null =>
  value === null || (isText(value) && !Number.isNaN(Date.parse(value)));

const isBackupDetails = (value: unknown): value is BackupDetails =>
  isRecord(value) &&
  isText(value.appVersion) &&
  isText(value.operatingSystem) &&
  (value.computerName === null || isText(value.computerName)) &&
  isCount(value.resources) &&
  isCount(value.focusSessions) &&
  isCount(value.learningPaths) &&
  isDateOrNull(value.lastActivityAt);

export const readBackupDetails = (
  json: string,
): BackupDetails | BackupDetailsUnreadableError => {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return new BackupDetailsUnreadableError();
  }
  if (!isBackupDetails(value)) return new BackupDetailsUnreadableError();

  return {
    appVersion: value.appVersion,
    operatingSystem: value.operatingSystem,
    computerName: value.computerName,
    resources: value.resources,
    focusSessions: value.focusSessions,
    learningPaths: value.learningPaths,
    lastActivityAt: value.lastActivityAt,
  };
};
