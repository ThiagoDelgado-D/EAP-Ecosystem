import { WrappedKeyUnreadableError } from "./recovery-key.errors.js";
import type { WrappedDatabaseKey } from "./recovery-key.types.js";

export const WRAPPED_KEY_FORMAT = 1;
export const KEY_DERIVATION = "hkdf-sha256";
export const CIPHER = "aes-256-gcm";

const isString = (value: unknown): value is string => typeof value === "string";

export const wrappedDatabaseKeyFrom = (
  value: unknown,
): WrappedDatabaseKey | WrappedKeyUnreadableError => {
  if (typeof value !== "object" || value === null) {
    return new WrappedKeyUnreadableError();
  }

  const candidate = value as Record<string, unknown>;
  if (candidate.format !== WRAPPED_KEY_FORMAT) {
    return new WrappedKeyUnreadableError();
  }
  if (candidate.keyDerivation !== KEY_DERIVATION) {
    return new WrappedKeyUnreadableError();
  }
  if (candidate.cipher !== CIPHER) return new WrappedKeyUnreadableError();

  const { fingerprint, salt, nonce, ciphertext, tag } = candidate;
  if (
    !isString(fingerprint) ||
    !isString(salt) ||
    !isString(nonce) ||
    !isString(ciphertext) ||
    !isString(tag)
  ) {
    return new WrappedKeyUnreadableError();
  }

  return {
    format: WRAPPED_KEY_FORMAT,
    keyDerivation: KEY_DERIVATION,
    cipher: CIPHER,
    fingerprint,
    salt,
    nonce,
    ciphertext,
    tag,
  };
};

export const wrappedKeyAssociatedData = (profileId: string): string =>
  JSON.stringify({ format: WRAPPED_KEY_FORMAT, profileId });
