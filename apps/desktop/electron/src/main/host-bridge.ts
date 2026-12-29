import type {
  BackupRestoreOutcome,
  HostFacts,
  HostOperation,
  LaunchState,
  LocalAccessAnswer,
  LocalProfileName,
  ProfileCreation,
  SecondBackupFolderChoice,
  SuggestedBackups,
} from "desktop-channel";
import type { LocalAccessClient } from "./api-process/index.js";
import type { RecoveryKeyHost } from "./recovery-key-screen/index.js";
import type { UpdatesHost } from "./updates/updates-host.js";

export type BridgeHandlers = Record<
  HostOperation,
  (...args: unknown[]) => Promise<unknown>
>;

export class LocalAccessUnavailableError extends Error {
  constructor(reason: string) {
    super(`Cauce couldn't check for its local profile: ${reason}`);
    this.name = "LocalAccessUnavailableError";
  }
}

const isOptionalString = (value: unknown): boolean =>
  value === undefined || value === null || typeof value === "string";

export const profileNameFrom = (
  value: unknown,
): LocalProfileName | undefined => {
  if (typeof value !== "object" || value === null) return undefined;
  const { firstName, lastName } = value as Record<string, unknown>;
  if (typeof firstName !== "string" || !isOptionalString(lastName)) {
    return undefined;
  }
  return { firstName, lastName: lastName as string | null | undefined };
};

export const launchStateFrom = (answer: LocalAccessAnswer): LaunchState => {
  if (answer.type === "no-profile") return { step: "profile-needed" };
  if (answer.type === "session") return { step: "ready" };
  throw new LocalAccessUnavailableError(
    answer.type === "local-access-failed" ? answer.reason : answer.type,
  );
};

const UNAVAILABLE: ProfileCreation = { created: false, reason: "unavailable" };

export interface HostBridgeState {
  launchState: LaunchState;
}

export const hostBridgeHandlers = (
  localAccess: LocalAccessClient,
  state: HostBridgeState,
  placeSession: (refreshToken: string) => Promise<void>,
  recoveryKey: Pick<
    RecoveryKeyHost,
    "prepare" | "status" | "show" | "test" | "replace"
  >,
  chooseSecondBackupFolder: () => Promise<SecondBackupFolderChoice>,
  restoreFromBackup: () => Promise<BackupRestoreOutcome>,
  findSuggestedBackups: () => SuggestedBackups,
  updates: Pick<UpdatesHost, "status" | "check" | "setChecks" | "restart">,
  facts: HostFacts,
): BridgeHandlers => ({
  getHostFacts: () => Promise.resolve(facts),
  getLaunchState: () => Promise.resolve(state.launchState),
  createProfile: async (value) => {
    if (state.launchState.step === "ready") {
      return { created: false, reason: "profile-exists" };
    }
    const profile = profileNameFrom(value);
    if (!profile) return { created: false, reason: "invalid-name" };

    const answer = await localAccess.createProfile(profile);
    if (answer instanceof Error) return UNAVAILABLE;
    if (answer.type === "profile-refused") {
      return { created: false, reason: answer.reason };
    }
    if (answer.type !== "session") return UNAVAILABLE;

    await placeSession(answer.refreshToken);
    await recoveryKey.prepare(answer.profileId);
    state.launchState = { step: "ready" };
    return { created: true };
  },
  getRecoveryKeyStatus: () => Promise.resolve(recoveryKey.status()),
  showRecoveryKey: () => recoveryKey.show(),
  testRecoveryKey: () => recoveryKey.test(),
  replaceRecoveryKey: () => recoveryKey.replace(),
  chooseSecondBackupFolder: () => chooseSecondBackupFolder(),
  getUpdateStatus: () => Promise.resolve(updates.status()),
  checkForUpdates: () => updates.check(),
  setUpdateChecks: (enabled) =>
    typeof enabled === "boolean"
      ? updates.setChecks(enabled)
      : Promise.resolve(updates.status()),
  restartToUpdate: () => updates.restart(),
  restoreFromBackup: () => {
    if (state.launchState.step === "ready") {
      return Promise.resolve({ restored: false, reason: "profile-exists" });
    }
    return restoreFromBackup();
  },
  findSuggestedBackups: () => {
    if (state.launchState.step === "ready") {
      return Promise.resolve({ found: false });
    }
    return Promise.resolve(findSuggestedBackups());
  },
});
