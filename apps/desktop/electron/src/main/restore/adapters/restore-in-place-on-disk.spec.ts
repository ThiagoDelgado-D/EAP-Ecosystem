import { createHash, randomBytes } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKUP_FILES, backupName, buildBackupEnvelope } from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FakeKeystore } from "../../keystore/testing.js";
import {
  generateRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKey,
} from "../../recovery-key/index.js";
import {
  BackupFromNewerVersionError,
  putBackupInPlace,
  recoverBackupKey,
  type RestorePlaces,
} from "../index.js";
import { SET_ASIDE_PREFIX } from "./app-data-files.js";
import { sealedByTheApiOnMain } from "./testing/details-sealed-by-the-api.js";

const { databaseKey, profileId, sealed } = sealedByTheApiOnMain;
const KNOWN_MIGRATIONS = [
  "SqliteBaseline1780400000000",
  "AddLastSeenVersion1780800000000",
];

describe("putting a backup on disk in place", () => {
  let root: string;
  let backup: string;
  let places: RestorePlaces;
  let recoveryKey: RecoveryKey;
  let backupDatabase: Buffer;
  let currentDatabase: string;

  const writeBackup = (schemaMigration: string): void => {
    const wrappedKeyFile = join(backup, BACKUP_FILES.wrappedKey);
    replaceRecoveryKey(
      {
        wrappedKeyFile,
        pendingKeyFile: join(root, "pending-recovery-key.json"),
      },
      databaseKey,
      profileId,
      recoveryKey,
    );
    const { fingerprint } = JSON.parse(readFileSync(wrappedKeyFile, "utf8"));
    writeFileSync(join(backup, BACKUP_FILES.database), backupDatabase);
    writeFileSync(
      join(backup, BACKUP_FILES.envelope),
      JSON.stringify(
        buildBackupEnvelope({
          profileId,
          recoveryKeyFingerprint: fingerprint,
          schemaMigration,
          takenAt: new Date(),
          reason: { type: "daily" },
          databaseChecksum: createHash("sha256")
            .update(backupDatabase)
            .digest("hex"),
          details: sealed,
        }),
      ),
    );
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cauce-restore-"));
    const dataFolder = join(root, "Cauce");
    mkdirSync(dataFolder);
    places = {
      dataFolder,
      databasePath: join(dataFolder, "cauce.db"),
      keyFile: join(dataFolder, "database-key.json"),
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      schemaMigrations: join(root, "schema-migrations.json"),
    };
    writeFileSync(places.schemaMigrations, JSON.stringify(KNOWN_MIGRATIONS));
    currentDatabase = randomBytes(16).toString("hex");
    writeFileSync(places.databasePath, currentDatabase);

    backup = join(root, backupName(new Date()));
    mkdirSync(backup);
    recoveryKey = generateRecoveryKey();
    backupDatabase = randomBytes(8192);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("should put the backup in place of the current database, keep that one aside and keep the backup's key", async () => {
    writeBackup("AddLastSeenVersion1780800000000");
    const keystore = new FakeKeystore({ backend: "gnome_libsecret" });
    const recovered = recoverBackupKey(backup, recoveryKey);
    if (recovered instanceof Error) throw recovered;

    const placed = await putBackupInPlace(places, keystore, backup, recovered);

    expect(placed).toBeUndefined();
    expect(readFileSync(places.databasePath)).toEqual(backupDatabase);
    expect(readFileSync(places.wrappedKeyFile, "utf8")).toBe(
      readFileSync(join(backup, BACKUP_FILES.wrappedKey), "utf8"),
    );
    const [aside] = readdirSync(places.dataFolder).filter((name) =>
      name.startsWith(SET_ASIDE_PREFIX),
    );
    expect(
      readFileSync(join(places.dataFolder, aside, "cauce.db"), "utf8"),
    ).toBe(currentDatabase);
    expect(
      JSON.parse(
        readFileSync(join(places.dataFolder, "local-profile.json"), "utf8"),
      ),
    ).toEqual({ profileId });
    const { encryptedKey } = JSON.parse(readFileSync(places.keyFile, "utf8"));
    await expect(
      keystore.decrypt(new Uint8Array(Buffer.from(encryptedKey, "base64"))),
    ).resolves.toMatchObject({ secret: databaseKey });
  });

  it("should leave the current database alone for a backup from a newer version", async () => {
    writeBackup("AddStudyGoals1790100000000");
    const recovered = recoverBackupKey(backup, recoveryKey);
    if (recovered instanceof Error) throw recovered;

    const placed = await putBackupInPlace(
      places,
      new FakeKeystore(),
      backup,
      recovered,
    );

    expect(placed).toBeInstanceOf(BackupFromNewerVersionError);
    expect(readFileSync(places.databasePath, "utf8")).toBe(currentDatabase);
    expect(readdirSync(places.dataFolder)).toEqual(["cauce.db"]);
  });
});
