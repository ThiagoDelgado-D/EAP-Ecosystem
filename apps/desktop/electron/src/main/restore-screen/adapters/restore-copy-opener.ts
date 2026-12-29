import {
  BackupRecoveryKeyMismatchError,
  openBackupDetails,
  recoverBackupKey,
} from "../../restore/index.js";
import type { CopyOpener, CopyOpening } from "../common/copy-opener.port.js";

export const restoreCopyOpener: CopyOpener = {
  open: (copy, recoveryKey): CopyOpening => {
    const recovered = recoverBackupKey(copy, recoveryKey);
    if (recovered instanceof BackupRecoveryKeyMismatchError) {
      return { opened: false, problem: "words-rejected" };
    }
    if (recovered instanceof Error) {
      return { opened: false, problem: "copy-damaged" };
    }

    const details = openBackupDetails(
      recovered.envelope,
      recovered.databaseKey,
    );
    if (details instanceof Error) {
      return { opened: false, problem: "copy-damaged" };
    }

    return { opened: true, details, recovered };
  },
};
