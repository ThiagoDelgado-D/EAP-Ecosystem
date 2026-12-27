import {
  BackupEnvelopeUnreadableError,
  buildBackupEnvelope,
  readBackupEnvelope,
} from "backup-envelope";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import { generateBackupEnvelopeFacts } from "./testing/backup-fixtures.js";

describe("backup envelope", () => {
  it("keeps the schemas of a backup taken before migrating", () => {
    const [baseline, ...laterMigrations] = sqliteMigrations;
    const beforeMigrating = generateBackupEnvelopeFacts({
      reason: {
        type: "before-migrating",
        fromSchema: baseline.name,
        toSchema: laterMigrations[laterMigrations.length - 1].name,
      },
    });
    const written = JSON.stringify(buildBackupEnvelope(beforeMigrating));

    const read = readBackupEnvelope(written);
    if (read instanceof BackupEnvelopeUnreadableError) throw read;
    expect(read.reason).toEqual(beforeMigrating.reason);
  });
});
