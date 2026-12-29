import {
  listBackupCopies,
  RestoreUnavailableError,
} from "../../restore/index.js";
import type { CopyLister } from "../common/copy-lister.port.js";

export const restoreCopyLister = (schemaMigrations: string): CopyLister => ({
  copiesIn: (folder) => {
    const copies = listBackupCopies(schemaMigrations, folder);
    if (copies instanceof RestoreUnavailableError) return undefined;
    return copies;
  },
});
