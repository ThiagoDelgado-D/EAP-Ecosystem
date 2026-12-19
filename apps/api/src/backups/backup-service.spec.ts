import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BackupPlaces } from "desktop-channel";
import { connectionOf } from "../database/sqlite-connection.js";
import { createDbMock } from "../database/testing/create-db-mock.js";
import { openBackupDetails } from "./backup-details.js";
import { listBackups } from "./backup-folder.js";
import { BackupService, type BackupRun } from "./backup-service.js";
import { backupName, IN_PROGRESS_SUFFIX } from "./backup-writer.js";
import {
  aDatabaseKey,
  backupTakenOn,
  dailyBackupsBetween,
  generateBackupPlaces,
  LATE_EVENING,
  MORNING,
  onDay,
  placeBackupIn,
  placeWrappedKeyFile,
} from "./testing/backup-fixtures.js";
import {
  openLearnerDatabase,
  type LearnerDatabase,
} from "./testing/learner-database.js";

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
    places = generateBackupPlaces({
      localFolder,
      wrappedKeyFile: placeWrappedKeyFile(dataFolder).path,
    });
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

  it("writes into a second folder chosen after the API started", async () => {
    const service = serviceFor();

    service.useSecondFolder(cloudFolder);
    const run = await service.backUp({ type: "daily" });

    expect(foldersOf(run).map((folder) => folder.folder)).toEqual([
      localFolder,
      cloudFolder,
    ]);
    expect(listBackups(cloudFolder, learner.learner.learnerId)).toHaveLength(1);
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

  it("takes both backups asked for at the same time, keeping the newer of that day", async () => {
    const momentsOfOneDay = [
      onDay(2026, 12, 18, MORNING),
      onDay(2026, 12, 18, LATE_EVENING),
    ];
    const service = new BackupService(
      { database: learner.connection, databaseKey },
      places,
      () => momentsOfOneDay.shift() ?? new Date(),
    );

    const [daily, afterNewKey] = await Promise.all([
      service.backUp({ type: "daily" }),
      service.backUp({ type: "new-recovery-key" }),
    ]);

    expect(foldersOf(daily)[0].outcome).toBe("written");
    expect(foldersOf(afterNewKey)[0].outcome).toBe("written");
    expect(
      listBackups(localFolder, learner.learner.learnerId).map(
        (backup) => backup.envelope.reason.type,
      ),
    ).toEqual(["new-recovery-key"]);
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

  it("prunes each folder down to what retention keeps", async () => {
    const twentyDaysBefore = dailyBackupsBetween(
      onDay(2026, 11, 1),
      onDay(2026, 11, 20),
    );
    for (const backup of twentyDaysBefore) {
      placeBackupIn(
        localFolder,
        backupTakenOn(
          new Date(backup.envelope.takenAt),
          { type: "daily" },
          learner.learner.learnerId,
        ),
      );
    }

    const run = await serviceFor().backUp({ type: "daily" });

    const [local] = foldersOf(run);
    if (local.outcome !== "written") throw new Error(local.outcome);
    const remaining = listBackups(localFolder, learner.learner.learnerId);
    expect(local.pruned.length).toBeGreaterThan(0);
    expect(local.pruned.every((path) => !existsSync(path))).toBe(true);
    expect(remaining.map((backup) => backup.path)).toContain(local.path);
    expect(remaining).toHaveLength(
      twentyDaysBefore.length + 1 - local.pruned.length,
    );
  });

  it("clears backups left halfway only in the app's data folder", async () => {
    const leftHalfway = `.${backupName(onDay(2026, 12, 1))}${IN_PROGRESS_SUFFIX}`;
    mkdirSync(join(localFolder, leftHalfway));
    mkdirSync(join(cloudFolder, leftHalfway));

    await serviceFor({ ...places, secondFolder: cloudFolder }).backUp({
      type: "daily",
    });

    expect(existsSync(join(localFolder, leftHalfway))).toBe(false);
    expect(existsSync(join(cloudFolder, leftHalfway))).toBe(true);
  });

  describe("lastBackups", () => {
    it("says when each folder was last backed up", async () => {
      const lastWeek = onDay(2026, 12, 11);
      placeBackupIn(
        cloudFolder,
        backupTakenOn(lastWeek, { type: "daily" }, learner.learner.learnerId),
      );
      const service = serviceFor({ ...places, secondFolder: cloudFolder });

      const run = await service.backUp({ type: "daily" });
      if (run.outcome !== "taken") throw new Error(run.outcome);

      expect(service.lastBackups()).toEqual([
        {
          folder: localFolder,
          state: "present",
          lastBackupAt: run.takenAt.toISOString(),
        },
        {
          folder: cloudFolder,
          state: "present",
          lastBackupAt: run.takenAt.toISOString(),
        },
      ]);
    });

    it("says a folder has no backup yet", () => {
      expect(serviceFor().lastBackups()).toEqual([
        { folder: localFolder, state: "present", lastBackupAt: null },
      ]);
    });

    it("says a second folder isn't there", () => {
      const unmountedDrive = join(cloudFolder, "OneDrive");

      expect(
        serviceFor({ ...places, secondFolder: unmountedDrive }).lastBackups(),
      ).toContainEqual({ folder: unmountedDrive, state: "missing" });
    });

    it("ignores backups of another profile in the same folder", () => {
      placeBackupIn(localFolder, backupTakenOn(onDay(2026, 12, 11)));

      expect(serviceFor().lastBackups()).toEqual([
        { folder: localFolder, state: "present", lastBackupAt: null },
      ]);
    });
  });
});
