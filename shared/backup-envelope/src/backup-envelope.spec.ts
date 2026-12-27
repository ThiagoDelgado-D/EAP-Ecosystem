import { describe, expect, it } from "vitest";
import {
  BACKUP_ENVELOPE_FORMAT,
  buildBackupEnvelope,
} from "./backup-envelope.js";
import { generateBackupEnvelopeFacts } from "./testing/envelope-fixtures.js";

describe("backup envelope", () => {
  it("writes its format and the date as ISO text", () => {
    const facts = generateBackupEnvelopeFacts();

    const envelope = buildBackupEnvelope(facts);

    expect(envelope.format).toBe(BACKUP_ENVELOPE_FORMAT);
    expect(envelope.takenAt).toBe(facts.takenAt.toISOString());
  });
});
