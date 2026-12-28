import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { BACKUP_FILES } from "backup-envelope";
import type { BackupChecksum } from "../common/backup-checksum.port.js";

export const nodeBackupChecksum: BackupChecksum = {
  ofDatabase: async (backup) => {
    const hash = createHash("sha256");
    try {
      await pipeline(
        createReadStream(join(backup, BACKUP_FILES.database)),
        hash,
      );
    } catch {
      return undefined;
    }
    return hash.digest("hex");
  },
};
