import type { CopiesInFolder } from "../../../screens/restore/values/copies.js";
import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";
import type { UnlockOutcome } from "../../../screens/restore/values/unlock.js";
import type { RecoveryKey } from "../../recovery-key/index.js";
import type { CopyLister } from "./copy-lister.port.js";
import { copyRowOf } from "./copy-rows.js";
import type { DatabaseUnlocker } from "./database-unlocker.port.js";
import type { FolderPicker } from "./folder-picker.port.js";

export type RestoreScreenEnd =
  | { type: "unlocked"; databaseKey: string }
  | { type: "restored"; databaseKey: string }
  | { type: "quit" };

export interface RestoreScreenHandlers {
  getStart(): Promise<RestoreScreenStart>;
  unlock(typedWords: unknown): Promise<UnlockOutcome>;
  pickFolder(): Promise<CopiesInFolder | null>;
  listCopies(folder: unknown): Promise<CopiesInFolder>;
  quit(): Promise<void>;
}

export interface RestoreScreenHost {
  readonly screen: RestoreScreenHandlers;
  readonly ended: Promise<RestoreScreenEnd>;
}

export interface RestoreScreenHostDependencies {
  readRecoveryKey(typed: string): RecoveryKey | undefined;
  unlocker: DatabaseUnlocker;
  lister: CopyLister;
  folderPicker: FolderPicker;
}

export interface RestoreScreenHostInput {
  start: RestoreScreenStart;
  profileId: string | null;
}

export class RestoreScreenRequestRefusedError extends Error {
  constructor(operation: string) {
    super(`The restore screen sent ${operation} something it can't use.`);
    this.name = "RestoreScreenRequestRefusedError";
  }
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
  {
    readRecoveryKey,
    unlocker,
    lister,
    folderPicker,
  }: RestoreScreenHostDependencies,
  { start, profileId }: RestoreScreenHostInput,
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

  const copiesInFolder = (folder: string): CopiesInFolder => {
    const copies = lister.copiesIn(folder);
    if (!copies) return { listed: false, problem: "restore-unavailable" };

    const rows = copies.map((copy) => copyRowOf(copy, profileId));
    return { listed: true, folder, copies: rows };
  };

  const pickFolder = async (): Promise<CopiesInFolder | null> => {
    const folder = await folderPicker.pick();
    if (folder === null) return null;
    return copiesInFolder(folder);
  };

  const listCopies = (folder: unknown): Promise<CopiesInFolder> => {
    if (typeof folder !== "string") {
      return Promise.reject(new RestoreScreenRequestRefusedError("listCopies"));
    }
    return Promise.resolve(copiesInFolder(folder));
  };

  const quit = (): Promise<void> => {
    end({ type: "quit" });
    return Promise.resolve();
  };

  return {
    ended,
    screen: { getStart, unlock, pickFolder, listCopies, quit },
  };
};
