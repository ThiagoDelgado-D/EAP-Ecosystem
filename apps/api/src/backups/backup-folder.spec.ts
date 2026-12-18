import { randomUUID } from "node:crypto";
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
import { listBackups, pruneBackups } from "./backup-folder.js";
import { backupsToKeep } from "./backup-retention.js";
import { BACKUP_FILES, backupName } from "./backup-writer.js";
import {
  backupTakenOn,
  dailyBackupsBetween,
  LATE_EVENING,
  onDay,
  placeBackupIn,
  PROFILE_OF_THIS_COMPUTER,
} from "./testing/backup-fixtures.js";

describe("listBackups", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-backup-folder-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  const pathsListed = (): string[] =>
    listBackups(folder, PROFILE_OF_THIS_COMPUTER)
      .map((backup) => backup.path)
      .sort();

  it("finds nothing in an empty folder", () => {
    expect(pathsListed()).toEqual([]);
  });

  it("lists this profile's backups with their envelopes", () => {
    const monday = placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 5)));
    const tuesday = placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 6)));

    expect(
      listBackups(folder, PROFILE_OF_THIS_COMPUTER).sort((first, second) =>
        first.path.localeCompare(second.path),
      ),
    ).toEqual([monday, tuesday]);
  });

  it("leaves out another profile's backups", () => {
    const ours = placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 5)));
    placeBackupIn(
      folder,
      backupTakenOn(onDay(2027, 4, 6), { type: "daily" }, randomUUID()),
    );

    expect(pathsListed()).toEqual([ours.path]);
  });

  it("leaves out a backup that is still being written", () => {
    const finished = placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 5)));
    mkdirSync(join(folder, `.${backupName(onDay(2027, 4, 6))}.partial`));

    expect(pathsListed()).toEqual([finished.path]);
  });

  it("leaves out a backup whose envelope can't be read", () => {
    const readable = placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 5)));
    const damaged = join(folder, backupName(onDay(2027, 4, 6)));
    mkdirSync(damaged);
    writeFileSync(join(damaged, BACKUP_FILES.envelope), "{ cut short");

    expect(pathsListed()).toEqual([readable.path]);
  });

  it("ignores everything else the learner keeps in the folder", () => {
    const backup = placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 5)));
    mkdirSync(join(folder, "Holiday photos"));
    writeFileSync(
      join(folder, "cauce-backup-notes.txt"),
      "where I keep copies",
    );

    expect(pathsListed()).toEqual([backup.path]);
  });
});

describe("pruneBackups", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-backup-prune-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  const placeQuarterOfDailyBackups = () =>
    dailyBackupsBetween(onDay(2027, 1, 1), onDay(2027, 3, 31)).map((backup) =>
      placeBackupIn(folder, backup),
    );

  it("leaves exactly the backups retention keeps", () => {
    const quarter = placeQuarterOfDailyBackups();
    const kept = backupsToKeep(quarter);

    pruneBackups(folder, PROFILE_OF_THIS_COMPUTER);

    expect(
      listBackups(folder, PROFILE_OF_THIS_COMPUTER)
        .map((backup) => backup.path)
        .sort(),
    ).toEqual([...kept].sort());
  });

  it("answers with the backups it removed", () => {
    const quarter = placeQuarterOfDailyBackups();
    const kept = backupsToKeep(quarter);

    const pruned = pruneBackups(folder, PROFILE_OF_THIS_COMPUTER);

    expect(pruned).toHaveLength(quarter.length - kept.size);
    expect(pruned.every((path) => !existsSync(path))).toBe(true);
  });

  it("removes nothing when every backup is still kept", () => {
    placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 5)));
    placeBackupIn(folder, backupTakenOn(onDay(2027, 4, 6)));

    expect(pruneBackups(folder, PROFILE_OF_THIS_COMPUTER)).toEqual([]);
  });

  it("never touches another profile's backups", () => {
    placeQuarterOfDailyBackups();
    const anotherProfile = randomUUID();
    const theirs = dailyBackupsBetween(
      onDay(2027, 1, 1, LATE_EVENING),
      onDay(2027, 1, 20, LATE_EVENING),
    ).map((backup) =>
      placeBackupIn(
        folder,
        backupTakenOn(
          new Date(backup.envelope.takenAt),
          { type: "daily" },
          anotherProfile,
        ),
      ),
    );

    pruneBackups(folder, PROFILE_OF_THIS_COMPUTER);

    expect(theirs.every((backup) => existsSync(backup.path))).toBe(true);
  });

  it("never touches a backup whose envelope can't be read", () => {
    placeQuarterOfDailyBackups();
    const damaged = join(folder, backupName(onDay(2026, 12, 1)));
    mkdirSync(damaged);
    writeFileSync(join(damaged, BACKUP_FILES.envelope), "{ cut short");

    pruneBackups(folder, PROFILE_OF_THIS_COMPUTER);

    expect(existsSync(damaged)).toBe(true);
  });

  it("never touches what else the learner keeps in the folder", () => {
    placeQuarterOfDailyBackups();
    mkdirSync(join(folder, "Holiday photos"));
    writeFileSync(join(folder, "notes.txt"), "where I keep copies");

    pruneBackups(folder, PROFILE_OF_THIS_COMPUTER);

    expect(readdirSync(folder)).toEqual(
      expect.arrayContaining(["Holiday photos", "notes.txt"]),
    );
  });
});
