import {
  HOST_OPERATIONS,
  type HostBridge,
  type HostFacts,
  type LaunchState,
  type ProfileCreation,
  type RecoveryKeyOutcome,
  type RecoveryKeyStatus,
  type SecondBackupFolderChoice,
} from "desktop-channel";

export type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>;

export const hostBridge = (invoke: Invoke): HostBridge => ({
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
    invoke(
      HOST_OPERATIONS.getRecoveryKeyStatus,
    ) as Promise<RecoveryKeyStatus>,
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
});
