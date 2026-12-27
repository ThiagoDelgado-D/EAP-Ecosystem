import type { Keystore } from "../keystore/index.js";
import {
  recoveryKeyFiles,
  type RecoveryKeyFiles,
} from "./adapters/recovery-key-files.js";
import {
  generateRecoveryKey,
  readWrappedDatabaseKey,
  recoveryKeyFingerprint,
  recoveryKeyFrom,
  unwrapDatabaseKey,
  wrapDatabaseKey,
  type RecoveryKey,
} from "./recovery-key.js";
import { RecoveryKeyUnprotectedError } from "./common/recovery-key.errors.js";
import type { RecoveryKeyStorage } from "./common/recovery-key-storage.port.js";
import {
  secretFromHex,
  secretToHex,
} from "./common/recovery-key-secret-format.js";

export { RecoveryKeyUnprotectedError } from "./common/recovery-key.errors.js";
export type { RecoveryKeyFiles } from "./adapters/recovery-key-files.js";

export type RecoveryKeyState =
  { status: "confirmed" } | { status: "pending"; recoveryKey: RecoveryKey };

const readPendingRecoveryKey = async (
  keystore: Keystore,
  storage: RecoveryKeyStorage,
): Promise<RecoveryKey | undefined> => {
  const stored = storage.readPendingKey();
  if (stored?.backend !== keystore.backend()) return undefined;

  try {
    const { secret } = await keystore.decrypt(stored.encryptedSecret);
    const pendingSecret = secretFromHex(secret);
    if (!pendingSecret) return undefined;
    return recoveryKeyFrom(pendingSecret);
  } catch {
    return undefined;
  }
};

const writePendingRecoveryKey = async (
  keystore: Keystore,
  storage: RecoveryKeyStorage,
  recoveryKey: RecoveryKey,
): Promise<void> => {
  const encrypted = await keystore.encrypt(secretToHex(recoveryKey.secret));
  if (!keystore.protects(encrypted)) throw new RecoveryKeyUnprotectedError();

  storage.writePendingKey({
    backend: keystore.backend(),
    encryptedSecret: encrypted,
  });
};

export const opensDatabaseKey = (
  wrappedKeyFile: string,
  recoveryKey: RecoveryKey,
  databaseKey: string,
  profileId: string,
): boolean => {
  try {
    const wrapped = readWrappedDatabaseKey(wrappedKeyFile);
    return (
      wrapped.fingerprint === recoveryKeyFingerprint(recoveryKey) &&
      unwrapDatabaseKey(wrapped, recoveryKey, profileId) === databaseKey
    );
  } catch {
    return false;
  }
};

const startNewRecoveryKey = async (
  keystore: Keystore,
  storage: RecoveryKeyStorage,
  databaseKey: string,
  profileId: string,
): Promise<RecoveryKeyState> => {
  const recoveryKey = generateRecoveryKey();
  await writePendingRecoveryKey(keystore, storage, recoveryKey);
  storage.writeWrappedKey(wrapDatabaseKey(databaseKey, recoveryKey, profileId));
  return { status: "pending", recoveryKey };
};

export const prepareRecoveryKey = async (
  keystore: Keystore,
  files: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
): Promise<RecoveryKeyState> => {
  const storage = recoveryKeyFiles(files);
  if (storage.hasPendingKey()) {
    const pending = await readPendingRecoveryKey(keystore, storage);
    if (
      pending &&
      opensDatabaseKey(files.wrappedKeyFile, pending, databaseKey, profileId)
    ) {
      return { status: "pending", recoveryKey: pending };
    }
    return startNewRecoveryKey(keystore, storage, databaseKey, profileId);
  }

  if (storage.hasWrappedKey()) return { status: "confirmed" };

  return startNewRecoveryKey(keystore, storage, databaseKey, profileId);
};

export const confirmRecoveryKey = (files: RecoveryKeyFiles): void => {
  recoveryKeyFiles(files).removePendingKey();
};

export const replaceRecoveryKey = (
  files: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
  recoveryKey: RecoveryKey,
): void => {
  const storage = recoveryKeyFiles(files);
  storage.writeWrappedKey(wrapDatabaseKey(databaseKey, recoveryKey, profileId));
  storage.removePendingKey();
};
