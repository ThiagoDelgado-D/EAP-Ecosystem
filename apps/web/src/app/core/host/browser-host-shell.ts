import type {
  BackupRestoreOutcome,
  HostFacts,
  LaunchState,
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

const NOTHING_SUPPORTED: HostFacts = {
  inPlaceUpdates: false,
  backups: false,
  appVersion: null,
  system: null,
};

const NO_UPDATES_IN_PLACE: UpdateStatus = { state: 'unsupported' };

export class BrowserHostShell extends HostShell {
  getHostFacts(): Promise<HostFacts> {
    return Promise.resolve(NOTHING_SUPPORTED);
  }

  getLaunchState(): Promise<LaunchState> {
    return Promise.resolve({ step: 'ready' });
  }

  createProfile(): Promise<ProfileCreation> {
    return Promise.resolve({ created: false, reason: 'unavailable' });
  }

  getRecoveryKeyStatus(): Promise<RecoveryKeyStatus> {
    return Promise.resolve('none');
  }

  showRecoveryKey(): Promise<RecoveryKeyOutcome> {
    return Promise.resolve('closed');
  }

  testRecoveryKey(): Promise<RecoveryKeyOutcome> {
    return Promise.resolve('closed');
  }

  replaceRecoveryKey(): Promise<RecoveryKeyOutcome> {
    return Promise.resolve('closed');
  }

  chooseSecondBackupFolder(): Promise<SecondBackupFolderChoice> {
    return Promise.resolve({ chosen: false, reason: 'unavailable' });
  }

  restoreFromBackup(): Promise<BackupRestoreOutcome> {
    return Promise.resolve({ restored: false, reason: 'unavailable' });
  }

  findSuggestedBackups(): Promise<SuggestedBackups> {
    return Promise.resolve({ found: false });
  }

  getUpdateStatus(): Promise<UpdateStatus> {
    return Promise.resolve(NO_UPDATES_IN_PLACE);
  }

  checkForUpdates(): Promise<UpdateStatus> {
    return Promise.resolve(NO_UPDATES_IN_PLACE);
  }

  setUpdateChecks(): Promise<UpdateStatus> {
    return Promise.resolve(NO_UPDATES_IN_PLACE);
  }

  restartToUpdate(): Promise<RestartToUpdateOutcome> {
    return Promise.resolve('nothing-to-install');
  }

  onUpdateStatus(): Unsubscribe {
    return () => undefined;
  }
}
