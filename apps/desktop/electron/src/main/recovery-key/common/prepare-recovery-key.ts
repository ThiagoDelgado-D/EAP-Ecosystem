import type { Keystore } from "../../keystore/index.js";
import { opensDatabaseKey } from "./opens-database-key.js";
import { RecoveryKeyUnprotectedError } from "./recovery-key.errors.js";
import type { RecoveryKeyCrypto } from "./recovery-key-crypto.port.js";
import { secretFromHex, secretToHex } from "./recovery-key-secret-format.js";
import type { RecoveryKeyStorage } from "./recovery-key-storage.port.js";
import type { RecoveryKey, RecoveryKeyState } from "./recovery-key.types.js";
import { recoveryKeyFrom } from "./recovery-key-words.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

export interface PrepareRecoveryKeyDependencies {
  keystore: Keystore;
  storage: RecoveryKeyStorage;
  crypto: RecoveryKeyCrypto;
}

export interface PrepareRecoveryKeyInput {
  databaseKey: string;
  profileId: string;
}

const readPendingRecoveryKey = async ({
  keystore,
  storage,
}: PrepareRecoveryKeyDependencies): Promise<RecoveryKey | undefined> => {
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
  { keystore, storage }: PrepareRecoveryKeyDependencies,
  recoveryKey: RecoveryKey,
): Promise<void | RecoveryKeyUnprotectedError> => {
  const encrypted = await keystore.encrypt(secretToHex(recoveryKey.secret));
  if (!keystore.protects(encrypted)) return new RecoveryKeyUnprotectedError();

  storage.writePendingKey({
    backend: keystore.backend(),
    encryptedSecret: encrypted,
  });
};

const startNewRecoveryKey = async (
  dependencies: PrepareRecoveryKeyDependencies,
  { databaseKey, profileId }: PrepareRecoveryKeyInput,
): Promise<RecoveryKeyState | RecoveryKeyUnprotectedError> => {
  const { storage, crypto } = dependencies;
  const recoveryKey = recoveryKeyFrom(crypto.generateSecret());
  const written = await writePendingRecoveryKey(dependencies, recoveryKey);
  if (written instanceof RecoveryKeyUnprotectedError) return written;

  storage.writeWrappedKey(
    wrapDatabaseKey({ crypto }, { databaseKey, recoveryKey, profileId }),
  );
  return { status: "pending", recoveryKey };
};

const recoveryKeyStateFor = async (
  dependencies: PrepareRecoveryKeyDependencies,
  input: PrepareRecoveryKeyInput,
): Promise<RecoveryKeyState | RecoveryKeyUnprotectedError> => {
  const { storage, crypto } = dependencies;
  const { databaseKey, profileId } = input;
  if (storage.hasPendingKey()) {
    const pending = await readPendingRecoveryKey(dependencies);
    if (
      pending &&
      opensDatabaseKey(
        { storage, crypto },
        { recoveryKey: pending, databaseKey, profileId },
      )
    ) {
      return { status: "pending", recoveryKey: pending };
    }
    return startNewRecoveryKey(dependencies, input);
  }

  if (storage.hasWrappedKey()) return { status: "confirmed" };

  return startNewRecoveryKey(dependencies, input);
};

export const prepareRecoveryKey = async (
  dependencies: PrepareRecoveryKeyDependencies,
  input: PrepareRecoveryKeyInput,
): Promise<RecoveryKeyState | RecoveryKeyUnprotectedError> => {
  const state = await recoveryKeyStateFor(dependencies, input);
  if (state instanceof RecoveryKeyUnprotectedError) return state;

  const { storage } = dependencies;
  if (storage.readProfileId() !== input.profileId) {
    storage.writeProfileId(input.profileId);
  }
  return state;
};
