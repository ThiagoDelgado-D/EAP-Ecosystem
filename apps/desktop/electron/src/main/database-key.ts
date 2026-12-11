import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export interface DecryptedSecret {
  secret: string;
  shouldReEncrypt: boolean;
}

export interface Keystore {
  backend(): string;
  isAvailable(): Promise<boolean>;
  encrypt(secret: string): Promise<Buffer>;
  decrypt(encrypted: Buffer): Promise<DecryptedSecret>;
  protects(encrypted: Buffer): boolean;
}

export interface DatabaseKeyLocation {
  keyFile: string;
  databasePath: string;
}

interface StoredKey {
  backend: string;
  encryptedKey: string;
}

export class KeystoreUnavailableError extends Error {
  constructor() {
    super(
      "Cauce couldn't find a keystore to protect its database key. On Linux, install or unlock a Secret Service provider such as GNOME Keyring or KeePassXC, then open Cauce again.",
    );
    this.name = "KeystoreUnavailableError";
  }
}

export class KeystoreChangedError extends Error {
  constructor(savedBackend: string, currentBackend: string) {
    super(
      `Cauce's database key is protected by the ${savedBackend} keystore, but this session uses ${currentBackend}. Open Cauce from the same desktop as before, or start it with --password-store=${savedBackend.replaceAll("_", "-")}.`,
    );
    this.name = "KeystoreChangedError";
  }
}

export class DatabaseKeyUnreadableError extends Error {
  constructor() {
    super("Cauce couldn't read its database key from the keystore.");
    this.name = "DatabaseKeyUnreadableError";
  }
}

export class DatabaseKeyMissingError extends Error {
  constructor() {
    super("Cauce found its database but not the key that opens it.");
    this.name = "DatabaseKeyMissingError";
  }
}

export class KeystoreTimeoutError extends Error {
  constructor() {
    super(
      "The keystore didn't answer. If your system asked for a keyring password, unlock it and open Cauce again.",
    );
    this.name = "KeystoreTimeoutError";
  }
}

export const KEYSTORE_TIMEOUT_MS = 120_000;

const DATABASE_KEY_BYTES = 32;
const DATABASE_KEY_PATTERN = /^[0-9a-f]{64}$/;
const UNPROTECTED_BACKENDS = new Set(["basic_text", "unknown"]);

const isProtected = async (keystore: Keystore): Promise<boolean> =>
  !UNPROTECTED_BACKENDS.has(keystore.backend()) && (await keystore.isAvailable());

const databaseFiles = (databasePath: string): string[] => [
  databasePath,
  `${databasePath}-wal`,
  `${databasePath}-shm`,
];

const readStoredKey = (keyFile: string): StoredKey | undefined => {
  try {
    return JSON.parse(readFileSync(keyFile, "utf8")) as StoredKey;
  } catch {
    return undefined;
  }
};

const decryptKey = async (
  keystore: Keystore,
  encrypted: Buffer,
): Promise<DecryptedSecret | undefined> => {
  try {
    return await keystore.decrypt(encrypted);
  } catch {
    return undefined;
  }
};

const storeDatabaseKey = async (keystore: Keystore, keyFile: string, key: string) => {
  const encrypted = await keystore.encrypt(key);
  if (!keystore.protects(encrypted)) throw new KeystoreUnavailableError();

  const stored: StoredKey = {
    backend: keystore.backend(),
    encryptedKey: encrypted.toString("base64"),
  };
  mkdirSync(dirname(keyFile), { recursive: true, mode: 0o700 });
  const temporaryFile = `${keyFile}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(stored), { mode: 0o600 });
  renameSync(temporaryFile, keyFile);
};

const readDatabaseKey = async (keystore: Keystore, keyFile: string): Promise<string> => {
  const stored = readStoredKey(keyFile);
  if (!stored) throw new DatabaseKeyUnreadableError();

  if (stored.backend !== keystore.backend()) {
    throw new KeystoreChangedError(stored.backend, keystore.backend());
  }

  const encrypted = Buffer.from(stored.encryptedKey, "base64");
  if (!keystore.protects(encrypted)) throw new DatabaseKeyUnreadableError();

  const decrypted = await decryptKey(keystore, encrypted);
  if (!decrypted || !DATABASE_KEY_PATTERN.test(decrypted.secret)) {
    throw new DatabaseKeyUnreadableError();
  }

  if (decrypted.shouldReEncrypt) await storeDatabaseKey(keystore, keyFile, decrypted.secret);

  return decrypted.secret;
};

const createDatabaseKey = async (keystore: Keystore, keyFile: string): Promise<string> => {
  const key = randomBytes(DATABASE_KEY_BYTES).toString("hex");
  await storeDatabaseKey(keystore, keyFile, key);
  return key;
};

const readOrCreateDatabaseKey = async (
  keystore: Keystore,
  { keyFile, databasePath }: DatabaseKeyLocation,
): Promise<string> => {
  if (!(await isProtected(keystore))) throw new KeystoreUnavailableError();

  if (existsSync(keyFile)) return readDatabaseKey(keystore, keyFile);

  if (databaseFiles(databasePath).some((file) => existsSync(file))) {
    throw new DatabaseKeyMissingError();
  }

  return createDatabaseKey(keystore, keyFile);
};

export const loadDatabaseKey = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
  timeoutMs = KEYSTORE_TIMEOUT_MS,
): Promise<string> => {
  let timeout: NodeJS.Timeout | undefined;
  const keystoreSilence = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new KeystoreTimeoutError()), timeoutMs);
  });

  return Promise.race([readOrCreateDatabaseKey(keystore, location), keystoreSilence]).finally(
    () => clearTimeout(timeout),
  );
};
