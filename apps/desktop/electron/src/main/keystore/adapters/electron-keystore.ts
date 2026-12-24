import { safeStorage } from "electron";
import type { Keystore } from "../common/keystore.port.js";

const KEYRING_CIPHERTEXT_PREFIX = [..."v11"].map((character) =>
  character.charCodeAt(0),
);

export const isProtectedCiphertext = (
  platform: string,
  encrypted: Uint8Array,
): boolean =>
  platform !== "linux" ||
  KEYRING_CIPHERTEXT_PREFIX.every((byte, index) => encrypted[index] === byte);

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
