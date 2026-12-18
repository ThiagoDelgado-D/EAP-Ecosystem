import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";
import type { DataSource, DataSourceOptions } from "typeorm";
import { useBackupPlaces } from "../backups/backup-places.js";
import { listBackups } from "../backups/backup-folder.js";
import { BackupBeforeMigratingError } from "../backups/migrate-after-backing-up.js";
import {
  aDatabaseKey,
  generateBackupPlaces,
  placeWrappedKeyFile,
} from "../backups/testing/backup-fixtures.js";
import { openLearnerDatabase } from "../backups/testing/learner-database.js";
import { useShellSecrets } from "../shell-secrets.js";
import { databaseOptions } from "./database-options.js";
import { AddResourceTypeCatalog1780500000000 } from "./migrations/sqlite/1780500000000-add-resource-type-catalog.js";
import { openDatabase } from "./open-database.js";
import { sqliteMigrationsThrough } from "./testing/create-db-mock.js";

describe("openDatabase", () => {
  let dataFolder: string;
  let localFolder: string;
  let databaseKey: string;
  let opened: DataSource | undefined;

  const sqliteOptions = () =>
    databaseOptions(
      new ConfigService({
        DB_TYPE: "sqlite",
        DB_PATH: join(dataFolder, "cauce.db"),
        DB_KEY: databaseKey,
      }),
    ) as DataSourceOptions;

  const runOnTheDesktop = () => {
    useShellSecrets({
      databaseKey,
      accessTokenSecret: randomBytes(32).toString("hex"),
      refreshTokenSecret: randomBytes(32).toString("hex"),
    });
    const places = generateBackupPlaces({
      localFolder,
      wrappedKeyFile: placeWrappedKeyFile(dataFolder).path,
    });
    useBackupPlaces(places);
    return places;
  };

  const leaveLearnerOnPreviousVersion = async (): Promise<string> => {
    const learner = await openLearnerDatabase(
      dataFolder,
      databaseKey,
      sqliteMigrationsThrough(AddResourceTypeCatalog1780500000000),
    );
    await learner.dataSource.destroy();
    return learner.learner.learnerId;
  };

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    localFolder = mkdtempSync(join(tmpdir(), "cauce-local-backups-"));
    databaseKey = aDatabaseKey();
  });

  afterEach(async () => {
    if (opened?.isInitialized) await opened.destroy();
    opened = undefined;
    useShellSecrets(undefined);
    useBackupPlaces(undefined);
    for (const folder of [dataFolder, localFolder]) {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("should run every pending migration when the API opens the database", async () => {
    opened = await openDatabase(sqliteOptions());

    await expect(opened.showMigrations()).resolves.toBe(false);
    expect(opened.migrations.length).toBeGreaterThan(0);
  });

  it("should back up the learner's database before migrating it on the desktop", async () => {
    const learnerId = await leaveLearnerOnPreviousVersion();
    runOnTheDesktop();

    opened = await openDatabase(sqliteOptions());

    expect(
      listBackups(localFolder, learnerId).map(
        (backup) => backup.envelope.reason.type,
      ),
    ).toEqual(["before-migrating"]);
    await expect(opened.showMigrations()).resolves.toBe(false);
  });

  it("should refuse to open a database it couldn't back up before migrating", async () => {
    await leaveLearnerOnPreviousVersion();
    const places = runOnTheDesktop();
    writeFileSync(places.wrappedKeyFile, "not a wrapped key");

    await expect(openDatabase(sqliteOptions())).rejects.toBeInstanceOf(
      BackupBeforeMigratingError,
    );
  });
});
