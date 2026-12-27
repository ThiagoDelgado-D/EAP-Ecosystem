import { randomUUID } from "node:crypto";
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
import {
  BACKUP_FILES,
  BackupEnvelopeUnreadableError,
  backupName,
  readBackupEnvelope,
} from "backup-envelope";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import { checksumOf } from "./backup-checksum.js";
import { openBackupDetails } from "./backup-details.js";
import {
  BackupFolderMissingError,
  writeBackup,
  WrappedKeyFileUnreadableError,
  type BackupRequest,
} from "./backup-writer.js";
import {
  aDatabaseKey,
  generateBackupDetails,
  placeWrappedKeyFile,
} from "./testing/backup-fixtures.js";
import {
  openLearnerDatabase,
  type LearnerDatabase,
} from "./testing/learner-database.js";

const PRIVATE_MODE = 0o600;
const PERMISSION_BITS = 0o777;

describe("writeBackup", () => {
  let dataFolder: string;
  let backupFolder: string;
  let wrappedKeyFile: string;
  let databaseKey: string;
  let learner: LearnerDatabase;
  let recoveryKeyFingerprint: string;

  const dailyBackupRequest = (): BackupRequest => ({
    database: learner.connection,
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

  beforeEach(async () => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    backupFolder = mkdtempSync(join(tmpdir(), "cauce-backups-"));
    databaseKey = aDatabaseKey();
    const wrappedKey = placeWrappedKeyFile(dataFolder);
    wrappedKeyFile = wrappedKey.path;
    recoveryKeyFingerprint = wrappedKey.fingerprint;
    learner = await openLearnerDatabase(dataFolder, databaseKey);
  });

  afterEach(async () => {
    await learner.dataSource.destroy();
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
    if (envelope instanceof BackupEnvelopeUnreadableError) throw envelope;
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
