import type { BackupDetails } from "backup-envelope";
import type {
  BackupCopyRow,
  CopiesInFolder,
} from "../../../screens/restore/values/copies.js";
import type {
  BackupCopyDetails,
  DetailsOutcome,
} from "../../../screens/restore/values/details.js";
import type { RestoreScreenStart } from "../../../screens/restore/values/start.js";
import type { UnlockOutcome } from "../../../screens/restore/values/unlock.js";
import type { RestoreOutcome } from "../../../screens/restore/values/restoring.js";
import type { RecoveryKey } from "../../recovery-key/index.js";
import type { RecoveredBackup } from "../../restore/index.js";
import type { CopyLister } from "./copy-lister.port.js";
import type { CopyOpener } from "./copy-opener.port.js";
import type { CopyPlacer } from "./copy-placer.port.js";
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
  openDetails(copy: unknown, typedWords: unknown): Promise<DetailsOutcome>;
  restore(copy: unknown): Promise<RestoreOutcome>;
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
  opener: CopyOpener;
  placer: CopyPlacer;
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

const isUsable = (row: BackupCopyRow): boolean =>
  row.readable && row.blockedBy === null;

const detailsOf = (details: BackupDetails): BackupCopyDetails => ({
  computerName: details.computerName,
  appVersion: details.appVersion,
  operatingSystem: details.operatingSystem,
  resources: details.resources,
  focusSessions: details.focusSessions,
  learningPaths: details.learningPaths,
  lastActivityAt: details.lastActivityAt,
});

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
    opener,
    placer,
  }: RestoreScreenHostDependencies,
  { start, profileId }: RestoreScreenHostInput,
): RestoreScreenHost => {
  let end: (ending: RestoreScreenEnd) => void = () => undefined;
  const ended = new Promise<RestoreScreenEnd>((resolve) => {
    end = resolve;
  });

  let usableCopies: readonly string[] = [];
  let chosen: { copy: string; recovered: RecoveredBackup } | undefined;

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
    usableCopies = rows.filter(isUsable).map((row) => row.copy);
    chosen = undefined;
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

  const otherComputerNames = (
    copy: string,
    recoveryKey: RecoveryKey,
    ownComputerName: string | null,
  ): string[] => {
    const names = new Set<string>();
    for (const other of usableCopies) {
      if (other === copy) continue;

      const opening = opener.open(other, recoveryKey);
      if (!opening.opened) continue;

      const name = opening.details.computerName;
      if (name !== null && name !== ownComputerName) names.add(name);
    }
    return [...names];
  };

  const openDetails = (
    copy: unknown,
    typedWords: unknown,
  ): Promise<DetailsOutcome> => {
    if (typeof copy !== "string" || !usableCopies.includes(copy)) {
      return Promise.reject(
        new RestoreScreenRequestRefusedError("openDetails"),
      );
    }

    const recoveryKey = recoveryKeyIn(readRecoveryKey, typedWords);
    if (!recoveryKey) {
      return Promise.resolve({ opened: false, problem: "words-unreadable" });
    }

    const opening = opener.open(copy, recoveryKey);
    if (!opening.opened) {
      return Promise.resolve({ opened: false, problem: opening.problem });
    }

    chosen = { copy, recovered: opening.recovered };
    return Promise.resolve({
      opened: true,
      details: detailsOf(opening.details),
      otherComputerNames: otherComputerNames(
        copy,
        recoveryKey,
        opening.details.computerName,
      ),
    });
  };

  const restore = async (copy: unknown): Promise<RestoreOutcome> => {
    if (typeof copy !== "string" || chosen?.copy !== copy) {
      throw new RestoreScreenRequestRefusedError("restore");
    }

    const { recovered } = chosen;
    const placing = await placer.place(copy, recovered);
    if (!placing.placed) return { restored: false, problem: placing.problem };

    end({ type: "restored", databaseKey: recovered.databaseKey });
    return { restored: true, keyKept: placing.keyKept };
  };

  const quit = (): Promise<void> => {
    end({ type: "quit" });
    return Promise.resolve();
  };

  return {
    ended,
    screen: {
      getStart,
      unlock,
      pickFolder,
      listCopies,
      openDetails,
      restore,
      quit,
    },
  };
};
