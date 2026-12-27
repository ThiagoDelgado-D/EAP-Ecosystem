export type BackupSchema = "known" | "newer" | "unknown";

const TIMESTAMP = /(\d+)$/;

const timestampOf = (migration: string): number | undefined => {
  const match = TIMESTAMP.exec(migration);
  return match ? Number(match[1]) : undefined;
};

export const backupSchemaOf = (
  backupMigration: string,
  knownMigrations: readonly string[],
): BackupSchema => {
  if (knownMigrations.includes(backupMigration)) return "known";

  const latestKnown = knownMigrations.at(-1);
  if (latestKnown === undefined) return "unknown";

  const backupTimestamp = timestampOf(backupMigration);
  const latestTimestamp = timestampOf(latestKnown);
  if (backupTimestamp === undefined || latestTimestamp === undefined) {
    return "unknown";
  }
  return backupTimestamp > latestTimestamp ? "newer" : "unknown";
};
