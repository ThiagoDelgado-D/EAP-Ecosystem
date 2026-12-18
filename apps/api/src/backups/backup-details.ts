import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

export interface BackupDetails {
  appVersion: string;
  operatingSystem: string;
  computerName: string | null;
  resources: number;
  focusSessions: number;
  learningPaths: number;
  lastActivityAt: string | null;
}

export interface SealedBackupDetails {
  cipher: string;
  nonce: string;
  ciphertext: string;
  tag: string;
}

export class BackupDetailsUnreadableError extends Error {
  constructor() {
    super("Cauce couldn't read the details of this backup.");
    this.name = "BackupDetailsUnreadableError";
  }
}

const CIPHER = "aes-256-gcm";
const DETAILS_KEY_LABEL = "cauce/desktop/backup-details/v1";
const DETAILS_KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

const detailsKey = (databaseKey: string): Buffer =>
  Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(databaseKey, "hex"),
      Buffer.alloc(0),
      DETAILS_KEY_LABEL,
      DETAILS_KEY_BYTES,
    ),
  );

const associatedData = (profileId: string): Buffer =>
  Buffer.from(JSON.stringify({ label: DETAILS_KEY_LABEL, profileId }));

export const sealBackupDetails = (
  details: BackupDetails,
  databaseKey: string,
  profileId: string,
): SealedBackupDetails => {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(CIPHER, detailsKey(databaseKey), nonce, {
    authTagLength: TAG_BYTES,
  });
  cipher.setAAD(associatedData(profileId));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(details), "utf8"),
    cipher.final(),
  ]);

  return {
    cipher: CIPHER,
    nonce: nonce.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
};

export const openBackupDetails = (
  sealed: SealedBackupDetails,
  databaseKey: string,
  profileId: string,
): BackupDetails => {
  if (sealed.cipher !== CIPHER) throw new BackupDetailsUnreadableError();

  try {
    const decipher = createDecipheriv(
      CIPHER,
      detailsKey(databaseKey),
      Buffer.from(sealed.nonce, "base64"),
      { authTagLength: TAG_BYTES },
    );
    decipher.setAAD(associatedData(profileId));
    decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(sealed.ciphertext, "base64")),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString("utf8")) as BackupDetails;
  } catch {
    throw new BackupDetailsUnreadableError();
  }
};
