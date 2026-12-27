import { createDecipheriv, hkdfSync } from "node:crypto";
import {
  BACKUP_DETAILS_CIPHER,
  BACKUP_DETAILS_KEY_LABEL,
} from "backup-envelope";
import type { BackupDetailsCrypto } from "../common/backup-details-crypto.port.js";

const DETAILS_KEY_BYTES = 32;
const TAG_BYTES = 16;

const detailsKey = (databaseKey: string): Buffer =>
  Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(databaseKey, "hex"),
      Buffer.alloc(0),
      BACKUP_DETAILS_KEY_LABEL,
      DETAILS_KEY_BYTES,
    ),
  );

export const nodeBackupDetailsCrypto: BackupDetailsCrypto = {
  open: (sealed, databaseKey, associatedData) => {
    try {
      const decipher = createDecipheriv(
        BACKUP_DETAILS_CIPHER,
        detailsKey(databaseKey),
        Buffer.from(sealed.nonce, "base64"),
        { authTagLength: TAG_BYTES },
      );
      decipher.setAAD(Buffer.from(associatedData));
      decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
      return Buffer.concat([
        decipher.update(Buffer.from(sealed.ciphertext, "base64")),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      return undefined;
    }
  },
};
