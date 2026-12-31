import type { LocalProfileName, ProfileRefusal } from "./index.js";

export interface HostFacts {
  inPlaceUpdates: boolean;
  backups: boolean;
  appVersion: string | null;
  system: string | null;
}

export type LaunchState = { step: "profile-needed" } | { step: "ready" };

export type ProfileCreation =
  | { created: true }
  | { created: false; reason: ProfileRefusal | "unavailable" };

export type RecoveryKeyStatus = "none" | "pending" | "confirmed";

export type RecoveryKeyOutcome = "confirmed" | "later" | "closed";

export type SecondBackupFolderChoice =
  | { chosen: true }
  | { chosen: false; reason: "cancelled" | "unavailable" | "not-saved" };

export type BackupRestoreOutcome =
  | { restored: true }
  | { restored: false; reason: "profile-exists" | "cancelled" | "unavailable" };

export type SuggestedBackups =
  | { found: true; folderName: string; count: number; newestTakenAt: string }
  | { found: false };

export type UpdateStatus =
  | { state: "unsupported" }
  | { state: "off" }
  | { state: "idle" }
  | { state: "checking" }
  | { state: "up-to-date" }
  | { state: "downloading"; version: string }
  | { state: "ready"; version: string }
  | { state: "failed" };

export type RestartToUpdateOutcome =
  | "restarting"
  | "later"
  | "nothing-to-install";

export type Unsubscribe = () => void;

export interface HostEvents {
  onUpdateStatus(listener: (status: UpdateStatus) => void): Unsubscribe;
}

export type HostEvent = keyof HostEvents;

export interface HostBridge extends HostEvents {
  getHostFacts(): Promise<HostFacts>;
  getLaunchState(): Promise<LaunchState>;
  createProfile(profile: LocalProfileName): Promise<ProfileCreation>;
  getRecoveryKeyStatus(): Promise<RecoveryKeyStatus>;
  showRecoveryKey(): Promise<RecoveryKeyOutcome>;
  testRecoveryKey(): Promise<RecoveryKeyOutcome>;
  replaceRecoveryKey(): Promise<RecoveryKeyOutcome>;
  chooseSecondBackupFolder(): Promise<SecondBackupFolderChoice>;
  restoreFromBackup(): Promise<BackupRestoreOutcome>;
  findSuggestedBackups(): Promise<SuggestedBackups>;
  getUpdateStatus(): Promise<UpdateStatus>;
  checkForUpdates(): Promise<UpdateStatus>;
  setUpdateChecks(enabled: boolean): Promise<UpdateStatus>;
  restartToUpdate(): Promise<RestartToUpdateOutcome>;
}

export type HostOperation = Exclude<keyof HostBridge, HostEvent>;

export const HOST_BRIDGE_NAME = "cauceHost";

export const HOST_OPERATIONS = {
  getHostFacts: "host:get-facts",
  getLaunchState: "host:get-launch-state",
  createProfile: "host:create-profile",
  getRecoveryKeyStatus: "host:get-recovery-key-status",
  showRecoveryKey: "host:show-recovery-key",
  testRecoveryKey: "host:test-recovery-key",
  replaceRecoveryKey: "host:replace-recovery-key",
  chooseSecondBackupFolder: "host:choose-second-backup-folder",
  restoreFromBackup: "host:restore-from-backup",
  findSuggestedBackups: "host:find-suggested-backups",
  getUpdateStatus: "host:get-update-status",
  checkForUpdates: "host:check-for-updates",
  setUpdateChecks: "host:set-update-checks",
  restartToUpdate: "host:restart-to-update",
} as const satisfies Record<HostOperation, string>;

export const HOST_EVENTS = {
  onUpdateStatus: "host:update-status",
} as const satisfies Record<HostEvent, string>;
