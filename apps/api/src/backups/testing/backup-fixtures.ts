import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { BackupDetails } from "../backup-details.js";
import { buildBackupEnvelope, type BackupReason } from "../backup-envelope.js";
import type { ListedBackup } from "../backup-retention.js";
import { BACKUP_FILES, backupName } from "../backup-writer.js";

export const PROFILE_OF_THIS_COMPUTER = randomUUID();

export const aDatabaseKey = (): string => randomBytes(32).toString("hex");

export const detailsOfALaptop = (): BackupDetails => ({
  appVersion: "1.0.0",
  operatingSystem: "win32",
  computerName: "Zoë's laptop",
  resources: 142,
  focusSessions: 37,
  learningPaths: 3,
  lastActivityAt: new Date().toISOString(),
});

export const backupTakenOn = (
  takenAt: Date,
  reason: BackupReason = { type: "daily" },
  profileId: string = PROFILE_OF_THIS_COMPUTER,
): ListedBackup => ({
  path: `/backups/${backupName(takenAt)}`,
  envelope: buildBackupEnvelope({
    profileId,
    recoveryKeyFingerprint: "0".repeat(32),
    schemaMigration: "MakeEmailAndLastNameOptional1780700000000",
    takenAt,
    reason,
    databaseChecksum: "0".repeat(64),
    details: { cipher: "aes-256-gcm", nonce: "n", ciphertext: "c", tag: "t" },
  }),
});

export const LATE_EVENING = 22;
export const MORNING = 9;

export const onDay = (
  year: number,
  month: number,
  day: number,
  hour = MORNING,
): Date => new Date(year, month - 1, day, hour);

export const dailyBackupsBetween = (
  first: Date,
  last: Date,
): ListedBackup[] => {
  const backups: ListedBackup[] = [];
  for (
    const day = new Date(first);
    day <= last;
    day.setDate(day.getDate() + 1)
  ) {
    backups.push(backupTakenOn(new Date(day)));
  }
  return backups;
};

export const placeBackupIn = (
  folder: string,
  backup: ListedBackup,
): ListedBackup => {
  const path = join(folder, basename(backup.path));
  mkdirSync(path);
  writeFileSync(
    join(path, BACKUP_FILES.envelope),
    JSON.stringify(backup.envelope),
  );
  return { path, envelope: backup.envelope };
};
