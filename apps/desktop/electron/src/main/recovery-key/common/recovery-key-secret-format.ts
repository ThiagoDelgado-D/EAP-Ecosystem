import { RECOVERY_KEY_BYTES } from "./recovery-key-words.js";

const SECRET_PATTERN = new RegExp(`^[0-9a-f]{${RECOVERY_KEY_BYTES * 2}}$`);

export const secretToHex = (secret: Uint8Array): string =>
  Array.from(secret, (byte) => byte.toString(16).padStart(2, "0")).join("");

export const secretFromHex = (hex: string): Uint8Array | undefined => {
  if (!SECRET_PATTERN.test(hex)) return undefined;

  return Uint8Array.from({ length: RECOVERY_KEY_BYTES }, (_, index) =>
    Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16),
  );
};
