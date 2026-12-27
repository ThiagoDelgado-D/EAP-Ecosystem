import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type {
  RecoveryKeyCrypto,
  SealedDatabaseKey,
} from "../common/recovery-key-crypto.port.js";
import { RECOVERY_KEY_BYTES } from "../common/recovery-key-words.js";
import { CIPHER } from "../common/wrapped-key-format.js";

const WRAPPING_KEY_LABEL = "cauce/desktop/recovery-key/wrapping-key/v1";
const FINGERPRINT_LABEL = "cauce/desktop/recovery-key/fingerprint/v1";
const DATABASE_KEY_BYTES = 32;
const WRAPPING_KEY_BYTES = 32;
const FINGERPRINT_BYTES = 16;
const SALT_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

const derive = (
  secret: Uint8Array,
  salt: Uint8Array,
  label: string,
  length: number,
): Buffer => Buffer.from(hkdfSync("sha256", secret, salt, label, length));

const wrappingKeyFor = (secret: Uint8Array, salt: Uint8Array): Buffer =>
  derive(secret, salt, WRAPPING_KEY_LABEL, WRAPPING_KEY_BYTES);

const seal = (
  databaseKey: string,
  secret: Uint8Array,
  associatedData: string,
): SealedDatabaseKey => {
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(CIPHER, wrappingKeyFor(secret, salt), nonce, {
    authTagLength: TAG_BYTES,
  });
  cipher.setAAD(Buffer.from(associatedData));
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(databaseKey, "hex")),
    cipher.final(),
  ]);

  return {
    salt: salt.toString("base64"),
    nonce: nonce.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
};

const open = (
  sealed: SealedDatabaseKey,
  secret: Uint8Array,
  associatedData: string,
): string | undefined => {
  try {
    const decipher = createDecipheriv(
      CIPHER,
      wrappingKeyFor(secret, Buffer.from(sealed.salt, "base64")),
      Buffer.from(sealed.nonce, "base64"),
      { authTagLength: TAG_BYTES },
    );
    decipher.setAAD(Buffer.from(associatedData));
    decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(sealed.ciphertext, "base64")),
      decipher.final(),
    ]);
    if (plaintext.length !== DATABASE_KEY_BYTES) return undefined;
    return plaintext.toString("hex");
  } catch {
    return undefined;
  }
};

export const nodeRecoveryKeyCrypto: RecoveryKeyCrypto = {
  generateSecret: () => new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)),
  fingerprint: (secret) =>
    derive(
      secret,
      new Uint8Array(),
      FINGERPRINT_LABEL,
      FINGERPRINT_BYTES,
    ).toString("hex"),
  seal,
  open,
};
