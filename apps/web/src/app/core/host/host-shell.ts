import type {
  HostBridge,
  HostFacts,
  LaunchState,
  LocalProfileName,
  ProfileCreation,
  RecoveryKeyOutcome,
  RecoveryKeyStatus,
  SecondBackupFolderChoice,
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
}
