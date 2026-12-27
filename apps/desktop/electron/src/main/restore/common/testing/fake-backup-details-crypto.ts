import {
  BACKUP_DETAILS_CIPHER,
  type SealedBackupDetails,
} from "backup-envelope";
import type { BackupDetailsCrypto } from "../backup-details-crypto.port.js";

const tagOf = (databaseKey: string, associatedData: string): string =>
  `${databaseKey}|${associatedData}`;

export const fakeSealedDetails = (
  plaintext: string,
  databaseKey: string,
  associatedData: string,
): SealedBackupDetails => ({
  cipher: BACKUP_DETAILS_CIPHER,
  nonce: "fake-nonce",
  ciphertext: plaintext,
  tag: tagOf(databaseKey, associatedData),
});

export class FakeBackupDetailsCrypto implements BackupDetailsCrypto {
  open(
    sealed: SealedBackupDetails,
    databaseKey: string,
    associatedData: string,
  ): string | undefined {
    if (sealed.tag !== tagOf(databaseKey, associatedData)) return undefined;
    return sealed.ciphertext;
  }
}
