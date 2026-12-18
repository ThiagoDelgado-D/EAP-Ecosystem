import { randomUUID } from "node:crypto";
import {
  BackupDetailsUnreadableError,
  openBackupDetails,
  sealBackupDetails,
} from "./backup-details.js";
import {
  aDatabaseKey,
  generateBackupDetails,
} from "./testing/backup-fixtures.js";

describe("backup details", () => {
  it("opens with the database key and profile they were sealed with", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const details = generateBackupDetails();

    const sealed = sealBackupDetails(details, databaseKey, profileId);

    expect(openBackupDetails(sealed, databaseKey, profileId)).toEqual(details);
  });

  it("keeps a computer with no name as null", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const unnamedComputer = generateBackupDetails({ computerName: null });

    const sealed = sealBackupDetails(unnamedComputer, databaseKey, profileId);

    expect(
      openBackupDetails(sealed, databaseKey, profileId).computerName,
    ).toBeNull();
  });

  it("doesn't show the details in what it writes", () => {
    const details = generateBackupDetails({ computerName: "Zoë's laptop" });

    const sealed = sealBackupDetails(details, aDatabaseKey(), randomUUID());

    expect(JSON.stringify(sealed)).not.toContain(details.computerName);
  });

  it("refuses another database key", () => {
    const profileId = randomUUID();
    const sealed = sealBackupDetails(
      generateBackupDetails(),
      aDatabaseKey(),
      profileId,
    );

    expect(() => openBackupDetails(sealed, aDatabaseKey(), profileId)).toThrow(
      BackupDetailsUnreadableError,
    );
  });

  it("refuses details moved to another profile's backup", () => {
    const databaseKey = aDatabaseKey();
    const sealed = sealBackupDetails(
      generateBackupDetails(),
      databaseKey,
      randomUUID(),
    );

    expect(() => openBackupDetails(sealed, databaseKey, randomUUID())).toThrow(
      BackupDetailsUnreadableError,
    );
  });

  it("refuses details that were altered", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const sealed = sealBackupDetails(
      generateBackupDetails(),
      databaseKey,
      profileId,
    );
    const altered = Buffer.from(sealed.ciphertext, "base64");
    altered[0] ^= 1;

    expect(() =>
      openBackupDetails(
        { ...sealed, ciphertext: altered.toString("base64") },
        databaseKey,
        profileId,
      ),
    ).toThrow(BackupDetailsUnreadableError);
  });

  it("refuses a cipher it doesn't know", () => {
    const databaseKey = aDatabaseKey();
    const profileId = randomUUID();
    const sealed = sealBackupDetails(
      generateBackupDetails(),
      databaseKey,
      profileId,
    );

    expect(() =>
      openBackupDetails(
        { ...sealed, cipher: "aes-128-cbc" },
        databaseKey,
        profileId,
      ),
    ).toThrow(BackupDetailsUnreadableError);
  });
});
