import type {
  BackupRestoreOutcome,
  HostBridge,
  HostFacts,
  LaunchState,
  LocalProfileName,
  ProfileCreation,
  RecoveryKeyOutcome,
  RecoveryKeyStatus,
  RestartToUpdateOutcome,
  SecondBackupFolderChoice,
  SuggestedBackups,
  Unsubscribe,
  UpdateStatus,
} from 'desktop-channel';

export abstract class HostShell implements HostBridge {
  abstract getHostFacts(): Promise<HostFacts>;
  abstract getLaunchState(): Promise<LaunchState>;
  abstract createProfile(profile: LocalProfileName): Promise<ProfileCreation>;
  abstract getRecoveryKeyStatus(): Promise<RecoveryKeyStatus>;
  abstract showRecoveryKey(): Promise<RecoveryKeyOutcome>;
  abstract testRecoveryKey(): Promise<RecoveryKeyOutcome>;
  abstract replaceRecoveryKey(): Promise<RecoveryKeyOutcome>;
  abstract chooseSecondBackupFolder(): Promise<SecondBackupFolderChoice>;
  abstract restoreFromBackup(): Promise<BackupRestoreOutcome>;
  abstract findSuggestedBackups(): Promise<SuggestedBackups>;
  abstract getUpdateStatus(): Promise<UpdateStatus>;
  abstract checkForUpdates(): Promise<UpdateStatus>;
  abstract setUpdateChecks(enabled: boolean): Promise<UpdateStatus>;
  abstract restartToUpdate(): Promise<RestartToUpdateOutcome>;
  abstract onUpdateStatus(listener: (status: UpdateStatus) => void): Unsubscribe;
}
