import type {
  HostFacts,
  LaunchState,
  ProfileCreation,
  RecoveryKeyOutcome,
  RecoveryKeyStatus,
  SecondBackupFolderChoice,
} from 'desktop-channel';
import { HostShell } from './host-shell';

const NOTHING_SUPPORTED: HostFacts = { inPlaceUpdates: false, backups: false };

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
}
