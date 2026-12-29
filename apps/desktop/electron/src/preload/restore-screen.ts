import { RESTORE_SCREEN_OPERATIONS } from "../screens/restore/contract/operations.js";
import type { RestoreScreen } from "../screens/restore/contract/restore-screen.js";
import type { CopiesInFolder } from "../screens/restore/values/copies.js";
import type { DetailsOutcome } from "../screens/restore/values/details.js";
import type { RestoreOutcome } from "../screens/restore/values/restoring.js";
import type { RestoreScreenStart } from "../screens/restore/values/start.js";
import type { UnlockOutcome } from "../screens/restore/values/unlock.js";
import type { Invoke } from "./host-bridge.js";

export const restoreScreen = (invoke: Invoke): RestoreScreen => ({
  getStart: () =>
    invoke(RESTORE_SCREEN_OPERATIONS.getStart) as Promise<RestoreScreenStart>,
  unlock: (typedWords) =>
    invoke(
      RESTORE_SCREEN_OPERATIONS.unlock,
      typedWords.map(String),
    ) as Promise<UnlockOutcome>,
  pickFolder: () =>
    invoke(
      RESTORE_SCREEN_OPERATIONS.pickFolder,
    ) as Promise<CopiesInFolder | null>,
  listCopies: (folder) =>
    invoke(
      RESTORE_SCREEN_OPERATIONS.listCopies,
      String(folder),
    ) as Promise<CopiesInFolder>,
  openDetails: (copy, typedWords) =>
    invoke(
      RESTORE_SCREEN_OPERATIONS.openDetails,
      String(copy),
      typedWords.map(String),
    ) as Promise<DetailsOutcome>,
  restore: (copy) =>
    invoke(
      RESTORE_SCREEN_OPERATIONS.restore,
      String(copy),
    ) as Promise<RestoreOutcome>,
  quit: () => invoke(RESTORE_SCREEN_OPERATIONS.quit) as Promise<void>,
});
