import { safeStorage } from "electron";
import { isProtectedCiphertext } from "../common/ciphertext-protection.js";
import type { Keystore } from "../common/keystore.port.js";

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
};
