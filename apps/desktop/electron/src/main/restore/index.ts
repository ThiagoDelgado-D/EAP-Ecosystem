import type {
  BackupDetails,
  BackupDetailsUnreadableError,
  BackupEnvelope,
} from "backup-envelope";
import type { Keystore } from "../keystore/index.js";
import type { RecoveryKey } from "../recovery-key/index.js";
import {
  appDataFiles,
  type AppDataLocation,
} from "./adapters/app-data-files.js";
import { backupFolderFiles } from "./adapters/backup-folder-files.js";
import { databaseKeyStore } from "./adapters/database-key-store.js";
import { nodeBackupChecksum } from "./adapters/node-backup-checksum.js";
import { nodeBackupDetailsCrypto } from "./adapters/node-backup-details-crypto.js";
import { recoveryKeyUnwrapper } from "./adapters/recovery-key-unwrapper.js";
import { schemaMigrationsManifest } from "./adapters/schema-migrations-manifest.js";
import {
  listBackupCopies as listBackupCopiesWith,
  type BackupCopy,
} from "./common/list-backup-copies.js";
import { openBackupDetails as openBackupDetailsWith } from "./common/open-backup-details.js";
import {
  putBackupInPlace as putBackupInPlaceWith,
  type PutBackupInPlaceError,
} from "./common/put-backup-in-place.js";
import type { RestoreUnavailableError } from "./common/restore.errors.js";
import {
  recoverBackupKey as recoverBackupKeyWith,
  type RecoverBackupKeyError,
  type RecoveredBackup,
} from "./common/recover-backup-key.js";

export {
  BackupFromNewerVersionError,
  BackupKeyNotKeptError,
  BackupNotPlacedError,
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
  RestoreUnavailableError,
} from "./common/restore.errors.js";
export type {
  BackupCopy,
  ReadableBackupCopy,
  UnreadableBackupCopy,
} from "./common/list-backup-copies.js";
export {
  backupsFoundAmong,
  type BackupsFound,
} from "./common/backups-found.js";
export type { PutBackupInPlaceError } from "./common/put-backup-in-place.js";
export type {
  RecoverBackupKeyError,
  RecoveredBackup,
} from "./common/recover-backup-key.js";

export const listBackupCopies = (
  schemaMigrations: string,
  folder: string,
): readonly BackupCopy[] | RestoreUnavailableError =>
  listBackupCopiesWith(
    {
      files: backupFolderFiles,
      knownMigrations: schemaMigrationsManifest(schemaMigrations),
    },
    { folder },
  );

export const recoverBackupKey = (
  backup: string,
  recoveryKey: RecoveryKey,
): RecoveredBackup | RecoverBackupKeyError =>
  recoverBackupKeyWith(
    { files: backupFolderFiles, unwrapper: recoveryKeyUnwrapper },
    { backup, recoveryKey },
  );

export const openBackupDetails = (
  envelope: BackupEnvelope,
  databaseKey: string,
): BackupDetails | BackupDetailsUnreadableError =>
  openBackupDetailsWith(
    { crypto: nodeBackupDetailsCrypto },
    { envelope, databaseKey },
  );

export interface RestorePlaces extends AppDataLocation {
  schemaMigrations: string;
}

export const putBackupInPlace = (
  places: RestorePlaces,
  keystore: Keystore,
  backup: string,
  recovered: RecoveredBackup,
): Promise<void | PutBackupInPlaceError> =>
  putBackupInPlaceWith(
    {
      knownMigrations: schemaMigrationsManifest(places.schemaMigrations),
      checksum: nodeBackupChecksum,
      dataFolder: appDataFiles(places),
      keyStore: databaseKeyStore(keystore, places),
    },
    { backup, recovered, now: new Date() },
  );

export {
  FakeBackupDetailsCrypto,
  fakeSealedDetails,
} from "./common/testing/fake-backup-details-crypto.js";
export {
  FakeBackupFiles,
  type FakeBackup,
} from "./common/testing/fake-backup-files.js";
export {
  FakeBackupKeyUnwrapper,
  fakeWrappedKey,
} from "./common/testing/fake-backup-key-unwrapper.js";
export {
  FakeAppDataFolder,
  type AppDataFolderFailures,
} from "./common/testing/fake-app-data-folder.js";
export {
  copyTaken,
  hoursAgo,
  unreadableCopy,
} from "./common/testing/backup-copies.js";
export { FakeBackupChecksum } from "./common/testing/fake-backup-checksum.js";
export { FakeKnownSchemaMigrations } from "./common/testing/fake-known-schema-migrations.js";
export { FakeRecoveredKeyStore } from "./common/testing/fake-recovered-key-store.js";
