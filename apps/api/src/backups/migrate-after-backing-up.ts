import type EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { MigrationExecutor, type DataSource } from "typeorm";
import { connectionOf } from "../database/sqlite-connection.js";
import { appliedSchemaMigration, localProfileIdOf } from "./backup-contents.js";
import type { BackupService, FolderBackup } from "./backup-service.js";

export class BackupBeforeMigratingError extends Error {
  constructor(reason: string) {
    super(
      `Cauce didn't update its database because it couldn't back it up first: ${reason}`,
    );
    this.name = "BackupBeforeMigratingError";
  }
}

const whyNotWritten = (local: FolderBackup): string =>
  local.outcome === "failed" ? local.reason : "the backup folder isn't there";

const backUpBeforeMigrating = async (
  database: EncryptedSqlite.Database,
  backups: BackupService,
  toSchema: string,
): Promise<void> => {
  if (!localProfileIdOf(database)) return;

  const run = await backups.backUp({
    type: "before-migrating",
    fromSchema: appliedSchemaMigration(database),
    toSchema,
  });
  if (run.outcome !== "taken") return;
  const [local] = run.folders;
  if (local.outcome !== "written") {
    throw new BackupBeforeMigratingError(whyNotWritten(local));
  }
};

export const migrateAfterBackingUp = async (
  dataSource: DataSource,
  backups?: BackupService,
): Promise<void> => {
  const pending = await new MigrationExecutor(
    dataSource,
  ).getPendingMigrations();
  if (pending.length === 0) return;

  if (backups) {
    await backUpBeforeMigrating(
      connectionOf(dataSource),
      backups,
      pending[pending.length - 1].name,
    );
  }
  await dataSource.runMigrations();
};
