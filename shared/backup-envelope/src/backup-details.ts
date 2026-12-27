export interface BackupDetails {
  appVersion: string;
  operatingSystem: string;
  computerName: string | null;
  resources: number;
  focusSessions: number;
  learningPaths: number;
  lastActivityAt: string | null;
}
