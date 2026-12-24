import { safeStorage } from "electron";
import type { Keystore } from "./keystore/index.js";

const KEYRING_CIPHERTEXT_PREFIX = "v11";

export const isProtectedCiphertext = (platform: NodeJS.Platform, encrypted: Buffer): boolean =>
  platform !== "linux" ||
  encrypted.subarray(0, KEYRING_CIPHERTEXT_PREFIX.length).toString() === KEYRING_CIPHERTEXT_PREFIX;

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
  protects: (encrypted) => isProtectedCiphertext(process.platform, Buffer.from(encrypted)),
};
