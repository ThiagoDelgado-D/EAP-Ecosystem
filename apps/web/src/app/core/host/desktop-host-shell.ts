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
import { HostShell } from './host-shell';

export class DesktopHostShell extends HostShell {
  constructor(private readonly bridge: HostBridge) {
    super();
  }

  getHostFacts(): Promise<HostFacts> {
    return this.bridge.getHostFacts();
  }

  getLaunchState(): Promise<LaunchState> {
    return this.bridge.getLaunchState();
  }

  createProfile(profile: LocalProfileName): Promise<ProfileCreation> {
    return this.bridge.createProfile(profile);
  }

  getRecoveryKeyStatus(): Promise<RecoveryKeyStatus> {
    return this.bridge.getRecoveryKeyStatus();
  }

  showRecoveryKey(): Promise<RecoveryKeyOutcome> {
    return this.bridge.showRecoveryKey();
  }

  testRecoveryKey(): Promise<RecoveryKeyOutcome> {
    return this.bridge.testRecoveryKey();
  }

  replaceRecoveryKey(): Promise<RecoveryKeyOutcome> {
    return this.bridge.replaceRecoveryKey();
  }

  chooseSecondBackupFolder(): Promise<SecondBackupFolderChoice> {
    return this.bridge.chooseSecondBackupFolder();
  }

  restoreFromBackup(): Promise<BackupRestoreOutcome> {
    return this.bridge.restoreFromBackup();
  }

  findSuggestedBackups(): Promise<SuggestedBackups> {
    return this.bridge.findSuggestedBackups();
  }

  getUpdateStatus(): Promise<UpdateStatus> {
    return this.bridge.getUpdateStatus();
  }

  checkForUpdates(): Promise<UpdateStatus> {
    return this.bridge.checkForUpdates();
  }

  setUpdateChecks(enabled: boolean): Promise<UpdateStatus> {
    return this.bridge.setUpdateChecks(enabled);
  }

  restartToUpdate(): Promise<RestartToUpdateOutcome> {
    return this.bridge.restartToUpdate();
  }

  onUpdateStatus(listener: (status: UpdateStatus) => void): Unsubscribe {
    return this.bridge.onUpdateStatus(listener);
  }
}
