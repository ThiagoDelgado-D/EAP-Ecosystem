const KEYRING_CIPHERTEXT_PREFIX = [..."v11"].map((character) =>
  character.charCodeAt(0),
);

export const isProtectedCiphertext = (
  platform: string,
  encrypted: Uint8Array,
): boolean =>
  platform !== "linux" ||
  KEYRING_CIPHERTEXT_PREFIX.every((byte, index) => encrypted[index] === byte);
