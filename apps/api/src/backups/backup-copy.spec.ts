import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { prepareEncryptedDatabase } from "../database/database-options.js";
import {
  BackupVerificationError,
  copyEncryptedDatabase,
  verifyBackupCopy,
} from "./backup-copy.js";
import { aDatabaseKey } from "./testing/backup-fixtures.js";

const PLAINTEXT_HEADER = Buffer.from("SQLite format 3\0");
const PAGE_SIZE = 4096;

const openEncrypted = (
  file: string,
  databaseKey: string,
): EncryptedSqlite.Database => {
  const database = new EncryptedSqlite(file);
  prepareEncryptedDatabase(databaseKey)(database);
  return database;
};

const failedCheckOf = (verify: () => void): string | undefined => {
  try {
    verify();
    return undefined;
  } catch (error) {
    if (!(error instanceof BackupVerificationError)) throw error;
    return error.failedCheck;
  }
};

describe("encrypted database copy", () => {
  let folder: string;
  let databaseKey: string;
  let learnerDatabase: EncryptedSqlite.Database;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-backup-copy-"));
    databaseKey = aDatabaseKey();
    learnerDatabase = openEncrypted(join(folder, "cauce.db"), databaseKey);
    learnerDatabase.pragma("journal_mode = WAL");
    learnerDatabase.exec("CREATE TABLE topic (name TEXT NOT NULL)");
    learnerDatabase
      .prepare("INSERT INTO topic (name) VALUES (?), (?)")
      .run("Distributed systems", "Linear algebra");
  });

  afterEach(() => {
    learnerDatabase.close();
    rmSync(folder, { recursive: true, force: true });
  });

  it("writes a copy that opens with the key and holds the same rows", () => {
    const copy = join(folder, "copy.db");

    copyEncryptedDatabase(learnerDatabase, copy, databaseKey);

    const reopened = openEncrypted(copy, databaseKey);
    const names = reopened
      .prepare("SELECT name FROM topic ORDER BY name")
      .pluck()
      .all();
    reopened.close();
    expect(names).toEqual(["Distributed systems", "Linear algebra"]);
  });

  it("writes a copy whose header isn't plaintext SQLite", () => {
    const copy = join(folder, "copy.db");

    copyEncryptedDatabase(learnerDatabase, copy, databaseKey);

    expect(readFileSync(copy).subarray(0, PLAINTEXT_HEADER.length)).not.toEqual(
      PLAINTEXT_HEADER,
    );
  });

  it("includes rows written since the database was opened", () => {
    learnerDatabase
      .prepare("INSERT INTO topic (name) VALUES (?)")
      .run("Compilers");
    const copy = join(folder, "copy.db");

    copyEncryptedDatabase(learnerDatabase, copy, databaseKey);

    const reopened = openEncrypted(copy, databaseKey);
    const count = reopened.prepare("SELECT count(*) FROM topic").pluck().get();
    reopened.close();
    expect(count).toBe(3);
  });

  it("refuses to write over a file that's already there", () => {
    const existing = join(folder, "copy.db");
    writeFileSync(existing, "an earlier file");

    expect(() =>
      copyEncryptedDatabase(learnerDatabase, existing, databaseKey),
    ).toThrow();
    expect(readFileSync(existing, "utf8")).toBe("an earlier file");
  });

  it("refuses a plaintext database", () => {
    const plaintext = join(folder, "plaintext.db");
    const database = new EncryptedSqlite(plaintext);
    database.exec("CREATE TABLE topic (name TEXT)");
    database.close();

    expect(failedCheckOf(() => verifyBackupCopy(plaintext, databaseKey))).toBe(
      "plaintext-header",
    );
  });

  it("refuses a copy that another key doesn't open", () => {
    const copy = join(folder, "copy.db");
    copyEncryptedDatabase(learnerDatabase, copy, databaseKey);

    expect(failedCheckOf(() => verifyBackupCopy(copy, aDatabaseKey()))).toBe(
      "unreadable-with-key",
    );
  });

  it("refuses a copy damaged after it was written", () => {
    const copy = join(folder, "copy.db");
    copyEncryptedDatabase(learnerDatabase, copy, databaseKey);
    const contents = readFileSync(copy);
    contents[PAGE_SIZE + 100] ^= 0xff;
    writeFileSync(copy, contents);

    expect(
      failedCheckOf(() => verifyBackupCopy(copy, databaseKey)),
    ).toBeDefined();
  });
});
