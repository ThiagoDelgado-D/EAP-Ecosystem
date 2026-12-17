import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  entropyToMnemonic,
  mnemonicToEntropy,
  validateMnemonic,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";

export interface RecoveryKey {
  words: string;
  secret: Uint8Array;
}

export interface WrappedDatabaseKey {
  format: number;
  keyDerivation: string;
  cipher: string;
  fingerprint: string;
  salt: string;
  nonce: string;
  ciphertext: string;
  tag: string;
}

export class WrappedKeyUnreadableError extends Error {
  constructor() {
    super(
      "Cauce couldn't read the copy of its database key that the recovery key protects.",
    );
    this.name = "WrappedKeyUnreadableError";
  }
}

export class RecoveryKeyMismatchError extends Error {
  constructor() {
    super(
      "This recovery key doesn't open Cauce's database key. Check the words and try again.",
    );
    this.name = "RecoveryKeyMismatchError";
  }
}

const RECOVERY_KEY_BYTES = 16;
const DATABASE_KEY_PATTERN = /^[0-9a-f]{64}$/;
const WRAPPED_KEY_FORMAT = 1;
const KEY_DERIVATION = "hkdf-sha256";
const CIPHER = "aes-256-gcm";
const WRAPPING_KEY_LABEL = "cauce/desktop/recovery-key/wrapping-key/v1";
const FINGERPRINT_LABEL = "cauce/desktop/recovery-key/fingerprint/v1";
const WRAPPING_KEY_BYTES = 32;
const FINGERPRINT_BYTES = 16;
const SALT_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export const recoveryKeyFrom = (secret: Uint8Array): RecoveryKey => ({
  words: entropyToMnemonic(secret, wordlist),
  secret,
});

export const generateRecoveryKey = (): RecoveryKey =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

export const readRecoveryKey = (typed: string): RecoveryKey | undefined => {
  const words = typed.trim().toLowerCase().replaceAll(/\s+/g, " ");
  if (!validateMnemonic(words, wordlist)) return undefined;

  const secret = mnemonicToEntropy(words, wordlist);
  if (secret.length !== RECOVERY_KEY_BYTES) return undefined;

  return { words, secret };
};

const derive = (
  secret: Uint8Array,
  salt: Uint8Array,
  label: string,
  length: number,
): Buffer => Buffer.from(hkdfSync("sha256", secret, salt, label, length));

export const recoveryKeyFingerprint = (recoveryKey: RecoveryKey): string =>
  derive(
    recoveryKey.secret,
    new Uint8Array(),
    FINGERPRINT_LABEL,
    FINGERPRINT_BYTES,
  ).toString("hex");

const associatedData = (profileId: string): Buffer =>
  Buffer.from(JSON.stringify({ format: WRAPPED_KEY_FORMAT, profileId }));

export const wrapDatabaseKey = (
  databaseKey: string,
  recoveryKey: RecoveryKey,
  profileId: string,
): WrappedDatabaseKey => {
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const wrappingKey = derive(
    recoveryKey.secret,
    salt,
    WRAPPING_KEY_LABEL,
    WRAPPING_KEY_BYTES,
  );

  const cipher = createCipheriv(CIPHER, wrappingKey, nonce, {
    authTagLength: TAG_BYTES,
  });
  cipher.setAAD(associatedData(profileId));
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(databaseKey, "hex")),
    cipher.final(),
  ]);

  return {
    format: WRAPPED_KEY_FORMAT,
    keyDerivation: KEY_DERIVATION,
    cipher: CIPHER,
    fingerprint: recoveryKeyFingerprint(recoveryKey),
    salt: salt.toString("base64"),
    nonce: nonce.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
};

const decrypt = (
  wrapped: WrappedDatabaseKey,
  wrappingKey: Buffer,
  profileId: string,
): string => {
  try {
    const decipher = createDecipheriv(
      CIPHER,
      wrappingKey,
      Buffer.from(wrapped.nonce, "base64"),
      { authTagLength: TAG_BYTES },
    );
    decipher.setAAD(associatedData(profileId));
    decipher.setAuthTag(Buffer.from(wrapped.tag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(wrapped.ciphertext, "base64")),
      decipher.final(),
    ]);
    return plaintext.toString("hex");
  } catch {
    throw new WrappedKeyUnreadableError();
  }
};

export const unwrapDatabaseKey = (
  wrapped: WrappedDatabaseKey,
  recoveryKey: RecoveryKey,
  profileId: string,
): string => {
  if (wrapped.fingerprint !== recoveryKeyFingerprint(recoveryKey)) {
    throw new RecoveryKeyMismatchError();
  }

  const salt = Buffer.from(wrapped.salt, "base64");
  const wrappingKey = derive(
    recoveryKey.secret,
    salt,
    WRAPPING_KEY_LABEL,
    WRAPPING_KEY_BYTES,
  );
  const databaseKey = decrypt(wrapped, wrappingKey, profileId);
  if (!DATABASE_KEY_PATTERN.test(databaseKey)) {
    throw new WrappedKeyUnreadableError();
  }

  return databaseKey;
};

const isString = (value: unknown): value is string => typeof value === "string";

export const wrappedDatabaseKeyFrom = (value: unknown): WrappedDatabaseKey => {
  if (typeof value !== "object" || value === null) {
    throw new WrappedKeyUnreadableError();
  }

  const candidate = value as Record<string, unknown>;
  if (candidate.format !== WRAPPED_KEY_FORMAT) {
    throw new WrappedKeyUnreadableError();
  }
  if (candidate.keyDerivation !== KEY_DERIVATION) {
    throw new WrappedKeyUnreadableError();
  }
  if (candidate.cipher !== CIPHER) throw new WrappedKeyUnreadableError();

  const { fingerprint, salt, nonce, ciphertext, tag } = candidate;
  if (
    !isString(fingerprint) ||
    !isString(salt) ||
    !isString(nonce) ||
    !isString(ciphertext) ||
    !isString(tag)
  ) {
    throw new WrappedKeyUnreadableError();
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

export const writeWrappedDatabaseKey = (
  file: string,
  wrapped: WrappedDatabaseKey,
): void => {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const temporaryFile = `${file}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(wrapped), { mode: 0o600 });
  renameSync(temporaryFile, file);
};

export const readWrappedDatabaseKey = (file: string): WrappedDatabaseKey => {
  let contents: unknown;
  try {
    contents = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new WrappedKeyUnreadableError();
  }
  return wrappedDatabaseKeyFrom(contents);
};
