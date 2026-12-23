import type { RecoveryKeyStatus } from 'desktop-channel';
import type { BackupFolders } from './backup-folders';

export interface DataProtectionSteps {
  recoveryKeySaved: boolean;
  secondFolderAdded: boolean;
}

export interface DataProtectionChecklist {
  steps: DataProtectionSteps;
  done: number;
  total: number;
  left: number;
}

const ENCRYPTED_STEPS = 1;

export const dataProtectionChecklistFor = (
  recoveryKey: RecoveryKeyStatus | null,
  folders: BackupFolders | null,
): DataProtectionChecklist | null => {
  if (recoveryKey === null || recoveryKey === 'none' || folders === null) return null;
  const steps: DataProtectionSteps = {
    recoveryKeySaved: recoveryKey === 'confirmed',
    secondFolderAdded: folders.secondFolder !== null,
  };
  const pending = Object.values(steps).filter((done) => !done).length;
  if (pending === 0) return null;
  const total = ENCRYPTED_STEPS + Object.keys(steps).length;
  return { steps, done: total - pending, total, left: pending };
};
