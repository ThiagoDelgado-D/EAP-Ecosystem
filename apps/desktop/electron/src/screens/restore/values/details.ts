export interface BackupCopyDetails {
  computerName: string | null;
  appVersion: string;
  operatingSystem: string;
  resources: number;
  focusSessions: number;
  learningPaths: number;
  lastActivityAt: string | null;
}

export type DetailsOutcome =
  | {
      opened: true;
      details: BackupCopyDetails;
      otherComputerNames: string[];
    }
  | { opened: false; problem: "words-unreadable" | "words-rejected" }
  | { opened: false; problem: "copy-damaged" };
