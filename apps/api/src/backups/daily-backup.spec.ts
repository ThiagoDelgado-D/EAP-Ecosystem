import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jest } from "@jest/globals";
import type { BackupPlaces } from "desktop-channel";
import { listBackups } from "./backup-folder.js";
import { BackupService } from "./backup-service.js";
import { DAILY_CHECK_EVERY_MS, DailyBackup } from "./daily-backup.js";
import {
  aDatabaseKey,
  backupTakenOn,
  generateBackupPlaces,
  LATE_EVENING,
  MORNING,
  placeBackupIn,
  placeWrappedKeyFile,
} from "./testing/backup-fixtures.js";
import {
  openLearnerDatabase,
  type LearnerDatabase,
} from "./testing/learner-database.js";

const atHour = (day: Date, hour: number, daysLater = 0): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + daysLater, hour);

describe("DailyBackup", () => {
  let dataFolder: string;
  let localFolder: string;
  let cloudFolder: string;
  let databaseKey: string;
  let learner: LearnerDatabase;
  let places: BackupPlaces;
  let thisMorning: Date;

  const dailyBackupAt = (moment: Date) => {
    const clock = () => moment;
    const backups = new BackupService(
      { database: learner.connection, databaseKey },
      places,
      clock,
    );
    return new DailyBackup(backups, clock);
  };

  const backupsInLocalFolder = () =>
    listBackups(localFolder, learner.learner.learnerId);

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
    thisMorning = atHour(new Date(), MORNING);
  });

  afterEach(async () => {
    jest.useRealTimers();
    await learner.dataSource.destroy();
    for (const folder of [dataFolder, localFolder, cloudFolder]) {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("backs up when the app's folder has no backup yet", async () => {
    await dailyBackupAt(thisMorning).backUpIfDue();

    expect(
      backupsInLocalFolder().map((backup) => backup.envelope.reason),
    ).toEqual([{ type: "daily" }]);
  });

  it("waits for tomorrow once today's backup is in the app's folder", async () => {
    placeBackupIn(
      localFolder,
      backupTakenOn(thisMorning, { type: "daily" }, learner.learner.learnerId),
    );

    const run = await dailyBackupAt(
      atHour(thisMorning, LATE_EVENING),
    ).backUpIfDue();

    expect(run).toBeUndefined();
    expect(backupsInLocalFolder()).toHaveLength(1);
  });

  it("backs up again when the second folder doesn't hold today's backup yet", async () => {
    placeBackupIn(
      localFolder,
      backupTakenOn(thisMorning, { type: "daily" }, learner.learner.learnerId),
    );
    places = { ...places, secondFolder: cloudFolder };
    const laterToday = atHour(thisMorning, LATE_EVENING);

    await dailyBackupAt(laterToday).backUpIfDue();

    expect(
      listBackups(cloudFolder, learner.learner.learnerId).map(
        (backup) => backup.envelope.takenAt,
      ),
    ).toEqual([laterToday.toISOString()]);
  });

  it("doesn't wait on a second folder it can't reach", async () => {
    placeBackupIn(
      localFolder,
      backupTakenOn(thisMorning, { type: "daily" }, learner.learner.learnerId),
    );
    places = {
      ...places,
      secondFolder: join(tmpdir(), "cauce-unplugged-drive", "backups"),
    };

    const run = await dailyBackupAt(
      atHour(thisMorning, LATE_EVENING),
    ).backUpIfDue();

    expect(run).toBeUndefined();
  });

  it("backs up on a new calendar day even if the last backup is a few hours old", async () => {
    const lastNight = atHour(thisMorning, LATE_EVENING, -1);
    placeBackupIn(
      localFolder,
      backupTakenOn(lastNight, { type: "daily" }, learner.learner.learnerId),
    );

    await dailyBackupAt(thisMorning).backUpIfDue();

    expect(
      backupsInLocalFolder().map((backup) => backup.envelope.takenAt),
    ).toContain(thisMorning.toISOString());
  });

  it("tries again at the next check after a failed backup", async () => {
    const wrappedKey = readFileSync(places.wrappedKeyFile);
    writeFileSync(places.wrappedKeyFile, "not a wrapped key");
    await dailyBackupAt(thisMorning).backUpIfDue();
    writeFileSync(places.wrappedKeyFile, wrappedKey);

    await dailyBackupAt(atHour(thisMorning, MORNING + 1)).backUpIfDue();

    expect(backupsInLocalFolder()).toHaveLength(1);
  });

  it("checks at start and then every hour until it stops", () => {
    jest.useFakeTimers();
    const dailyBackup = dailyBackupAt(thisMorning);
    const backUpIfDue = jest
      .spyOn(dailyBackup, "backUpIfDue")
      .mockResolvedValue(undefined);

    dailyBackup.start();
    jest.advanceTimersByTime(DAILY_CHECK_EVERY_MS * 2);
    dailyBackup.stop();
    jest.advanceTimersByTime(DAILY_CHECK_EVERY_MS * 2);

    expect(backUpIfDue).toHaveBeenCalledTimes(3);
  });

  it("starts checking with the API and stops when the API shuts down", () => {
    jest.useFakeTimers();
    const dailyBackup = dailyBackupAt(thisMorning);
    const backUpIfDue = jest
      .spyOn(dailyBackup, "backUpIfDue")
      .mockResolvedValue(undefined);

    dailyBackup.onApplicationBootstrap();
    dailyBackup.onApplicationShutdown();
    jest.advanceTimersByTime(DAILY_CHECK_EVERY_MS * 2);

    expect(backUpIfDue).toHaveBeenCalledTimes(1);
  });
});
