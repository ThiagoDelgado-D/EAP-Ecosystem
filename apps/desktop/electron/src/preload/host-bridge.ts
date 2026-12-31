import {
  HOST_EVENTS,
  HOST_OPERATIONS,
  type BackupRestoreOutcome,
  type HostBridge,
  type HostFacts,
  type LaunchState,
  type ProfileCreation,
  type RecoveryKeyOutcome,
  type RecoveryKeyStatus,
  type RestartToUpdateOutcome,
  type SecondBackupFolderChoice,
  type SuggestedBackups,
  type Unsubscribe,
  type UpdateStatus,
} from "desktop-channel";

export type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>;

export type Subscribe = (
  channel: string,
  listener: (payload: unknown) => void,
) => Unsubscribe;

export const hostBridge = (
  invoke: Invoke,
  subscribe: Subscribe,
): HostBridge => ({
  getHostFacts: () =>
    invoke(HOST_OPERATIONS.getHostFacts) as Promise<HostFacts>,
  getLaunchState: () =>
    invoke(HOST_OPERATIONS.getLaunchState) as Promise<LaunchState>,
  createProfile: ({ firstName, lastName }) =>
    invoke(HOST_OPERATIONS.createProfile, {
      firstName,
      lastName,
    }) as Promise<ProfileCreation>,
  getRecoveryKeyStatus: () =>
    invoke(HOST_OPERATIONS.getRecoveryKeyStatus) as Promise<RecoveryKeyStatus>,
  showRecoveryKey: () =>
    invoke(HOST_OPERATIONS.showRecoveryKey) as Promise<RecoveryKeyOutcome>,
  testRecoveryKey: () =>
    invoke(HOST_OPERATIONS.testRecoveryKey) as Promise<RecoveryKeyOutcome>,
  replaceRecoveryKey: () =>
    invoke(HOST_OPERATIONS.replaceRecoveryKey) as Promise<RecoveryKeyOutcome>,
  chooseSecondBackupFolder: () =>
    invoke(
      HOST_OPERATIONS.chooseSecondBackupFolder,
    ) as Promise<SecondBackupFolderChoice>,
  restoreFromBackup: () =>
    invoke(HOST_OPERATIONS.restoreFromBackup) as Promise<BackupRestoreOutcome>,
  findSuggestedBackups: () =>
    invoke(HOST_OPERATIONS.findSuggestedBackups) as Promise<SuggestedBackups>,
  getUpdateStatus: () =>
    invoke(HOST_OPERATIONS.getUpdateStatus) as Promise<UpdateStatus>,
  checkForUpdates: () =>
    invoke(HOST_OPERATIONS.checkForUpdates) as Promise<UpdateStatus>,
  setUpdateChecks: (enabled) =>
    invoke(
      HOST_OPERATIONS.setUpdateChecks,
      enabled === true,
    ) as Promise<UpdateStatus>,
  restartToUpdate: () =>
    invoke(HOST_OPERATIONS.restartToUpdate) as Promise<RestartToUpdateOutcome>,
  onUpdateStatus: (listener) =>
    subscribe(HOST_EVENTS.onUpdateStatus, (status) =>
      listener(status as UpdateStatus),
    ),
});
