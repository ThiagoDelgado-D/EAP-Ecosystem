import type {
  HostFacts,
  HostOperation,
  LaunchState,
  LocalAccessAnswer,
  LocalProfileName,
  ProfileCreation,
  SecondBackupFolderChoice,
} from "desktop-channel";
import type { LocalAccessClient } from "./local-access.js";
import type { RecoveryKeyHost } from "./recovery-key/recovery-key-host.js";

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

const HOST_FACTS: HostFacts = { inPlaceUpdates: false, backups: false };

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
): BridgeHandlers => ({
  getHostFacts: () => Promise.resolve(HOST_FACTS),
  getLaunchState: () => Promise.resolve(state.launchState),
  createProfile: async (value) => {
    if (state.launchState.step === "ready") {
      return { created: false, reason: "profile-exists" };
    }
    const profile = profileNameFrom(value);
    if (!profile) return { created: false, reason: "invalid-name" };

    let answer: LocalAccessAnswer;
    try {
      answer = await localAccess.createProfile(profile);
    } catch {
      return UNAVAILABLE;
    }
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
});
