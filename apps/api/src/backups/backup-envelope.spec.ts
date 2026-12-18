import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sealBackupDetails } from "./backup-details.js";
import { aDatabaseKey, detailsOfALaptop } from "./testing/backup-fixtures.js";
import {
  BACKUP_ENVELOPE_FORMAT,
  BackupEnvelopeUnreadableError,
  buildBackupEnvelope,
  checksumOf,
  readBackupEnvelope,
  type BackupEnvelopeFacts,
} from "./backup-envelope.js";

const factsOfADailyBackup = (): BackupEnvelopeFacts => {
  const profileId = randomUUID();
  return {
    profileId,
    recoveryKeyFingerprint: randomBytes(16).toString("hex"),
    schemaMigration: "EnableUnaccent1780600000000",
    takenAt: new Date(),
    reason: { type: "daily" },
    databaseChecksum: randomBytes(32).toString("hex"),
    details: sealBackupDetails(detailsOfALaptop(), aDatabaseKey(), profileId),
  };
};

const writtenEnvelopeWith = (changes: Record<string, unknown>): string =>
  JSON.stringify({
    ...buildBackupEnvelope(factsOfADailyBackup()),
    ...changes,
  });

describe("checksumOf", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-checksum-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("is the SHA-256 of the whole file", async () => {
    const copy = join(folder, "database.db");
    const contents = randomBytes(200_000);
    writeFileSync(copy, contents);

    await expect(checksumOf(copy)).resolves.toBe(
      createHash("sha256").update(contents).digest("hex"),
    );
  });

  it("changes when one byte of the copy changes", async () => {
    const copy = join(folder, "database.db");
    const contents = randomBytes(4096);
    writeFileSync(copy, contents);
    const before = await checksumOf(copy);
    contents[2048] ^= 1;
    writeFileSync(copy, contents);

    await expect(checksumOf(copy)).resolves.not.toBe(before);
  });

  it("fails for a copy that isn't there", async () => {
    await expect(checksumOf(join(folder, "missing.db"))).rejects.toThrow();
  });
});

describe("backup envelope", () => {
  it("reads back what it wrote", () => {
    const envelope = buildBackupEnvelope(factsOfADailyBackup());

    expect(readBackupEnvelope(JSON.stringify(envelope))).toEqual(envelope);
  });

  it("writes its format and the date as ISO text", () => {
    const facts = factsOfADailyBackup();

    const envelope = buildBackupEnvelope(facts);

    expect(envelope.format).toBe(BACKUP_ENVELOPE_FORMAT);
    expect(envelope.takenAt).toBe(facts.takenAt.toISOString());
  });

  it("keeps the schemas of a backup taken before migrating", () => {
    const beforeMigrating = {
      ...factsOfADailyBackup(),
      reason: {
        type: "before-migrating" as const,
        fromSchema: "EnableUnaccent1780600000000",
        toSchema: "AddBackupSettings1781200000000",
      },
    };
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
