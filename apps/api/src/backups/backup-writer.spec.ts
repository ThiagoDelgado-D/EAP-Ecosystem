import { randomBytes, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import { prepareEncryptedDatabase } from "../database/database-options.js";
import { openBackupDetails } from "./backup-details.js";
import { checksumOf, readBackupEnvelope } from "./backup-envelope.js";
import {
  BACKUP_FILES,
  BackupFolderMissingError,
  backupName,
  writeBackup,
  WrappedKeyFileUnreadableError,
  type BackupRequest,
} from "./backup-writer.js";
import {
  aDatabaseKey,
  generateBackupDetails,
} from "./testing/backup-fixtures.js";

const PRIVATE_MODE = 0o600;
const PERMISSION_BITS = 0o777;

describe("writeBackup", () => {
  let dataFolder: string;
  let backupFolder: string;
  let wrappedKeyFile: string;
  let databaseKey: string;
  let learnerDatabase: EncryptedSqlite.Database;
  let recoveryKeyFingerprint: string;

  const dailyBackupRequest = (): BackupRequest => ({
    database: learnerDatabase,
    databaseKey,
    wrappedKeyFile,
    folder: backupFolder,
    profileId: randomUUID(),
    schemaMigration: sqliteMigrations[sqliteMigrations.length - 1].name,
    reason: { type: "daily" },
    details: generateBackupDetails(),
    takenAt: new Date(),
  });

  const entriesOfBackupFolder = (): string[] => readdirSync(backupFolder);

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    backupFolder = mkdtempSync(join(tmpdir(), "cauce-backups-"));
    databaseKey = aDatabaseKey();
    recoveryKeyFingerprint = randomBytes(16).toString("hex");
    wrappedKeyFile = join(dataFolder, "wrapped-database-key.json");
    writeFileSync(
      wrappedKeyFile,
      JSON.stringify({ format: 1, fingerprint: recoveryKeyFingerprint }),
      { mode: PRIVATE_MODE },
    );
    learnerDatabase = new EncryptedSqlite(join(dataFolder, "cauce.db"));
    prepareEncryptedDatabase(databaseKey)(learnerDatabase);
    learnerDatabase.pragma("journal_mode = WAL");
    learnerDatabase.exec("CREATE TABLE topic (name TEXT NOT NULL)");
  });

  afterEach(() => {
    learnerDatabase.close();
    rmSync(dataFolder, { recursive: true, force: true });
    rmSync(backupFolder, { recursive: true, force: true });
  });

  it("writes one folder named after the date it was taken", async () => {
    const request = dailyBackupRequest();

    const written = await writeBackup(request);

    expect(entriesOfBackupFolder()).toEqual([backupName(request.takenAt)]);
    expect(written.path).toBe(join(backupFolder, backupName(request.takenAt)));
  });

  it("keeps the copy, the wrapped key and the envelope together", async () => {
    const written = await writeBackup(dailyBackupRequest());

    expect(readdirSync(written.path).sort()).toEqual(
      Object.values(BACKUP_FILES).sort(),
    );
    expect(
      readFileSync(join(written.path, BACKUP_FILES.wrappedKey), "utf8"),
    ).toBe(readFileSync(wrappedKeyFile, "utf8"));
  });

  it("writes an envelope that matches the copy beside it", async () => {
    const request = dailyBackupRequest();

    const written = await writeBackup(request);

    const envelope = readBackupEnvelope(
      readFileSync(join(written.path, BACKUP_FILES.envelope), "utf8"),
    );
    expect(envelope).toEqual(written.envelope);
    expect(envelope.profileId).toBe(request.profileId);
    expect(envelope.recoveryKeyFingerprint).toBe(recoveryKeyFingerprint);
    expect(envelope.databaseChecksum).toBe(
      await checksumOf(join(written.path, BACKUP_FILES.database)),
    );
  });

  it("seals the details so the database key opens them", async () => {
    const request = dailyBackupRequest();

    const written = await writeBackup(request);

    expect(
      openBackupDetails(
        written.envelope.details,
        databaseKey,
        request.profileId,
      ),
    ).toEqual(request.details);
  });

  it("keeps every file readable only by its owner", async () => {
    if (process.platform === "win32") return;

    const written = await writeBackup(dailyBackupRequest());

    for (const file of Object.values(BACKUP_FILES)) {
      expect(statSync(join(written.path, file)).mode & PERMISSION_BITS).toBe(
        PRIVATE_MODE,
      );
    }
  });

  it("refuses a folder that isn't there and doesn't create it", async () => {
    const unmountedDrive = join(backupFolder, "Cloud drive");

    await expect(
      writeBackup({ ...dailyBackupRequest(), folder: unmountedDrive }),
    ).rejects.toThrow(BackupFolderMissingError);
    expect(existsSync(unmountedDrive)).toBe(false);
  });

  it("leaves nothing behind when the wrapped key can't be read", async () => {
    writeFileSync(wrappedKeyFile, "not a wrapped key");

    await expect(writeBackup(dailyBackupRequest())).rejects.toThrow(
      WrappedKeyFileUnreadableError,
    );
    expect(entriesOfBackupFolder()).toEqual([]);
  });

  it("leaves nothing behind when the copy fails its checks", async () => {
    await expect(
      writeBackup({ ...dailyBackupRequest(), databaseKey: aDatabaseKey() }),
    ).rejects.toThrow();
    expect(entriesOfBackupFolder()).toEqual([]);
  });
});
