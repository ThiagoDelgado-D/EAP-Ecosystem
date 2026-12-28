import type { AppDataFolder } from "./app-data-folder.port.js";
import type { BackupChecksum } from "./backup-checksum.port.js";
import { backupSchemaOf } from "./backup-schema.js";
import type { KnownSchemaMigrations } from "./known-schema-migrations.port.js";
import type { RecoveredBackup } from "./recover-backup-key.js";
import type { RecoveredKeyStore } from "./recovered-key-store.port.js";
import {
  BackupFromNewerVersionError,
  BackupKeyNotKeptError,
  BackupNotPlacedError,
  BackupUnusableError,
  RestoreUnavailableError,
} from "./restore.errors.js";

export interface PutBackupInPlaceDependencies {
  knownMigrations: KnownSchemaMigrations;
  checksum: BackupChecksum;
  dataFolder: AppDataFolder;
  keyStore: RecoveredKeyStore;
}

export interface PutBackupInPlaceInput {
  backup: string;
  recovered: RecoveredBackup;
  now: Date;
}

export type PutBackupInPlaceError =
  | RestoreUnavailableError
  | BackupFromNewerVersionError
  | BackupUnusableError
  | BackupNotPlacedError
  | BackupKeyNotKeptError;

const placeBackup = (
  dataFolder: AppDataFolder,
  backup: string,
  profileId: string,
  now: Date,
): boolean => {
  if (!dataFolder.stageBackup(backup)) {
    dataFolder.discardStagedBackup();
    return false;
  }
  if (!dataFolder.setAsideCurrentData(now)) {
    dataFolder.discardStagedBackup();
    return false;
  }
  if (!dataFolder.placeStagedBackup(profileId)) {
    dataFolder.bringBackCurrentData();
    dataFolder.discardStagedBackup();
    return false;
  }
  return true;
};

export const putBackupInPlace = async (
  {
    knownMigrations,
    checksum,
    dataFolder,
    keyStore,
  }: PutBackupInPlaceDependencies,
  { backup, recovered, now }: PutBackupInPlaceInput,
): Promise<void | PutBackupInPlaceError> => {
  const known = knownMigrations.read();
  if (known === undefined) return new RestoreUnavailableError();

  const schema = backupSchemaOf(recovered.envelope.schemaMigration, known);
  if (schema === "newer") return new BackupFromNewerVersionError();
  if (schema === "unknown") return new BackupUnusableError();

  const databaseChecksum = await checksum.ofDatabase(backup);
  if (databaseChecksum !== recovered.envelope.databaseChecksum) {
    return new BackupUnusableError();
  }

  if (!placeBackup(dataFolder, backup, recovered.envelope.profileId, now)) {
    return new BackupNotPlacedError();
  }

  const kept = await keyStore.keep(recovered.databaseKey);
  if (!kept) return new BackupKeyNotKeptError();
};
