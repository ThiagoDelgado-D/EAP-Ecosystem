import type { BrowserWindow, Session } from "electron";
import type { BridgeRegistry } from "../bridge-channel/index.js";
import type { DatabaseKeyLocation } from "../database-key/index.js";
import type { Keystore } from "../keystore/index.js";
import {
  readRecoveryKey,
  type RecoveryKeyFiles,
} from "../recovery-key/index.js";
import type { RestorePlaces } from "../restore/index.js";
import { databaseKeyUnlocker } from "./adapters/database-key-unlocker.js";
import { dialogFolderPicker } from "./adapters/dialog-folder-picker.js";
import { registerRestoreScreen } from "./adapters/register-restore-screen.js";
import { restoreCopyLister } from "./adapters/restore-copy-lister.js";
import { restoreCopyOpener } from "./adapters/restore-copy-opener.js";
import { restoreCopyPlacer } from "./adapters/restore-copy-placer.js";
import { openRestoreWindow } from "./adapters/restore-window.js";
import { placingAfter, type BeforePlacing } from "./common/placing-after.js";
import {
  restoreScreenHost,
  type RestoreScreenEnd,
  type RestoreScreenHostInput,
} from "./common/restore-screen-host.js";

export type { RestoreScreenEnd } from "./common/restore-screen-host.js";
export { unlockCauseOf } from "./adapters/unlock-cause.js";

export interface RestoreScreenPlaces {
  keystore: Keystore;
  location: DatabaseKeyLocation;
  recoveryKeyFiles: RecoveryKeyFiles;
  restore: RestorePlaces;
}

export interface RestoreScreenShell {
  registry: BridgeRegistry;
  preload: string;
  screens: Session;
  parent?: BrowserWindow;
  beforePlacing?: BeforePlacing;
}

export interface RestoreScreenSession {
  readonly ended: Promise<RestoreScreenEnd>;
  close(): void;
}

export const openRestoreScreen = (
  { registry, preload, screens, parent, beforePlacing }: RestoreScreenShell,
  { keystore, location, recoveryKeyFiles, restore }: RestoreScreenPlaces,
  input: RestoreScreenHostInput,
): RestoreScreenSession => {
  const window = openRestoreWindow(preload, screens, parent);
  const placer = restoreCopyPlacer(restore, keystore);
  const host = restoreScreenHost(
    {
      readRecoveryKey,
      unlocker: databaseKeyUnlocker({ keystore, location, recoveryKeyFiles }),
      lister: restoreCopyLister(restore.schemaMigrations),
      folderPicker: dialogFolderPicker(() => window),
      opener: restoreCopyOpener,
      placer: beforePlacing ? placingAfter(beforePlacing, placer) : placer,
    },
    input,
  );
  const unregister = registerRestoreScreen(registry, host.screen);
  void host.ended.then(unregister);
  window.once("closed", () => void host.screen.quit());

  return {
    ended: host.ended,
    close: () => {
      if (!window.isDestroyed()) window.close();
    },
  };
};
