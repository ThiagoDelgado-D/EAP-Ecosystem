import type { HostBridge, HostFacts } from 'desktop-channel';
import { vi } from 'vitest';
import { DEPLOYMENT_DESCRIPTOR_NAME } from './deployment';

export const NOTHING_SUPPORTED: HostFacts = {
  inPlaceUpdates: false,
  backups: false,
  appVersion: null,
  system: null,
};

export const EVERYTHING_SUPPORTED: HostFacts = {
  inPlaceUpdates: true,
  backups: true,
  appVersion: '1.0.2',
  system: 'Windows 10.0.22621 (x64)',
};

export function describeDeployment(deployment: string) {
  const descriptor = document.createElement('meta');
  descriptor.name = DEPLOYMENT_DESCRIPTOR_NAME;
  descriptor.content = deployment;
  document.head.append(descriptor);
}

export function forgetDeployment() {
  document.head
    .querySelectorAll(`meta[name="${DEPLOYMENT_DESCRIPTOR_NAME}"]`)
    .forEach((descriptor) => descriptor.remove());
}

export function shellBridge(): HostBridge {
  return {
    getHostFacts: vi.fn().mockResolvedValue(EVERYTHING_SUPPORTED),
    getLaunchState: vi.fn().mockResolvedValue({ step: 'profile-needed' }),
    createProfile: vi.fn().mockResolvedValue({ created: true }),
    getRecoveryKeyStatus: vi.fn().mockResolvedValue('pending'),
    showRecoveryKey: vi.fn().mockResolvedValue('confirmed'),
    testRecoveryKey: vi.fn().mockResolvedValue('confirmed'),
    replaceRecoveryKey: vi.fn().mockResolvedValue('closed'),
    chooseSecondBackupFolder: vi.fn().mockResolvedValue({ chosen: true }),
    restoreFromBackup: vi.fn().mockResolvedValue({ restored: false, reason: 'cancelled' }),
    findSuggestedBackups: vi.fn().mockResolvedValue({ found: false }),
    getUpdateStatus: vi.fn().mockResolvedValue({ state: 'ready', version: '1.0.3' }),
    checkForUpdates: vi.fn().mockResolvedValue({ state: 'up-to-date' }),
    setUpdateChecks: vi.fn().mockResolvedValue({ state: 'off' }),
    restartToUpdate: vi.fn().mockResolvedValue('restarting'),
    onUpdateStatus: vi.fn().mockReturnValue(vi.fn()),
  };
}
