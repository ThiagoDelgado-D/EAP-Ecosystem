import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listBackups } from "./backup-folder.js";
import { BACKUP_FILES, backupName } from "./backup-writer.js";
import {
  backupTakenOn,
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
