import { app, safeStorage } from "electron";
import { isProtectedCiphertext } from "../common/ciphertext-protection.js";
import type { Keystore } from "../common/keystore.port.js";
import { waitUntil, type Patience } from "../common/wait-until.js";
import { keystoreKeyOnDisk } from "./local-state-file.js";

const KEYSTORE_KEY_SAVE_PATIENCE: Patience = {
  intervalMs: 250,
  timeoutMs: 30_000,
};

export const electronKeystore: Keystore = {
  backend: () =>
    process.platform === "linux" ? safeStorage.getSelectedStorageBackend() : process.platform,
  isAvailable: () => safeStorage.isAsyncEncryptionAvailable(),
  encrypt: (secret) => safeStorage.encryptStringAsync(secret),
  decrypt: async (encrypted) => {
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
      Buffer.from(encrypted),
    );
    return { secret: result, shouldReEncrypt };
  },
  protects: (encrypted) => isProtectedCiphertext(process.platform, encrypted),
  waitUntilSaved: () =>
    process.platform === "win32"
      ? waitUntil(
          () => keystoreKeyOnDisk(app.getPath("userData")),
          KEYSTORE_KEY_SAVE_PATIENCE,
        )
      : Promise.resolve(true),
};
