import { BACKUP_ENVELOPE_FORMAT } from "backup-envelope";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import { generateBackupEnvelopeFacts } from "./testing/backup-fixtures.js";
import {
  BackupEnvelopeUnreadableError,
  buildBackupEnvelope,
  readBackupEnvelope,
} from "./backup-envelope.js";

const writtenEnvelopeWith = (changes: Record<string, unknown>): string =>
  JSON.stringify({
    ...buildBackupEnvelope(generateBackupEnvelopeFacts()),
    ...changes,
  });

describe("backup envelope", () => {
  it("reads back what it wrote", () => {
    const envelope = buildBackupEnvelope(generateBackupEnvelopeFacts());

    expect(readBackupEnvelope(JSON.stringify(envelope))).toEqual(envelope);
  });

  it("writes its format and the date as ISO text", () => {
    const facts = generateBackupEnvelopeFacts();

    const envelope = buildBackupEnvelope(facts);

    expect(envelope.format).toBe(BACKUP_ENVELOPE_FORMAT);
    expect(envelope.takenAt).toBe(facts.takenAt.toISOString());
  });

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

    expect(readBackupEnvelope(written).reason).toEqual(beforeMigrating.reason);
  });

  it("refuses text that isn't JSON", () => {
    expect(() => readBackupEnvelope("{ not json")).toThrow(
      BackupEnvelopeUnreadableError,
    );
  });

  it("refuses another format", () => {
    expect(() =>
      readBackupEnvelope(
        writtenEnvelopeWith({ format: BACKUP_ENVELOPE_FORMAT + 1 }),
      ),
    ).toThrow(BackupEnvelopeUnreadableError);
  });

  it("refuses a checksum that isn't SHA-256", () => {
    expect(() =>
      readBackupEnvelope(writtenEnvelopeWith({ databaseChecksum: "abc" })),
    ).toThrow(BackupEnvelopeUnreadableError);
  });

  it("refuses a reason it doesn't know", () => {
    expect(() =>
      readBackupEnvelope(writtenEnvelopeWith({ reason: { type: "weekly" } })),
    ).toThrow(BackupEnvelopeUnreadableError);
  });

  it("refuses a backup before migrating that doesn't name its schemas", () => {
    expect(() =>
      readBackupEnvelope(
        writtenEnvelopeWith({ reason: { type: "before-migrating" } }),
      ),
    ).toThrow(BackupEnvelopeUnreadableError);
  });

  it("refuses a date that isn't one", () => {
    expect(() =>
      readBackupEnvelope(writtenEnvelopeWith({ takenAt: "yesterday-ish" })),
    ).toThrow(BackupEnvelopeUnreadableError);
  });

  it("refuses an envelope without its sealed details", () => {
    expect(() =>
      readBackupEnvelope(writtenEnvelopeWith({ details: undefined })),
    ).toThrow(BackupEnvelopeUnreadableError);
  });
});
