import { existsSync, readFileSync, rmSync } from "node:fs";
import type { Keystore } from "../keystore/index.js";
import { writePrivateFile } from "../private-files/index.js";
import {
  generateRecoveryKey,
  readWrappedDatabaseKey,
  recoveryKeyFingerprint,
  recoveryKeyFrom,
  unwrapDatabaseKey,
  wrapDatabaseKey,
  writeWrappedDatabaseKey,
  type RecoveryKey,
} from "./recovery-key.js";
import { RecoveryKeyUnprotectedError } from "./common/recovery-key.errors.js";
import {
  secretFromHex,
  secretToHex,
} from "./common/recovery-key-secret-format.js";

export { RecoveryKeyUnprotectedError } from "./common/recovery-key.errors.js";

export interface RecoveryKeyFiles {
  wrappedKeyFile: string;
  pendingKeyFile: string;
}

export type RecoveryKeyState =
  { status: "confirmed" } | { status: "pending"; recoveryKey: RecoveryKey };

interface StoredPendingKey {
  backend: string;
  encryptedSecret: string;
}

const readStoredPendingKey = (file: string): StoredPendingKey | undefined => {
  try {
    const stored = JSON.parse(readFileSync(file, "utf8")) as Record<
      string,
      unknown
    >;
    const { backend, encryptedSecret } = stored;
    if (typeof backend !== "string" || typeof encryptedSecret !== "string") {
      return undefined;
    }
    return { backend, encryptedSecret };
  } catch {
    return undefined;
  }
};

const readPendingRecoveryKey = async (
  keystore: Keystore,
  file: string,
): Promise<RecoveryKey | undefined> => {
  const stored = readStoredPendingKey(file);
  if (stored?.backend !== keystore.backend()) return undefined;

  try {
    const { secret } = await keystore.decrypt(
      Buffer.from(stored.encryptedSecret, "base64"),
    );
    const pendingSecret = secretFromHex(secret);
    if (!pendingSecret) return undefined;
    return recoveryKeyFrom(pendingSecret);
  } catch {
    return undefined;
  }
};

const writePendingRecoveryKey = async (
  keystore: Keystore,
  file: string,
  recoveryKey: RecoveryKey,
): Promise<void> => {
  const encrypted = await keystore.encrypt(secretToHex(recoveryKey.secret));
  if (!keystore.protects(encrypted)) throw new RecoveryKeyUnprotectedError();

  const stored: StoredPendingKey = {
    backend: keystore.backend(),
    encryptedSecret: Buffer.from(encrypted).toString("base64"),
  };
  writePrivateFile(file, JSON.stringify(stored));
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
  { wrappedKeyFile, pendingKeyFile }: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
): Promise<RecoveryKeyState> => {
  const recoveryKey = generateRecoveryKey();
  await writePendingRecoveryKey(keystore, pendingKeyFile, recoveryKey);
  writeWrappedDatabaseKey(
    wrappedKeyFile,
    wrapDatabaseKey(databaseKey, recoveryKey, profileId),
  );
  return { status: "pending", recoveryKey };
};

export const prepareRecoveryKey = async (
  keystore: Keystore,
  files: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
): Promise<RecoveryKeyState> => {
  if (existsSync(files.pendingKeyFile)) {
    const pending = await readPendingRecoveryKey(
      keystore,
      files.pendingKeyFile,
    );
    if (
      pending &&
      opensDatabaseKey(files.wrappedKeyFile, pending, databaseKey, profileId)
    ) {
      return { status: "pending", recoveryKey: pending };
    }
    return startNewRecoveryKey(keystore, files, databaseKey, profileId);
  }

  if (existsSync(files.wrappedKeyFile)) return { status: "confirmed" };

  return startNewRecoveryKey(keystore, files, databaseKey, profileId);
};

export const confirmRecoveryKey = (files: RecoveryKeyFiles): void => {
  rmSync(files.pendingKeyFile, { force: true });
};

export const replaceRecoveryKey = (
  files: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
  recoveryKey: RecoveryKey,
): void => {
  writeWrappedDatabaseKey(
    files.wrappedKeyFile,
    wrapDatabaseKey(databaseKey, recoveryKey, profileId),
  );
  rmSync(files.pendingKeyFile, { force: true });
};
