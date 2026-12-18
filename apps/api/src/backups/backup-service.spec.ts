import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { faker } from "@faker-js/faker";
import { createDbMock } from "../database/testing/create-db-mock.js";
import { openBackupDetails } from "./backup-details.js";
import { listBackups } from "./backup-folder.js";
import {
  BackupService,
  type BackupPlaces,
  type BackupRun,
} from "./backup-service.js";
import {
  aDatabaseKey,
  placeWrappedKeyFile,
} from "./testing/backup-fixtures.js";
import {
  connectionOf,
  openLearnerDatabase,
  type LearnerDatabase,
} from "./testing/learner-database.js";

const ONE_MINUTE_MS = 60_000;

const foldersOf = (run: BackupRun) => {
  if (run.outcome !== "taken")
    throw new Error(`No backup was taken: ${run.outcome}`);
  return run.folders;
};

describe("BackupService", () => {
  let dataFolder: string;
  let localFolder: string;
  let cloudFolder: string;
  let databaseKey: string;
  let learner: LearnerDatabase;
  let places: BackupPlaces;

  const serviceFor = (backupPlaces: BackupPlaces = places) =>
    new BackupService(
      { database: learner.connection, databaseKey },
      backupPlaces,
    );

  beforeEach(async () => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    localFolder = mkdtempSync(join(tmpdir(), "cauce-local-backups-"));
    cloudFolder = mkdtempSync(join(tmpdir(), "cauce-cloud-backups-"));
    databaseKey = aDatabaseKey();
    learner = await openLearnerDatabase(dataFolder, databaseKey);
    places = {
      localFolder,
      secondFolder: null,
      wrappedKeyFile: placeWrappedKeyFile(dataFolder).path,
      appVersion: faker.system.semver(),
      computerName: `${faker.person.firstName()}'s laptop`,
    };
  });

  afterEach(async () => {
    await learner.dataSource.destroy();
    for (const folder of [dataFolder, localFolder, cloudFolder]) {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("writes into the app's data folder when there is no second folder", async () => {
    const run = await serviceFor().backUp({ type: "daily" });

    expect(foldersOf(run)).toEqual([
      expect.objectContaining({ folder: localFolder, outcome: "written" }),
    ]);
    expect(listBackups(localFolder, learner.learner.learnerId)).toHaveLength(1);
  });

  it("writes the same backup into both folders when a second one is set", async () => {
    const run = await serviceFor({
      ...places,
      secondFolder: cloudFolder,
    }).backUp({
      type: "by-hand",
    });

    expect(foldersOf(run).map((folder) => folder.outcome)).toEqual([
      "written",
      "written",
    ]);
    const [local] = listBackups(localFolder, learner.learner.learnerId);
    const [cloud] = listBackups(cloudFolder, learner.learner.learnerId);
    expect(cloud.envelope.takenAt).toBe(local.envelope.takenAt);
  });

  it("still writes locally when the second folder isn't there", async () => {
    const unmountedDrive = join(cloudFolder, "Google Drive");

    const run = await serviceFor({
      ...places,
      secondFolder: unmountedDrive,
    }).backUp({ type: "daily" });

    expect(foldersOf(run)).toEqual([
      expect.objectContaining({ folder: localFolder, outcome: "written" }),
      { folder: unmountedDrive, outcome: "missing" },
    ]);
  });

  it("reports a folder whose backup failed and leaves nothing there", async () => {
    writeFileSync(places.wrappedKeyFile, "not a wrapped key");

    const run = await serviceFor().backUp({ type: "daily" });

    expect(foldersOf(run)).toEqual([
      expect.objectContaining({ folder: localFolder, outcome: "failed" }),
    ]);
    expect(readdirSync(localFolder)).toEqual([]);
  });

  it("describes what the learner holds and where it was taken", async () => {
    await serviceFor().backUp({ type: "daily" });

    const [backup] = listBackups(localFolder, learner.learner.learnerId);
    const details = openBackupDetails(
      backup.envelope.details,
      databaseKey,
      learner.learner.learnerId,
    );
    expect(details).toMatchObject({
      appVersion: places.appVersion,
      operatingSystem: process.platform,
      computerName: places.computerName,
      resources: learner.learner.resourceTitles.length,
      focusSessions: learner.learner.focusSessions,
      learningPaths: learner.learner.learningPaths,
    });
  });

  it("takes both backups asked for at the same time", async () => {
    let minutesLater = 0;
    const service = new BackupService(
      { database: learner.connection, databaseKey },
      places,
      () => new Date(Date.now() + minutesLater++ * ONE_MINUTE_MS),
    );

    const runs = await Promise.all([
      service.backUp({ type: "daily" }),
      service.backUp({ type: "new-recovery-key" }),
    ]);

    expect(runs.flatMap(foldersOf).map((folder) => folder.outcome)).toEqual([
      "written",
      "written",
    ]);
    expect(listBackups(localFolder, learner.learner.learnerId)).toHaveLength(2);
  });

  it("takes no backup before the first launch created a profile", async () => {
    const freshDatabase = await createDbMock();

    const run = await new BackupService(
      { database: connectionOf(freshDatabase), databaseKey },
      places,
    ).backUp({ type: "daily" });

    await freshDatabase.destroy();
    expect(run).toEqual({ outcome: "no-profile" });
    expect(readdirSync(localFolder)).toEqual([]);
  });
});
