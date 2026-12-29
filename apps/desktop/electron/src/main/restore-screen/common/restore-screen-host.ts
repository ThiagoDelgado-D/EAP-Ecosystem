import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";
import type { UnlockOutcome } from "../../../screens/restore/values/unlock.js";
import type { RecoveryKey } from "../../recovery-key/index.js";
import type { DatabaseUnlocker } from "./database-unlocker.port.js";

export type RestoreScreenEnd =
  | { type: "unlocked"; databaseKey: string }
  | { type: "restored"; databaseKey: string }
  | { type: "quit" };

export interface RestoreScreenHandlers {
  getStart(): Promise<RestoreScreenStart>;
  unlock(typedWords: unknown): Promise<UnlockOutcome>;
  quit(): Promise<void>;
}

export interface RestoreScreenHost {
  readonly screen: RestoreScreenHandlers;
  readonly ended: Promise<RestoreScreenEnd>;
}

export interface RestoreScreenHostDependencies {
  readRecoveryKey(typed: string): RecoveryKey | undefined;
  unlocker: DatabaseUnlocker;
}

export interface RestoreScreenHostInput {
  start: RestoreScreenStart;
}

const recoveryKeyIn = (
  readRecoveryKey: RestoreScreenHostDependencies["readRecoveryKey"],
  typedWords: unknown,
): RecoveryKey | undefined => {
  if (!Array.isArray(typedWords)) return undefined;
  if (!typedWords.every((word) => typeof word === "string")) return undefined;
  return readRecoveryKey(typedWords.join(" "));
};

export const restoreScreenHost = (
  { readRecoveryKey, unlocker }: RestoreScreenHostDependencies,
  { start }: RestoreScreenHostInput,
): RestoreScreenHost => {
  let end: (ending: RestoreScreenEnd) => void = () => undefined;
  const ended = new Promise<RestoreScreenEnd>((resolve) => {
    end = resolve;
  });

  const getStart = (): Promise<RestoreScreenStart> => Promise.resolve(start);

  const unlock = async (typedWords: unknown): Promise<UnlockOutcome> => {
    const recoveryKey = recoveryKeyIn(readRecoveryKey, typedWords);
    if (!recoveryKey) return { unlocked: false, problem: "words-unreadable" };

    const unlocking = await unlocker.unlock(recoveryKey);
    if (!unlocking.unlocked) {
      return { unlocked: false, problem: unlocking.problem };
    }

    end({ type: "unlocked", databaseKey: unlocking.databaseKey });
    return { unlocked: true };
  };

  const quit = (): Promise<void> => {
    end({ type: "quit" });
    return Promise.resolve();
  };

  return { ended, screen: { getStart, unlock, quit } };
};
