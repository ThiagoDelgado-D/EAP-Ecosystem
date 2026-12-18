import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { faker } from "@faker-js/faker";
import type { BackupPlaces } from "desktop-channel";
import { sqliteMigrations } from "../../database/migrations/sqlite/index.js";
import { sealBackupDetails, type BackupDetails } from "../backup-details.js";
import {
  buildBackupEnvelope,
  type BackupEnvelopeFacts,
  type BackupReason,
} from "../backup-envelope.js";
import type { ListedBackup } from "../backup-retention.js";
import { BACKUP_FILES, backupName } from "../backup-writer.js";

const DATABASE_KEY_LENGTH = 64;
const FINGERPRINT_LENGTH = 32;
const CHECKSUM_LENGTH = 64;
const OPERATING_SYSTEMS: NodeJS.Platform[] = ["win32", "linux", "darwin"];
const COMPUTER_KINDS = ["laptop", "desktop", "notebook"];

const lowercaseHex = (length: number): string =>
  faker.string.hexadecimal({ length, casing: "lower", prefix: "" });

const migrationName = (): string =>
  faker.helpers.arrayElement(sqliteMigrations).name;

export const PROFILE_OF_THIS_COMPUTER = faker.string.uuid();

export const aDatabaseKey = (): string => lowercaseHex(DATABASE_KEY_LENGTH);

export const aComputerName = (): string =>
  `${faker.person.firstName()}'s ${faker.helpers.arrayElement(COMPUTER_KINDS)}`;

export const generateBackupPlaces = (
  overrides?: Partial<BackupPlaces>,
): BackupPlaces => ({
  localFolder: faker.system.directoryPath(),
  secondFolder: null,
  wrappedKeyFile: faker.system.filePath(),
  appVersion: faker.system.semver(),
  computerName: aComputerName(),
  ...overrides,
});

export const generateBackupDetails = (
  overrides?: Partial<BackupDetails>,
): BackupDetails => ({
  appVersion: faker.system.semver(),
  operatingSystem: faker.helpers.arrayElement(OPERATING_SYSTEMS),
  computerName: faker.helpers.maybe(aComputerName) ?? null,
  resources: faker.number.int({ min: 0, max: 500 }),
  focusSessions: faker.number.int({ min: 0, max: 1000 }),
  learningPaths: faker.number.int({ min: 0, max: 20 }),
  lastActivityAt: faker.date.recent().toISOString(),
  ...overrides,
});

export const generateBackupReason = (): BackupReason =>
  faker.helpers.arrayElement<BackupReason>([
    { type: "daily" },
    {
      type: "before-migrating",
      fromSchema: migrationName(),
      toSchema: migrationName(),
    },
    { type: "new-recovery-key" },
    { type: "by-hand" },
  ]);

export const generateBackupEnvelopeFacts = (
  overrides?: Partial<BackupEnvelopeFacts>,
): BackupEnvelopeFacts => {
  const profileId = overrides?.profileId ?? faker.string.uuid();
  return {
    profileId,
    recoveryKeyFingerprint: lowercaseHex(FINGERPRINT_LENGTH),
    schemaMigration: migrationName(),
    takenAt: faker.date.recent(),
    reason: generateBackupReason(),
    databaseChecksum: lowercaseHex(CHECKSUM_LENGTH),
    details: sealBackupDetails(
      generateBackupDetails(),
      aDatabaseKey(),
      profileId,
    ),
    ...overrides,
  };
};

const DAILY_BACKUP: BackupReason = { type: "daily" };

export const backupTakenOn = (
  takenAt: Date,
  reason: BackupReason = DAILY_BACKUP,
  profileId: string = PROFILE_OF_THIS_COMPUTER,
): ListedBackup => ({
  path: `/backups/${backupName(takenAt)}`,
  envelope: buildBackupEnvelope(
    generateBackupEnvelopeFacts({ takenAt, reason, profileId }),
  ),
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

const WRAPPED_KEY_FORMAT = 1;
const OWNER_ONLY = 0o600;

export interface PlacedWrappedKey {
  path: string;
  fingerprint: string;
}

export const placeWrappedKeyFile = (folder: string): PlacedWrappedKey => {
  const path = join(folder, "wrapped-database-key.json");
  const fingerprint = lowercaseHex(FINGERPRINT_LENGTH);
  writeFileSync(
    path,
    JSON.stringify({ format: WRAPPED_KEY_FORMAT, fingerprint }),
    { mode: OWNER_ONLY },
  );
  return { path, fingerprint };
};
