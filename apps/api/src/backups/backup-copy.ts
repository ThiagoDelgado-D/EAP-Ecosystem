import { closeSync, openSync, readSync } from "node:fs";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { prepareEncryptedDatabase } from "../database/database-options.js";

export type BackupCheck =
  | "plaintext-header"
  | "unreadable-with-key"
  | "failed-integrity-check"
  | "readable-without-key";

export class BackupVerificationError extends Error {
  constructor(readonly failedCheck: BackupCheck) {
    super(`Cauce made a backup that didn't pass its checks: ${failedCheck}.`);
    this.name = "BackupVerificationError";
  }
}

const PLAINTEXT_HEADER = Buffer.from("SQLite format 3\0");

const startsWithPlaintextHeader = (file: string): boolean => {
  const header = Buffer.alloc(PLAINTEXT_HEADER.length);
  const descriptor = openSync(file, "r");
  try {
    readSync(descriptor, header, 0, header.length, 0);
  } finally {
    closeSync(descriptor);
  }
  return header.equals(PLAINTEXT_HEADER);
};

const integrityWithKey = (
  file: string,
  databaseKey: string,
): string | undefined => {
  const copy = new EncryptedSqlite(file, {
    readonly: true,
    fileMustExist: true,
  });
  try {
    prepareEncryptedDatabase(databaseKey)(copy);
    return copy.pragma("integrity_check", { simple: true }) as string;
  } catch {
    return undefined;
  } finally {
    copy.close();
  }
};

const opensWithoutKey = (file: string): boolean => {
  const copy = new EncryptedSqlite(file, {
    readonly: true,
    fileMustExist: true,
  });
  try {
    copy.prepare("SELECT count(*) FROM sqlite_master").get();
    return true;
  } catch {
    return false;
  } finally {
    copy.close();
  }
};

export const verifyBackupCopy = (file: string, databaseKey: string): void => {
  if (startsWithPlaintextHeader(file)) {
    throw new BackupVerificationError("plaintext-header");
  }

  const integrity = integrityWithKey(file, databaseKey);
  if (integrity === undefined) {
    throw new BackupVerificationError("unreadable-with-key");
  }
  if (integrity !== "ok") {
    throw new BackupVerificationError("failed-integrity-check");
  }

  if (opensWithoutKey(file)) {
    throw new BackupVerificationError("readable-without-key");
  }
};

export const copyEncryptedDatabase = (
  database: EncryptedSqlite.Database,
  destination: string,
  databaseKey: string,
): void => {
  database.prepare("VACUUM INTO ?").run(destination);
  verifyBackupCopy(destination, databaseKey);
};
