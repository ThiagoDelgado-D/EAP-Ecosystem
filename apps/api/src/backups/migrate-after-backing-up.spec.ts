import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import type { BackupPlaces } from "desktop-channel";
import { DataSource } from "typeorm";
import {
  databaseEntities,
  prepareEncryptedDatabase,
} from "../database/database-options.js";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import { connectionOf } from "../database/sqlite-connection.js";
import { listBackups } from "./backup-folder.js";
import { BackupService } from "./backup-service.js";
import {
  BackupBeforeMigratingError,
  migrateAfterBackingUp,
} from "./migrate-after-backing-up.js";
import {
  aDatabaseKey,
  generateBackupPlaces,
  placeWrappedKeyFile,
} from "./testing/backup-fixtures.js";
import {
  leaveLearnerOnPreviousSchema,
  openLearnerDatabase,
  PREVIOUS_SCHEMA,
} from "./testing/learner-database.js";

describe("migrateAfterBackingUp", () => {
  let dataFolder: string;
  let localFolder: string;
  let databaseKey: string;
  let places: BackupPlaces;
  let updatedApp: DataSource;

  const openWithUpdatedApp = async (): Promise<DataSource> => {
    updatedApp = new DataSource({
      type: "better-sqlite3",
      driver: EncryptedSqlite,
      database: join(dataFolder, "cauce.db"),
      prepareDatabase: prepareEncryptedDatabase(databaseKey),
      enableWAL: true,
      entities: databaseEntities,
      migrations: sqliteMigrations,
      migrationsRun: false,
    });
    return updatedApp.initialize();
  };

  const backupsFor = (dataSource: DataSource) =>
    new BackupService(
      { database: connectionOf(dataSource), databaseKey },
      places,
    );

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    localFolder = mkdtempSync(join(tmpdir(), "cauce-local-backups-"));
    databaseKey = aDatabaseKey();
    places = generateBackupPlaces({
      localFolder,
      wrappedKeyFile: placeWrappedKeyFile(dataFolder).path,
    });
  });

  afterEach(async () => {
    if (updatedApp?.isInitialized) await updatedApp.destroy();
    for (const folder of [dataFolder, localFolder]) {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  const previousSchema = PREVIOUS_SCHEMA.name;
  const newestSchema = sqliteMigrations[sqliteMigrations.length - 1].name;

  it("backs up at the schema the learner had, then migrates to the newest one", async () => {
    const learnerId = await leaveLearnerOnPreviousSchema(
      dataFolder,
      databaseKey,
    );
    const dataSource = await openWithUpdatedApp();

    await migrateAfterBackingUp(dataSource, backupsFor(dataSource));

    const [beforeMigrating] = listBackups(localFolder, learnerId);
    expect(beforeMigrating.envelope).toMatchObject({
      schemaMigration: previousSchema,
      reason: {
        type: "before-migrating",
        fromSchema: previousSchema,
        toSchema: newestSchema,
      },
    });
    await expect(dataSource.showMigrations()).resolves.toBe(false);
  });

  it("leaves the database on its schema when the backup before migrating fails", async () => {
    await leaveLearnerOnPreviousSchema(dataFolder, databaseKey);
    writeFileSync(places.wrappedKeyFile, "not a wrapped key");
    const dataSource = await openWithUpdatedApp();

    await expect(
      migrateAfterBackingUp(dataSource, backupsFor(dataSource)),
    ).rejects.toBeInstanceOf(BackupBeforeMigratingError);
    await expect(dataSource.showMigrations()).resolves.toBe(true);
  });

  it("leaves the database on its schema when the app's backup folder isn't there", async () => {
    await leaveLearnerOnPreviousSchema(dataFolder, databaseKey);
    rmSync(localFolder, { recursive: true });
    const dataSource = await openWithUpdatedApp();

    await expect(
      migrateAfterBackingUp(dataSource, backupsFor(dataSource)),
    ).rejects.toBeInstanceOf(BackupBeforeMigratingError);
    await expect(dataSource.showMigrations()).resolves.toBe(true);
  });

  it("migrates a database created on first launch without backing it up", async () => {
    const dataSource = await openWithUpdatedApp();

    await migrateAfterBackingUp(dataSource, backupsFor(dataSource));

    expect(readdirSync(localFolder)).toEqual([]);
    await expect(dataSource.showMigrations()).resolves.toBe(false);
  });

  it("takes no backup when no migration is pending", async () => {
    const learner = await openLearnerDatabase(dataFolder, databaseKey);
    await learner.dataSource.destroy();
    const dataSource = await openWithUpdatedApp();

    await migrateAfterBackingUp(dataSource, backupsFor(dataSource));

    expect(readdirSync(localFolder)).toEqual([]);
  });

  it("migrates without a backup when the API runs outside the desktop", async () => {
    await leaveLearnerOnPreviousSchema(dataFolder, databaseKey);
    const dataSource = await openWithUpdatedApp();

    await migrateAfterBackingUp(dataSource);

    expect(readdirSync(localFolder)).toEqual([]);
    await expect(dataSource.showMigrations()).resolves.toBe(false);
  });
});
