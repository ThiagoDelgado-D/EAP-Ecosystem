import { randomUUID } from "node:crypto";
import {
  backupDetailsAssociatedData,
  BackupDetailsUnreadableError,
  readBackupEnvelope,
  type BackupEnvelope,
} from "backup-envelope";
import { describe, expect, it } from "vitest";
import { openBackupDetails } from "./open-backup-details.js";
import {
  FakeBackupDetailsCrypto,
  fakeSealedDetails,
} from "./testing/fake-backup-details-crypto.js";
import {
  aDatabaseKey,
  aRecoveryKey,
  backupMadeWith,
  someBackupDetails,
} from "./testing/restore-fixtures.js";

const crypto = new FakeBackupDetailsCrypto();

const envelopeOf = (
  databaseKey: string,
  details = someBackupDetails(),
): BackupEnvelope => {
  const envelope = readBackupEnvelope(
    backupMadeWith({
      recoveryKey: aRecoveryKey(),
      databaseKey,
      profileId: randomUUID(),
      details,
    }).envelope as string,
  );
  if (envelope instanceof Error) throw envelope;
  return envelope;
};

describe("openBackupDetails", () => {
  it("should open the details a backup was made with", () => {
    const databaseKey = aDatabaseKey();
    const details = someBackupDetails();

    expect(
      openBackupDetails(
        { crypto },
        { envelope: envelopeOf(databaseKey, details), databaseKey },
      ),
    ).toEqual(details);
  });

  it("should refuse to open them with another database key", () => {
    expect(
      openBackupDetails(
        { crypto },
        { envelope: envelopeOf(aDatabaseKey()), databaseKey: aDatabaseKey() },
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("should refuse details sealed for another profile", () => {
    const databaseKey = aDatabaseKey();
    const envelope = envelopeOf(databaseKey);
    const sealedForAnotherProfile = fakeSealedDetails(
      JSON.stringify(someBackupDetails()),
      databaseKey,
      backupDetailsAssociatedData(randomUUID()),
    );

    expect(
      openBackupDetails(
        { crypto },
        {
          envelope: { ...envelope, details: sealedForAnotherProfile },
          databaseKey,
        },
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("should refuse details sealed with a cipher it doesn't know", () => {
    const databaseKey = aDatabaseKey();
    const envelope = envelopeOf(databaseKey);

    expect(
      openBackupDetails(
        { crypto },
        {
          envelope: {
            ...envelope,
            details: { ...envelope.details, cipher: "chacha20-poly1305" },
          },
          databaseKey,
        },
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });

  it("should refuse details that open to something other than details", () => {
    const databaseKey = aDatabaseKey();
    const envelope = envelopeOf(databaseKey);
    const sealedNonsense = fakeSealedDetails(
      JSON.stringify({ resources: "many" }),
      databaseKey,
      backupDetailsAssociatedData(envelope.profileId),
    );

    expect(
      openBackupDetails(
        { crypto },
        { envelope: { ...envelope, details: sealedNonsense }, databaseKey },
      ),
    ).toBeInstanceOf(BackupDetailsUnreadableError);
  });
});
